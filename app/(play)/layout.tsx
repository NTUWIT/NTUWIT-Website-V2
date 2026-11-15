import { Silkscreen, Space_Mono } from "next/font/google";

// The game's faces: pixel lettering for headings and HUD, a mono for reading.
const pixel = Silkscreen({ variable: "--font-pixel", weight: ["400", "700"], subsets: ["latin"] });
const mono = Space_Mono({ variable: "--font-mono", weight: ["400", "700"], subsets: ["latin"] });

/**
 * Full-screen games: no site header or footer. `wit-site` keeps the marketing
 * tokens and base styles available.
 */
export default function PlayLayout({ children }: { children: React.ReactNode }) {
  return <div className={`wit-site ${pixel.variable} ${mono.variable}`}>{children}</div>;
}
