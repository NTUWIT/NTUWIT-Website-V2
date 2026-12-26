"use client";

import { useClerk } from "@clerk/nextjs";
import { Star } from "@/components/beyond-binary/ui/Logo";
import { email, HOME_PATH, RULES_PATH } from "@/lib/beyond-binary/data";

/** What someone sees after the organisers have blocked their account. */
export function Paused() {
  const { signOut } = useClerk();
  const link = "flex h-[52px] items-center rounded-btn px-6 text-p4 transition-colors duration-300";
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="flex flex-col items-center">
        <Star className="!h-12 text-pink" />
        <h1 className="mt-7 text-h3 font-normal leading-[1] tracking-[-0.035em] max-md:text-[2.6rem]">Your account is blocked.</h1>
        <p className="mt-4 text-p4 text-muted">
          It broke our <a href={RULES_PATH} className="text-ink underline underline-offset-4">rules</a>. If this is a mistake, write to us.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-1">
          <a href={`mailto:${email}?subject=${encodeURIComponent("Beyond Binary matching: blocked account")}`} className={`${link} bg-pink-deep text-white hover:bg-night`}>Email us</a>
          <button type="button" onClick={() => signOut({ redirectUrl: HOME_PATH })} className={`${link} bg-tag hover:bg-mist`}>Sign out</button>
        </div>
      </div>
    </main>
  );
}
