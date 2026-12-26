import { BlockControl, AlertButton, CloseControl, ReceiptButton } from "@/components/admin/matching/Controls";
import { Transcript } from "@/components/admin/matching/Transcript";
import { When } from "@/components/admin/matching/When";
import { Mark, Panel } from "@/components/ide/primitives";
import { adminOnly } from "@/lib/auth";
import { tagOf } from "@/lib/beyond-binary/match/catalog";
import { REPORT_REASONS } from "@/lib/beyond-binary/match/schema";
import { isDatabaseSet } from "@/lib/match";
import { getReport, record, standing, type Receipt } from "@/lib/match-reports";
import { describeParticipants } from "@/lib/users";

export const dynamic = "force-dynamic";

const line = (label: string, value?: string | null) => (value ? `${label}: ${value}\n` : "");

function receiptText(r: Receipt, email: (id: string) => string) {
  const who = (id: string) => (id === r.targetId ? r.targetName : r.reporterName);
  return (
    `Beyond Binary matching, report ${r.id}\n` +
    line("Filed", r.createdAt) + line("Reason", REPORT_REASONS[r.reason]) +
    line("Reported", `${r.targetName} (${r.targetId}) ${email(r.targetId)}`) +
    line("Reported by", `${r.reporterName} (${r.reporterId}) ${email(r.reporterId)}`) +
    line("Their note", r.note) + line("Closed", r.closedAt) + line("Outcome", r.outcome) +
    `Fingerprint (SHA-256): ${r.digest}\n\nProfile when reported\n${JSON.stringify(r.profile, null, 2)}\n\nMessages (${r.messages.length})\n` +
    r.messages.map((m) => `[${m.at}] ${who(m.from)}: ${m.text}`).join("\n") + "\n"
  );
}

export default async function ReportPage({ params }: { params: Promise<{ report: string }> }) {
  const admin = await adminOnly();
  if (!isDatabaseSet()) return null;
  const { report: id } = await params;
  const r = await getReport(id);
  // Not a 404, which would look like the admin check had failed.
  if (!r) return <Panel className="px-5 py-12 text-center text-sm text-ide-ink-3">There is no report {id.slice(0, 20)} on this site.</Panel>;
  await record(admin, "Opened report", r.id);
  const [accounts, standings] = await Promise.all([describeParticipants([r.reporterId, r.targetId]), standing([r.targetId])]);
  const email = (x: string) => accounts.get(x)?.account ?? "";
  const s = standings.get(r.targetId);
  const target = s;
  const p = r.profile;

  return (
    <div className="flex flex-col gap-4">
      <Panel className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">{r.targetName}</h2>
            <p className="mt-1 text-sm text-ide-ink-3">{email(r.targetId) || "Account deleted"}</p>
          </div>
          {r.closedAt ? <Mark tone="pass">Closed</Mark> : <Mark tone="warn">Open</Mark>}
        </div>
        <dl className="mt-5 grid grid-cols-[8rem_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-ide-ink-3">Reason</dt><dd>{REPORT_REASONS[r.reason]}</dd>
          {r.note && <><dt className="text-ide-ink-3">Note</dt><dd className="whitespace-pre-wrap break-words">{r.note}</dd></>}
          <dt className="text-ide-ink-3">Reported by</dt><dd className="break-words">{r.reporterName} {email(r.reporterId) && <span className="text-ide-ink-3">{email(r.reporterId)}</span>}</dd>
          <dt className="text-ide-ink-3">Filed</dt><dd><When at={r.createdAt} /></dd>
          {r.outcome && <><dt className="text-ide-ink-3">Outcome</dt><dd>{r.outcome}</dd></>}
          <dt className="text-ide-ink-3">Telegram</dt><dd className={r.alert === "sent" ? undefined : "text-ide-fail"}>{r.alert === "sent" ? "Alert sent" : (r.alert ?? "Alert not sent")}</dd>
          {target?.banned && <><dt className="text-ide-ink-3">Account</dt><dd className="text-ide-fail">Blocked: {target.banned}</dd></>}
        </dl>
        <div className="mt-6 flex flex-wrap items-start gap-2">
          {!r.closedAt && <CloseControl reportId={r.id} />}
          {target && <BlockControl userId={r.targetId} banned={target.banned} />}
          {!r.closedAt && r.alert !== "sent" && <AlertButton reportId={r.id} />}
          <ReceiptButton name={`report-${r.id}`} text={receiptText(r, email)} />
        </div>
      </Panel>

      <Panel>
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <h2 className="text-sm font-semibold">Messages when reported</h2>
          {r.intact ? <Mark tone="pass">Unchanged</Mark> : <Mark tone="fail">Altered</Mark>}
        </div>
        <div className="border-t border-ide-hairline">
          <Transcript messages={r.messages} highlight={r.targetId} people={new Map([[r.targetId, r.targetName], [r.reporterId, r.reporterName]])} />
        </div>
      </Panel>

      <Panel className="p-5 text-sm">
        <h2 className="font-semibold">Profile when reported</h2>
        <dl className="mt-4 grid grid-cols-[8rem_1fr] gap-x-4 gap-y-2">
          {([
            ["One line", p.tagline],
            ["About", p.about],
            ["Working on", p.building],
            ["Skills", p.skills?.map((s) => tagOf("skill", s)).join(", ")],
            ["Links", p.links?.join("\n")],
          ] as const).map(([k, v]) => v && <div key={k} className="contents"><dt className="text-ide-ink-3">{k}</dt><dd className="whitespace-pre-wrap break-words">{v}</dd></div>)}
        </dl>
      </Panel>
    </div>
  );
}
