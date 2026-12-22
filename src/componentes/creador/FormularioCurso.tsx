import { AreaTexto, Campo, Input, Selector } from "@/componentes/ui/basicos";

export interface RubroConCategorias { id: string; nombre: string; categorias: { id: string; nombre: string }[] }
export interface ValoresCurso {
  beneficios_compra?:string[]; desbloqueo_secuencial?:boolean; titulo?: string; slug?: string; subtitulo?: string | null; descripcion?: string | null; rubro_id?: string; categoria_id?: string | null;
  nivel?: string; modelo_acceso?: string; precio_centavos?: number; moneda?: string; portada_url?: string | null;
}

/** Campos compartidos entre "nuevo curso" y "editar curso". */
export function CamposCurso({ rubros, v = {} }: { rubros: RubroConCategorias[]; v?: ValoresCurso }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <Campo etiqueta="Título">
          <Input name="titulo" required minLength={3} maxLength={120} defaultValue={v.titulo} placeholder="Ej: Degradados desde cero" />
        </Campo>
        <Campo etiqueta="Dirección (opcional)" ayuda="Se genera a partir del título si lo dejás vacío.">
          <Input name="slug" defaultValue={v.slug} pattern="[a-z0-9-]*" placeholder="degradados-desde-cero" />
        </Campo>
      </div>
      <Campo etiqueta="Subtítulo">
        <Input name="subtitulo" maxLength={200} defaultValue={v.subtitulo ?? ""} />
      </Campo>
      <Campo etiqueta="Descripción">
        <AreaTexto name="descripcion" maxLength={5000} defaultValue={v.descripcion ?? ""} className="min-h-32" />
      </Campo>
      <div className="grid gap-4 md:grid-cols-3">
        <Campo etiqueta="Rubro">
          <Selector name="rubro_id" required defaultValue={v.rubro_id ?? ""}>
            <option value="" disabled>Elegí…</option>
            {rubros.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
          </Selector>
        </Campo>
        <Campo etiqueta="Categoría (opcional)">
          <Selector name="categoria_id" defaultValue={v.categoria_id ?? ""}>
            <option value="">Sin categoría</option>
            {rubros.filter((r) => r.categorias.length).map((r) => (
              <optgroup key={r.id} label={r.nombre}>
                {r.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </optgroup>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta="Nivel">
          <Selector name="nivel" defaultValue={v.nivel ?? "inicial"}>
            <option value="inicial">Inicial</option>
            <option value="intermedio">Intermedio</option>
            <option value="avanzado">Avanzado</option>
          </Selector>
        </Campo>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Campo etiqueta="Cómo se accede">
          <Selector name="modelo_acceso" defaultValue={v.modelo_acceso ?? "pago_unico"}>
            <option value="pago_unico">Curso completo · Pago único</option>
            <option value="suscripcion">Incluido en la suscripción</option>
            <option value="pago_unico_o_suscripcion">Compra o suscripción</option>
            <option value="gratis">Gratis</option>
          </Selector>
        </Campo>
        <Campo etiqueta="Precio del curso completo" ayuda="Un solo pago por todas las clases. Ejemplo: 20.000.">
          <Input name="precio" inputMode="decimal" placeholder="20.000" defaultValue={v.precio_centavos != null ? v.precio_centavos / 100 : ""} />
        </Campo>
        <Campo etiqueta="Moneda de venta" ayuda="El alumno ve su moneda automáticamente.">
          <Selector name="moneda" defaultValue={v.moneda ?? "USD"}>
            {["USD", "UYU", "ARS", "MXN"].map((m) => <option key={m}>{m}</option>)}
          </Selector>
        </Campo>
      </div>
      <Campo etiqueta="Acceso a las clases" ayuda="Todas están incluidas. Elegí si se pueden abrir en cualquier orden.">
        <Selector name="avance" defaultValue={v.desbloqueo_secuencial===false?"libre":"secuencial"}>
         <option value="secuencial">Avance por mérito</option>
         <option value="libre">Todas desde el primer día</option>
        </Selector>
      </Campo>
      <Campo etiqueta="Beneficios de la compra completa" ayuda="Uno por línea, hasta 12. Solo para pago único. La academia se encarga de entregar los extras.">
        <AreaTexto name="beneficios_compra" rows={4} maxLength={1850} defaultValue={v.beneficios_compra?.join("\n")||""} placeholder={"Guía de técnicas en PDF\nDevolución individual del trabajo final"}/>
      </Campo>
      <Campo etiqueta="URL de portada">
        <Input name="portada_url" type="url" defaultValue={v.portada_url ?? ""} placeholder="https://…" />
      </Campo>
    </div>
  );
}

export const SELECT_RUBROS = "id, nombre, categorias(id, nombre)";
