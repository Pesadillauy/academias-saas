import { guardarCalendario, prenderContenido, reintentarEnvio } from "@/acciones/contenido";
import { CopiarTexto } from "@/componentes/contenido/CopiarTexto";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { Campo, Encabezado, Selector, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { CANALES, CANALES_AUTOMATICOS, esCanal, pendientes, proximasFranjas, textoPara, type Canal, type Pieza } from "@/dominio/contenido";
import { conBase } from "@/lib/rutas";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { canalConectado, type ConfigContenido } from "@/servicios/contenido";
import "./contenido.css";

export const metadata = { title: "Contenido" };

interface Envio { id: string; pieza: string; canal: string; estado: "publicando" | "publicado" | "fallo"; error: string | null; publicado_en: string | null }
const fecha = (f: number | string) => new Date(f).toLocaleString("es-UY", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Montevideo" });

export default async function Contenido({ searchParams }: PageProps<"/admin/contenido">) {
  const sp = await searchParams;
  const db = await crearClienteServidor();
  const [{ data: config }, { data: lista }, { data: envios }] = await Promise.all([
    db.from("contenido_config").select("activo, activado_en, canales, horas, autor").maybeSingle<ConfigContenido>(),
    db.from("contenido_piezas").select("*").eq("activa", true).order("orden").returns<Pieza[]>(),
    db.from("contenido_envios").select("id, pieza, canal, estado, error, publicado_en").order("creado_en", { ascending: false }).limit(10000).returns<Envio[]>(),
  ]);
  if (!config) return <><Encabezado titulo="Contenido" /><Vacio titulo="Falta aplicar la migración 0024 en Supabase" /></>;
  const piezas = lista ?? [];
  const elegidos = config.canales.filter(esCanal);

  const rutas = [...new Set(piezas.flatMap((p) => [...p.archivos.map((a) => a.ruta), ...(p.portada ? [p.portada] : [])]))];
  const { data: firmadas } = rutas.length ? await db.storage.from("contenido").createSignedUrls(rutas, 3600) : { data: [] };
  const url = new Map((firmadas ?? []).map((f, i) => [rutas[i], f.signedUrl ?? undefined]));

  const ahora = new Date().getTime();
  const cuando = new Map<string, number>();
  for (const canal of elegidos) {
    const cola = pendientes(piezas, canal, new Set((envios ?? []).filter((e) => e.canal === canal).map((e) => e.pieza)));
    const franjas = proximasFranjas(config.horas, ahora, cola.length);
    cola.forEach((p, i) => cuando.set(`${p.id} ${canal}`, franjas[i]));
  }
  const fallos = (envios ?? []).filter((e) => e.estado === "fallo");
  const estadoDe = (p: Pieza, canal: Canal) => {
    const e = (envios ?? []).find((x) => x.pieza === p.id && x.canal === canal);
    if (e) return { publicado: `Salió ${e.publicado_en ? fecha(e.publicado_en) : ""}`, publicando: "Saliendo ahora", fallo: "No salió" }[e.estado];
    if (!CANALES[canal].red) return "Se sube a mano";
    const f = cuando.get(`${p.id} ${canal}`);
    return f ? (config.activo ? fecha(f) : `En cola: ${fecha(f)}`) : canalConectado(canal) ? "Sin elegir" : "Sin conectar";
  };

  return (
    <>
      <Encabezado titulo="Contenido" subtitulo="El material de PulsoLook y dónde se publica solo." />
      <Avisos sp={sp} />

      <Tarjeta className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="text-lg font-semibold">{config.activo ? "Está publicando solo" : "Está apagado"}</p>
          <p className="mt-1 text-sm text-suave">{config.activo ? "Una pieza por horario en cada lugar elegido, siguiendo el orden de abajo." : "No sale nada, ni en PulsoLook ni en las redes. Las fechas de abajo son las que tendría si lo prendés ahora."}</p>
        </div>
        <form action={prenderContenido}><input type="hidden" name="prender" value={config.activo ? "0" : "1"} /><BotonEnvio variante={config.activo ? "secundario" : "primario"} textoCargando="…">{config.activo ? "Apagar" : "Prender"}</BotonEnvio></form>
      </Tarjeta>

      {fallos.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-semibold">No salieron ({fallos.length})</h2>
          <div className="space-y-2">
            {fallos.map((e) => (
              <Tarjeta key={e.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                <div className="min-w-0"><p className="font-medium">{piezas.find((p) => p.id === e.pieza)?.titulo ?? e.pieza} · {esCanal(e.canal) ? CANALES[e.canal].nombre : e.canal}</p><p className="break-words text-suave">{e.error}</p></div>
                <form action={reintentarEnvio}><input type="hidden" name="id" value={e.id} /><BotonEnvio variante="secundario" textoCargando="…">Reintentar</BotonEnvio></form>
              </Tarjeta>
            ))}
          </div>
        </section>
      )}

      <h2 className="mb-3 mt-10 font-semibold">Dónde y cuándo</h2>
      <Tarjeta className="p-5">
        <form action={guardarCalendario} className="grid gap-5">
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-3 text-sm font-medium">Dónde se publica</legend>
            {CANALES_AUTOMATICOS.map((c) => {
              const conectado = canalConectado(c);
              return <label key={c} className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" name="canal" value={c} defaultChecked={conectado && elegidos.includes(c)} disabled={!conectado} className="size-5 accent-electrico" /><span>{CANALES[c].nombre}{!conectado && <span className="block text-suave">Falta conectar la cuenta</span>}</span></label>;
            })}
          </fieldset>
          <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <legend className="mb-3 text-sm font-medium">A qué hora (Uruguay)</legend>
            {[0, 1, 2].map((i) => (
              <Campo key={i} etiqueta={["Primera", "Segunda", "Tercera"][i]}>
                <Selector name="hora" defaultValue={config.horas[i] ?? ""}><option value="">No usar</option>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{`${String(h).padStart(2, "0")}:00`}</option>)}</Selector>
              </Campo>
            ))}
          </fieldset>
          <div><BotonEnvio>Guardar</BotonEnvio></div>
        </form>
      </Tarjeta>

      <h2 className="mb-3 mt-10 font-semibold">Material ({piezas.length})</h2>
      {!piezas.length && <Vacio titulo="Todavía no hay material cargado" />}
      <div className="piezas">
        {piezas.map((p) => {
          const canales = p.canales.filter(esCanal);
          const texto = textoPara("instagram_feed", p);
          return (
            <article key={p.id} className="pieza">
              <div className="medios" tabIndex={p.archivos.length > 1 ? 0 : undefined}>
                {p.archivos.map((a) => p.tipo === "video"
                  ? <video key={a.ruta} src={url.get(a.ruta)} poster={p.portada ? url.get(p.portada) : undefined} controls playsInline preload="none" aria-label={p.alt || p.titulo} />
                  // eslint-disable-next-line @next/next/no-img-element
                  : <img key={a.ruta} src={url.get(a.ruta)} alt={p.alt || p.titulo} loading="lazy" />)}
              </div>
              <div className="cuerpo">
                <div><h3>{p.titulo}</h3><small>{{ video: "Video", imagen: "Imagen", carrusel: `${p.archivos.length} fotos, deslizá para verlas` }[p.tipo]}{p.archivos[0].duracion ? ` de ${Math.round(p.archivos[0].duracion)} s` : ""}</small></div>
                <details><summary>Ver el texto</summary>{texto}</details>
                <ul>{canales.map((c) => <li key={c}><span>{CANALES[c].nombre}</span><span>{estadoDe(p, c)}</span></li>)}</ul>
                <div className="botones">
                  <CopiarTexto texto={texto} />
                  {p.archivos.map((a, i) => <a key={a.ruta} className="boton-2" href={url.get(a.ruta) ? `${url.get(a.ruta)}&download=${encodeURIComponent(a.ruta.split("/").pop()!)}` : conBase("/admin/contenido")}>Descargar{p.archivos.length > 1 ? ` ${i + 1}` : ""}</a>)}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
