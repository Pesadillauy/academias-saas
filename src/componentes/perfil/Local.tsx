import { Icono } from "@/componentes/ui/Icono";
import { comoLlegar, type FichaLocal } from "@/dominio/ficha-local";
import "./perfil.css";

/** El local físico: fotos, dirección, horario y cómo llegar. */
export function Local({ local }: { local: FichaLocal }) {
  const mapa = comoLlegar(local), lugar = [local.direccion, local.ciudad].filter(Boolean).join(", ");
  return (
    <div className="local">
      {local.fotos.length > 0 && (
        <div className="local-fotos" data-cantidad={local.fotos.length}>
          {local.fotos.map((f, i) => (
            <a key={f} href={f} target="_blank" rel="noopener noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f} alt={`${local.nombre ?? "El local"}, foto ${i + 1}`} loading="lazy" />
            </a>
          ))}
        </div>
      )}
      <div className="local-datos">
        {local.nombre && <h3>{local.nombre}</h3>}
        {lugar && <p><Icono n="lugar" /><span>{lugar}</span></p>}
        {local.horario && <p><Icono n="reloj" /><span className="whitespace-pre-line">{local.horario}</span></p>}
        {mapa && <a className="local-mapa" href={mapa} target="_blank" rel="noopener noreferrer">Cómo llegar</a>}
      </div>
    </div>
  );
}
