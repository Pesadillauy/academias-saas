/** Foto de perfil o, si no hay, la inicial. */
export function Avatar({ nombre, foto, t = 40 }: { nombre?: string | null; foto?: string | null; t?: number }) {
  const url = foto && /^https?:\/\//i.test(foto) ? foto : null;
  return (
    <span className="avatar" style={{ width: t, height: t, fontSize: t * 0.42, ...(url && { backgroundImage: `url(${JSON.stringify(url)})` }) }} aria-hidden>
      {!url && (nombre?.trim().slice(0, 1).toUpperCase() || "P")}
    </span>
  );
}
