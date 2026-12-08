import type { ClassId } from "@/lib/elevate/classes";

/** Each class's crystal as a flat shape, so class never relies on colour alone. */
export function ClassGlyph({ cls, className = "h-12 w-12" }: { cls: ClassId; className?: string }) {
  const petal = (n: number, len: number, wid: number, jitter = 0) =>
    Array.from({ length: n }, (_, i) => {
      const l = len * (1 - jitter * ((i * 7) % 5) / 5);
      return <polygon key={i} points={`0,0 ${-wid},${-l * 0.45} 0,${-l} ${wid},${-l * 0.45}`} transform={`rotate(${(i / n) * 360 + jitter * ((i * 13) % 7) * 4})`} />;
    });
  const shapes: Record<ClassId, React.ReactNode> = {
    visualiser: petal(21, 44, 3),
    watcher: [14, 26, 38].map((r) => <circle key={r} r={r} fill="none" />),
    scribe: petal(3, 50, 5),
    builder: <>{petal(8, 42, 9)}{petal(8, 26, 7)}</>,
    tinkerer: petal(7, 46, 7, 0.5),
    puzzler: petal(4, 40, 16),
    collaborator: Array.from({ length: 7 }, (_, i) => (
      <g key={i} transform={`rotate(${(i / 7) * 360}) translate(0,-30)`}>{petal(5, 13, 3)}</g>
    )),
  };
  return (
    <svg viewBox="-55 -55 110 110" className={className} aria-hidden fill="rgba(255,255,255,0.05)" stroke="var(--el-pink)" strokeWidth="1.2">
      {shapes[cls]}
    </svg>
  );
}
