import Link from "next/link";

import { Pager } from "@/components/admin/matching/Pager";
import { When } from "@/components/admin/matching/When";
import { Panel } from "@/components/ide/primitives";
import { requireAdmin } from "@/lib/auth";
import { isChatOn, isDatabaseSet } from "@/lib/match";
import { listChats, record } from "@/lib/match-reports";

export const dynamic = "force-dynamic";

const SIZE = 25;

export default async function ChatsPage({ searchParams }: { searchParams: Promise<{ member?: string; page?: string }> }) {
  if (!isDatabaseSet()) return null;
  if (!isChatOn()) return <Panel className="p-6 text-sm text-ide-ink-2">Add the Stream keys to use this page.</Panel>;
  const params = await searchParams;
  const member = typeof params.member === "string" ? params.member.slice(0, 64) : "";
  const page = Math.max(0, Number(params.page) || 0);
  const admin = await requireAdmin();
  const chats = await listChats(page, member || undefined, SIZE);
  await record(admin, "Listed chats", member || "everyone");

  return (
    <>
      <p className="mb-4 text-sm text-ide-ink-3">Opening a chat is recorded in the access log.</p>
      <Panel>
        {chats.length === 0 && <p className="px-5 py-12 text-center text-sm text-ide-ink-3">No chats.</p>}
        <ul className="divide-y divide-ide-hairline">
          {chats.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/matching/chats/${c.id}`} prefetch={false} className="flex items-center justify-between gap-4 px-5 py-4 text-sm transition hover:bg-ide-panel-2">
                <span className="truncate font-medium">{c.people.map((p) => p.name).join(" and ")}</span>
                <span className="shrink-0 text-ide-ink-3"><When at={c.lastAt} /></span>
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
      <Pager path="/admin/matching/chats" params={{ member }} page={page} more={chats.length === SIZE} />
    </>
  );
}
