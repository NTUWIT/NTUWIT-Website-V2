import type { Line } from "@/lib/match-chat";
import { When } from "./When";

/** A conversation as it was written, with both people named on every line. */
export function Transcript({ messages, people, highlight }: { messages: Line[]; people: Map<string, string>; highlight?: string }) {
  if (!messages.length) return <p className="px-5 py-8 text-center text-sm text-ide-ink-3">No messages.</p>;
  return (
    <ol className="divide-y divide-ide-hairline">
      {messages.map((m, i) => (
        <li key={i} className="grid grid-cols-[9rem_1fr] gap-4 px-5 py-3 text-sm max-sm:grid-cols-1 max-sm:gap-1">
          <span>
            <span className={`block truncate font-medium ${m.from === highlight ? "text-ide-fail" : "text-ide-ink"}`}>{people.get(m.from) ?? "Deleted account"}</span>
            <span className="text-xs text-ide-ink-3"><When at={m.at} /></span>
          </span>
          <span className="whitespace-pre-wrap break-words leading-relaxed text-ide-ink">{m.text}</span>
        </li>
      ))}
    </ol>
  );
}
