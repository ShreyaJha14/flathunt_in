import { defaultTelegramAuth, telegramChannel } from "eve/channels/telegram";

// A Telegram bot can be found by anyone, so only the ids in TELEGRAM_ALLOWED_USER_IDS
// (comma-separated, e.g. Arjun's and his flatmate's) get an answer. Empty list = ignore everyone.
const allowed = new Set((process.env.TELEGRAM_ALLOWED_USER_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean));
const botUsername = process.env.TELEGRAM_BOT_USERNAME;

export default telegramChannel({
  botUsername,
  onMessage(_ctx, message) {
    if (!message.from || !allowed.has(message.from.id)) return null;
    // Private chat: answer everything, so Arjun can simply forward a broker message for a verdict.
    // Group (e.g. with his flatmate): only /commands, @mentions and replies to the bot.
    if (message.chat.type !== "private") {
      const text = `${message.text} ${message.caption}`;
      const addressed =
        text.trim().startsWith("/") ||
        (botUsername !== undefined && text.includes(`@${botUsername}`)) ||
        message.replyToMessage?.from?.isBot === true;
      if (!addressed) return null;
    }
    return { auth: defaultTelegramAuth(message) };
  },
});
