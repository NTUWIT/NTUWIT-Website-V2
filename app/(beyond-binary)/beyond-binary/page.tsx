import type { Metadata } from "next";
import { headers } from "next/headers";
import { SmoothScroll } from "@/components/beyond-binary/providers/SmoothScroll";
import { Header } from "@/components/beyond-binary/sections/Header";
import { Hero } from "@/components/beyond-binary/sections/Hero";
import { Summary } from "@/components/beyond-binary/sections/Summary";
import { ShopNotification } from "@/components/beyond-binary/sections/ShopNotification";
import { Projects } from "@/components/beyond-binary/sections/Projects";
import { Services } from "@/components/beyond-binary/sections/Services";
import { Process } from "@/components/beyond-binary/sections/Process";
import { Testimonials } from "@/components/beyond-binary/sections/Testimonials";
import { TwoWays } from "@/components/beyond-binary/sections/TwoWays";
import { Partners } from "@/components/beyond-binary/sections/Partners";
import { Faq } from "@/components/beyond-binary/sections/Faq";
import { ContactCta } from "@/components/beyond-binary/sections/ContactCta";
import { Footer } from "@/components/beyond-binary/sections/Footer";
import { CookieBar } from "@/components/beyond-binary/sections/CookieBar";
import { Modals } from "@/components/beyond-binary/sections/Modals";
import { DESCRIPTION, KEYWORDS, OG_ALT, OG_IMAGE, PAGE_PATH, TITLE, jsonLdString } from "@/lib/beyond-binary/seo";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  keywords: KEYWORDS,
  authors: [{ name: "NTU Women in Tech", url: "https://www.ntuwit.com" }],
  creator: "NTU Women in Tech",
  publisher: "NTU Women in Tech",
  category: "technology",
  alternates: { canonical: PAGE_PATH },
  openGraph: {
    type: "website",
    url: PAGE_PATH,
    siteName: "NTU Women in Tech",
    locale: "en_SG",
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: OG_ALT, type: "image/jpeg" }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [{ url: OG_IMAGE, alt: OG_ALT }] },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
};

export default async function BeyondBinaryPage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <>
      <script
        type="application/ld+json"
        nonce={nonce}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: jsonLdString() }}
      />
      <link rel="alternate" type="text/markdown" href="/beyond-binary.md" title="Beyond Binary 2027 (Markdown)" />
      <SmoothScroll />
      <Header />
      <main>
        <Hero />
        <Summary />
        <Projects />
        <Services />
        <Process />
        <Testimonials />
        <TwoWays />
        <Partners />
        <Faq />
        <ContactCta />
      </main>
      <Footer />
      <ShopNotification />
      <CookieBar />
      <Modals />
    </>
  );
}
