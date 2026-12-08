import type { Metadata } from "next";

import { ComingSoon } from "@/components/beyond-binary/match/ComingSoon";

export const metadata: Metadata = { title: "Ideathon | Beyond Binary", robots: { index: false, follow: false } };

export default function IdeathonPage() {
  return <ComingSoon lines={["We're hard at work", "on the Ideathon page.", "Arriving soon."]} />;
}
