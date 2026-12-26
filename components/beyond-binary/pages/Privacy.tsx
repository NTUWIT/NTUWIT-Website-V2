import { InView } from "@/components/beyond-binary/ui/InView";
import { Scramble } from "@/components/beyond-binary/ui/Scramble";
import { email, RULES_PATH } from "@/lib/beyond-binary/data";
import { MATCH_CLOSES_LABEL } from "@/lib/beyond-binary/match/schema";

const mail = (
  <a href={`mailto:${email}?subject=Data%20protection`} className="text-ink underline underline-offset-2">
    {email}
  </a>
);

const SUMMARY = [
  { title: "You choose", text: "Other participants cannot see your profile until you turn that on, and you can turn it off again at any time." },
  { title: "No AI provider", text: "Matching is a fixed calculation on our own server. What you write is never sent to a chatbot or used to train one." },
  { title: "Then it is gone", text: `Every matching profile is deleted on ${MATCH_CLOSES_LABEL}, 30 days after the Closing Ceremony.` },
];

const COOKIES = [
  ["__session", "Clerk", "Proves to our server that you are signed in. It is renewed about once a minute."],
  ["__client_uat", "Clerk", "Notes when your sign-in last changed, so every tab agrees."],
  ["__client, __refresh", "Clerk", "Keep you signed in between visits."],
  ["_cfuvid", "Cloudflare, for Clerk", "Tell people apart from automated traffic on the sign-in service."],
  ["bb-searches, bb-search-open", "This website", "Remember your past searches on this device. They are kept in your browser’s storage and never sent to us. Signing out in Settings clears them."],
  ["bb-cookie-notice", "This website", "Remembers for a year that you have closed the cookie notice, so you do not see it again."],
];

const SECTIONS: { id: string; title: string; body: React.ReactNode }[] = [
  {
    id: "who",
    title: "Who we are",
    body: (
      <>
        <p>
          Beyond Binary is run by NTU Women in Tech, a student organisation at Nanyang Technological University, Singapore. We decide how the personal data described here is used. For any question or request about your data, write to {mail} with “Data protection” in the subject, and it will reach the person responsible for data protection.
        </p>
        <p>This notice covers participant matching. The event registration form is a separate Microsoft Form with its own details.</p>
      </>
    ),
  },
  {
    id: "what",
    title: "What we collect",
    body: (
      <>
        <p>To sign you in, our sign-in provider holds your email address, your name if you give one, your photo if you add one, and technical details such as your IP address and browser.</p>
        <p>Your matching profile holds what you put in it: a name, a line about yourself, a description, your roles, skills and working style, your track, and up to two links. We also turn those words into a list of numbers that captures their meaning, which is what we compare. We record when you agreed to this notice.</p>
        <p>If you use messages, we hold what you send, who you have a conversation with, whether you have blocked anyone, and how many messages you have sent today, because everyone has a daily limit. We do not store the requests you make when you search. Your browser remembers them on your own device.</p>
        <p>If you report someone, or someone reports you, we keep a copy of the conversation between the two of you and of the reported profile, as they were at that moment, with the reason and any note. We also keep a scrambled fingerprint of your email address, which cannot be turned back into the address, so that a blocked person cannot simply join again.</p>
        <p>
          Please do not give us more than this. Leave out anything you would rather keep private. The form warns you about some details, but it cannot catch them all.
        </p>
      </>
    ),
  },
  {
    id: "why",
    title: "Why, and on what basis",
    body: (
      <>
        <p>We use your profile for one purpose, which is to help participants find teammates for Beyond Binary 2027. We do this with your consent, which you give when you save your profile. Being visible to others is a second, separate choice. We do not sell your data, use it for advertising or share it with sponsors.</p>
        <p>We keep the service safe, for example by limiting how fast anyone can send requests, because we have a legitimate interest in protecting the people who use it. For the same reason, organisers can read messages, look into reports and block accounts that break our <a href={RULES_PATH} className="text-ink underline underline-offset-2">rules</a>.</p>
      </>
    ),
  },
  {
    id: "matching",
    title: "How matching decides",
    body: (
      <>
        <p>You ask for up to three kinds of thing: a role, skills and a working style. You can use any words you like. People who fit more of them come first, whether they listed the word, mentioned it, or know something close to it. Within that, two things are weighed: how close their profile is to your request in meaning (80%), and how many of the skills you named they list (20%).</p>
        <p>It never uses your name, photo or gender. It only suggests people to talk to, and it has no effect on your registration, judging or prizes.</p>
      </>
    ),
  },
  {
    id: "who-sees",
    title: "Who can see it",
    body: (
      <>
        <p>If you turn visibility on, any signed-in participant can see your profile, photo and links, and can share a link to it that only signed-in participants can open. Someone you have blocked cannot find you. If the two of you have talked, the conversation stays and says that you blocked them. Your email address is never shown. </p>
        <p><strong className="font-medium text-ink">Messages are not private from us.</strong> A small number of organisers can read profiles and conversations to look into a report, keep people safe or fix a problem. Each time one of them opens a conversation or a report, it is written down with their name and the time.</p>
        <p>We may share what we hold with the police, the Online Safety Commission or the university if the law requires it or if someone is in danger.</p>
        <p>These companies process data for us: Clerk (sign-in and photos), Neon (the profile database), Vercel (website hosting), Upstash (request limits, using your account ID) and Stream (messages, once you open your inbox or someone writes to you). When a report arrives, organisers get an alert through Telegram, which holds no names and no messages.</p>
        <p>Some of them handle data outside Singapore and outside your own country, including in the United States. We rely on the data protection terms they offer their customers to keep it protected to a comparable standard, such as the EU Standard Contractual Clauses.</p>
      </>
    ),
  },
  {
    id: "how-long",
    title: "How long we keep it",
    body: (
      <>
        <p>
          We delete every matching profile, and the messages sent through it, on {MATCH_CLOSES_LABEL}. You can delete your account sooner in Settings, and your profile, photo and sign-in are gone straight away. Conversations stay with the people you wrote to, under “Deleted account”. Organisers can still see the name you used and those conversations, so that harm cannot be hidden by leaving, and all of it is deleted on the same date. The daily message count is cleared within two days. If somebody has blocked you, their block stays in place until the same date, so that deleting a profile is not a way around it. Database backups may hold a copy for a short time before they expire.
        </p>
        <p>Reports, the copies that come with them, blocked accounts and the record of what organisers opened are also deleted on that date. A report that is still being looked into stays until it is settled. Deleting your account does not delete a report about you.</p>
        <p>Deleting your account also deletes your sign-in, which is the same one you use elsewhere on the NTU Women in Tech website.</p>
      </>
    ),
  },
  {
    id: "rights",
    title: "Your rights",
    body: (
      <>
        <p>You can see, correct and hide your data in your profile. In Settings you can download it, see where you are signed in, and delete your account. You can withdraw your consent by deleting your account, and it will not affect your place in the event.</p>
        <p>These rights come from Singapore’s Personal Data Protection Act 2012. If you are in the European Economic Area, the United Kingdom or another place with similar laws, you may also have the right to object, to ask us to restrict how we use your data, and to complain to your local data protection authority. In Singapore, that is the Personal Data Protection Commission.</p>
        <p>We aim to answer every request within 30 days. If there is ever a data breach that is likely to harm you, we will tell you and the authorities as the law requires.</p>
        <p>You need to be at least 16 to use participant matching.</p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies",
    body: (
      <>
        <p>Participant matching only uses cookies that signing in cannot work without, and one that remembers you have closed the cookie notice. The law does not require your consent for these, so we tell you about them and do not ask you to accept them. There are no analytics, advertising or social media cookies. If that ever changes, we will ask you first.</p>
        <p>The other Beyond Binary pages do not set any cookies.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-b border-tag text-left text-[15px] leading-[1.4]">
            <thead>
              <tr className="text-ink">
                {["Name", "Set by", "What it is for"].map((h) => (
                  <th key={h} scope="col" className="py-3 pr-5 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COOKIES.map(([name, by, why]) => (
                <tr key={name} className="border-t border-tag align-top">
                  <td className="py-3 pr-5 text-ink">{name}</td>
                  <td className="py-3 pr-5">{by}</td>
                  <td className="py-3">{why}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    ),
  },
];

export function Privacy() {
  return (
    <>
      <section className="grid grid-cols-12 items-end px-6 pb-16 pt-[190px] max-md:block max-md:px-3 max-md:pb-10 max-md:pt-[130px]">
        <Scramble as="h1" lines={[["Your data,"], [{ text: "in plain words.", className: "uline" }]]} className="col-span-8 text-h1 font-normal leading-[0.95] tracking-[-0.04em] max-md:text-[3.1rem]" />
        <InView className="col-span-4 max-md:mt-8">
          <p className="u-anim max-w-[420px] text-p3 text-muted max-md:text-p3-m max-md:leading-[1.3]">How NTU Women in Tech looks after what you share when you use participant matching for Beyond Binary 2027.</p>
          <p className="u-anim -d1 mt-4 text-[14px] text-ink">Last updated on 26 December 2026.</p>
        </InView>
      </section>

      <InView className="grid grid-cols-3 gap-3 px-3 max-md:grid-cols-1 max-md:gap-[6px] max-md:px-[6px]">
        {SUMMARY.map((s, i) => (
          <article
            key={s.title}
            className={`u-anim -d${i + 1} bento flex min-h-[260px] flex-col justify-between rounded-card p-7 max-md:min-h-[190px] max-md:rounded-[18px] max-md:p-5 ${["fill-dusk-glow text-ink", "fill-ember text-white", "fill-peach-glow text-ink"][i]}`}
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
