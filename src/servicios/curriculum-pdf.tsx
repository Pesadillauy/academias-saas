import "server-only";
import path from "node:path";
import { Document, Font, Image, Link, Page, Path, renderToBuffer, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import sharp from "sharp";
import { BARRA, LETRAS } from "@/componentes/marca/trazos";
import { fechaLarga, lineaCv, soloLatino } from "@/dominio/curriculum";
import { env } from "@/lib/env";
import { urlSitio } from "@/lib/rutas";
import type { Curriculum } from "@/servicios/curriculum";

const letra = (peso: 500 | 800) => path.join(process.cwd(), `src/servicios/fuentes/plus-jakarta-sans-latin-${peso}-normal.woff`);
Font.register({ family: "Jakarta", fonts: [{ src: letra(500), fontWeight: 500 }, { src: letra(800), fontWeight: 800 }] });
// No corta palabras, salvo las que no entran en una columna.
Font.registerHyphenationCallback((palabra) => (palabra.length > 24 ? palabra.match(/.{1,12}/g)! : [palabra]));

/**
 * Las fotos se guardan en WebP y el PDF necesita JPG. Solo abre nuestro almacenamiento y las fotos de Google:
 * una dirección escrita a mano no tiene que hacer que el servidor visite otros sitios.
 */
async function foto(url: string | null, ancho: number, alto: number): Promise<Buffer | null> {
  if (!url || url.includes("..") || ![`${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/`, "https://lh3.googleusercontent.com/"].some((o) => url.startsWith(o))) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(10_000), redirect: "error" });
    return r.ok ? await sharp(Buffer.from(await r.arrayBuffer()), { limitInputPixels: 35_000_000 }).rotate().resize(ancho, alto).flatten({ background: "#fff" }).jpeg({ quality: 82 }).toBuffer() : null;
  } catch {
    return null;
  }
}

const TINTA = "#15171b", SUAVE = "#4c5360", ORO = "#b8942a";
const s = StyleSheet.create({
  hoja: { fontFamily: "Jakarta", fontWeight: 500, fontSize: 10, lineHeight: 1.5, color: TINTA, paddingTop: 42, paddingHorizontal: 44, paddingBottom: 62 },
  cabeza: { flexDirection: "row", alignItems: "center", gap: 18, paddingBottom: 18, borderBottomWidth: 1.5, borderBottomColor: ORO },
  retrato: { width: 78, height: 78, borderRadius: 39 },
  nombre: { fontWeight: 800, fontSize: 26, lineHeight: 1.15, letterSpacing: -0.6 },
  titular: { fontSize: 12.5, marginTop: 3 },
  suave: { color: SUAVE, fontSize: 9.5 },
  cuerpo: { flexDirection: "row", gap: 30, marginTop: 20 },
  h2: { fontWeight: 800, fontSize: 12.5, marginBottom: 6 },
  bloque: { marginBottom: 18 },
  item: { marginBottom: 9 },
  fuerte: { fontWeight: 800 },
  enlace: { color: TINTA, textDecoration: "underline" },
  fotos: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pie: { position: "absolute", left: 44, right: 44, bottom: 26, flexDirection: "row", justifyContent: "space-between", alignItems: "center", fontSize: 8, color: SUAVE },
});
const Bloque = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => <View style={s.bloque}><Text style={s.h2} minPresenceAhead={40}>{titulo}</Text>{children}</View>;
const T = soloLatino;

export async function curriculumPdf(cv: Curriculum): Promise<Buffer> {
  const [retrato, ...fotos] = await Promise.all([foto(cv.foto, 320, 320), ...cv.trabajos.map((t) => foto(t.foto, 480, 600))]);
  const trabajos = cv.trabajos.flatMap((t, i) => (fotos[i] ? [{ ...t, jpg: fotos[i] }] : []));
  const enlace = (ruta: string) => urlSitio(ruta, env.NEXT_PUBLIC_SITIO_URL), linea = lineaCv(cv), direccion = enlace("/cv/" + cv.codigo);
  const lateral = cv.certificados.length || cv.cursos.length || cv.redes.length || cv.especialidades;
  const anchoFoto = lateral ? 101 : 163;
  return renderToBuffer(
    <Document title={`Currículum de ${cv.nombre}`} author={cv.nombre} creator="PulsoLook" producer="PulsoLook" language="es">
      <Page size="A4" style={s.hoja}>
        <View style={s.cabeza}>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          {retrato && <Image src={{ data: retrato, format: "jpg" }} style={s.retrato} />}
          <View style={{ flex: 1 }}>
            <Text style={s.nombre}>{T(cv.nombre)}</Text>
            {cv.titular && <Text style={s.titular}>{T(cv.titular)}</Text>}
            {linea ? <Text style={[s.suave, { marginTop: 3 }]}>{T(linea)}</Text> : null}
            {(cv.telefono || cv.correo) && <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 16, marginTop: 3 }}>
              {cv.telefono && <Link src={"tel:" + cv.telefono.replace(/[^\d+]/g, "")} style={s.enlace}>{cv.telefono}</Link>}
              {cv.correo && <Link src={"mailto:" + cv.correo} style={s.enlace}>{T(cv.correo)}</Link>}
            </View>}
          </View>
        </View>
        <View style={s.cuerpo}>
          <View style={{ flex: 1 }}>
            {cv.presentacion && <Bloque titulo="Sobre mí"><Text>{T(cv.presentacion)}</Text></Bloque>}
            {cv.busca && <Bloque titulo="Qué busco"><Text>{T(cv.busca)}</Text></Bloque>}
            {cv.experiencia.length > 0 && <Bloque titulo="Experiencia">{cv.experiencia.map((e, i) => <View key={i} style={s.item} wrap={false}><Text style={s.fuerte}>{T(e.puesto)}</Text>{(e.lugar || e.periodo) && <Text style={s.suave}>{T([e.lugar, e.periodo].filter(Boolean).join(" · "))}</Text>}{e.detalle && <Text>{T(e.detalle)}</Text>}</View>)}</Bloque>}
            {trabajos.length > 0 && <Bloque titulo="Trabajos"><View style={s.fotos}>{trabajos.map((t) => (
              // eslint-disable-next-line jsx-a11y/alt-text
              <Image key={t.id} src={{ data: t.jpg, format: "jpg" }} style={{ width: anchoFoto, height: anchoFoto * 1.25, borderRadius: 6 }} />
            ))}</View></Bloque>}
            {(cv.recomendaciones.length > 0 || cv.valoracion) && <Bloque titulo="Opiniones">
              {cv.recomendaciones.map((o) => <View key={o.id} style={s.item} wrap={false}><Text>“{T(o.texto)}”</Text><Text style={s.suave}>{T(`${o.autor}, docente en ${o.academia}`)}</Text></View>)}
              {cv.valoracion && <Text style={[s.item, s.fuerte]}>{`En sus cursos: ${cv.valoracion.promedio.toLocaleString("es-UY", { maximumFractionDigits: 1 })} de 5 (${cv.valoracion.cantidad} ${cv.valoracion.cantidad === 1 ? "opinión" : "opiniones"})`}</Text>}
              {cv.opiniones.map((o) => <View key={o.id} style={s.item} wrap={false}><Text>“{T(o.texto)}”</Text><Text style={s.suave}>{T(`${o.autor}, en ${o.curso}`)}</Text></View>)}
            </Bloque>}
          </View>
          {lateral ? <View style={{ width: 158 }}>
            {cv.certificados.length > 0 && <Bloque titulo="Certificados">{cv.certificados.map((c) => <View key={c.codigo} style={s.item} wrap={false}><Text style={s.fuerte}>{T(c.titulo)}</Text><Text style={s.suave}>{T(`${c.academia} · ${fechaLarga(c.fecha)}`)}</Text><Link src={enlace("/certificados/" + c.codigo)} style={[s.enlace, { fontSize: 9 }]}>{`Comprobar: ${c.codigo}`}</Link></View>)}</Bloque>}
            {cv.especialidades && <Bloque titulo="Especialidades"><Text>{T(cv.especialidades)}</Text></Bloque>}
            {cv.cursos.length > 0 && <Bloque titulo="Cursos que dicta">{cv.cursos.map((c) => <View key={c.ruta} style={s.item} wrap={false}><Link src={enlace(c.ruta)} style={[s.enlace, s.fuerte]}>{T(c.titulo)}</Link><Text style={s.suave}>{T(c.academia)}</Text></View>)}</Bloque>}
            {cv.redes.length > 0 && <Bloque titulo="Redes">{cv.redes.map((e) => <View key={e.red} style={{ marginBottom: 5 }} wrap={false}><Text style={s.suave}>{e.nombre}</Text><Link src={e.href} style={s.enlace}>{T(e.texto)}</Link></View>)}</Bloque>}
          </View> : null}
        </View>
        <View style={s.pie} fixed>
          <Svg viewBox="0 0 643.22 148.11" style={{ width: 61, height: 14 }}><Path d={BARRA} fill={ORO} />{LETRAS.map((d, i) => <Path key={i} d={d} fill={i < 5 ? ORO : TINTA} />)}</Svg>
          {cv.compartido && <Link src={direccion} style={{ color: SUAVE, textDecoration: "none" }}>{direccion.replace(/^https?:\/\//, "")}</Link>}
        </View>
      </Page>
    </Document>,
  );
}
