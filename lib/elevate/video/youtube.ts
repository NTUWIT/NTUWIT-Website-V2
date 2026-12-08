/**
 * The YouTube IFrame Player API, loaded only when a learner presses play.
 * The iframe itself is served from youtube-nocookie.com.
 */
type YTPlayer = { getCurrentTime(): number; getDuration(): number; seekTo(s: number, allowSeekAhead: boolean): void; destroy(): void };
type YTNamespace = {
  Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer;
  PlayerState: { PLAYING: number; PAUSED: number; ENDED: number };
};
declare global {
  interface Window { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void }
}

let loading: Promise<YTNamespace> | null = null;

export function loadYouTube(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  loading ??= new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT!); };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => { loading = null; reject(new Error("YouTube did not load")); };
    document.head.appendChild(s);
  });
  return loading;
}

/**
 * Mounts a player and reports the furthest point reached. `save` runs on
 * pause, on end and when the page is hidden. Returns the controls the
 * notepad's Timestamp block uses, plus a cleanup.
 */
export async function mountPlayer(el: HTMLElement, opts: {
  videoId: string;
  title?: string;
  start: number;
  end?: number;
  onProgress: (furthest: number, duration: number) => void;
  save: (furthest: number) => void;
}): Promise<Mounted> {
  const YT = await loadYouTube();
  let furthest = opts.start;
  let timer: ReturnType<typeof setInterval> | undefined;
  const sample = () => {
    const t = player.getCurrentTime();
    if (t > furthest) furthest = t;
    opts.onProgress(furthest, opts.end ?? player.getDuration());
  };
  const flush = () => { sample(); opts.save(furthest); };
  const player = new YT.Player(el, {
    host: "https://www.youtube-nocookie.com",
    videoId: opts.videoId,
    playerVars: { start: opts.start, end: opts.end, autoplay: 1, rel: 0, cc_load_policy: 1, playsinline: 1 },
    events: {
      onStateChange: (e: { data: number }) => {
        clearInterval(timer);
        if (e.data === YT.PlayerState.PLAYING) timer = setInterval(sample, 3000);
        if (e.data === YT.PlayerState.PAUSED || e.data === YT.PlayerState.ENDED) flush();
      },
    },
  });
  const onHide = () => { if (document.visibilityState === "hidden") flush(); };
  document.addEventListener("visibilitychange", onHide);
  const mounted: Mounted = {
    videoId: opts.videoId,
    title: opts.title ?? "",
    time: () => player.getCurrentTime?.() ?? opts.start,
    seek: (s) => player.seekTo?.(s, true),
    destroy: () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onHide);
      if (current === mounted) current = null;
      player.destroy();
    },
  };
  current = mounted;
  return mounted;
}

export type Mounted = { videoId: string; title: string; time(): number; seek(s: number): void; destroy(): void };
/** The player most recently started on this page, so a note can stamp its time. */
export let current: Mounted | null = null;

/** A Timestamp block asks the page's player for that video to seek. */
export const SEEK = "el:seek";
export type SeekDetail = { videoId: string; seconds: number };
export const seek = (d: SeekDetail) => window.dispatchEvent(new CustomEvent<SeekDetail>(SEEK, { detail: d }));
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Watched means 90% of the clip, measured from its start. */
export const watched = (furthest: number, start: number, end: number) => end > start && (furthest - start) / (end - start) >= 0.9;
