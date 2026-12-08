"use client";

import { useEffect, useRef, useState } from "react";

import { youtubeId } from "@/lib/elevate/video/oembed";
import { mountPlayer, SEEK, watched, type Mounted, type SeekDetail } from "@/lib/elevate/video/youtube";

import { post } from "./post";
import type { PublicResource } from "./types";

type Props = {
  slug: string;
  nodeId: string;
  resource: PublicResource;
  start: number;
  end?: number;
  watchFor: string[];
  saved: number;
};

/**
 * Click-to-load poster: no YouTube script until play. Watching counts at 90%,
 * but only the check completes the node.
 */
export function VideoBlock({ slug, nodeId, resource, start, end, watchFor, saved }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [furthest, setFurthest] = useState(saved);
  const [duration, setDuration] = useState(end ?? resource.durationSec ?? 0);
  const id = youtubeId(resource.url);
  const embeddable = resource.embeddable !== false && !!id && !failed;
  const clipEnd = end ?? duration;
  const player = useRef<Mounted | null>(null);
  const [from, setFrom] = useState(start);
  const save = (seconds: number) => post("/api/elevate/progress", { action: "video", slug, nodeId, resource: resource.id, seconds }, { keepalive: true });

  // A Timestamp block in the notes seeks this video, starting it if needed.
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<SeekDetail>).detail;
      if (d.videoId !== id) return;
      if (player.current) player.current.seek(d.seconds);
      else { setFrom(d.seconds); setPlaying(true); }
      host.current?.scrollIntoView({ block: "center" });
    };
    window.addEventListener(SEEK, on);
    return () => window.removeEventListener(SEEK, on);
  }, [id]);

  useEffect(() => {
    if (!playing || !host.current || !id) return;
    let live = true;
    mountPlayer(host.current, {
      videoId: id,
      title: resource.title,
      start: from,
      end,
      onProgress: (f, d) => { setFurthest((x) => Math.max(x, f)); if (d) setDuration(d); },
      save,
    }).then((m) => (live ? (player.current = m) : m.destroy())).catch(() => setFailed(true));
    return () => { live = false; player.current?.destroy(); player.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, id]);

  const done = clipEnd > 0 && watched(furthest, start, clipEnd);
  const length = clipEnd ? `${Math.round((clipEnd - start) / 60)} min` : null;

  return (
    <section className="space-y-3" data-llm="content" data-llm-label={`Video: ${resource.title}`}>
      {embeddable ? (
        <div className="relative aspect-video overflow-hidden rounded-xl bg-[var(--el-surface-2)]">
          {playing ? (
            <div ref={host} className="absolute inset-0 h-full w-full [&>iframe]:h-full [&>iframe]:w-full" />
          ) : (
            <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0 flex items-center justify-center" aria-label={`Play ${resource.title}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- remote oEmbed poster, no optimiser needed */}
              {(resource.thumbnail ?? id) && <img src={resource.thumbnail ?? `https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" />}
              <span className="el-btn relative">Play{length && ` · ${length}`}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="el-card flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="el-card-title">{resource.title}</p>
            <p className="text-sm text-[var(--el-ink-3)]">{resource.provider}{length && ` · ${length}`}</p>
          </div>
          <div className="flex gap-3">
            <a href={resource.url} target="_blank" rel="noopener noreferrer" className="el-link">Watch on {resource.provider} <span className="el-arrow" aria-hidden>↗</span></a>
            <button type="button" className="el-btn el-btn-sm" disabled={done} onClick={() => { const s = clipEnd || start + 1; setFurthest(s); void save(s); }}>
              {done ? "Watched" : "I have watched this"}
            </button>
          </div>
        </div>
      )}
      {embeddable && (
        <div className="flex items-center justify-between text-sm text-[var(--el-ink-3)]">
          <span>{resource.title}</span>
          {done && <span className="text-[var(--el-pink)]">Watched</span>}
        </div>
      )}
      {watchFor.length > 0 && (
        <div>
          <p className="el-caption mb-2">Watch for</p>
          <ul className="list-disc space-y-1 pl-5 text-[var(--el-ink-2)]">{watchFor.map((w) => <li key={w}>{w}</li>)}</ul>
        </div>
      )}
    </section>
  );
}
