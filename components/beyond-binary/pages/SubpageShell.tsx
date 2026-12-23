import { headers } from "next/headers";
import { SmoothScroll } from "@/components/beyond-binary/providers/SmoothScroll";
import { Footer } from "@/components/beyond-binary/sections/Footer";
import { Header } from "@/components/beyond-binary/sections/Header";
import { Modals } from "@/components/beyond-binary/sections/Modals";
import { subpageJsonLd, type Subpage } from "@/lib/beyond-binary/seo";
import { IntroSkip } from "./IntroSkip";

/** Header, footer, modals and smooth scroll around a Beyond Binary page that has no preloader. */
export async function SubpageShell({ page, children }: { page: Subpage; children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <>
      <script
        type="application/ld+json"
        nonce={nonce}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: subpageJsonLd(page) }}
      />
      <SmoothScroll />
      <IntroSkip />
      <Header />
      <main>{children}</main>
      <Footer />
      <Modals />
    </>
  );
}
