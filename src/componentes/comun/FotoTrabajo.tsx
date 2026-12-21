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
      <label className="block text-sm text-suave">
        Foto del trabajo · JPG, PNG o WebP hasta 5 MB
        <input
          className="mt-2 block w-full file:mr-3 file:rounded-lg file:bg-indigo-50 file:px-3 file:py-2 file:text-indigo-700"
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
