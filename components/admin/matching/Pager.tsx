import Link from "next/link";

export function Pager({ path, params, page, more }: { path: string; params: Record<string, string>; page: number; more: boolean }) {
  if (!page && !more) return null;
  const to = (n: number) => `${path}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(params).filter(([, v]) => v)), page: String(n) })}`;
  const style = "rounded-control bg-ide-panel-3 px-4 py-2.5 text-sm font-medium transition hover:bg-ide-hairline";
  return (
    <nav aria-label="Pages" className="mt-4 flex gap-2">
      {page > 0 && <Link href={to(page - 1)} className={style}>Previous</Link>}
      {more && <Link href={to(page + 1)} className={style}>Next</Link>}
    </nav>
  );
}
