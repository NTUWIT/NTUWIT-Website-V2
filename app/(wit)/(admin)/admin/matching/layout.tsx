import { Tabs } from "@/components/admin/matching/Tabs";
import { Panel } from "@/components/ide/primitives";
import { isDatabaseSet } from "@/lib/match";

export const metadata = { title: "Matching | Console" };

/** Beyond Binary participant matching: reports, accounts and conversations. The admin layout above checks the role. */
export default function MatchingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <h1 className="font-ide-display text-3xl font-semibold tracking-tight sm:text-4xl">Matching</h1>
      <Tabs />
      <div className="mt-6">
        {isDatabaseSet() ? (
          children
        ) : (
          <Panel className="p-6 text-sm text-ide-ink-2">
            Set <code className="font-mono text-ide-ink">MATCH_DATABASE_URL</code> to use this page.
          </Panel>
        )}
      </div>
    </div>
  );
}
