import { AsyncLocalStorage } from "node:async_hooks";
import http from "node:http";
import { BASE_PATH } from "@/lib/rutas";
import { ALMACEN, elegirIdioma } from "./idioma";

/**
 * Anota el idioma de cada pedido antes de que lo atienda Next, así cualquier texto del servidor lo puede leer
 * sin pasarlo de mano en mano. Es el mismo punto donde se enganchan las herramientas de medición (OpenTelemetry).
 */
export function anotarIdiomas() {
  const global = globalThis as { [ALMACEN]?: AsyncLocalStorage<unknown> };
  if (global[ALMACEN]) return;
  const almacen = (global[ALMACEN] = new AsyncLocalStorage());
  const emitir = http.Server.prototype.emit;
  http.Server.prototype.emit = function (this: http.Server, ...todo: unknown[]) {
    const seguir = () => Reflect.apply(emitir, this, todo);
    if (todo[0] !== "request") return seguir();
    const { headers, url = "" } = todo[1] as http.IncomingMessage;
    const ruta = url.split("?")[0].slice(BASE_PATH.length);
    return almacen.run({ idioma: elegirIdioma(ruta, headers.cookie, headers["accept-language"]), ruta }, seguir);
  } as typeof emitir;
}
