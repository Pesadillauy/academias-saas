// Video de la portada en portugués, con el mismo montaje que public/marca/promo.mp4: herramientas, frase y logo.
// node portada-pt.mjs → public/marca/promo-pt.mp4 y promo-pt-poster.jpg (necesita ffmpeg)
import { execFileSync } from 'child_process';import fs from 'fs';import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = import.meta.dirname, salida = aqui + '/../../public/marca/', tmp = aqui + '/tmp/portada-pt';
const TEXTOS = [['Barbería', 'Barbearia'], ['Peluquería', 'Cabelo'], ['Colorimetría', 'Colorimetria'], ['Uñas', 'Unhas'],
  ['Todo el oficio', 'Toda a profissão'], ['en un solo lugar.', 'em um só lugar.'], ['El ritmo detrás de cada look.', 'O ritmo por trás de cada look.']];
const FPS = 60, CORTE = 4, SALTO = 7, N = 381; // hasta el segundo 4 y después desde el 11: sin las escenas de ejemplo
let html = fs.readFileSync(aqui + '/../web/promo.html', 'utf8').replace('<html lang="es">', '<html lang="pt-BR">');
for (const [es, pt] of TEXTOS) { if (!html.includes(`>${es}<`)) throw new Error('No está: ' + es); html = html.replaceAll(`>${es}<`, `>${pt}<`); }
fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
fs.writeFileSync(tmp + '/promo.html', html);
const br = await chromium.launch({ args: ['--no-sandbox', '--force-color-profile=srgb'] });
await Promise.all([0, 1, 2, 3].map(async (k) => {
  const p = await br.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto(`file://${tmp}/promo.html?f=h`); await p.addStyleTag({ content: '#fin .url{display:none}' }); await p.evaluate(() => document.fonts.ready);
  for (let i = k; i < N; i += 4) {
    const t = i / FPS; await p.evaluate((s) => window.seek(s), t < CORTE ? t : t + SALTO);
    await p.screenshot({ path: `${tmp}/${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 96 });
  }
}));
await br.close();
execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', tmp + '/%05d.jpg', '-vf', 'scale=1280:720:in_color_matrix=bt601:in_range=pc:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', salida + 'promo-pt.mp4']);
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', `${tmp}/${String(N - 1).padStart(5, '0')}.jpg`, '-vf', 'scale=1280:720:flags=lanczos', '-q:v', '3', salida + 'promo-pt-poster.jpg']);
fs.rmSync(tmp, { recursive: true });
