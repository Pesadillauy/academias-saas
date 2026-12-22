import type { NextRequest } from "next/server";
import { llegar } from "@/servicios/llegadas";

/** Enlace de la publicidad de PulsoLook. Las campañas se crean en /admin/campanas. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ campana: string }> }) {
  return llegar(req, { campana: (await params).campana });
}
