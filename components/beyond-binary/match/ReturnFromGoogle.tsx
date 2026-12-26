"use client";

import { useClerk, useSignIn, useSignUp } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Star } from "@/components/beyond-binary/ui/Logo";

/** Finishes a Google sign-in. Someone new gets an account, someone who cancelled gets the form back. */
export function ReturnFromGoogle({ back }: { back: string }) {
  const router = useRouter();
  const clerk = useClerk();
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const ran = useRef(false);

  useEffect(() => {
    if (!clerk.loaded || ran.current) return;
    ran.current = true;
    const navigate = ({ decorateUrl }: { decorateUrl: (url: string) => string }) => window.location.assign(decorateUrl(back));
    (async () => {
      // Google knows the person and we may or may not. "Transferable" means they came in by the other door.
      if (signUp.isTransferable) await signIn.create({ transfer: true });
      else if (signIn.isTransferable) await signUp.create({ transfer: true });
      if (signIn.status === "complete") return void (await signIn.finalize({ navigate }));
      if (signUp.status === "complete") return void (await signUp.finalize({ navigate }));
      const session = signIn.existingSession?.sessionId ?? signUp.existingSession?.sessionId;
      if (session) return clerk.setActive({ session, navigate });
      // Cancelled, or something is still missing. The form sees an unfinished sign-up and asks for just that.
      router.replace(back);
    })().catch(() => router.replace(back));
  }, [clerk, clerk.loaded, signIn, signUp, back, router]);

  return (
    <main className="fill-hero grid min-h-dvh place-items-center text-white">
      <p role="status" className="flex flex-col items-center gap-5 text-p3">
        <Star className="star-think !h-12" />
        Signing you in
      </p>
      <div id="clerk-captcha" />
    </main>
  );
}
