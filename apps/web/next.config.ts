import type { NextConfig } from "next";
import { withEve } from "eve/next";

const nextConfig: NextConfig = {
    allowedDevOrigins: ['local-origin.dev',
        '*.local-origin.dev',
        '**.tunnel.example.com',
        '*.ngrok-free.dev',]
};

export default withEve(nextConfig, { eveRoot: "" });