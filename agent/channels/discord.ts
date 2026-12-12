import { discordChannel } from "eve/channels/discord";

// Slash command only (/ask). Reads DISCORD_APPLICATION_ID, DISCORD_BOT_TOKEN and DISCORD_PUBLIC_KEY.
// Invite the bot only to a private server: anyone who can run /ask there can use it.
export default discordChannel();
