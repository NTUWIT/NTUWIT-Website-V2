import type { Metadata } from "next";

import { ComingSoon } from "@/components/beyond-binary/match/ComingSoon";

export const metadata: Metadata = { title: "Hackathon | Beyond Binary", robots: { index: false, follow: false } };

export default function HackathonPage() {
  return <ComingSoon lines={["We're hard at work", "on the Hackathon page.", "Arriving soon."]} />;
}
