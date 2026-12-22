"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Vuelve a pedir la página hasta que llega el pago, durante dos minutos. También renueva las pestañas que se trajeron antes de tener el acceso. */
export function EsperarPago() {
  const router = useRouter();
  useEffect(() => {
    let veces = 0;
    const id = setInterval(() => {
      if (document.hidden) return;
      if (++veces > 30) return clearInterval(id);
      router.refresh();
    }, 4000);
    return () => clearInterval(id);
  }, [router]);
  return null;
}
