# Marca PulsoLook

Eslogan: "El ritmo detrás de cada look."

| Token (`src/app/globals.css`) | Valor | Uso |
|---|---|---|
| `--fondo` | `#0B0C0E` | Fondo base |
| `--tarjeta` | `#14171D` | Superficies |
| `--borde` | `#242933` | Bordes |
| `--texto` / `--suave` | `#F4F5F7` / `#8B93A3` | Texto principal / secundario |
| `--electrico` | `#00D1FF` | EN VIVO y llamadas a la acción, con texto `#0B0C0E` |
| `--oro` | `#D4AF37` | Logo, sección activa y acentos de marca |

Tipografía: Plus Jakarta Sans (títulos, 600-800, tracking -0.03em) e Inter (interfaz, 400-600).

Prohibido: ondas de electrocardiograma, brillos exagerados y pinceles de pintura artística.

## Dónde está cada pieza (`src/componentes/marca/`)
- `Logo`: barra superior y carga.
- `Splash`: primera apertura de cada pestaña (`layout.tsx`).
- `Carga`: `app/loading.tsx`.
- `CierreVivo`: sala del alumno cuando la clase termina. Si la clase se graba, muestra el procesamiento y después "Ver replay"; si no se graba, solo la salida.
- `Presentacion`: promo de la portada para quien no ingresó. El video (`public/marca/promo.mp4`) omite las escenas con academias y cifras de ejemplo.

Las animaciones respetan `prefers-reduced-motion`. El tema propio de cada academia sigue aplicándose con `ProveedorTema`.
