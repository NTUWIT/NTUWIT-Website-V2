/**
 * The still crystal for the 2D ceremony: reduced motion, no WebGL, phones, or
 * frames too slow. The quiz around it is the same component as in 3D.
 */
export function Fallback2D({ open }: { open: number }) {
  const petals = 8;
  return (
    <svg viewBox="-60 -60 120 120" className="mx-auto h-40 w-40" aria-hidden>
      {Array.from({ length: petals }, (_, i) => {
        const a = (i / petals) * 360;
        const spread = 10 + open * 26;
        return (
          <polygon
            key={i}
            points={`0,0 ${-spread * 0.35},-${18 + open * 10} 0,-${44 + open * 8} ${spread * 0.35},-${18 + open * 10}`}
            transform={`rotate(${a})`}
            fill="rgba(255,255,255,0.04)"
            stroke={i % 2 ? "var(--el-pink)" : "rgba(255,255,255,0.5)"}
            strokeWidth="0.8"
          />
        );
      })}
      <circle r="5" fill="var(--el-pink)" />
    </svg>
  );
}
