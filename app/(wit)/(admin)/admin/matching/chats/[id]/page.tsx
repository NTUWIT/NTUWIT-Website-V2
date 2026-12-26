import { notFound } from "next/navigation";

import { BlockControl } from "@/components/admin/matching/Controls";
import { Transcript } from "@/components/admin/matching/Transcript";
import { Panel } from "@/components/ide/primitives";
import { requireAdmin } from "@/lib/auth";
import { isChatOn, isDatabaseSet } from "@/lib/match";
import { getChat, record, standing } from "@/lib/match-reports";

export const dynamic = "force-dynamic";

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isDatabaseSet() || !isChatOn()) return null;
  const { id } = await params;
  if (!/^[0-9a-f]{40}$/.test(id)) notFound();
  const admin = await requireAdmin();
  const chat = await getChat(id);
  if (!chat) notFound();
  // Recorded before anything is shown.
  await record(admin, `Read chat: ${chat.people.map((p) => p.name).join(" and ")}`, id);
  const standings = await standing(chat.people.map((p) => p.id));

  return (
    <div className="flex flex-col gap-4">
      <Panel>
        <ul className="divide-y divide-ide-hairline">
          {chat.people.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
              <span className="font-medium">{p.name}</span>
              <BlockControl userId={p.id} banned={standings.get(p.id)?.banned ?? null} />
            </li>
          ))}
        </ul>
      </Panel>
      <Panel>
        <Transcript messages={chat.messages} people={new Map(chat.people.map((p) => [p.id, p.name]))} />
      </Panel>
    </div>
  );
}
