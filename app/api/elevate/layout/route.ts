import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/lib/db/client";
import { elLayouts } from "@/lib/db/schema";
import { fail, ok } from "@/lib/errors";
import { elevateRoute } from "@/lib/elevate/api";
import { clampLayout, COLS, layoutSchema } from "@/lib/elevate/cards";
import { CLASS_IDS } from "@/lib/elevate/classes";

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), class: z.enum(CLASS_IDS), layouts: z.partialRecord(z.enum(["lg", "md", "sm", "xs"]), layoutSchema) }),
  z.object({ action: z.literal("reset"), class: z.enum(CLASS_IDS) }),
]);

/** Saved on Done only. Reset removes this class's saved layouts so the preset shows again. */
export async function POST(request: Request) {
  const guard = await elevateRoute(request, "el-layout");
  if ("denied" in guard) return guard.denied;
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("INVALID");
  const b = parsed.data;
  const mine = and(eq(elLayouts.userId, guard.userId), eq(elLayouts.class, b.class));

  if (b.action === "reset") {
    await db.delete(elLayouts).where(mine);
    return ok({});
  }
  const rows = Object.entries(b.layouts).map(([bp, layout]) => ({
    userId: guard.userId,
    class: b.class,
    breakpoint: bp,
    layout: clampLayout(layout!, COLS[bp as keyof typeof COLS]),
    updatedAt: new Date(),
  }));
  if (!rows.length) return ok({});
  await db.insert(elLayouts).values(rows).onConflictDoUpdate({
    target: [elLayouts.userId, elLayouts.class, elLayouts.breakpoint],
    set: { layout: sql`excluded.layout`, updatedAt: sql`excluded.updated_at` },
  });
  return ok({});
}
