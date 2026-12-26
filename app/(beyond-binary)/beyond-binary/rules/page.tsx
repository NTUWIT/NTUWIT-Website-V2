import type { Metadata } from "next";

import { Rules } from "@/components/beyond-binary/pages/Rules";
import { SubpageShell } from "@/components/beyond-binary/pages/SubpageShell";
import { subpageMetadata } from "@/lib/beyond-binary/seo";

export const metadata: Metadata = subpageMetadata("rules");

export default function RulesPage() {
  return (
    <SubpageShell page="rules">
      <Rules />
    </SubpageShell>
  );
}
