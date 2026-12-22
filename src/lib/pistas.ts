import pistas from "@/app/laboratorio/temas.json";

export type Pista = (typeof pistas)[number];
export { pistas };
export const buscarPista = (archivo: unknown) => pistas.find((p) => p.archivo === archivo);
