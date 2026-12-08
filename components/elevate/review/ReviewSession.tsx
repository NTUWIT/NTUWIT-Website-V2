"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { CheckItem } from "@/components/elevate/player/Items";
import { post } from "@/components/elevate/player/post";
import type { PublicItem } from "@/lib/elevate/mark";

/** Up to ten due items. Five answered closes the session for XP and the streak. */
export function ReviewSession({ slug, items }: { slug: string; items: PublicItem[] }) {
  const answered = useRef(new Set<string>());
  const [n, setN] = useState(0);
  const [closed, setClosed] = useState(false);

  const onResult = (id: string) => () => {
    answered.current.add(id);
    setN(answered.current.size);
    if (!closed && answered.current.size >= 5) {
      setClosed(true);
      void post("/api/elevate/review", { action: "complete", itemIds: [...answered.current] });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-sm text-[var(--el-ink-3)]">
        <span aria-live="polite">{n} of {items.length} answered</span>
        {closed && <span className="text-[var(--el-pink)]">Session counted</span>}
      </div>
      <div className="el-progress" aria-hidden><span style={{ transform: `scaleX(${items.length ? n / items.length : 0})` }} /></div>
      {items.map((item, i) => <CheckItem key={item.id} item={item} slug={slug} index={i} onResult={onResult(item.id)} />)}
      {n === items.length && <Link href="/elevate/home" className="el-btn">Back to your dashboard</Link>}
    </div>
  );
}
