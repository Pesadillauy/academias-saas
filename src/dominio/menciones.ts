/** Usuarios como los guarda la base: minúsculas, números, punto y guion bajo. */
const PARTES = /(#[\p{L}\d]+|(?<![\w.@])@[a-z0-9_.]{3,30})/giu;

export interface Parte { texto: string; href?: string }

/** Separa un texto en tramos y le pone enlace a cada #etiqueta y @usuario. */
export function partirTexto(texto: string): Parte[] {
  return texto.split(PARTES).flatMap((x, i): Parte[] => {
    if (!x) return [];
    if (i % 2 === 0) return [{ texto: x }];
    if (x[0] === "#") return [{ texto: x, href: "/comunidad?tag=" + encodeURIComponent(x.slice(1)) }];
    // "@ana." al final de una frase menciona a @ana.
    const usuario = x.slice(1).replace(/\.+$/, "");
    return [{ texto: "@" + usuario, href: "/perfil/" + usuario.toLowerCase() }, ...(usuario.length < x.length - 1 ? [{ texto: x.slice(usuario.length + 1) }] : [])];
  });
}

/** Lo que se está escribiendo después de una @ al final del texto, o null. */
export function mencionEnCurso(texto: string): string | null {
  return /(?:^|[^\w.@])@([a-z0-9_.]{1,30})$/i.exec(texto)?.[1].toLowerCase() ?? null;
}

export function completarMencion(texto: string, usuario: string): string {
  return texto.replace(/@[a-z0-9_.]{1,30}$/i, "@" + usuario + " ");
}
