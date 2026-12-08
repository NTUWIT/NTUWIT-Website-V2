"use client";

import { faq } from "@/lib/beyond-binary/data";
import { InView } from "@/components/beyond-binary/ui/InView";
import { Scramble } from "@/components/beyond-binary/ui/Scramble";

/**
 * Frequently asked questions, in the same bordered row system as the contact block.
 * Native <details> keeps every answer in the HTML for crawlers and screen readers,
 * and the copy matches the FAQPage structured data word for word.
 */
export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-heading" className="mt-big px-3 max-md:mt-big-m">
      <InView className="grid grid-cols-[minmax(0,729fr)_minmax(0,717fr)] border-t border-tag max-md:grid-cols-1">
        <div className="px-6 pt-10 max-md:px-3 max-md:pb-8">
          <Scramble
            as="h2"
            lines={[[faq.heading[0]], [{ text: faq.heading[1], className: "uline" }]]}
            className="text-h4 font-normal leading-[1] tracking-[-0.02em] max-md:text-h4-m"
          />
          <span id="faq-heading" className="sr-only">
            Frequently asked questions about Beyond Binary 2027
          </span>
        </div>
        <div className="pt-6 max-md:pt-0">
          {faq.items.map((f, i) => (
            <details
              key={f.q}
              className={`u-anim -d${Math.min(i + 1, 4)} group border-b border-tag first:border-t-0 max-md:first:border-t`}
              {...(i === 0 ? { open: true } : {})}
            >
              <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-5 text-p2 leading-[1.25] tracking-[-0.01em] marker:hidden max-md:text-[18px] [&::-webkit-details-marker]:hidden">
                <h3 className="font-normal">{f.q}</h3>
                <span
                  aria-hidden="true"
                  className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-tag text-ink transition-transform duration-500 ease-out-cubic group-open:rotate-45"
                >
                  <svg viewBox="0 0 10 10" className="h-[9px] w-[9px]" fill="none">
                    <path d="M5 0v10M0 5h10" stroke="currentColor" strokeWidth="1.4" />
                  </svg>
                </span>
              </summary>
              <p className="max-w-[560px] pb-6 pr-10 text-p3 text-muted max-md:text-p3-m max-md:leading-[1.3]">{f.a}</p>
            </details>
          ))}
        </div>
      </InView>
    </section>
  );
}
