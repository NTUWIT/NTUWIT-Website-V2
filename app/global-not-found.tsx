import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "@/styles/app.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], preload: false });

export const metadata: Metadata = {
  title: "Page not found | NTU Women in Tech",
  description: "The page you were looking for could not be found.",
  robots: { index: false },
};

/**
 * Global 404 for unmatched URLs. The app now has two root layouts, (wit) for the
 * club site and IDE and (beyond-binary) for the event page, so there is no single
 * layout to compose a 404 from. This renders its own document instead.
 */
export default function GlobalNotFound() {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <div className="wit-site flex min-h-screen items-center justify-center bg-muted">
          <div className="text-center">
            <h1 className="mb-4 text-4xl font-bold">404</h1>
            <p className="mb-4 text-xl text-muted-foreground">Oops! Page not found</p>
            {/* A different root layout, so this is a full page load either way: a plain <a> is right. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className="text-primary underline hover:text-primary/90">
              Return to Home
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
