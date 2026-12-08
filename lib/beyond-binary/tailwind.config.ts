import type { Config } from "tailwindcss";

/**
 * Palette rule: hot pink leads (surfaces, tints, glows); dusk blue and peach are
 * highlights only. Neutrals are pink-tinted the way the original tints its
 * neutrals with its brand green.
 *
 * Design tokens, mapped onto the bb palette:
 *   lime  #F0FF3D  -> pink  #EE4A5E (palette #DC4F57 with chroma raised for lime-level vibrance)
 *   sage  #C0D8D7  -> dusk  #7995BA
 *   ink   #002921  -> ink   #141A3D (midnight navy)
 *   night #001713  -> night #0E1433 (deep midnight — the blue that makes hot pink pop)
 * Base stays white.
 */
const config: Config = {
  // Sources are declared in app/(beyond-binary)/beyond-binary.css with @source.
  content: [],
  theme: {
    screens: {
      sm: "700px",
      md: "1000px",
      lg: "1200px",
      xl: "1600px",
    },
    extend: {
      colors: {
        white: "#FFFFFF",
        pink: { DEFAULT: "#EE4A5E", soft: "#F7808C", deep: "#D2364B", hot: "#FF5C70", blush: "#FBD3D6" },
        dusk: { DEFAULT: "#7995BA", soft: "#A7BAD3" },
        mist: "#DADAE2",
        ink: "#0D1128",
        night: { DEFAULT: "#080B1F", soft: "#161C3E" },
        maroon: "#4A1E29",
        plum: "#491E3C",
        peach: "#EFCB97",
        card: "#FDF3F3",
        tag: "#F8E5E7",
        muted: "#6F6D88",
        intro: "#F9E9EA",
      },
      fontFamily: {
        sans: ["Roobert", '"Figtree Variable"', "Figtree", "Helvetica Neue", "Arial", "sans-serif"],
        serif: ["Orbikular", '"Newsreader Variable"', "Newsreader", "Georgia", "serif"],
      },
      fontSize: {
        // Desktop / mobile pairs straight from the source stylesheet (16px root)
        h1: ["5.625rem", { lineHeight: "0.9", letterSpacing: "-0.05em" }],
        "h1-m": ["4.25rem", { lineHeight: "0.9", letterSpacing: "-0.05em" }],
        h2: ["5.0625rem", { lineHeight: "1", letterSpacing: "-0.05em" }],
        "h2-m": ["4.05rem", { lineHeight: "1", letterSpacing: "-0.05em" }],
        h3: ["4.0625rem", { lineHeight: "0.9", letterSpacing: "-0.02em" }],
        "h3-m": ["2.4375rem", { lineHeight: "1", letterSpacing: "-0.02em" }],
        h4: ["3.1875rem", { lineHeight: "1", letterSpacing: "-0.02em" }],
        "h4-m": ["2rem", { lineHeight: "1", letterSpacing: "-0.02em" }],
        h5: ["2.1875rem", { lineHeight: "0.9", letterSpacing: "-0.02em" }],
        "h5-m": ["1.75rem", { lineHeight: "0.9", letterSpacing: "-0.02em" }],
        index: ["7.625rem", { lineHeight: "0.6", letterSpacing: "-0.02em" }],
        p0: ["1.6875rem", { lineHeight: "1.15" }],
        "p0-m": ["1.5625rem", { lineHeight: "1.15" }],
        p1: ["1.5rem", { lineHeight: "1.2" }],
        p2: ["1.3125rem", { lineHeight: "1.15" }],
        "p2-m": ["1.05rem", { lineHeight: "1.15" }],
        p3: ["1.125rem", { lineHeight: "1.2" }],
        "p3-m": ["0.9375rem", { lineHeight: "1.1" }],
        p4: ["1rem", { lineHeight: "1.15" }],
        tiny: ["0.75rem", { lineHeight: "1.15" }],
        hero: ["3.1875rem", { lineHeight: "1" }],
        ways: ["7.5rem", { lineHeight: "0.92", letterSpacing: "-0.04em" }],
        "ways-m": ["3.4rem", { lineHeight: "0.95", letterSpacing: "-0.04em" }],
        goods: ["4.6rem", { lineHeight: "1", letterSpacing: "-0.03em" }],
      },
      spacing: {
        gutter: "12px",
        tiny: "12px",
        small: "24px",
        medium: "40px",
        big: "120px",
        "big-m": "60px",
        huge: "200px",
        "huge-m": "100px",
        container: "120px",
      },
      borderRadius: {
        box: "12px",
        btn: "10px",
        card: "24px",
        pill: "99px",
      },
      backdropBlur: {
        glass: "13px",
        heavy: "30px",
      },
      transitionTimingFunction: {
        "out-cubic": "cubic-bezier(.215,.61,.355,1)",
        "in-out-cubic": "cubic-bezier(.645,.045,.355,1)",
        "back-soft": "cubic-bezier(.17,.67,.3,1.33)",
      },
      maxWidth: { container: "1200px" },
      // Figtree runs lighter than Roobert; shift the scale up so strokes match the reference
      fontWeight: { light: "360", normal: "450", medium: "560" },
    },
  },
  plugins: [],
};

export default config;
