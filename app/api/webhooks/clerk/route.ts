import { verifyWebhook } from "@clerk/nextjs/webhooks";
import type { NextRequest } from "next/server";

import { deleteProfile } from "@/lib/match";

/**
 * When someone deletes their account in Clerk, their Beyond Binary matching profile goes with it.
 * Subscribe this address to `user.deleted` in the Clerk dashboard and set CLERK_WEBHOOK_SIGNING_SECRET.
 */
export async function POST(req: NextRequest) {
  let event;
  try {
    event = await verifyWebhook(req);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
  // A failure here throws, so Clerk retries the delivery until the profile is really gone.
  if (event.type === "user.deleted" && event.data.id && process.env.MATCH_DATABASE_URL) await deleteProfile(event.data.id);
  return new Response(null, { status: 204 });
}
