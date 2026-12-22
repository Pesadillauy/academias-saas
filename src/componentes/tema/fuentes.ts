import { Oswald, Playfair_Display } from "next/font/google";

// Letras para el estilo propio de cada perfil. La marca PulsoLook sigue con Plus Jakarta Sans.
const clasica = Playfair_Display({ variable: "--font-clasica", subsets: ["latin"], weight: ["600", "700"], preload: false });
const cartel = Oswald({ variable: "--font-cartel", subsets: ["latin"], weight: ["600", "700"], preload: false });
export const FUENTES = { moderna: "", clasica: clasica.variable, cartel: cartel.variable };
