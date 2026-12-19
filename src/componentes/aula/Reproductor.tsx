import type { Reproduccion } from "@/adaptadores/video";

export function Reproductor({ r }: { r: Reproduccion | null }) {
  if (!r) return <div className="grid aspect-video place-items-center rounded-xl bg-stone-900 text-sm text-stone-400">Este módulo no tiene video</div>;
  if (r.tipo === "mux")
    return <iframe src={`https://player.mux.com/${r.playbackId}?playback-token=${r.token}`} className="aspect-video w-full rounded-xl" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />;
  return <video src={r.url} controls playsInline className="aspect-video w-full rounded-xl bg-black" />;
}
