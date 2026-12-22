/** Las fotos del celular pesan más que el límite de subida: se achican acá antes de enviarlas. */
export async function achicarFoto(archivo: File, lado = 1920): Promise<File> {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const escala = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
    if (escala === 1 && archivo.size < 2000000 && /^image\/(jpeg|png|webp)$/.test(archivo.type)) return archivo;
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(img.naturalWidth * escala);
    lienzo.height = Math.round(img.naturalHeight * escala);
    const ctx = lienzo.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, lienzo.width, lienzo.height);
    ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
    const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, "image/jpeg", 0.88));
    if (!blob) throw new Error("Sin imagen");
    return new File([blob], "foto.jpg", { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** XHR en lugar de fetch porque informa el avance. */
export function subirVideo(url: string, archivo: File, avance: (porcentaje: number) => void): Promise<boolean> {
  return new Promise((listo) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    // Los MOV del iPhone usan el mismo contenedor que MP4.
    x.setRequestHeader("Content-Type", archivo.type === "video/webm" ? "video/webm" : "video/mp4");
    x.upload.onprogress = (e) => e.lengthComputable && avance(Math.round((e.loaded / e.total) * 100));
    x.onload = () => listo(x.status < 300);
    x.onerror = x.onabort = () => listo(false);
    x.send(archivo);
  });
}
