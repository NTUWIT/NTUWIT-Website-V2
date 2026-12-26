import { adminOnly } from "@/lib/auth";
import { When } from "@/components/admin/matching/When";
import { Panel } from "@/components/ide/primitives";
import { isDatabaseSet } from "@/lib/match";
import { listAudit, namesOf } from "@/lib/match-reports";
import { describeParticipants } from "@/lib/users";

export const dynamic = "force-dynamic";

export default async function LogPage() {
  await adminOnly();
  if (!isDatabaseSet()) return null;
  const log = await listAudit();
  const [admins, names] = await Promise.all([describeParticipants(log.map((l) => l.by)), namesOf(log.map((l) => l.subject))]);
  if (!log.length) return <Panel className="px-5 py-12 text-center text-sm text-ide-ink-3">Nothing yet.</Panel>;
  return (
    <Panel>
      <ul className="divide-y divide-ide-hairline">
        {log.map((l, i) => (
          <li key={i} className="grid grid-cols-[1fr_auto] gap-4 px-5 py-3 text-sm">
            <span className="min-w-0 break-words">
              <span className="font-medium">{admins.get(l.by)?.name ?? l.by}</span>{" "}
              <span className="text-ide-ink-2">{l.action}</span>{" "}
              {!l.action.startsWith("Read chat") && <span className="text-ide-ink-3">{names.get(l.subject) ?? l.subject}</span>}
            </span>
            <span className="text-ide-ink-3"><When at={l.at} /></span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
