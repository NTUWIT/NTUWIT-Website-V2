import type { Metadata } from "next";

import { ReturnFromGoogle } from "@/components/beyond-binary/match/ReturnFromGoogle";
import { TEAMMATE_URL } from "@/lib/beyond-binary/data";

export const metadata: Metadata = { title: "Signing in | Beyond Binary 2027", robots: { index: false, follow: false } };

/** Where Google sends people back to. */
export default async function CallbackPage({ searchParams }: { searchParams: Promise<{ back?: string | string[] }> }) {
  const { back } = await searchParams;
  // Only ever back to matching, so a crafted link cannot send anybody elsewhere.
  const safe = typeof back === "string" && (back === TEAMMATE_URL || back.startsWith(`${TEAMMATE_URL}?person=`)) ? back : TEAMMATE_URL;
  return <ReturnFromGoogle back={safe} />;
}
