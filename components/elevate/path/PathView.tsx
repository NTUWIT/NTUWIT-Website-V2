import Link from "next/link";

type NodeState = "locked" | "open" | "done" | "gold";
type Unit = { id: string; title: string; nodes: { id: string; title: string; state: NodeState }[] };

const DOT: Record<NodeState, string> = {
  locked: "border-[var(--el-hairline)] bg-transparent",
  open: "border-[var(--el-ink)] bg-transparent",
  done: "border-[var(--el-ink)] bg-[var(--el-ink)]",
  gold: "border-[var(--el-pink)] bg-[var(--el-pink)]",
};
const WORD: Record<NodeState, string> = { locked: "locked", open: "open", done: "done", gold: "gold" };

/**
 * The course path. "map" winds through every unit; "steps" shows only the next
 * three. A review stop follows every fourth node. State is shown by word and
 * fill, never colour alone.
 */
export function PathView({ slug, units, nextId, mode }: { slug: string; units: Unit[]; nextId?: string; mode: "map" | "steps" }) {
  if (mode === "steps") {
    const all = units.flatMap((u) => u.nodes);
    const from = Math.max(0, all.findIndex((n) => n.id === nextId));
    return (
      <ol className="space-y-2">
        {all.slice(from, from + 3).map((n, i) => <Stop key={n.id} slug={slug} node={n} current={i === 0} />)}
      </ol>
    );
  }
  const position = new Map(units.flatMap((u) => u.nodes).map((n, k) => [n.id, k + 1]));
  return (
    <div className="space-y-6">
      {units.map((u) => (
        <div key={u.id}>
          <p className="el-caption mb-3">{u.title}</p>
          <ol className="space-y-2">
            {u.nodes.flatMap((n) => {
              const count = position.get(n.id)!;
              const offset = `${(Math.sin(count * 1.1) * 0.5 + 0.5) * 40}%`;
              const stop = <Stop key={n.id} slug={slug} node={n} current={n.id === nextId} offset={offset} />;
              return count % 4 === 0
                ? [stop, (
                  <li key={`${n.id}-review`} style={{ paddingLeft: offset }} className="flex items-center gap-3 text-sm">
                    <span className="h-3 w-3 rotate-45 border border-[var(--el-orchid)]" aria-hidden />
                    <Link href="/elevate/review" className="text-[var(--el-ink-2)] hover:text-[var(--el-ink)]">Review stop</Link>
                  </li>
                )]
                : [stop];
            })}
          </ol>
        </div>
      ))}
    </div>
  );
}

function Stop({ slug, node, current, offset }: { slug: string; node: Unit["nodes"][number]; current: boolean; offset?: string }) {
  const body = (
    <>
      <span className={`h-3.5 w-3.5 shrink-0 rounded-full border-2 ${DOT[node.state]} ${current ? "outline outline-2 outline-offset-2 outline-[var(--el-pink)]" : ""}`} aria-hidden />
      <span className={node.state === "locked" ? "text-[var(--el-ink-3)]" : "text-[var(--el-ink)]"}>{node.title}</span>
      <span className="sr-only">({WORD[node.state]}{current ? ", next" : ""})</span>
    </>
  );
  return (
    <li style={offset ? { paddingLeft: offset } : undefined} className="text-sm" aria-current={current ? "step" : undefined}>
      {node.state === "locked"
        ? <span className="flex items-center gap-3">{body}</span>
        : <Link href={`/elevate/learn/${slug}/${node.id}`} className="flex items-center gap-3 hover:underline">{body}</Link>}
    </li>
  );
}
