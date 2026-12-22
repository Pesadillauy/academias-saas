"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function Reintentar() {
  const router = useRouter();
  const [cargando, iniciar] = useTransition();
  return <button type="button" className="primary-link" disabled={cargando} onClick={() => iniciar(() => router.refresh())}>{cargando ? "Cargando…" : "Reintentar"}</button>;
}
