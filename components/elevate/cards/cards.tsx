import { and, countDistinct, eq, gte, isNotNull, ne } from "drizzle-orm";
import Link from "next/link";

import { PathView } from "@/components/elevate/path/PathView";
import { BlockView, type BlockContext } from "@/components/elevate/player/Blocks";
import { SetupLab } from "@/components/elevate/player/SetupLab";
import { ClassGlyph } from "@/components/elevate/ui/ClassGlyph";
import { db } from "@/lib/db/client";
import { elProfiles, elProgress } from "@/lib/db/schema";
import { CLASSES, type ClassId } from "@/lib/elevate/classes";
import { activeDays, dashboard, href, isStale, lastSevenDays, weekAgo, type Dashboard } from "@/lib/elevate/dashboard";
import { setupStepIds, type Block, type PackNode } from "@/lib/elevate/pack-schema";

import { Phoenix } from "@/components/elevate/phoenix/Phoenix";
import { streakToday } from "@/lib/elevate/activity";
import { dueCount } from "@/lib/elevate/due";
import { mood, MOOD_WORD } from "@/lib/elevate/mood";
import { sgToday } from "@/lib/elevate/streak";
import { listNotes, questions } from "@/lib/elevate/notes";
import { PILLS } from "@/lib/elevate/prompts";

import { CopyLink } from "./CopyLink";

/**
 * Every dashboard card: an async server component that loads its own data and
 * streams in behind its own Suspense boundary. Shared reads are cached per request.
 */
type P = { userId: string };
type Ready = Extract<Dashboard, { course: object }> & { course: NonNullable<Dashboard["course"]> };

export function Shell({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="flex h-full flex-col gap-3 p-4">
      <header className="flex items-center justify-between gap-2">
        <h2 className="el-caption">{title}</h2>
        {action}
      </header>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}

const Empty = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <Shell title={title}><p className="text-sm text-[var(--el-ink-3)]">{children}</p></Shell>
);
const LessonLink = ({ d, node, label = "Open the lesson" }: { d: Ready; node: PackNode; label?: string }) => (
  <Link href={href(d.course.slug, node.id)} className="el-link">{label} <span className="el-arrow" aria-hidden>→</span></Link>
);

async function ready(userId: string): Promise<Ready | null> {
  const d = await dashboard(userId);
  return d.course ? (d as Ready) : null;
}
const ctxFor = (d: Ready, node: PackNode): BlockContext => {
  const p = d.state.get(node.id);
  return { slug: d.course.slug, nodeId: node.id, resources: d.course.pack.resources, videoMax: p?.videoMax ?? {}, labSteps: p?.labSteps ?? [] };
};
const firstBlock = <T extends Block["type"]>(node: PackNode | undefined, cls: ClassId, type: T) =>
  node?.renditions[cls].find((b): b is Extract<Block, { type: T }> => b.type === type);

/* ---------- Cards ---------- */

export async function Continue({ userId }: P) {
  const d = await ready(userId);
  if (!d) return <Empty title="Continue">No course yet.</Empty>;
  if (!d.next) return <Empty title="Continue">You have finished {d.course.pack.title}.</Empty>;
  // Engagement signal: sorted a while ago and nothing finished yet, so offer a smaller first step.
  const stalled = d.done.size === 0 && !!d.profile?.sortedAt && isStale(d.profile.sortedAt);
  return (
    <Shell title="Continue">
      <div className="flex h-full flex-col justify-between gap-3">
        <div>
          <p className="el-card-title">{d.next.title}</p>
          <p className="text-sm text-[var(--el-ink-3)]">{stalled ? "Just the first five minutes today" : `${d.next.estMinutes} min`}</p>
        </div>
        <Link href={href(d.course.slug, d.next.id)} className="el-btn el-btn-sm self-start">Continue <span className="el-arrow" aria-hidden>→</span></Link>
      </div>
    </Shell>
  );
}

export async function Path({ userId }: P) {
  const d = await ready(userId);
  if (!d) return <Empty title="Path">No course yet.</Empty>;
  const structure = d.profile?.modifiers?.structure ?? "map";
  return (
    <Shell title={structure === "map" ? "Path" : "Next steps"}>
      <PathView slug={d.course.slug} units={d.course.pack.units.map((u) => ({ id: u.id, title: u.title, nodes: u.nodeIds.flatMap((id) => {
        const n = d.sequence.find((x) => x.id === id);
        return n ? [{ id, title: n.title, state: d.state.get(id)?.state ?? (n.prerequisites.every((q) => d.done.has(q)) ? "open" : "locked") }] : [];
      }) }))} nextId={d.next?.id} mode={structure} />
    </Shell>
  );
}

export async function VisualLab({ userId }: P) {
  const d = await ready(userId);
  const node = d?.next;
  if (!d || !node) return <Empty title="Visual lab">Nothing to explore yet.</Empty>;
  const block = firstBlock(node, "visualiser", "interactive") ?? firstBlock(node, "visualiser", "diagram");
  return (
    <Shell title={`Visual lab · ${node.title}`} action={<LessonLink d={d} node={node} label="Lesson" />}>
      {block ? <BlockView block={block} ctx={ctxFor(d, node)} /> : <LessonLink d={d} node={node} />}
    </Shell>
  );
}

export async function VideoRoadmap({ userId }: P) {
  const d = await ready(userId);
  if (!d) return <Empty title="Video roadmap">No course yet.</Empty>;
  // ponytail: the roadmap is the course's own watcher videos in path order; a curated list field can replace this.
  const start = d.next ? d.sequence.indexOf(d.next) : d.sequence.length;
  const entries = d.sequence.slice(start).flatMap((node, k) => node.renditions.watcher.flatMap((b) => {
    if (b.type !== "video") return [];
    const r = d.course.pack.resources.find((x) => x.id === b.resource);
    if (!r) return [];
    const secs = (b.end ?? r.durationSec ?? 0) - b.start;
    return [{ node, block: b, r, lane: k === 0 ? "Watch first" : k <= 3 ? "Then" : "Later", mins: secs > 0 ? Math.max(1, Math.round(secs / 60)) : null, why: b.watchFor[0] ?? node.why }];
  }));
  if (!entries.length) return <Empty title="Video roadmap">No videos ahead.</Empty>;
  const first = entries[0]!;
  return (
    <Shell title="Video roadmap">
      <div className="grid h-full gap-4 lg:grid-cols-[3fr_2fr]">
        <BlockView block={first.block} ctx={ctxFor(d, first.node)} />
        <div className="space-y-4">
          {(["Watch first", "Then", "Later"] as const).map((lane) => {
            const list = entries.filter((e) => e.lane === lane);
            return list.length ? (
              <div key={lane}>
                <p className="el-caption mb-2">{lane}</p>
                <ol className="space-y-2">
                  {list.map((e) => (
                    <li key={`${e.node.id}-${e.r.id}`} className="text-sm">
                      <p className="text-[var(--el-ink)]">{e.r.title}{e.mins && <span className="text-[var(--el-ink-3)]"> · {e.mins} min</span>}</p>
                      <p className="text-[var(--el-ink-2)]">{e.why}</p>
                      <Link href={href(d.course.slug, e.node.id)} className="text-[var(--el-ink-3)] hover:text-[var(--el-ink)]">Unlocks {e.node.title}</Link>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null;
          })}
        </div>
      </div>
    </Shell>
  );
}

export async function Reader({ userId }: P) {
  const d = await ready(userId);
  const node = d?.next;
  if (!d || !node) return <Empty title="Reader">Nothing to read yet.</Empty>;
  const block = firstBlock(node, "scribe", "reading");
  const readings = d.sequence.filter((n) => n.renditions.scribe.some((b) => b.type === "reading"));
  const read = readings.filter((n) => d.state.get(n.id)?.renditionsDone.includes("scribe")).length;
  return (
    <Shell title={`Reader · ${node.title}`} action={<span className="text-sm text-[var(--el-ink-3)]">{read} of {readings.length} read</span>}>
      <div className="space-y-4">
        {block ? <BlockView block={block} ctx={ctxFor(d, node)} /> : node.renditions.scribe[0] && <BlockView block={node.renditions.scribe[0]} ctx={ctxFor(d, node)} />}
        <LessonLink d={d} node={node} label="Read the lesson" />
      </div>
    </Shell>
  );
}

export async function LabManual({ userId }: P) {
  const d = await ready(userId);
  if (!d) return <Empty title="Lab manual">No course yet.</Empty>;
  const setup = d.course.pack.setup;
  const ticks = d.state.get("setup")?.labSteps ?? [];
  const node = d.next;
  const lab = firstBlock(node, "builder", "lab");
  if (setup && lab && !setupStepIds(setup).every((id) => ticks.includes(id))) {
    return <Shell title="Lab manual"><SetupLab setup={setup} slug={d.course.slug} ticked={ticks} /></Shell>;
  }
  if (!node || !lab) return <Empty title="Lab manual">No lab in your next lesson.</Empty>;
  return <Shell title="Lab manual" action={<LessonLink d={d} node={node} label="Lesson" />}><BlockView block={lab} ctx={ctxFor(d, node)} /></Shell>;
}

export async function Sandbox({ userId }: P) {
  const d = await ready(userId);
  const node = d?.next;
  const block = firstBlock(node, "tinkerer", "sandbox");
  if (!d || !node || !block) return <Empty title="Sandbox">No sandbox in your next lesson.</Empty>;
  return <Shell title={`Sandbox · ${node.title}`} action={<LessonLink d={d} node={node} label="Lesson" />}><BlockView block={block} ctx={ctxFor(d, node)} /></Shell>;
}

export async function Puzzles({ userId }: P) {
  const d = await ready(userId);
  const challenges = d?.next?.renditions.puzzler.filter((b) => b.type === "challenge") ?? [];
  const gold = d ? [...d.state.values()].filter((p) => p.state === "gold").length : 0;
  return (
    <Shell title="Puzzles" action={<span className="text-sm text-[var(--el-ink-3)]">Your best: {gold} gold</span>}>
      <div className="space-y-4">
        {d && d.next && challenges.map((b, i) => <BlockView key={i} block={b} ctx={ctxFor(d, d.next!)} />)}
        <div className="flex flex-wrap gap-4">
          <Link href="/ide" className="el-link">WIT IDE problems <span className="el-arrow" aria-hidden>→</span></Link>
          <Link href="/phoenix-ascent" className="el-link">Phoenix Ascent <span className="el-arrow" aria-hidden>→</span></Link>
        </div>
      </div>
    </Shell>
  );
}

export async function Cohort({ userId }: P) {
  const d = await ready(userId);
  if (!d) return <Empty title="Cohort">No course yet.</Empty>;
  const GOAL = 50; // ponytail: fixed weekly group goal; make it per course when cohorts exist.
  const since = weekAgo();
  const [[week], others] = await Promise.all([
    db.select({ n: countDistinct(elProgress.nodeId) }).from(elProgress).where(and(eq(elProgress.versionId, d.course.versionId), gte(elProgress.completedAt, since), isNotNull(elProgress.completedAt))),
    d.next
      ? db.selectDistinct({ userId: elProgress.userId, cls: elProfiles.class, show: elProfiles.showClass }).from(elProgress)
        .leftJoin(elProfiles, eq(elProfiles.userId, elProgress.userId))
        .where(and(eq(elProgress.versionId, d.course.versionId), eq(elProgress.nodeId, d.next.id), eq(elProgress.state, "open"), ne(elProgress.userId, userId)))
      : Promise.resolve([]),
  ]);
  // Only classes their owners chose to show; never names.
  const shown = others.flatMap((o) => (o.show && o.cls ? [o.cls] : []));
  const doneWeek = week?.n ?? 0;
  const teach = firstBlock(d.next, "collaborator", "discussion");
  return (
    <Shell title="Cohort">
      <div className="space-y-4">
        <div>
          <div className="mb-1 flex justify-between text-sm"><span>Group goal this week</span><span className="text-[var(--el-ink-3)]">{doneWeek} of {GOAL} lessons</span></div>
          <div className="el-progress"><span style={{ transform: `scaleX(${Math.min(1, doneWeek / GOAL)})` }} /></div>
        </div>
        {d.next && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--el-ink-2)]">
            <span>{others.length} other {others.length === 1 ? "learner is" : "learners are"} on {d.next.title}</span>
            {shown.slice(0, 12).map((c, i) => <span key={i} title={CLASSES[c].name}><ClassGlyph cls={c} className="h-5 w-5" /></span>)}
          </div>
        )}
        {teach && <div><p className="el-caption mb-1">Teach it back</p><p className="text-sm text-[var(--el-ink-2)]">{teach.teachBack}</p></div>}
        {d.next && <CopyLink path={href(d.course.slug, d.next.id)} label="Pair up: copy the lesson link" />}
      </div>
    </Shell>
  );
}

export async function Streak({ userId }: P) {
  const [s, days] = await Promise.all([streakToday(userId), activeDays(userId)]);
  const week = lastSevenDays();
  return (
    <Shell title="Streak">
      <p><span className="el-h2">{s.current}</span> <span className="text-xs text-[var(--el-ink-3)]">{s.current === 1 ? "day" : "days"}</span></p>
      <p className="text-xs text-[var(--el-ink-3)]">Best {s.longest} · {s.freezes} {s.freezes === 1 ? "freeze" : "freezes"}</p>
      {s.freezesSpent > 0 && <p className="text-xs text-[var(--el-ink-2)]">A freeze kept your streak</p>}
      {s.ashesAt && <p className="text-xs text-[var(--el-pink)]">{s.ashesValue} in the ashes. One review rekindles it.</p>}
      <div className="mt-2 flex gap-1" aria-label={`Active on ${days.size} of the last 7 days`}>
        {week.map((day) => <span key={day} className={`h-2 w-2 rounded-full ${days.has(day) ? "bg-[var(--el-pink)]" : "bg-[var(--el-hairline)]"}`} />)}
      </div>
    </Shell>
  );
}

export async function PhoenixCard({ userId }: P) {
  const [s, d] = await Promise.all([streakToday(userId), dashboard(userId)]);
  const m = mood({ streak: s, today: sgToday(), tone: d.profile?.tone ?? "gentle", freezeSpent: s.freezesSpent > 0 });
  return (
    <Shell title="Phoenix">
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
        <Phoenix mood={m} size="chip" />
        <p className="text-xs text-[var(--el-ink-2)]">{MOOD_WORD[m]}</p>
      </div>
    </Shell>
  );
}

export async function Review({ userId }: P) {
  const d = await ready(userId);
  if (!d) return <Empty title="Review">Nothing to review yet.</Empty>;
  const due = await dueCount(userId, d.course.versionId);
  return (
    <Shell title="Review">
      <div className="flex h-full items-end justify-between gap-3">
        <p><span className="el-h2">{due}</span> <span className="text-sm text-[var(--el-ink-3)]">due today</span></p>
        {due > 0 && <Link href="/elevate/review" className="el-btn el-btn-sm">Start</Link>}
      </div>
    </Shell>
  );
}

export async function Notes({ userId }: P) {
  const all = await listNotes(userId);
  const qs = questions(all);
  const d = await ready(userId);
  const lessonHref = (slug: string | null, nodeId: string | null) => (slug && nodeId ? href(slug, nodeId) : null);
  return (
    <Shell title="Notes" action={<Link href="/elevate/notes" className="el-link text-sm">All notes</Link>}>
      <div className="space-y-4 overflow-auto">
        {qs.length > 0 && (
          <div>
            <p className="el-caption mb-2">Questions for later</p>
            <ul className="space-y-1 text-sm">
              {qs.slice(0, 6).map((q, i) => {
                const to = lessonHref(q.slug, q.nodeId) ?? `/elevate/notes?id=${q.noteId}`;
                return <li key={i}><Link href={to} className="text-[var(--el-ink-2)] hover:text-[var(--el-ink)]">{q.text}</Link></li>;
              })}
            </ul>
          </div>
        )}
        {all.length ? (
          <ul className="space-y-1 text-sm">
            {all.slice(0, 4).map((n) => (
              <li key={n.id}><Link href={lessonHref(n.slug, n.nodeId) ?? `/elevate/notes?id=${n.id}`} className="text-[var(--el-ink)] hover:text-[var(--el-pink)]">{n.title || "Untitled"}</Link></li>
            ))}
          </ul>
        ) : d?.next ? (
          <div className="space-y-3">
            <p className="text-sm text-[var(--el-ink-2)]">{d.next.sayItBack}</p>
            <Link href={`${href(d.course.slug, d.next.id)}#say`} className="el-link">Write it down <span className="el-arrow" aria-hidden>→</span></Link>
          </div>
        ) : <p className="text-sm text-[var(--el-ink-3)]">No notes yet.</p>}
      </div>
    </Shell>
  );
}

export async function Ask({ userId }: P) {
  const d = await ready(userId);
  if (!d?.next) return <Empty title="Ask">Nothing to ask about yet.</Empty>;
  return (
    <Shell title="Ask">
      <div className="space-y-3">
        <ul className="flex flex-wrap gap-2">{PILLS.slice(0, 3).map((p) => <li key={p.id} className="el-pill pointer-events-none">{p.label}</li>)}</ul>
        <LessonLink d={d} node={d.next} label={`Ask about ${d.next.title}`} />
      </div>
    </Shell>
  );
}

export async function Project({ userId }: P) {
  const d = await ready(userId);
  if (!d) return <Empty title="Project">No course yet.</Empty>;
  const { capstone } = d.course.pack;
  // ponytail: milestones are not tracked yet, so the next action is the first one.
  return (
    <Shell title="Project">
      <p className="el-card-title">{capstone.title}</p>
      <p className="mb-3 text-sm text-[var(--el-ink-2)]">{capstone.brief}</p>
      <ol className="space-y-1 text-sm">
        {capstone.milestones.map((m, i) => (
          <li key={m.id} className={i === 0 ? "text-[var(--el-ink)]" : "text-[var(--el-ink-3)]"}>{i + 1}. {m.title}{i === 0 && <span className="text-[var(--el-pink)]"> · next</span>}</li>
        ))}
      </ol>
    </Shell>
  );
}

export async function Emblem({ userId }: P) {
  const d = await dashboard(userId);
  const cls = d.profile?.class;
  if (!cls) return <Empty title="Emblem">Not sorted yet.</Empty>;
  const second = d.profile?.secondClass;
  return (
    <Shell title="Emblem">
      <div className="flex h-full items-center gap-3">
        <ClassGlyph cls={cls} className="h-12 w-12 shrink-0" />
        <div className="min-w-0 text-sm">
          <p className="truncate text-[var(--el-ink)]">{CLASSES[cls].name}</p>
          {second && <p className="truncate text-[var(--el-ink-3)]">+ {CLASSES[second].name}</p>}
        </div>
      </div>
    </Shell>
  );
}
