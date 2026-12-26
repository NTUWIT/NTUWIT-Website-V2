import type { Metadata } from "next";
import { auth, currentUser } from "@clerk/nextjs/server";

import { ComingSoon } from "@/components/beyond-binary/match/ComingSoon";
import { Matcher } from "@/components/beyond-binary/match/Matcher";
import { Paused } from "@/components/beyond-binary/match/Paused";
import { SignInScreen } from "@/components/beyond-binary/match/SignInScreen";
import { CONSENT_VERSION, EMPTY_PROFILE, type ProfileInput } from "@/lib/beyond-binary/match/schema";
import { admit, emailKey, getProfile, isDatabaseSet, isMatchOpen, isMatchOver, isShut, setStaff } from "@/lib/match";
import { syncStaff } from "@/lib/match-staff";

export const metadata: Metadata = {
  title: "Find your people | Beyond Binary 2027",
  robots: { index: false, follow: false },
};

// Saving and searching run the embedding model, which needs a moment to load on a cold start.
export const maxDuration = 30;

export default async function MatchPage({ searchParams }: { searchParams: Promise<{ person?: string | string[] }> }) {
  // Shut means shut: no sign-in, no profile read, nothing but this screen.
  if (isMatchOver()) return <ComingSoon lines={["Matching has closed.", "Thank you for", "finding each other."]} note="see you next year" />;
  if (!isMatchOpen()) return <ComingSoon lines={["Matching is taking", "a short break."]} note="back soon" />;
  if (!isDatabaseSet()) {
    console.warn("match: MATCH_DATABASE_URL is not set, so matching cannot run. See .env.example.");
    return process.env.NODE_ENV === "production" ? (
      <ComingSoon lines={["Matching is taking", "a short break."]} note="back soon" />
    ) : (
      <ComingSoon lines={["Almost there. Add", "MATCH_DATABASE_URL", "to your .env file."]} note="then restart yarn dev. .env.example explains where to find it" />
    );
  }

  const { person } = await searchParams;
  const personId = typeof person === "string" && person.length <= 64 ? person : null;
  const { userId } = await auth();
  if (!userId) return <SignInScreen personId={personId} />;

  const [saved, user] = await Promise.all([getProfile(userId), currentUser()]);
  const address = user?.primaryEmailAddress?.emailAddress;
  // Also catches a new account made with an address the organisers have blocked before.
  if (address ? !(await admit(userId, emailKey(address))) : await isShut(userId)) return <Paused />;
  const staff = user?.publicMetadata?.role === "admin";
  await Promise.all([setStaff(userId, staff), syncStaff()]);
  // Pick fields by name, so nothing else from the row can reach the browser.
  const profile = Object.fromEntries(
    Object.entries(EMPTY_PROFILE).map(([k, empty]) => [k, saved?.[k as keyof ProfileInput] ?? empty]),
  ) as ProfileInput;
  if (!saved) profile.name = (user?.firstName || user?.username || "").slice(0, 40);

  return (
    <Matcher
      userId={userId}
      staff={staff}
      initialProfile={profile}
      hasProfile={Boolean(saved)}
      consented={saved?.consentVersion === CONSENT_VERSION}
      imageUrl={user?.hasImage ? user.imageUrl : null}
      personId={personId}
    />
  );
}
