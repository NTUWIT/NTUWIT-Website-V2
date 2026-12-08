import { z } from "zod";

import { fail, ok } from "@/lib/errors";
import { elevateRoute } from "@/lib/elevate/api";
import { CLASS_IDS } from "@/lib/elevate/classes";
import { enrolment } from "@/lib/elevate/loader";
import { labSections, setupStepIds } from "@/lib/elevate/pack-schema";
import { activity, award } from "@/lib/elevate/activity";
import { markLabStep, markRendition, markVideo } from "@/lib/elevate/progress";

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("rendition"), slug: z.string().max(80), nodeId: z.string().max(80), rendition: z.enum(CLASS_IDS) }),
  z.object({ action: z.literal("video"), slug: z.string().max(80), nodeId: z.string().max(80), resource: z.string().max(80), seconds: z.number().min(0).max(86_400) }),
  z.object({ action: z.literal("lab"), slug: z.string().max(80), nodeId: z.string().max(80), stepId: z.string().max(80), ticked: z.boolean() }),
]);

/** Rendition, video and lab ticks. Completion comes only from the attempt route. */
export async function POST(request: Request) {
  // Video saves fire on pause and page hide, so this shares the note budget.
  const guard = await elevateRoute(request, "el-note");
  if ("denied" in guard) return guard.denied;
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("INVALID");
  const b = parsed.data;

  const course = await enrolment(guard.userId, b.slug);
  if (!course) return fail("NOT_FOUND");

  // The setup lab is stored as node "setup" (the validator reserves the id).
  if (b.nodeId === "setup") {
    if (b.action !== "lab" || !course.pack.setup || !setupStepIds(course.pack.setup).includes(b.stepId)) return fail("INVALID");
    return ok({ labSteps: await markLabStep({ userId: guard.userId, versionId: course.versionId, nodeId: "setup" }, b.stepId, b.ticked) });
  }
  const node = course.pack.nodes.find((n) => n.id === b.nodeId);
  if (!node) return fail("NOT_FOUND");
  const k = { userId: guard.userId, versionId: course.versionId, nodeId: node.id };

  if (b.action === "rendition") {
    const done = await markRendition(k, b.rendition);
    await award(guard.userId, "rendition", `${node.id}:${b.rendition}`);
    if (done.length >= 2) await award(guard.userId, "secondRendition", node.id);
    const { newStreak } = await activity(guard.userId, "rendition");
    return ok({ newStreak });
  }
  if (b.action === "video") await markVideo(k, b.resource, Math.round(b.seconds));
  if (b.action === "lab") {
    const known = CLASS_IDS.some((c) => node.renditions[c].some((x) => x.type === "lab" && labSections(x).some((s) => s.steps.some((st) => st.id === b.stepId))));
    if (!known) return fail("INVALID");
    return ok({ labSteps: await markLabStep(k, b.stepId, b.ticked) });
  }
  return ok({});
}
