"use client";

import dynamic from "next/dynamic";

/** The BlockNote bundle is fetched only when this first renders (the rail opens). */
export const LazyNotepad = dynamic(() => import("./Notepad"), { ssr: false, loading: () => <div className="h-40 animate-pulse rounded-xl bg-[var(--el-surface-2)]" /> });
