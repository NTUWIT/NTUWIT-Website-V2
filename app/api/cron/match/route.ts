import { deleteExpired } from "@/lib/match";
import { retryAlerts } from "@/lib/match-reports";

/**
 * Runs daily (vercel.json) and does nothing until matching closes, then deletes every matching profile.
 * Vercel sends CRON_SECRET with its own calls; anyone else is turned away.
 */
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Not found", { status: 404 });
  if (!process.env.MATCH_DATABASE_URL) return Response.json({ deleted: 0 });
  await retryAlerts().catch((e: Error) => console.error("match: alerts", e.message));
  return Response.json({ deleted: await deleteExpired() });
}
