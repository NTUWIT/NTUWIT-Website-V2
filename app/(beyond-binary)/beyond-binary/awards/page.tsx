import type { Metadata } from "next";

import { Awards } from "@/components/beyond-binary/pages/Awards";
import { SubpageShell } from "@/components/beyond-binary/pages/SubpageShell";
import { subpageMetadata } from "@/lib/beyond-binary/seo";

export const metadata: Metadata = subpageMetadata("awards");

export default function AwardsPage() {
  return (
    <SubpageShell page="awards">
      <Awards />
    </SubpageShell>
  );
}
