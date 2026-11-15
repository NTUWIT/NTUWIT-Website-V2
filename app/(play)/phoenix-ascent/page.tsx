import type { Metadata } from "next";

import { Game } from "@/components/phoenix-ascent/Game";

export const metadata: Metadata = {
  title: "Phoenix Ascent",
  description: "A daily CS word game from NTU WIT: seven prompts, and the nicher your valid answer, the higher you rise.",
  alternates: { canonical: "/phoenix-ascent" },
};

// No puzzle data here: prompts and answers arrive from the API, one round at a time.
export default function PhoenixAscentPage() {
  return <Game />;
}
