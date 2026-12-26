"use client";

import { useSignIn, useSignUp } from "@clerk/nextjs";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { Icon } from "@/components/beyond-binary/ui/Icons";
import { cn } from "@/lib/beyond-binary/cn";
import { PRIVACY_PATH, RULES_PATH, TEAMMATE_URL } from "@/lib/beyond-binary/data";
import { FieldNote, inputStyle } from "./Field";

/** Our own screens over Clerk's sign-in and sign-up. Nobody has to know which one they need: the email decides. */
type Step = "email" | "password" | "create" | "code";
/** Which conversation with Clerk the code belongs to. */
type Flow = "in" | "up" | "second";

const CODE_LENGTH = 6;
const PASSWORD_MIN = 15; // Clerk dashboard, User & authentication, Password
const RESEND_AFTER = 30;

const SAY: Record<string, string> = {
  form_code_incorrect: "That code is not right",
  verification_expired: "That code has expired",
  verification_failed: "Too many tries. Send a new code",
  form_password_incorrect: "That password is not right",
  form_password_pwned: "That password has leaked before. Try another",
  form_password_length_too_short: `Use at least ${PASSWORD_MIN} characters`,
  form_param_format_invalid: "Check your email address",
  form_identifier_exists: "You already have an account",
  too_many_requests: "One moment, then try again",
  user_locked: "Too many tries. Please wait a while",
  captcha_invalid: "We could not check your browser. Please refresh",
  captcha_missing_token: "We could not check your browser. Please refresh",
  sign_up_mode_restricted: "Sign-ups are closed",
  sign_up_restricted_waitlist: "Sign-ups are closed",
  not_allowed_access: "This email cannot sign in here",
  user_banned: "This account is blocked",
};
type Problem = { code: string; errors?: { code: string }[] } | null;
const codeOf = (e: Problem) => e?.errors?.[0]?.code ?? e?.code ?? "";
const explain = (e: Problem) => SAY[codeOf(e)] ?? "That did not work. Please try again";

export function AuthForm({ back }: { back: string }) {
  const { signIn, fetchStatus } = useSignIn();
  const { signUp, fetchStatus: upStatus } = useSignUp();
  // Coming back from Google with something still to fill in starts at that step.
  const [step, setStep] = useState<Step>("email");
  const [flow, setFlow] = useState<Flow>("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [working, setWorking] = useState<"" | "email" | "google">("");
  const [wait, setWait] = useState(0);
  const busy = working !== "" || fetchStatus === "fetching" || upStatus === "fetching";

  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const unfinished = signUp?.status === "missing_requirements" && signUp.missingFields.includes("password") && signUp.unverifiedFields.length === 0;
  const shown: Step = unfinished && step === "email" ? "create" : step;

  const enter = ({ decorateUrl }: { decorateUrl: (url: string) => string }) => window.location.assign(decorateUrl(back));
  const run = async (work: () => Promise<string | void>) => {
    if (busy) return;
    setError("");
    setWorking("email");
    const problem = await work().catch(() => explain(null));
    setWorking("");
    if (problem) setError(problem);
  };
  const toCode = (f: Flow) => {
    setFlow(f);
    setCode("");
    setWait(RESEND_AFTER);
    setStep("code");
  };

  const start = () =>
    run(async () => {
      const address = email.trim();
      if (!/^\S+@\S+\.\S+$/.test(address)) return "Check your email address";
      const found = await signIn.create({ identifier: address });
      if (!found.error) {
        if (!signIn.supportedFirstFactors.some((f) => f.strategy === "email_code")) return setStep("password");
        const sent = await signIn.emailCode.sendCode();
        return sent.error ? explain(sent.error) : toCode("in");
      }
      if (codeOf(found.error) !== "form_identifier_not_found") return explain(found.error);
      const made = await signUp.create({ emailAddress: address });
      if (made.error) return explain(made.error);
      if (signUp.missingFields.includes("password")) return setStep("create");
      const sent = await signUp.verifications.sendEmailCode();
      return sent.error ? explain(sent.error) : toCode("up");
    });

  /** After any successful step: finished, or one more check. */
  const settleIn = async () => {
    if (signIn.status === "complete") {
      const done = await signIn.finalize({ navigate: enter });
      return done.error ? explain(done.error) : undefined;
    }
    if (signIn.status === "needs_second_factor" || signIn.status === "needs_client_trust") {
      const byEmail = signIn.supportedSecondFactors.some((f) => f.strategy === "email_code");
      if (byEmail) {
        const sent = await signIn.mfa.sendEmailCode();
        if (sent.error) return explain(sent.error);
      }
      return toCode("second");
    }
    return explain(null);
  };
  const settleUp = async () => {
    if (signUp.status !== "complete") return explain(null);
    const done = await signUp.finalize({ navigate: enter });
    return done.error ? explain(done.error) : undefined;
  };

  const logIn = () =>
    run(async () => {
      const r = await signIn.password({ password });
      return r.error ? explain(r.error) : settleIn();
    });

  const create = () =>
    run(async () => {
      if (password.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters`;
      const r = await signUp.password({ password });
      if (r.error) return explain(r.error);
      if (signUp.status === "complete") return settleUp();
      const sent = await signUp.verifications.sendEmailCode();
      return sent.error ? explain(sent.error) : toCode("up");
    });

  const verify = (value: string) =>
    run(async () => {
      if (flow === "up") {
        const r = await signUp.verifications.verifyEmailCode({ code: value });
        if (!r.error) return settleUp();
        setCode("");
        return explain(r.error);
      }
      const byEmail = flow === "in" || signIn.supportedSecondFactors.some((f) => f.strategy === "email_code");
      const r = await (flow === "in" ? signIn.emailCode.verifyCode({ code: value }) : byEmail ? signIn.mfa.verifyEmailCode({ code: value }) : signIn.mfa.verifyTOTP({ code: value }));
      if (!r.error) return settleIn();
      setCode("");
      return explain(r.error);
    });

  const resend = () =>
    run(async () => {
      const r = await (flow === "up" ? signUp.verifications.sendEmailCode() : flow === "in" ? signIn.emailCode.sendCode() : signIn.mfa.sendEmailCode());
      if (r.error) return explain(r.error);
      setCode("");
      setWait(RESEND_AFTER);
    });

  const google = async () => {
    if (busy) return;
    setError("");
    setWorking("google");
    const r = await signIn.sso({ strategy: "oauth_google", redirectUrl: back, redirectCallbackUrl: `${TEAMMATE_URL}/callback?back=${encodeURIComponent(back)}` }).catch(() => ({ error: null, failed: true }));
    // On success the browser is already leaving.
    if (r.error || "failed" in r) {
      setWorking("");
      setError(explain(r.error));
    }
  };

  const again = async () => {
    setStep("email");
    setPassword("");
    setCode("");
    setError("");
    await Promise.all([signIn.reset(), signUp.reset()]).catch(() => {});
  };

  const TITLE: Record<Step, string> = { email: "Sign in or join", password: "Welcome back", create: "Choose a password", code: "Check your email" };
  const canPassword = flow === "in" && signIn?.supportedFirstFactors?.some((f) => f.strategy === "password");

  return (
    <div className="w-full max-w-[380px]">
      <AnimatePresence mode="wait" initial={false}>
        <motion.form
          key={shown}
          noValidate
          initial={{ opacity: 0, x: 22 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -22 }}
          transition={{ duration: 0.28, ease: [0.215, 0.61, 0.355, 1] }}
          onSubmit={(e) => {
            e.preventDefault();
            if (shown === "email") void start();
            if (shown === "password") void logIn();
            if (shown === "create") void create();
            if (shown === "code" && code.length === CODE_LENGTH) void verify(code);
          }}
        >
          {shown !== "email" && (
            <button type="button" onClick={again} aria-label="Back" className="-ml-3 mb-3 grid h-11 w-11 place-items-center rounded-btn transition-colors duration-300 hover:bg-tag">
              <Icon name="back" />
            </button>
          )}
          <h2 className="text-h4 font-normal leading-[1.05] tracking-[-0.03em] max-md:text-h4-m">{TITLE[shown]}</h2>
          {shown !== "email" && email && <p className="mt-2 truncate text-p4 text-muted">{email.trim()}</p>}

          <div className="mt-8">
            {shown === "email" && (
              <>
                <button type="button" onClick={google} disabled={busy} className="flex h-[54px] w-full items-center justify-center gap-3 rounded-btn border border-ink/15 bg-white text-p4 transition-colors duration-300 hover:border-ink disabled:opacity-60">
                  {working === "google" ? <Spinner dark /> : <GoogleMark />}
                  Continue with Google
                </button>
                <p className="my-5 flex items-center gap-4 text-[14px] text-muted before:h-px before:flex-1 before:bg-ink/10 after:h-px after:flex-1 after:bg-ink/10">or</p>
                <label htmlFor="auth-email" className="block text-[15px] leading-none">Email</label>
                <input
                  id="auth-email"
                  type="email"
                  inputMode="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setError(""); }}
                  placeholder="you@university.edu"
                  aria-invalid={error ? true : undefined}
                  aria-describedby="auth-error"
                  className={cn(inputStyle, "mt-[10px] h-[54px] !bg-card", error && "!border-pink-deep")}
                />
              </>
            )}
            {(shown === "password" || shown === "create") && (
              <Password fresh={shown === "create"} value={password} error={error} onChange={(v) => { setPassword(v); setError(""); }} />
            )}
            {shown === "code" && (
              <Code
                value={code}
                error={Boolean(error)}
                busy={busy}
                onChange={(v) => {
                  setCode(v);
                  setError("");
                  if (v.length === CODE_LENGTH) void verify(v);
                }}
              />
            )}
            <div role="alert"><FieldNote id="auth-error" error={error} /></div>
          </div>

          {shown !== "code" && (
            <button type="submit" disabled={busy} className="mt-5 flex h-[54px] w-full items-center justify-center rounded-btn bg-pink-deep text-p3 text-white transition-colors duration-300 hover:bg-night disabled:opacity-60">
              {working === "email" ? <Spinner /> : shown === "password" ? "Sign in" : "Continue"}
            </button>
          )}
          {shown === "code" && (
            <div className="mt-6 flex h-6 items-center justify-between text-[15px]">
              {working === "email" ? (
                <Spinner dark />
              ) : wait ? (
                <span className="tabular-nums text-muted">New code in {wait}s</span>
              ) : (
                <button type="button" onClick={resend} className="underline underline-offset-4 hover:text-pink-deep">Send a new code</button>
              )}
              {canPassword && (
                <button type="button" onClick={() => { setError(""); setStep("password"); }} className="underline underline-offset-4 hover:text-pink-deep">Use password</button>
              )}
            </div>
          )}
        </motion.form>
      </AnimatePresence>
      {/* Clerk draws its bot check here when it needs one. It has to exist before a sign-up starts. */}
      <div id="clerk-captcha" data-cl-size="flexible" className="mt-4 empty:hidden" />
      <p className="mt-6 text-[13px] leading-[1.5] text-muted">
        By continuing you agree to our <a href={RULES_PATH} target="_blank" className="text-ink underline underline-offset-2">rules</a> and{" "}
        <a href={PRIVACY_PATH} target="_blank" className="text-ink underline underline-offset-2">privacy notice</a>.
      </p>
    </div>
  );
}

function Password({ fresh, value, error, onChange }: { fresh: boolean; value: string; error: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const done = value.length >= PASSWORD_MIN;
  return (
    <>
      <label htmlFor="auth-password" className="block text-[15px] leading-none">Password</label>
      <div className="relative mt-[10px]">
        <input
          id="auth-password"
          autoFocus
          type={open ? "text" : "password"}
          autoComplete={fresh ? "new-password" : "current-password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby="auth-error"
          className={cn(inputStyle, "h-[54px] !bg-card pr-14", error && "!border-pink-deep")}
        />
        <button type="button" aria-label={open ? "Hide password" : "Show password"} aria-pressed={open} onClick={() => setOpen((v) => !v)} className={cn("absolute right-1 top-[5px] grid h-11 w-11 place-items-center rounded-btn hover:text-ink", open ? "text-ink" : "text-muted")}>
          <Icon name="eye" />
        </button>
      </div>
      {fresh && (
        <div className="mt-3 flex items-center gap-3">
          <span aria-hidden="true" className="h-[5px] flex-1 overflow-hidden rounded-pill bg-tag">
            <span className={cn("block h-full origin-left rounded-pill transition-[transform,background-color] duration-300", done ? "bg-[#15803D]" : "bg-pink")} style={{ transform: `scaleX(${Math.min(1, value.length / PASSWORD_MIN)})` }} />
          </span>
          <span className={cn("text-[13px] tabular-nums", done ? "text-[#15803D]" : "text-muted")}>
            {done ? <Icon name="check" className="h-4 w-4" width={2.6} /> : `${value.length} of ${PASSWORD_MIN} characters`}
          </span>
        </div>
      )}
    </>
  );
}

/** One real field under six boxes, so pasting and the phone's "from Messages" suggestion both work. */
function Code({ value, error, busy, onChange }: { value: string; error: boolean; busy: boolean; onChange: (v: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [focus, setFocus] = useState(false);
  // Wrong code: straight back to an empty first box.
  useEffect(() => {
    if (!busy) input.current?.focus();
  }, [busy]);
  return (
    <motion.div className="relative" animate={error ? { x: [0, -8, 7, -5, 3, 0] } : { x: 0 }} transition={{ duration: 0.4 }}>
      <input
        ref={input}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        inputMode="numeric"
        autoComplete="one-time-code"
        aria-label="Six-digit code"
        aria-describedby="auth-error"
        disabled={busy}
        className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
      />
      <div aria-hidden="true" className="grid grid-cols-6 gap-2">
        {Array.from({ length: CODE_LENGTH }, (_, i) => (
          <span
            key={i}
            className={cn(
              "grid h-[62px] place-items-center rounded-btn border bg-card text-p1 tabular-nums transition-colors duration-200",
              error ? "border-pink-deep" : focus && i === Math.min(value.length, CODE_LENGTH - 1) ? "border-ink" : "border-transparent",
              busy && "opacity-50",
            )}
          >
            {value[i] ?? ""}
          </span>
        ))}
      </div>
    </motion.div>
  );
}

function Spinner({ dark }: { dark?: boolean }) {
  return <span role="status" aria-label="Working" className={cn("h-5 w-5 animate-spin rounded-full border-2", dark ? "border-ink/20 border-t-ink" : "border-white/35 border-t-white")} />;
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 18 18" className="h-[18px] w-[18px]" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z" />
      <path fill="#FBBC05" d="M3.97 10.72a5.41 5.41 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33Z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z" />
    </svg>
  );
}
