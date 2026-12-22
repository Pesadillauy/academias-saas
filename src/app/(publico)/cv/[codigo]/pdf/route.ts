import { nombreArchivo } from "@/dominio/curriculum";
import { verCurriculum } from "@/lib/curriculum";
import { curriculumPdf } from "@/servicios/curriculum-pdf";

export async function GET(_: Request, { params }: RouteContext<"/cv/[codigo]/pdf">) {
  const r = await verCurriculum((await params).codigo);
  if (!r) return new Response("Este currículum no está disponible.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return new Response(new Uint8Array(await curriculumPdf(r.cv)), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${nombreArchivo(r.cv.nombre)}"`, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" },
  });
}
