import { slackChannel } from "eve/channels/slack";

// Flatmate access: @mention the bot in a channel or DM it. Each thread is one session.
// Reads SLACK_BOT_TOKEN and SLACK_SIGNING_SECRET. Install the app only in a workspace you trust:
// anyone who can message the bot can use it. Approvals are requester-only by default.
export default slackChannel();
