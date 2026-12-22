# Publicidad de PulsoLook

Arma los videos, las imágenes y los textos para redes y anuncios. El resultado no va al repo: queda en `salida/` y en la carpeta del proyecto `pulsolook-publicidad/`.

```bash
npm install && npx playwright install chromium   # necesita además ffmpeg y python3 con numpy
node fotos.mjs                                   # baja las fotos
node clips.mjs                                   # baja las filmaciones y las separa en cuadros (unos 400 MB)
node render.mjs videos                           # todos; o: node render.mjs videos consejo-base --ver
node render.mjs imagenes                         # todas; o una parte: node render.mjs imagenes carrusel-tu-academia
node catalogo.mjs /ruta/de/destino               # revisa medidas y largos, copia y escribe catalogo.json
node galeria.mjs                                 # página para revisar todo, en tmp/galeria
```

| Archivo | Qué tiene |
|---|---|
| `videos.mjs` | Guiones de los videos, escena por escena |
| `imagenes.mjs` | Publicaciones, carruseles, historias, Google y perfiles |
| `textos.mjs` | Pies, hashtags y textos de Google y Meta |
| `motor.js`, `motor.css` | Tipos de escena y diseño |
| `musica.py` | Música propia, sintetizada: sin grabaciones ni muestras de terceros |
| `fotos.json` | Fotos de Unsplash y Pexels, de uso comercial libre |
| `clips.json` | Filmaciones de Pexels, de uso comercial libre. Solo se usan en los videos verticales; los horizontales y cuadrados llevan la foto |

## Reglas
- Nada de testimonios, cifras de usuarios ni academias inventadas. En pantalla va "Tu academia", "Tu perfil", "Tu docente".
- Las personas de las fotos y filmaciones son modelos: no presentarlas como alumnos o docentes de PulsoLook.
- El cierre no muestra dirección web hasta tener el dominio propio. Para sumarla, cambiar `nota` en `fin()` de `videos.mjs`.
- "3 meses sin costo fijo" y la comisión dependen de `docs/07-definiciones.md`. Si cambian, rehacer las piezas para docentes.
- En las imágenes de Google no van botones dibujados.
- `catalogo.json` es lo que lee la subida automática. No tiene fechas; `orden` es la secuencia sugerida.
