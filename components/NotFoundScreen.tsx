import "@fontsource-variable/figtree";
import { Scramble } from "@/components/beyond-binary/ui/Scramble";

/**
 * The 404 page, for the whole site. Same look and flicker as Beyond Binary's "coming soon" screen, but with its
 * own styles, because it also appears on pages that do not load the Beyond Binary stylesheet.
 */
const css = `
.nf{position:fixed;inset:0;z-index:100;display:grid;place-items:center;overflow:hidden;padding:0 24px;background:#F9E9EA;color:#0D1128;font-family:"Figtree Variable",Figtree,"Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased}
.nf h1{margin:0;text-align:center;font-family:inherit;font-size:3.1875rem;font-weight:400;line-height:1;letter-spacing:-.01em}
.nf a{position:absolute;left:24px;top:24px;font-size:14px;color:inherit;text-decoration:none;text-underline-offset:2px}
.nf a:hover{text-decoration:underline}
.nf p{position:absolute;left:0;right:0;bottom:22px;margin:0;text-align:center;font-size:12px}
.nf .sc-char{display:inline-block;opacity:0;white-space:pre}
.nf .sc-word{display:inline-block;white-space:nowrap}
@media (max-width:999px){.nf h1{font-size:2.25rem;line-height:1.02}}
@media (max-width:699px){.nf h1{font-size:2rem}}
@media (prefers-reduced-motion:reduce){.nf .sc-char{opacity:1!important}}
`;

export function NotFoundScreen() {
  return (
    <main className="nf">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      {/* The site has two root layouts, so this is a full page load either way: a plain <a> is right. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/">← NTU Women in Tech</a>
      <Scramble as="h1" duration={0.6} stagger={1.4} lines={["There is nothing", "on this page."]} />
      <p>[ 404 ]</p>
    </main>
  );
}
