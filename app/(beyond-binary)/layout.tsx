import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "@fontsource-variable/figtree";
import "@fontsource-variable/newsreader/opsz.css";
import "./beyond-binary.css";
import { NonceProvider } from "@/components/beyond-binary/providers/NonceProvider";
import { UIProvider } from "@/components/beyond-binary/providers/UIProvider";
import { tokensCss } from "@/lib/beyond-binary/tokens";
import { SITE_URL } from "@/lib/beyond-binary/seo";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "NTU Women in Tech",
  icons: { icon: "/favicon.ico", apple: "/ntuwit-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FFFFFF",
};

/**
 * Root layout for Beyond Binary 2027 (/beyond-binary).
 *
 * A separate root from (wit): this page brings its own fonts, palette, breakpoints
 * and Tailwind build, so it gets its own document and nothing leaks either way.
 * Moving between this page and the club site is a full page load by design.
 *
 * The CSP nonce comes from proxy.ts; the design tokens are an inline <style> and
 * carry it so the strict style-src policy accepts them.
 */
export default async function BeyondBinaryLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html lang="en-SG" suppressHydrationWarning>
      <head>
        <style nonce={nonce} id="bb-tokens" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: tokensCss }} />
      </head>
      <body className="bg-white font-sans text-ink antialiased">
        <NonceProvider nonce={nonce}>
          <UIProvider>{children}</UIProvider>
        </NonceProvider>
      </body>
    </html>
  );
}
