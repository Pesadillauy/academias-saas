import "server-only";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import type { PlanCreador } from "@/dominio/planes/limites";
import type { Tema } from "@/componentes/tema/ProveedorTema";

export interface AcademiaPanel {
  id: string;
  slug: string;
  nombre: string;
  descripcion: string | null;
  logo_url: string | null;
  portada_url: string | null;
  tema: Tema;
  redes: unknown;
  verificada: boolean;
  tipo: "personal" | "estudio";
  plan: PlanCreador;
}

const SELECT_ACADEMIA =
  "id, slug, nombre, descripcion, logo_url, portada_url, tema, redes, verificada, tipo, planes(slug, nombre, max_cursos_publicados, max_instructores, max_participantes_vivo, grabacion_vivos, marca_personalizada, destacado_catalogo, comision_bps)";

interface FilaAcademia extends Omit<AcademiaPanel, "plan"> {
  planes: PlanCreador | null;
}

/** Usuario logueado + academias donde es miembro. Redirige si no hay sesión. */
export async function contextoCreador(academiaId?: string | null) {
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/ingresar?siguiente=/panel");

  const { data: miembros } = await supabase
    .from("academia_miembros")
    .select(`rol, academias(${SELECT_ACADEMIA})`)
    .eq("perfil_id", auth.user.id);

  const academias = ((miembros ?? []) as unknown as { rol: string; academias: FilaAcademia | null }[])
    .filter((m) => m.academias)
    .map((m) => {
      const { planes, ...resto } = m.academias!;
      return { ...resto, plan: planes!, rol: m.rol } as AcademiaPanel & { rol: string };
    });

  const academia = academias.find((a) => a.id === academiaId) ?? academias[0] ?? null;
  return { supabase, usuario: auth.user, academias, academia };
}

/** Igual que contextoCreador pero exige academia; si no hay, manda a crearla. */
export async function contextoConAcademia(academiaId?: string | null) {
  const ctx = await contextoCreador(academiaId);
  if (!ctx.academia) redirect("/panel/academia/nueva");
  return { ...ctx, academia: ctx.academia };
}

export function primerValor(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}
