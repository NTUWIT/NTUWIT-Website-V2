"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  ["/admin/matching", "Reports"],
  ["/admin/matching/people", "Accounts"],
  ["/admin/matching/chats", "Chats"],
  ["/admin/matching/log", "Access log"],
] as const;

export function Tabs() {
  const path = usePathname();
  const current = TABS.slice(1).find(([href]) => path.startsWith(href))?.[0] ?? TABS[0][0];
  return (
    <nav aria-label="Matching" className="mt-5 flex gap-1 overflow-x-auto">
      {TABS.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={href === current ? "page" : undefined}
          className={`whitespace-nowrap rounded-control px-3 py-2 text-sm transition ${href === current ? "bg-ide-panel-2 font-medium text-ide-ink" : "text-ide-ink-3 hover:bg-ide-panel-2 hover:text-ide-ink"}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
