import { AreaTexto, Campo, Input, Selector } from "@/componentes/ui/basicos";
import { MAX_PREGUNTAS, MODALIDADES, type Ficha } from "@/dominio/ficha";

const Renglones = ({ nombre, etiqueta, valor, ejemplo }: { nombre: string; etiqueta: string; valor: string[]; ejemplo: string }) => (
  <Campo etiqueta={etiqueta} ayuda="Uno por línea, hasta 12.">
    <AreaTexto name={nombre} rows={5} maxLength={2420} defaultValue={valor.join("\n")} placeholder={ejemplo} />
  </Campo>
);

/** Lo que ve quien todavía no se inscribió. Todo es opcional: lo vacío no se muestra. */
export function CamposFicha({ v }: { v: Ficha }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <Campo etiqueta="Modalidad">
          <Selector name="modalidad" defaultValue={v.modalidad}>{Object.entries(MODALIDADES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</Selector>
        </Campo>
        <Campo etiqueta="Lugar" ayuda="Solo se muestra si hay clases presenciales."><Input name="lugar" maxLength={160} defaultValue={v.lugar} placeholder="Ej: Pocitos, Montevideo" /></Campo>
        <Campo etiqueta="Próximo inicio" ayuda="Se deja de mostrar cuando pasa la fecha."><Input name="inicio" type="date" defaultValue={v.inicio} /></Campo>
        <Campo etiqueta="Días y horario"><Input name="horario" maxLength={120} defaultValue={v.horario} placeholder="Ej: martes y jueves de 19 a 22" /></Campo>
        <Campo etiqueta="Duración"><Input name="duracion" maxLength={80} defaultValue={v.duracion} placeholder="Ej: 6 semanas, 10 clases" /></Campo>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Renglones nombre="logros" etiqueta="Qué va a lograr quien lo haga" valor={v.logros} ejemplo={"Elegir los productos según cada cliente\nHacer tu primer trabajo completo"} />
        <Renglones nombre="para_quien" etiqueta="Para quién es" valor={v.para_quien} ejemplo={"Empezás de cero y querés trabajar de esto\nYa trabajás y querés mejorar la técnica"} />
      </div>
      <Renglones nombre="materiales" etiqueta="Qué necesita tener" valor={v.materiales} ejemplo={"Herramientas propias\nUna persona para practicar"} />
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Preguntas frecuentes</legend>
        {Array.from({ length: MAX_PREGUNTAS }, (_, i) => (
          <div key={i} className="grid gap-2 md:grid-cols-[1fr_2fr]">
            <Input name="pregunta" maxLength={160} aria-label={`Pregunta ${i + 1}`} defaultValue={v.preguntas[i]?.pregunta} placeholder={i ? "Otra pregunta" : "Ej: ¿Necesito experiencia?"} />
            <AreaTexto name="respuesta" rows={2} maxLength={600} aria-label={`Respuesta ${i + 1}`} defaultValue={v.preguntas[i]?.respuesta} className="min-h-10" placeholder="Respuesta" />
          </div>
        ))}
      </fieldset>
    </div>
  );
}
