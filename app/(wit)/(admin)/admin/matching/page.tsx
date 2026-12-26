import { adminOnly } from "@/lib/auth";
import Link from "next/link";

import { AlertButton } from "@/components/admin/matching/Controls";
import { When } from "@/components/admin/matching/When";
import { Mark, Panel } from "@/components/ide/primitives";
import { REPORT_REASONS } from "@/lib/beyond-binary/match/schema";
import { isDatabaseSet } from "@/lib/match";
import { listReports, type Report } from "@/lib/match-reports";

export const dynamic = "force-dynamic";

/** Singapore's Online Safety Commission steps in when a platform has not answered within a day. */
const DAY = 24 * 60 * 60_000;
const isLate = (at: string) => Date.now() - Date.parse(at) > DAY;

export default async function ReportsPage() {
  await adminOnly();
  if (!isDatabaseSet()) return null;
  const reports = await listReports();
  return (
    <div className="flex flex-col gap-4">
      <AlertButton />
      {reports.length ? <List reports={reports} /> : <Panel className="px-5 py-12 text-center text-sm text-ide-ink-3">No reports.</Panel>}
    </div>
  );
}

function List({ reports }: { reports: Report[] }) {
  return (
    <Panel>
      <ul className="divide-y divide-ide-hairline">
        {reports.map((r) => (
          <li key={r.id}>
            <Link href={`/admin/matching/${r.id}`} className="grid grid-cols-[1fr_auto] items-center gap-4 px-5 py-4 text-sm transition hover:bg-ide-panel-2">
              <span className="min-w-0">
                <span className="block truncate font-medium text-ide-ink">
                  {r.targetName} <span className="font-normal text-ide-ink-3">reported by {r.reporterName}</span>
                </span>
                <span className="mt-1 block truncate text-ide-ink-3">
                  {REPORT_REASONS[r.reason]}, {r.count} {r.count === 1 ? "message" : "messages"}, <When at={r.createdAt} />
                </span>
              </span>
              {r.closedAt ? <Mark tone="pass">Closed</Mark> : isLate(r.createdAt) ? <Mark tone="fail">Over 24 hours</Mark> : <Mark tone="warn">Open</Mark>}
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
