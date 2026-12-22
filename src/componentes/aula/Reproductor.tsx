import type { Reproduccion } from "@/adaptadores/video";

export function Reproductor({ r, vacio = "Este módulo no tiene video" }: { r: Reproduccion | null; vacio?: string }) {
  if (!r) return <div className="grid aspect-video place-items-center rounded-xl bg-tarjeta p-6 text-center text-sm text-suave">{vacio}</div>;
  if (r.tipo === "mux")
    return <iframe title="Video" src={`https://player.mux.com/${r.playbackId}?playback-token=${r.token}`} className="aspect-video w-full rounded-xl" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />;
  return <video src={r.url} controls playsInline className="aspect-video w-full rounded-xl bg-black" />;
}
