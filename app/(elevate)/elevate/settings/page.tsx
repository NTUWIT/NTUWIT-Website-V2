import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

import { elevateGate } from "@/components/elevate/gate";
import { Settings } from "@/components/elevate/settings/Settings";
import { TopBar } from "@/components/elevate/ui/TopBar";
import { getProfile } from "@/lib/elevate/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const denied = await elevateGate("/elevate/settings");
  if (denied) return denied;
  const p = await getProfile((await auth()).userId!);
  if (!p?.class) redirect("/elevate/sorting");
  return (
    <>
      <TopBar links={[{ href: "/elevate/home", label: "Home" }]} />
      <main className="el-frame max-w-3xl space-y-6 py-10">
        <h1 className="el-h2">Settings</h1>
        <Settings cls={p.class} previousClass={p.previousClass ?? null} emailOptIn={p.emailOptIn} restDays={p.restDays} showClass={p.showClass} />
      </main>
    </>
  );
}
