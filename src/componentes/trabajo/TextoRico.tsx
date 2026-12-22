import Link from "@/componentes/ui/Enlace";
import { partirTexto } from "@/dominio/menciones";

export function TextoRico({ texto }: { texto: string }) {
  return partirTexto(texto).map((p, i) => (p.href ? <Link key={i} href={p.href}>{p.texto}</Link> : p.texto));
}
