import { eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/lib/db/client";
import { elProfiles, elSignals } from "@/lib/db/schema";
import { fail, ok } from "@/lib/errors";
import { elevateRoute } from "@/lib/elevate/api";
import { CLASS_IDS } from "@/lib/elevate/classes";
import { getProfile } from "@/lib/elevate/db";
import { deleteUser, exportUser } from "@/lib/elevate/userdata";

const body = z.discriminatedUnion("action", [
  // Class change without a retake. The old class is kept so it can be undone.
  z.object({ action: z.literal("class"), class: z.enum(CLASS_IDS) }),
  z.object({ action: z.literal("undo-class") }),
  z.object({ action: z.literal("offer-seen") }),
  z.object({
    action: z.literal("settings"),
    emailOptIn: z.boolean().optional(),
    tone: z.enum(["gentle", "cheeky", "off"]).optional(),
    restDays: z.array(z.number().int().min(1).max(7)).max(2).optional(),
    showClass: z.boolean().optional(),
  }),
  // One-tap private survey and engagement signals.
  z.object({ action: z.literal("signal"), kind: z.enum(["lesson-feel", "safety", "pill"]), ref: z.string().max(120).optional(), value: z.string().max(40) }),
  z.object({ action: z.literal("delete"), confirm: z.literal("delete my elevate data") }),
]);

/** Data export: everything Elevate holds for the session learner. */
export async function GET(request: Request) {
  const guard = await elevateRoute(request, "el-layout");
  if ("denied" in guard) return guard.denied;
  return new Response(JSON.stringify(await exportUser(guard.userId), null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="wit-elevate-data.json"' },
  });
}

export async function POST(request: Request) {
  const guard = await elevateRoute(request, "el-layout");
  if ("denied" in guard) return guard.denied;
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("INVALID");
  const b = parsed.data;
  const userId = guard.userId;
  const me = eq(elProfiles.userId, userId);
  const profile = await getProfile(userId);
  if (!profile && b.action !== "delete" && b.action !== "signal") return fail("NOT_FOUND");

  switch (b.action) {
    case "class":
      if (b.class !== profile!.class) await db.update(elProfiles).set({ class: b.class, previousClass: profile!.class }).where(me);
      return ok({ class: b.class });
    case "undo-class":
      if (!profile!.previousClass) return fail("INVALID");
      await db.update(elProfiles).set({ class: profile!.previousClass, previousClass: profile!.class }).where(me);
      return ok({ class: profile!.previousClass });
    case "offer-seen":
      await db.update(elProfiles).set({ offerAt: new Date() }).where(me);
      return ok({});
    case "settings": {
      const { action: _a, ...set } = b;
      void _a;
      if (Object.keys(set).length) await db.update(elProfiles).set(set).where(me);
      return ok({});
    }
    case "signal":
      await db.insert(elSignals).values({ userId, kind: b.kind, ref: b.ref, value: b.value });
      return ok({});
    case "delete":
      await deleteUser(userId);
      return ok({});
  }
}
