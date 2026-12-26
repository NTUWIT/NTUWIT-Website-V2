import { adminOnly } from "@/lib/auth";
import Link from "next/link";

import { BlockControl } from "@/components/admin/matching/Controls";
import { Pager } from "@/components/admin/matching/Pager";
import { Mark, Panel } from "@/components/ide/primitives";
import { isDatabaseSet } from "@/lib/match";
import { listMembers, pageNumber } from "@/lib/match-reports";
import { describeParticipants } from "@/lib/users";

export const dynamic = "force-dynamic";

const SIZE = 40;

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await adminOnly();
  if (!isDatabaseSet()) return null;
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.replaceAll("\0", "").trim().slice(0, 80) : "";
  const page = pageNumber(params.page, 10000);
  const { members, total } = await listMembers(q, page, SIZE);
  const accounts = await describeParticipants(members.map((m) => m.userId));

  return (
    <>
      <form role="search" className="mb-4">
        <input name="q" type="search" defaultValue={q} aria-label="Search accounts" placeholder="Search by name" className="w-full rounded-control bg-ide-panel px-4 py-3 text-sm shadow-ide-panel outline-none placeholder:text-ide-ink-3 focus-visible:outline-2 focus-visible:outline-ide-accent sm:max-w-sm" />
      </form>
      <Panel>
        {members.length === 0 && <p className="px-5 py-12 text-center text-sm text-ide-ink-3">Nobody found.</p>}
        <ul className="divide-y divide-ide-hairline">
          {members.map((m) => (
            <li key={m.userId} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-sm">
              <div className="min-w-0 flex-1 basis-60">
                <p className="truncate font-medium">{m.name}</p>
                <p className="truncate text-ide-ink-3">{accounts.get(m.userId)?.account || m.tagline}</p>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                {m.reports > 0 && <span className="whitespace-nowrap"><Mark tone="warn">{m.reports} {m.reports === 1 ? "report" : "reports"}</Mark></span>}
                {m.banned ? <Mark tone="fail">Blocked</Mark> : m.gone ? <Mark tone="quiet">Deleted</Mark> : m.staff ? <Mark tone="info">Organiser</Mark> : <Mark tone={m.listed ? "pass" : "quiet"}>{m.listed ? "Visible" : "Hidden"}</Mark>}
                <Link href={`/admin/matching/chats?member=${encodeURIComponent(m.userId)}`} className="rounded-control px-3 py-2 text-ide-ink-3 transition hover:bg-ide-panel-2 hover:text-ide-ink">Chats</Link>
                <BlockControl userId={m.userId} banned={m.banned} />
              </div>
            </li>
          ))}
        </ul>
      </Panel>
      <Pager path="/admin/matching/people" params={{ q }} page={page} more={(page + 1) * SIZE < total} />
    </>
  );
}
