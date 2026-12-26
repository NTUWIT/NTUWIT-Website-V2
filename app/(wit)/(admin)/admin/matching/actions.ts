"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAdmin } from "@/lib/auth";
import { banUser, closeReport, getReport, notifyOrganisers, record, unbanUser } from "@/lib/match-reports";
import { withinLimit } from "@/lib/ratelimit";
import { tellOrganisers } from "@/lib/telegram";

/** Like every admin action, these check the role themselves: the page's guard does not cover them. */

export type Result = { ok: true } | { ok: false; error: string };

const id = z.string().min(1).max(64);
const reason = z.string().trim().min(3, "Write a short reason.").max(200);

async function run(work: (admin: string) => Promise<void>): Promise<Result> {
  let admin: string;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "You are not signed in as an admin." };
  }
  try {
    await work(admin);
    revalidatePath("/admin/matching", "layout");
    return { ok: true };
  } catch (e) {
    if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Check the form." };
    console.error("matching admin:", e instanceof Error ? e.message : "failed");
    return { ok: false, error: "That did not work. Please try again." };
  }
}

export async function blockAccount(userId: string, why: string) {
  return run(async (admin) => {
    const [u, r] = [id.parse(userId), reason.parse(why)];
    if (u === admin) throw new z.ZodError([{ code: "custom", message: "You cannot block yourself.", path: [], input: u }]);
    await banUser(u, admin, r);
    await record(admin, `Blocked: ${r}`, u);
  });
}

export async function unblockAccount(userId: string) {
  return run(async (admin) => {
    const u = id.parse(userId);
    await unbanUser(u);
    await record(admin, "Unblocked", u);
  });
}

export async function finishReport(reportId: string, outcome: string) {
  return run(async (admin) => {
    const [i, o] = [id.parse(reportId), z.string().trim().min(3, "Write what was decided.").max(300).parse(outcome)];
    await closeReport(i, admin, o);
    await record(admin, `Closed report: ${o}`, i);
  });
}

/** Sends a report's Telegram alert again, or a test message when no report is given, and says exactly what went wrong. */
export async function sendAlert(reportId?: string): Promise<Result> {
  let admin: string;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "You are not signed in as an admin." };
  }
  if (!(await withinLimit("report", admin))) return { ok: false, error: "One moment, then try again." };
  if (reportId === undefined)
    return tellOrganisers("Test from the Beyond Binary console. Report alerts will arrive here.").then(
      () => ({ ok: true }) as const,
      (e: Error) => ({ ok: false, error: e.message }) as const,
    );
  const r = typeof reportId === "string" && reportId.length <= 64 ? await getReport(reportId) : null;
  if (!r) return { ok: false, error: "That report no longer exists." };
  const alert = await notifyOrganisers(r.id, r.reason);
  revalidatePath("/admin/matching", "layout");
  return alert === "sent" ? { ok: true } : { ok: false, error: alert };
}
