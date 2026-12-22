import { Logo } from "./Logo";

/** Pantalla de carga: logo y barra en loop de 1,2 s. */
export function Carga() {
  return (
    <div className="pl-cargando" role="status">
      <Logo />
      <div className="pl-carga" aria-hidden="true"><i /></div>
      <span className="sr-only">Cargando</span>
    </div>
  );
}
