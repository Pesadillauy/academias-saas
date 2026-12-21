"use client";
import { useEffect, useState } from "react";
import Image from "next/image";

export function FotoTrabajo() {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  return (
    <div>
      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-5 text-sm text-stone-600 focus-within:ring-2">
        <span className="rounded-full bg-stone-900 px-5 py-3 font-semibold text-white">{url ? "Cambiar foto" : "＋ Agregar foto"}</span>
        <span>JPG, PNG o WebP · Hasta 5 MB</span>
        <input
          className="sr-only"
          required
          name="foto"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const f = e.target.files?.[0];
            const invalida =
              f &&
              (f.size > 5242880 ||
                !["image/jpeg", "image/png", "image/webp"].includes(f.type));
            setError(
              invalida ? "Elegí una imagen JPG, PNG o WebP de hasta 5 MB." : "",
            );
            if (invalida) e.target.value = "";
            setUrl(f && !invalida ? URL.createObjectURL(f) : "");
          }}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {url && (
        <Image
          unoptimized
          src={url}
          width={400}
          height={300}
          alt="Vista previa"
          className="mt-3 max-h-60 w-full rounded-xl bg-fondo object-contain"
        />
      )}
    </div>
  );
}
