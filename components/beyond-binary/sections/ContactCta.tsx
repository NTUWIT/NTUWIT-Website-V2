"use client";

import { contact, email, TEAMMATE_URL } from "@/lib/beyond-binary/data";
import { useUI } from "@/components/beyond-binary/providers/UIProvider";
import { InView } from "@/components/beyond-binary/ui/InView";
import { Scramble } from "@/components/beyond-binary/ui/Scramble";

function ChevronSquare() {
  return (
    <span className="ml-2 inline-grid h-[14px] w-[14px] place-items-center rounded-[3px] bg-pink text-white transition-transform duration-500 ease-out-cubic group-hover:translate-x-1">
      <svg viewBox="0 0 6 8" className="h-[7px] w-[5px]" fill="none" aria-hidden="true">
        <path d="M1 1l3 3-3 3" stroke="currentColor" strokeWidth="1.2" />
      </svg>
    </span>
  );
}

export function ContactCta() {
  const { openModal } = useUI();
  return (
    <section id="contact-cta" className="mt-big px-3 max-md:mt-big-m">
      <InView className="grid min-h-[343px] grid-cols-[minmax(0,729fr)_minmax(0,344fr)_minmax(0,373fr)] border-t border-tag max-md:grid-cols-1">
        <div className="px-6 pt-10 max-md:px-3 max-md:pb-10">
          <Scramble
            as="h2"
            lines={[[contact.heading[0]], [{ text: contact.heading[1], className: "uline" }]]}
            className="text-h4 font-normal leading-[1] tracking-[-0.02em] max-md:text-h4-m"
          />
        </div>
        {[
          { ...contact.mail, link: email, action: () => openModal("mail") },
          { ...contact.call, link: "Find teammates", action: () => window.open(TEAMMATE_URL, "_blank", "noopener,noreferrer") },
        ].map((c, i) => (
          <div
            key={c.title}
            className={`u-anim ${i ? "-d2" : "-d1"} mt-10 flex flex-col border-l border-tag pl-3 pr-6 max-md:mt-0 max-md:min-h-[200px] max-md:border-l-0 max-md:border-t max-md:pb-6 max-md:pl-0 max-md:pt-6`}
          >
            <p className="text-p0 leading-[1] tracking-[-0.01em]">{c.title}</p>
            <p className="mt-4 max-w-[300px] text-[14px] text-muted">{c.text}</p>
            <button
              type="button"
              onClick={c.action}
              className="group mt-auto inline-flex items-center self-start pt-10 text-p4 hover:opacity-70"
            >
              {c.link}
              <ChevronSquare />
            </button>
          </div>
        ))}
      </InView>
    </section>
  );
}
