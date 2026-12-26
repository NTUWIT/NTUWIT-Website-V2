import { Logo } from "@/components/beyond-binary/ui/Logo";
import { Scramble } from "@/components/beyond-binary/ui/Scramble";
import { HOME_PATH, TEAMMATE_URL } from "@/lib/beyond-binary/data";
import { AuthForm } from "./AuthForm";
import { Block } from "./Block";
import { CookieNotice } from "./CookieNotice";

export function SignInScreen({ personId }: { personId: string | null }) {
  // Someone who followed a link to a person should still land on them after signing in.
  const back = personId ? `${TEAMMATE_URL}?person=${encodeURIComponent(personId)}` : TEAMMATE_URL;
  return (
    <main className="grid min-h-dvh grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-3 p-3 max-md:grid-cols-1 max-md:grid-rows-[auto_1fr] max-md:gap-0 max-md:p-[6px]">
      <section className="fill-hero flex flex-col justify-between rounded-box p-8 text-white max-md:gap-12 max-md:p-5">
        <a href={HOME_PATH} aria-label="Beyond Binary 2027, home" className="self-start">
          <Logo flagClassName="text-night" />
        </a>
        <div>
          <Scramble as="h1" lines={["Find your people", "before February."]} className="text-h2 font-normal leading-[0.95] tracking-[-0.04em] max-md:text-[2.7rem]" />
          <p aria-hidden="true" className="mt-9 flex flex-wrap items-center gap-2 text-p2 max-md:hidden">
            I am looking for <Block kind="role" id="designer" as="word" /> who knows <Block kind="skill" id="figma" as="word" /> and is{" "}
            <Block kind="trait" id="night-owl" as="word" />
          </p>
        </div>
      </section>
      <section className="flex flex-col items-center justify-center px-6 py-12 max-md:justify-start max-md:px-4 max-md:py-10">
        <AuthForm back={back} />
      </section>
      <CookieNotice />
    </main>
  );
}
