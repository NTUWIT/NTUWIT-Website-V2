import { ClerkProvider } from "@clerk/nextjs";

// The Beyond Binary root layout has no Clerk (the event page skips auth); this page needs it.
export default function MatchLayout({ children }: { children: React.ReactNode }) {
  return <ClerkProvider>{children}</ClerkProvider>;
}
