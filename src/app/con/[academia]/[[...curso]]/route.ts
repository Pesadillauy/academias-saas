import type { NextRequest } from "next/server";
import { llegar } from "@/servicios/llegadas";

/** Enlace propio de una academia: /con/<academia> o /con/<academia>/<curso>. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ academia: string; curso?: string[] }> }) {
  const { academia, curso } = await params;
  return llegar(req, { academia, curso: curso?.[0] });
}
