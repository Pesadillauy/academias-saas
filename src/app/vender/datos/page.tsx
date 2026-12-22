import { guardarVendedor } from "@/acciones/tienda";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { EstadoTienda } from "@/componentes/tienda/EstadoTienda";
import { LogoTienda } from "@/componentes/tienda/Vendedor";
import { AreaTexto, Campo, Encabezado, Input, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { contextoVendedor, reglasTienda } from "@/lib/tienda";

export const metadata = { title: "Datos de tu tienda" };

export default async function DatosTienda({ searchParams }: PageProps<"/vender/datos">) {
  const [sp, { vendedor: v }, reglas] = await Promise.all([searchParams, contextoVendedor("/vender/datos"), reglasTienda()]);
  if (!v && !reglas?.recibe_vendedores) return <div className="vista"><Vacio titulo="Por ahora no estamos sumando vendedores nuevos" /></div>;
  const contenido = (
    <>
      <Encabezado titulo={v ? "Datos de tu tienda" : "Creá tu tienda"} subtitulo="Esto lo puede ver cualquiera que entre a la tienda." />
      <Avisos sp={sp} />
      {v && <EstadoTienda v={v} />}
      <form action={guardarVendedor}>
        <Tarjeta className="grid gap-5 p-5 md:grid-cols-2">
          <Campo etiqueta="Nombre de tu marca o tienda"><Input name="nombre" required minLength={2} maxLength={80} defaultValue={v?.nombre} /></Campo>
          <div className="flex items-end gap-4">{v?.logo_url && <LogoTienda nombre={v.nombre} url={v.logo_url} />}<div className="min-w-0 flex-1"><Campo etiqueta="Logo (opcional)"><Input name="logo" type="file" accept="image/jpeg,image/png,image/webp" /></Campo></div></div>
          <div className="md:col-span-2"><Campo etiqueta="Qué vendés"><AreaTexto name="descripcion" maxLength={600} defaultValue={v?.descripcion ?? ""} placeholder="Contá en pocas líneas qué productos tenés y para quién son." /></Campo></div>
          <Campo etiqueta="WhatsApp para ventas" ayuda="Ahí te llegan las consultas, con el producto que vieron."><Input name="whatsapp" type="tel" defaultValue={v?.whatsapp ? "+" + v.whatsapp : ""} placeholder="+598 99 123 456" /></Campo>
          <Campo etiqueta="Tu página (opcional)" ayuda="Si no tenés WhatsApp, cargá tu página."><Input name="sitio" inputMode="url" autoCapitalize="none" defaultValue={v?.sitio ?? ""} placeholder="www.tumarca.com" /></Campo>
          <Campo etiqueta="Ciudad"><Input name="ciudad" maxLength={80} defaultValue={v?.ciudad ?? ""} /></Campo>
          <Campo etiqueta="Envíos"><Input name="envios" maxLength={200} defaultValue={v?.envios ?? ""} placeholder="A todo Uruguay por agencia" /></Campo>
          <div className="md:col-span-2"><BotonEnvio>{v ? "Guardar" : "Crear mi tienda"}</BotonEnvio></div>
        </Tarjeta>
      </form>
    </>
  );
  return v ? contenido : <div className="mx-auto w-full max-w-3xl px-4 py-8">{contenido}</div>;
}
