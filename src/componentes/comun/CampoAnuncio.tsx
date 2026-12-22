"use client";
import { PARAMETRO_ANUNCIO } from "@/dominio/cookies";
import { useAnuncioDeVisita } from "@/lib/anuncio-visita";

/** Va en los formularios de ingreso y registro: lleva a la cuenta el anuncio por el que llegó en esta visita. */
export function CampoAnuncio() {
  return <input type="hidden" name={PARAMETRO_ANUNCIO} value={useAnuncioDeVisita()} />;
}
