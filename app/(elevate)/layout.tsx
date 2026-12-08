import { DM_Sans, Outfit } from "next/font/google";

// Elevate's faces, loaded here only so no other surface downloads them.
// Geist Mono for code and numbers comes from the root layout.
const display = Outfit({ variable: "--font-el-display", weight: ["300", "500"], subsets: ["latin"] });
const body = DM_Sans({ variable: "--font-el-body", weight: ["400", "500"], subsets: ["latin"] });

export const metadata = {
  title: { default: "WIT Elevate", template: "%s | WIT Elevate" },
  robots: { index: false, follow: false },
};

/**
 * Scope and fonts only. The access check lives in each page (`elevateGate`),
 * because layouts do not rerun on client navigation and a removed flag must
 * take effect on the next request.
 */
export default function ElevateLayout({ children }: { children: React.ReactNode }) {
  return <div className={`wit-elevate ${display.variable} ${body.variable}`}>{children}</div>;
}
