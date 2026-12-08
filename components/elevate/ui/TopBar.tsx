import Link from "next/link";

/** Transparent over black: wordmark, centred links, a grey link and a small white button. */
export function TopBar({
  links = [],
  right,
}: {
  links?: { href: string; label: string }[];
  right?: React.ReactNode;
}) {
  return (
    <header className="relative z-30 border-b border-[var(--el-hairline)]">
      <div className="el-frame flex h-16 items-center justify-between gap-6">
        <Link href="/elevate" className="text-[0.95rem] font-semibold tracking-tight text-[var(--el-ink)]">
          WIT Elevate
        </Link>
        <nav aria-label="Elevate" className="el-nav hidden items-center gap-7 md:flex">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="text-[var(--el-ink-3)] transition-colors hover:text-[var(--el-ink)]">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-4">{right}</div>
      </div>
    </header>
  );
}

export const Arrow = () => <span className="el-arrow" aria-hidden>→</span>;
