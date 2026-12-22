/** Las partes de una subida reanudable tienen que ser múltiplos de 256 KB; solo la última puede ser menor. */
const PARTE = 16 * 256 * 1024;

type Enviar = (url: string, parte: Blob, rango: string) => Promise<number>;
const enviarPorRed: Enviar = async (url, parte, rango) => (await fetch(url, { method: "PUT", body: parte, headers: { "Content-Range": rango } })).status;
const esperarMs = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Sube un video en partes, incluso mientras se está grabando (tamaño total desconocido hasta el final).
 * Así una clase de una hora no queda entera en la memoria del celular.
 */
export class SubidaPorPartes {
  private cola: Blob[] = [];
  private enCola = 0;
  private enviado = 0;
  private final = false;
  private curso: Promise<void> | null = null;

  constructor(private url: string, private alAvanzar?: (enviado: number) => void, private enviar: Enviar = enviarPorRed, private esperar = esperarMs) {}

  agregar(b: Blob) {
    if (this.final || !b.size) return;
    this.cola.push(b);
    this.enCola += b.size;
    this.iniciar().catch(() => {}); // terminar() informa la falla
  }

  /** Envía lo que falta con el total definitivo. Rechaza si no se pudo completar. */
  async terminar() {
    this.final = true;
    await this.curso?.catch(() => {});
    if (!this.enviado && !this.enCola) throw new Error("No hay video para subir.");
    await this.iniciar();
  }

  private iniciar() {
    return (this.curso ??= this.vaciar().finally(() => { this.curso = null; }));
  }

  private async vaciar() {
    // Siempre queda algo en la cola hasta terminar(): la última parte es la que lleva el total.
    while (this.enCola > PARTE || (this.final && this.enCola)) {
      const todo = new Blob(this.cola);
      const parte = todo.slice(0, PARTE);
      const ultima = this.final && parte.size === todo.size;
      const total = ultima ? String(this.enviado + parte.size) : "*";
      await this.conReintentos(parte, `bytes ${this.enviado}-${this.enviado + parte.size - 1}/${total}`, ultima);
      const llegoMientras = this.cola.slice(0);
      // Mientras se enviaba pudo entrar más video: se descarta solo lo ya enviado.
      this.cola = [new Blob(llegoMientras).slice(parte.size)];
      this.enCola -= parte.size;
      this.enviado += parte.size;
      this.alAvanzar?.(this.enviado);
    }
  }

  private async conReintentos(parte: Blob, rango: string, ultima: boolean) {
    for (let intento = 0; ; intento++) {
      const estado = await this.enviar(this.url, parte, rango).catch(() => 0);
      if (estado === 200 || estado === 201 || (estado === 308 && !ultima)) return;
      const definitivo = estado >= 400 && estado < 500 && estado !== 408 && estado !== 429;
      if (definitivo || intento >= 6) throw new Error("Se cortó la subida del video.");
      await this.esperar(Math.min(1000 * 2 ** intento, 20_000));
    }
  }
}

/** Pide al servidor una URL de subida o informa cómo terminó. */
export async function pedirSubida<T = { video: string; url: string }>(ruta: string, datos: Record<string, string>, alCerrar = false): Promise<T> {
  const r = await fetch(ruta, { method: "POST", headers: { "Content-Type": "application/json", "x-academias": "video" }, body: JSON.stringify(datos), keepalive: alCerrar });
  const cuerpo = (await r.json().catch(() => ({}))) as T & { mensaje?: string };
  if (!r.ok) throw new Error(cuerpo.mensaje || "No pudimos subir el video.");
  return cuerpo;
}
