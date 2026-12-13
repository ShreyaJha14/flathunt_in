#!/usr/bin/env python3

# just tunnels the localhost for an https url to subscribe channels like slack for the bot
# to listen the request

from __future__ import annotations

import argparse
import hashlib
import hmac
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

SLACK_PATH = "/eve/v1/slack"
DISCORD_PATH = "eve/v1/discord"
NGROK_API = "http://127.0.0.1:4040/api/tunnels"  


def load_env_local(path: Path = Path(".env.local")) -> dict[str, str]:
    """Minimal KEY=VALUE reader, so the signing secret doesn't have to be exported by hand."""
    values: dict[str, str] = {}
    if path.is_file():
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, _, value = line.partition("=")
                values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def local_alive(port: int) -> bool:
    """Any HTTP answer (even 404) means a server is listening."""
    try:
        urllib.request.urlopen(f"http://127.0.0.1:{port}/", timeout=3)
        return True
    except urllib.error.HTTPError:
        return True
    except OSError:
        return False


def signed_challenge(base_url: str, secret: str) -> tuple[int, str]:
    """POST a url_verification event signed the way Slack signs it. Returns (status, body)."""
    body = json.dumps({"type": "url_verification", "challenge": "flat-hunt-selftest"}).encode()
    timestamp = str(int(time.time()))
    digest = hmac.new(secret.encode(), b"v0:" + timestamp.encode() + b":" + body, hashlib.sha256).hexdigest()
    request = urllib.request.Request(
        base_url.rstrip("/") + SLACK_PATH,
        data=body,
        headers={
            "content-type": "application/json",
            "x-slack-request-timestamp": timestamp,
            "x-slack-signature": f"v0={digest}",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            return response.status, response.read().decode()
    except urllib.error.HTTPError as error:
        return error.code, error.read().decode()[:200]
    except OSError as error:  # tunnel not ready yet, DNS, no network
        return 0, str(error)


def start_ngrok(port: int) -> tuple[subprocess.Popen, str]:
    """Start `ngrok http <port>` and read its public https URL from the local inspector API."""
    process = subprocess.Popen(
        ["ngrok", "http", str(port), "--log=stdout"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
    )
    deadline = time.time() + 30
    while time.time() < deadline:
        if process.poll() is not None:
            break  
        try:
            with urllib.request.urlopen(NGROK_API, timeout=2) as response:
                for tunnel in json.load(response).get("tunnels", []):
                    if tunnel.get("public_url", "").startswith("https://"):
                        return process, tunnel["public_url"]
        except OSError:
            pass
        time.sleep(1)
    if process.poll() is None:
        process.terminate()
    raise RuntimeError(
        "ngrok did not report a public URL. Check that you ran `ngrok config add-authtoken <token>` "
        "and that no other ngrok tunnel is already running."
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--port", type=int, default=3000, help="Port your local server listens on (web chat: 3000, eve dev: 2000).")
    args = parser.parse_args()

    if shutil.which("ngrok") is None:
        print("ngrok is not installed or not on your PATH. Install it from https://ngrok.com/download, "
              "then run `ngrok config add-authtoken <your-token>`.", file=sys.stderr)
        return 1
    if not local_alive(args.port):
        print(f"Nothing is answering on http://127.0.0.1:{args.port}. Start the agent first (npm run dev:web).", file=sys.stderr)
        return 1

    try:
        process, public = start_ngrok(args.port)
    except RuntimeError as error:
        print(error, file=sys.stderr)
        return 1

    try:
        print(f"\nngrok tunnel up: {public}\n")
        print("Paste this URL into Slack")
        print(f"  {public}{SLACK_PATH}\n")
        print("For discord : ")
        print(f"  {public}{DISCORD_PATH}\n")

        secret = os.environ.get("SLACK_SIGNING_SECRET") or load_env_local().get("SLACK_SIGNING_SECRET")
        if not secret:
            print("SLACK_SIGNING_SECRET not found in the environment or .env.local; skipped the self-test.")
        else:
            status, body = signed_challenge(public, secret)
            if status == 200 and "flat-hunt-selftest" in body:
                print("Self-test passed: the tunnel reaches your agent and the signing secret verifies.")
            elif status == 0:
                print(f"Self-test could not reach the tunnel yet ({body}). Re-run it if Slack's check fails.")
            elif status == 401:
                print("Self-test: 401. The agent rejected the signature. Is SLACK_SIGNING_SECRET in the env your server runs with? "
                      "Restart it after editing .env.local.")
            else:
                print(f"Self-test: unexpected {status}: {body}")

        print("\nKeep this running while you use the bot. Ctrl-C to stop. A free tunnel gets a NEW URL each run,")
        print("so update the two Request URLs in Slack whenever you restart it.")
        process.wait()
    except KeyboardInterrupt:
        print("\nStopping tunnel.")
    finally:
        if process.poll() is None:
            process.terminate()
    return 0


if __name__ == "__main__":
    sys.exit(main())