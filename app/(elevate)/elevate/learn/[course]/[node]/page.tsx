import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AskProvider } from "@/components/elevate/ask/Pills";
import { elevateGate } from "@/components/elevate/gate";
import { LazyNotepad } from "@/components/elevate/notes/LazyNotepad";
import { Player } from "@/components/elevate/player/Player";
import { SetupLab } from "@/components/elevate/player/SetupLab";
import { Arrow, TopBar } from "@/components/elevate/ui/TopBar";
import { getProfile } from "@/lib/elevate/db";
import { enrolment, publicNode, unlocked } from "@/lib/elevate/loader";
import { CLASS_IDS, CLASSES } from "@/lib/elevate/classes";
import { setupStepIds } from "@/lib/elevate/pack-schema";
import { allProgress, openNode } from "@/lib/elevate/progress";
import { codeStarter } from "@/lib/elevate/code-item";

export const dynamic = "force-dynamic";

export default async function LearnPage({ params, searchParams }: PageProps<"/elevate/learn/[course]/[node]">) {
  const { course, node: nodeId } = await params;
  const path = `/elevate/learn/${course}/${nodeId}`;
  const denied = await elevateGate(path);
  if (denied) return denied;

  const userId = (await auth()).userId!;
  const profile = await getProfile(userId);
  if (!profile?.class) redirect("/elevate/sorting");
  const enrolled = await enrolment(userId, course);
  if (!enrolled) notFound();
  const { pack, versionId } = enrolled;

  const progress = await allProgress(userId, versionId);
  const setupTicks = progress.find((p) => p.nodeId === "setup")?.labSteps ?? [];
  const bar = <TopBar links={[{ href: "/elevate/home", label: "Home" }]} right={<span className="el-nav text-[var(--el-ink-3)]">{pack.title}</span>} />;

  if (nodeId === "setup") {
    if (!pack.setup) notFound();
    const back = (await searchParams).back;
    const backHref = typeof back === "string" && pack.nodes.some((n) => n.id === back) ? `/elevate/learn/${course}/${back}` : undefined;
    return (
      <>
        {bar}
        <main className="el-frame py-10"><SetupLab setup={pack.setup} slug={course} ticked={setupTicks} back={backHref} /></main>
      </>
    );
  }

  const node = pack.nodes.find((n) => n.id === nodeId);
  if (!node) notFound();
  const done = new Set(progress.filter((p) => p.state !== "open").map((p) => p.nodeId));

  if (!unlocked(node, done)) {
    const first = pack.nodes.find((n) => node.prerequisites.includes(n.id) && !done.has(n.id))!;
    return (
      <>
        {bar}
        <main className="el-frame flex flex-col items-start gap-5 py-24">
          <h1 className="el-h2">{node.title}</h1>
          <p className="el-body">Finish {first.title} first.</p>
          <Link href={`/elevate/learn/${course}/${first.id}`} className="el-btn">Go to {first.title} <Arrow /></Link>
        </main>
      </>
    );
  }

  const row = progress.find((p) => p.nodeId === node.id) ?? (await openNode({ userId, versionId, nodeId: node.id }));
  const hasLab = CLASS_IDS.some((c) => node.renditions[c].some((b) => b.type === "lab"));
  const setupDone = pack.setup ? setupStepIds(pack.setup).every((id) => setupTicks.includes(id)) : true;

  const pub = publicNode(node);
  const check = await Promise.all(pub.check.map(async (i) => (i.type === "code" ? { ...i, starter: await codeStarter(i.problem) } : i)));

  const sequence = pack.units.flatMap((u) => u.nodeIds);
  const nextId = sequence[sequence.indexOf(node.id) + 1];
  const nextNode = nextId ? pack.nodes.find((n) => n.id === nextId) : undefined;

  return (
    <>
      {bar}
      <AskProvider value={{ course: pack.title, node: node.title, learner: { className: CLASSES[profile.class!].name, when: CLASSES[profile.class!].when }, hooks: node.promptHooks }}>
      <Player
        slug={course}
        node={{ ...pub, check }}
        primary={profile.class!}
        resources={pack.resources}
        progress={{ state: row.state, labSteps: row.labSteps, videoMax: row.videoMax, renditionsDone: row.renditionsDone }}
        setupHref={hasLab && !setupDone ? `/elevate/learn/${course}/setup?back=${node.id}` : undefined}
        next={nextNode ? { href: `/elevate/learn/${course}/${nextNode.id}`, title: nextNode.title } : undefined}
        notes={<LazyNotepad slug={course} nodeId={node.id} lesson={{ title: node.title, href: path }} />}
      />
      </AskProvider>
    </>
  );
}
