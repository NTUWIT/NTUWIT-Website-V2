import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { notFound, redirect } from "next/navigation";

import { AccountMenu } from "@/components/ide/AccountMenu";
import { isAdmin } from "@/lib/auth";
import { isDatabaseSet, setStaff } from "@/lib/match";
import { openReports } from "@/lib/match-reports";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Console",
  robots: { index: false, follow: false },
};

/**
 * Everything under /admin. A non-admin gets a 404 rather than a "forbidden"
 * page: there is no reason to confirm the route exists to someone who cannot
 * use it. The server actions re-check the role themselves, because this guard
 * does not cover them. Signed-out visitors go to the account form instead:
 * participants never see a sign-in link, so this is the organisers' way in.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in?next=/admin");
  if (!(await isAdmin())) notFound();

  // The matching database is separate and may be missing or asleep; the console must not depend on it.
  // Also takes this account out of participant matching.
  if (isDatabaseSet()) await setStaff(userId, true).catch(() => {});
  const waiting = isDatabaseSet() ? await openReports().catch(() => 0) : 0;

  return (
    <div className="ide-surface flex min-h-screen flex-col">
      <header className="flex h-13 shrink-0 items-center justify-between gap-2 px-3 sm:gap-4 sm:px-4">
        <Link href="/admin" className="flex items-center gap-2.5 px-1 py-1">
          <span aria-hidden className="h-2 w-2 rounded-full bg-ide-accent" />
          <span className="text-[0.95rem] font-semibold tracking-tight">Console</span>
        </Link>
        <nav className="flex items-center gap-3 text-sm text-ide-ink-3">
          <Link href="/admin/results" className="rounded-control px-2.5 py-2 transition hover:bg-ide-panel-2 hover:text-ide-ink">
            Results
          </Link>
          <Link href="/admin/matching" className="flex items-center gap-1.5 rounded-control px-2.5 py-2 transition hover:bg-ide-panel-2 hover:text-ide-ink">
            Matching
            {waiting > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-ide-fail px-1.5 text-xs font-semibold tabular-nums text-ide-panel">
                {waiting}
                <span className="sr-only"> open reports</span>
              </span>
            )}
          </Link>
          <Link href="/ide" className="max-sm:hidden whitespace-nowrap rounded-control px-2.5 py-2 transition hover:bg-ide-panel-2 hover:text-ide-ink">
            WIT IDE
          </Link>
          <Link href="/" className="max-sm:hidden whitespace-nowrap rounded-control px-2.5 py-2 transition hover:bg-ide-panel-2 hover:text-ide-ink">
            Main site
          </Link>
          <AccountMenu />
        </nav>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}
