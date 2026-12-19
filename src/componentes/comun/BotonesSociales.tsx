import { entrarConProveedor } from "@/acciones/auth";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";

function LogoGoogle() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.81z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.9l-3.88-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.29 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.29a12 12 0 0 0 0 10.78l4-3.1z" />
      <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l4 3.1C6.23 6.88 8.88 4.77 12 4.77z" />
    </svg>
  );
}

export function LogoApple() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="currentColor">
      <path d="M16.37 12.73c-.03-2.6 2.12-3.85 2.22-3.91-1.21-1.77-3.09-2.01-3.76-2.04-1.6-.16-3.12.94-3.93.94-.81 0-2.06-.92-3.39-.89-1.74.03-3.35 1.01-4.25 2.57-1.81 3.14-.46 7.79 1.3 10.34.86 1.25 1.89 2.65 3.23 2.6 1.3-.05 1.79-.84 3.36-.84 1.57 0 2.01.84 3.38.81 1.4-.02 2.28-1.27 3.13-2.52.99-1.45 1.39-2.85 1.42-2.92-.03-.01-2.72-1.04-2.75-4.14zM13.8 5.1c.71-.87 1.2-2.07 1.06-3.27-1.03.04-2.28.69-3.02 1.55-.66.76-1.24 1.99-1.09 3.17 1.15.09 2.33-.58 3.05-1.45z" />
    </svg>
  );
}

/** "Continuar con Google": crea la cuenta si no existe, o ingresa si ya existe. */
export function BotonesSociales({ origen, siguiente }: { origen: "ingresar" | "registro"; siguiente?: string }) {
  const proveedores = [
    { id: "google", texto: "Continuar con Google", logo: <LogoGoogle />, clase: "border border-borde bg-white text-stone-900 hover:bg-stone-50" },
    // Apple queda para más adelante (requiere Apple Developer Program). Para activarlo, sumar:
    // { id: "apple", texto: "Continuar con Apple", logo: <LogoApple />, clase: "bg-black text-white hover:bg-stone-800" },
  ];
  return (
    <div className="space-y-3">
      {proveedores.map((p) => (
        <form key={p.id} action={entrarConProveedor}>
          <input type="hidden" name="proveedor" value={p.id} />
          <input type="hidden" name="origen" value={origen} />
          <input type="hidden" name="siguiente" value={siguiente ?? ""} />
          <BotonEnvio variante="fantasma" className={`w-full py-2.5 ${p.clase}`} textoCargando="Conectando…">
            {p.logo}
            {p.texto}
          </BotonEnvio>
        </form>
      ))}
    </div>
  );
}
