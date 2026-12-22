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
- `Presentacion`: promo de la portada para quien no ingresó. El video (`public/marca/promo.mp4`) omite las escenas con academias y cifras de ejemplo. En portugués se ve `promo-pt.mp4`, que se rehace con `marca/fuente/portada-pt.mjs`.

Las animaciones respetan `prefers-reduced-motion`. 

## Estilo propio de academias y perfiles
La marca PulsoLook (barra, pie, portada) no cambia. Dentro de su vitrina o perfil, cada quien elige logo, portada, colores, letra, esquinas y secciones.
- `src/dominio/estilo.ts`: valida el estilo y calcula la paleta. Los colores se aclaran lo necesario para que los textos lleguen a 4,5:1 y los botones a 3:1; hay una prueba que recorre toda la gama.
- `ProveedorTema` lo aplica, `CabeceraPerfil` lo muestra y `EditorEstilo` lo edita (`/panel/academia/[id]/marca` y `/perfil/editar/estilo`).
- Se guarda en `academias.tema` y `perfiles.estilo`. El punto de partida de cada rubro es un dato: `rubros.estilo` (`0013_perfiles_estilo.sql`).
