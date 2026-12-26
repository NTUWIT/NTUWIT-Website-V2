import type { Metadata } from "next";

import { NotFoundScreen } from "@/components/NotFoundScreen";

export const metadata: Metadata = {
  title: "Page not found | NTU Women in Tech",
  description: "The page you were looking for could not be found.",
  icons: { icon: "/favicon.ico", apple: "/ntuwit-icon.png" },
  robots: { index: false },
};

/**
 * Global 404 for unmatched URLs. The app has two root layouts, (wit) for the club site and IDE and
 * (beyond-binary) for the event page, so there is no single layout to compose a 404 from. This renders its
 * own document instead.
 */
export default function GlobalNotFound() {
  return (
    <html lang="en-SG">
      <body style={{ margin: 0 }}>
        <NotFoundScreen />
      </body>
    </html>
  );
}
