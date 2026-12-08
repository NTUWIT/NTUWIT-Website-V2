import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { redirect } from "next/navigation";

import { renderCards } from "@/components/elevate/cards";
import { Bento } from "@/components/elevate/dashboard/Bento";
import { Offer } from "@/components/elevate/dashboard/Offer";
import { elevateGate } from "@/components/elevate/gate";
import { DotGrid } from "@/components/elevate/grid/DotGrid";
import { ClassGlyph } from "@/components/elevate/ui/ClassGlyph";
import { TopBar } from "@/components/elevate/ui/TopBar";
import { CARD_IDS, COLS, fitPreset, type Breakpoint } from "@/lib/elevate/cards";
import { CLASSES, preset } from "@/lib/elevate/classes";
import { dashboard, savedLayouts } from "@/lib/elevate/dashboard";
import { offerFor } from "@/lib/elevate/offer";
import { getProfile } from "@/lib/elevate/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Home" };

export default async function Home() {
  const denied = await elevateGate("/elevate/home");
  if (denied) return denied;
  const userId = (await auth()).userId!;
  const profile = await getProfile(userId);
  if (!profile?.class) redirect("/elevate/sorting");

  const cls = profile.class;
  const base = preset(cls, profile.secondClass ?? cls, { company: profile.modifiers?.company ?? "bonfire" });
  const bps = Object.keys(COLS) as Breakpoint[];
  const presets = Object.fromEntries(bps.map((b) => [b, fitPreset(base, b)])) as Record<Breakpoint, ReturnType<typeof fitPreset>>;
  const saved = await savedLayouts(userId, cls);
  const initial = Object.fromEntries(bps.map((b) => [b, saved[b] ?? presets[b]])) as typeof presets;
  const d = await dashboard(userId);
  const suggested = d.course ? offerFor(profile, [...d.state.values()].map((p) => p.renditionsDone)) : null;

  return (
    <>
      <DotGrid mode="dashboard" />
      <div className="relative z-10">
        <TopBar
          links={[{ href: "/elevate/home", label: "Home" }]}
          right={(
            <Link href="/elevate/settings" className="flex items-center gap-2 text-sm text-[var(--el-ink-2)] hover:text-[var(--el-ink)]">
              <ClassGlyph cls={cls} className="h-6 w-6" />
              {CLASSES[cls].name}
            </Link>
          )}
        />
        <main className="el-frame py-8">
          <h1 className="sr-only">Your dashboard</h1>
          {suggested && <div className="mb-6"><Offer current={cls} suggested={suggested} /></div>}
          <Bento cls={cls} initial={initial} presets={presets} cards={renderCards(userId, CARD_IDS)} />
        </main>
      </div>
    </>
  );
}
