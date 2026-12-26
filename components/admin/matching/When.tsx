"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};
const format = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** A time in the organiser's own time zone, which the server cannot know. */
export function When({ at }: { at: string | null }) {
  const here = useSyncExternalStore(noop, () => true, () => false);
  if (!at) return null;
  return <time dateTime={at} className="tabular-nums">{here ? format.format(new Date(at)) : "…"}</time>;
}
