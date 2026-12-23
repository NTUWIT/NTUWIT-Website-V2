import type { Metadata } from "next";

import { Timeline } from "@/components/beyond-binary/pages/Timeline";
import { SubpageShell } from "@/components/beyond-binary/pages/SubpageShell";
import { subpageMetadata } from "@/lib/beyond-binary/seo";

export const metadata: Metadata = subpageMetadata("timeline");

export default function TimelinePage() {
  return (
    <SubpageShell page="timeline">
      <Timeline />
    </SubpageShell>
  );
}
