import "server-only";

import { clerkClient } from "@clerk/nextjs/server";

import { db, isStaff, setStaff } from "@/lib/match";

/**
 * Who is an organiser is decided in Clerk, and the matching queries need to know it too. Waiting for each
 * organiser to turn up would leave their old profiles on show, so the whole list is read from Clerk.
 */

const EVERY = 5 * 60_000;
const PAGE = 500;
let last = 0;
let running: Promise<void> | null = null;

async function readAll() {
  const { users } = await clerkClient();
  const admins: string[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data } = await users.getUserList({ limit: PAGE, offset, orderBy: "+created_at" });
    for (const u of data) if (u.publicMetadata?.role === "admin") admins.push(u.id);
    if (data.length < PAGE) break;
  }
  const q = await db();
  await q("INSERT INTO bb_match_staff (user_id) SELECT unnest($1::text[]) ON CONFLICT DO NOTHING", [admins]);
  await q("DELETE FROM bb_match_staff WHERE NOT (user_id = ANY($1::text[]))", [admins]);
}

/** Refreshes the list at most every five minutes per server. If Clerk is down, the last known list stands. */
export function syncStaff(): Promise<void> {
  if (Date.now() - last < EVERY) return Promise.resolve();
  running ??= readAll()
    .then(() => void (last = Date.now()))
    .catch((e: Error) => console.error("match: could not read organisers from Clerk.", e.message))
    .finally(() => (running = null));
  return running;
}

/** Asked again at the moment it matters, so a role given a second ago already counts. */
export async function checkStaff(userId: string): Promise<boolean> {
  try {
    const { users } = await clerkClient();
    const staff = (await users.getUser(userId)).publicMetadata?.role === "admin";
    await setStaff(userId, staff);
    return staff;
  } catch {
    return isStaff(userId);
  }
}
