import { InView } from "@/components/beyond-binary/ui/InView";
import { Scramble } from "@/components/beyond-binary/ui/Scramble";
import { email, PRIVACY_PATH } from "@/lib/beyond-binary/data";

const link = "text-ink underline underline-offset-2";

const SUMMARY = [
  { title: "Be kind", text: "Treat everyone here the way you would treat a teammate." },
  { title: "Be yourself", text: "Use your real name, your own photo and your own words." },
  { title: "Speak up", text: "Report anything that feels wrong. The other person is not told who reported them." },
];

const SECTIONS: { id: string; title: string; body: React.ReactNode }[] = [
  {
    id: "not-allowed",
    title: "What is not allowed",
    body: (
      <ul className="flex list-disc flex-col gap-3 pl-5 marker:text-pink">
        <li>Harassment, threats, stalking or hate, and writing again after someone has asked you to stop.</li>
        <li>Sexual messages or images, and sharing or threatening to share intimate images of anyone.</li>
        <li>Publishing someone’s private details, or passing on a conversation to embarrass them.</li>
        <li>Pretending to be someone else, scams, advertising and mass messages.</li>
        <li>Collecting other people’s profiles, or using them for anything other than finding a team.</li>
        <li>Anything that is against the law in Singapore.</li>
      </ul>
    ),
  },
  {
    id: "report",
    title: "How to report",
    body: (
      <>
        <p>Choose Report on a profile or under a conversation. We receive a copy of the conversation as it was, even if the account is later deleted.</p>
        <p>
          Anybody else can report something harmful too, with or without an account. Write to <a href={`mailto:${email}?subject=Safety%20report`} className={link}>{email}</a> with “Safety report” in the subject, and tell us what happened and where. An Online Harm Notice can be sent to the same address.
        </p>
      </>
    ),
  },
  {
    id: "what-we-do",
    title: "What we do about it",
    body: (
      <>
        <p>We aim to look at every report within 24 hours. We may talk to you, warn the person or block their account, and we may pass serious cases to the university or the police.</p>
        <p>If your account is blocked and you think we got it wrong, write to us and a different organiser will look at it where we can.</p>
        <p>To check reports and keep people safe, organisers can read messages sent here. The <a href={PRIVACY_PATH} className={link}>privacy notice</a> explains how.</p>
      </>
    ),
  },
  {
    id: "help",
    title: "Where else to get help",
    body: (
      <>
        <p>If someone is in danger, call the police on 999. If you cannot speak, send an SMS to 70999.</p>
        <p>
          Singapore’s <a href="https://www.osc.gov.sg" target="_blank" rel="noopener" className={link}>Online Safety Commission</a> can also help. You can go to it straight away if intimate images or private details have been shared. For harassment or stalking, report it to us first, and go to the Commission if we have not dealt with it properly within 24 hours.
        </p>
      </>
    ),
  },
  {
    id: "your-part",
    title: "Your part",
    body: (
      <>
        <p>You are responsible for what you write and for who you choose to work with. We do not check who people are, so meet in public first and keep passwords, identity numbers and bank details to yourself.</p>
        <p>You need to be at least 16. What you write stays yours, and we only use it to run participant matching.</p>
      </>
    ),
  },
];

export function Rules() {
  return (
    <>
      <section className="grid grid-cols-12 items-end px-6 pb-16 pt-[190px] max-md:block max-md:px-3 max-md:pb-10 max-md:pt-[130px]">
        <Scramble as="h1" lines={[["Good people,"], [{ text: "good teams.", className: "uline" }]]} className="col-span-8 text-h1 font-normal leading-[0.95] tracking-[-0.04em] max-md:text-[3.1rem]" />
        <InView className="col-span-4 max-md:mt-8">
          <p className="u-anim max-w-[420px] text-p3 text-muted max-md:text-p3-m max-md:leading-[1.3]">The rules for participant matching, and what happens when someone breaks them.</p>
          <p className="u-anim -d1 mt-4 text-[14px] text-ink">Last updated on 26 December 2026.</p>
        </InView>
      </section>

      <InView className="grid grid-cols-3 gap-3 px-3 max-md:grid-cols-1 max-md:gap-[6px] max-md:px-[6px]">
        {SUMMARY.map((s, i) => (
          <article
            key={s.title}
            className={`u-anim -d${i + 1} bento flex min-h-[260px] flex-col justify-between rounded-card p-7 max-md:min-h-[190px] max-md:rounded-[18px] max-md:p-5 ${["fill-peach-glow text-ink", "fill-dusk-glow text-ink", "fill-ember text-white"][i]}`}
          >
            <h2 className="text-h5 font-normal leading-[1] tracking-[-0.02em] max-md:text-h5-m">{s.title}</h2>
            <p className="max-w-[340px] text-p4 leading-[1.4]">{s.text}</p>
          </article>
        ))}
      </InView>

      <div className="mt-big px-3 pb-big max-md:mt-big-m max-md:pb-big-m">
        {SECTIONS.map((s) => (
          <section key={s.id} id={s.id} className="grid scroll-mt-24 grid-cols-12 border-t border-tag px-3 py-12 max-md:block max-md:px-1 max-md:py-9">
            <h2 className="col-span-5 text-h5 font-normal leading-[1.02] tracking-[-0.02em] max-md:text-h5-m">{s.title}</h2>
            <div className="col-span-7 flex max-w-[760px] flex-col gap-4 text-p3 leading-[1.5] text-muted max-md:mt-5 max-md:text-p4 max-md:leading-[1.5]">{s.body}</div>
          </section>
        ))}
      </div>
    </>
  );
}
