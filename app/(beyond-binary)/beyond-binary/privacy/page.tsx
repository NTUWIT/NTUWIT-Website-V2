import type { Metadata } from "next";

import { Privacy } from "@/components/beyond-binary/pages/Privacy";
import { SubpageShell } from "@/components/beyond-binary/pages/SubpageShell";
import { subpageMetadata } from "@/lib/beyond-binary/seo";

export const metadata: Metadata = subpageMetadata("privacy");

export default function PrivacyPage() {
  return (
    <SubpageShell page="privacy">
      <Privacy />
    </SubpageShell>
  );
}
