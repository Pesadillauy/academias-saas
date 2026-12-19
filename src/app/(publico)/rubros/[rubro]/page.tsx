import { redirect } from "next/navigation";

/** URL amigable para SEO: /rubros/barberia → catálogo filtrado. */
export default async function Rubro({ params }: PageProps<"/rubros/[rubro]">) {
  const { rubro } = await params;
  redirect(`/explorar?rubro=${encodeURIComponent(rubro)}`);
}
