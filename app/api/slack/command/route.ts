// Slack slash command /checkin (F15): list my key results, or check one in. Signed by Slack (SLACK_SIGNING_SECRET).
import { slackCommand, slackSignatureOk } from "@/lib/db/slack";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const secret = process.env.SLACK_SIGNING_SECRET;
  const body = await req.text();
  if (!secret || !slackSignatureOk(secret, req.headers.get("x-slack-request-timestamp"), body, req.headers.get("x-slack-signature"))) return new Response("Unauthorized", { status: 401 });
  return Response.json(await slackCommand(new URLSearchParams(body)));
}
