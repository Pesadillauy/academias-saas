# Archivos de marca PulsoLook

Reglas de uso: `docs/05-marca.md`. La app no carga nada de esta carpeta; usa `src/componentes/marca/` y `public/marca/`.

- `logo/`: logo en SVG, oro con blanco lino y todo dorado.
- `video/`: splash, carga, cierre de vivo y promo (16:9 y 9:16) en MP4.
- `web/`: las mismas animaciones en HTML que funciona sin conexión.
- `fuente/`: archivos para editarlas.
- `publicidad/`: genera los videos, imágenes y textos para redes y anuncios (ver su `README.md`).
- `referencias/`: guía de marca e imagen original del logo.

La promo completa muestra academias, fotos y cifras de ejemplo. No publicarla como si fueran reales; la de la portada (`public/marca/promo.mp4`) ya las omite.

## Editar una animación
```bash
cd marca/fuente
npm install && npx playwright install chromium
node build.mjs                                   # arma dist/*.html
node shoot.mjs splash 390 844 2 0.5,1            # captura esos segundos en tmp/
node shoot.mjs splash 1080 1920 1 all:2:30:splash.mp4   # exporta el video en dist/ (necesita ffmpeg)
```
