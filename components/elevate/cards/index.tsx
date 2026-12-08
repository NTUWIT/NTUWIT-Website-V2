import { Suspense } from "react";

import type { CardId } from "@/lib/elevate/classes";
import { CARDS } from "@/lib/elevate/cards";

import * as C from "./cards";

const COMPONENTS: Record<CardId, (p: { userId: string }) => Promise<React.ReactNode>> = {
  continue: C.Continue,
  path: C.Path,
  "visual-lab": C.VisualLab,
  "video-roadmap": C.VideoRoadmap,
  reader: C.Reader,
  "lab-manual": C.LabManual,
  sandbox: C.Sandbox,
  puzzles: C.Puzzles,
  cohort: C.Cohort,
  streak: C.Streak,
  phoenix: C.PhoenixCard,
  review: C.Review,
  notes: C.Notes,
  ask: C.Ask,
  project: C.Project,
  emblem: C.Emblem,
};

/** Every card, each behind its own Suspense boundary, so slow ones stream in last. */
export function renderCards(userId: string, ids: CardId[]): Record<CardId, React.ReactNode> {
  return Object.fromEntries(ids.map((id) => {
    const Card = COMPONENTS[id];
    return [id, (
      <Suspense key={id} fallback={<C.Shell title={CARDS[id].title}><div className="h-full animate-pulse rounded-lg bg-[var(--el-surface-2)]" /></C.Shell>}>
        <Card userId={userId} />
      </Suspense>
    )];
  })) as Record<CardId, React.ReactNode>;
}
