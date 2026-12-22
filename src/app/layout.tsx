import { Region } from "@/componentes/comun/Region";
import type { Metadata, Viewport } from "next";
import { GuardarInstalacion } from "@/componentes/app/GuardarInstalacion";
import { InvitarInstalar } from "@/componentes/app/InvitarInstalar";
import { AvisoCookies } from "@/componentes/cuidado/AvisoCookies";
import { Splash } from "@/componentes/marca/Splash";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { Cabecera } from "@/componentes/comun/Cabecera";
import { IMAGEN_COMPARTIR } from "@/lib/seo";
import { Pie } from "@/componentes/comun/Pie";
import { env, supabaseConfigurado } from "@/lib/env";
import { enPortugues } from "@/idiomas/idioma";
import { urlSitio } from "@/lib/rutas";
import "./globals.css";
import "./academia.css";
import "./vivos.css";
import "./marca.css";
import "./inicio.css";
import "./instalar.css";
import "@/componentes/trabajo/trabajo.css";
import "@/componentes/mensajes/mensajes.css";
import "@/componentes/avisos/avisos.css";
import "@/componentes/cuidado/cuidado.css";
import "@/componentes/invitar/invitar.css";

const sans = Inter({ variable: "--font-inter", subsets: ["latin"] });
const display = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], weight: ["500", "600", "700", "800"] });

export const metadata: Metadata = {
  metadataBase: new URL(urlSitio("", env.NEXT_PUBLIC_SITIO_URL)),
  title: { default: "PulsoLook · El ritmo detrás de cada look", template: "%s · PulsoLook" },
  description: "Cursos de barbería, uñas, peluquería, colorimetría y estética con módulos que se desbloquean por mérito y clases en vivo.",
  applicationName: "PulsoLook",
  appleWebApp: { title: "PulsoLook", statusBarStyle: "black" },
  openGraph: { type: "website", siteName: "PulsoLook", locale: "es_UY", title: "PulsoLook · El ritmo detrás de cada look", description: "Cursos, academias y comunidad de barbería, peluquería, colorimetría, uñas y estética.", images: [{ url: urlSitio(IMAGEN_COMPARTIR, env.NEXT_PUBLIC_SITIO_URL), width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image" },
  ...(env.GOOGLE_VERIFICACION && { verification: { google: env.GOOGLE_VERIFICACION } }),
};
export const viewport: Viewport = { themeColor: "#0B0C0E", colorScheme: "dark", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={enPortugues() ? "pt-BR" : "es"} suppressHydrationWarning className={`${sans.variable} ${display.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <GuardarInstalacion />
        <Splash />
        {supabaseConfigurado ? (
          <>
            <Region /><Cabecera />
            <main className="flex-1">{children}</main>
            <Pie />
            <InvitarInstalar />
            <AvisoCookies />
          </>
        ) : (
          <main className="mx-auto max-w-xl flex-1 p-10">
            <h1 className="font-display text-2xl font-semibold">Falta configurar Supabase</h1>
            <p className="mt-2 text-sm text-stone-600">
              Copiá <code>.env.example</code> a <code>.env.local</code>, completá <code>NEXT_PUBLIC_SUPABASE_URL</code> y{" "}
              <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, aplicá las migraciones de <code>supabase/migrations</code> y reiniciá el servidor.
            </p>
          </main>
        )}
      </body>
    </html>
  );
}
