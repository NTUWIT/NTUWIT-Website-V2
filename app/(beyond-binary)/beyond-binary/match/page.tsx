import type { Metadata } from "next";
import { auth, currentUser } from "@clerk/nextjs/server";
import { SignIn } from "@clerk/nextjs";

import { Agent } from "@/components/beyond-binary/match/Agent";
import { ComingSoon } from "@/components/beyond-binary/match/ComingSoon";
import { getProfile, isMatchOpen, type ProfileInput } from "@/lib/match";

export const metadata: Metadata = {
  title: "find and be found | Beyond Binary",
  robots: { index: false, follow: false },
};

export default async function MatchPage() {
  // Shut means shut: no sign-in, no profile read, nothing but this screen.
  if (!isMatchOpen()) return <ComingSoon />;

  const { userId } = await auth();

  if (!userId) {
    return (
      <main className="grid h-dvh place-items-center overflow-hidden bg-night px-4">
        <SignIn
          routing="hash"
          forceRedirectUrl="/beyond-binary/match"
          appearance={{ variables: { colorPrimary: "#EE4A5E", fontFamily: '"Figtree Variable", sans-serif' } }}
        />
      </main>
    );
  }

  const saved = await getProfile(userId);
  const user = saved ? null : await currentUser();
  const profile: ProfileInput = saved
    ? {
        name: saved.name,
        headline: saved.headline,
        bio: saved.bio,
        building: saved.building,
        lookingFor: saved.lookingFor,
        skills: saved.skills,
        location: saved.location,
        links: saved.links,
        listed: saved.listed,
      }
    : {
        name: user?.fullName || user?.username || "",
        headline: "",
        bio: "",
        building: "",
        lookingFor: "",
        skills: [],
        location: "",
        links: [],
        listed: true,
      };

  return <Agent initialProfile={profile} hasProfile={Boolean(saved)} imageUrl={saved?.imageUrl ?? user?.imageUrl ?? null} />;
}
