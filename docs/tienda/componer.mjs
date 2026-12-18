// Arma las capturas finales de las dos tiendas y el gráfico de funciones de Google Play: HTML + CSS
// dibujado con Chromium (playwright-core). No agrega dependencias al proyecto.
//
//   1. En una carpeta temporal:   pnpm add playwright-core && pnpm exec playwright-core install chromium
//   2. PLAYWRIGHT_DIR=<esa carpeta>
//   3. node docs/tienda/capturar.mjs   (solo si cambió la interfaz; para las banderas del ranking,
//      TB_BANDERAS=<woff2 de Noto Color Emoji con el rango U+1F1E6-1F1FF>)
//   4. node docs/tienda/componer.mjs   (textos en textos.mjs)
//
// Salida: docs/app-store/capturas-con-titulo/{es,en}/{61,69}, docs/play-store/capturas-con-titulo/{es-419,en-US}
// y docs/play-store/grafico-funciones-v2/. Cada PNG se comprueba: medidas exactas, RGB de 8 bits sin alfa.
// --hojas=<carpeta> además arma hojas de contacto.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CAPTURAS, GRAFICO } from './textos.mjs';
import { abrirChromium } from './navegador.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const DOCS = join(AQUI, '..');
const FUENTES = join(DOCS, '../apps/client/src/assets/fonts');
const b64 = (f) => readFileSync(f).toString('base64');
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=');

// `w`×`h` en px de diseño; `salidas` los multiplica hasta la medida exacta de la tienda.
const TIENDAS = {
  apple: {
    w: 402, h: 874, titulo: 37, altoTitulo: 152, margen: 18, pantalla: { w: 402, h: 770 },
    carpeta: (id, sub) => join(DOCS, 'app-store/capturas-con-titulo', id, sub),
    idiomas: { es: 'es', en: 'en' },
    salidas: [{ sub: '61', w: 1206, h: 2622 }, { sub: '69', w: 1320, h: 2868 }],
    maxMB: 10,
  },
  play: {
    // el título ocupa menos del 20 % del alto (recomendación de Google Play)
    w: 360, h: 640, titulo: 33, altoTitulo: 122, margen: 14, pantalla: { w: 360, h: 568 },
    carpeta: (id) => join(DOCS, 'play-store/capturas-con-titulo', id),
    idiomas: { es: 'es-419', en: 'en-US' },
    salidas: [{ sub: '', w: 2160, h: 3840 }],
    maxMB: 8,
  },
};

const BASE_CSS = `
@font-face{font-family:R;src:url(data:font/ttf;base64,${b64(join(FUENTES, 'roboto-variable.ttf'))});font-weight:100 900}
*{box-sizing:border-box;margin:0}
body{font-family:R;-webkit-font-smoothing:antialiased;overflow:hidden}
`;

const titulo = (t, color, trampa) =>
  t.split('|').map((l) => `<div class="l">${l.replace(/\[(.+?)\]/g, `<b class="${trampa ? 'roja' : ''}"><i>$1</i></b>`)}</div>`).join('');

function html(t, k, c, texto, img) {
  const alto = t.h - t.altoTitulo - t.margen;
  const ancho = (alto * t.pantalla.w) / t.pantalla.h;
  return `<!doctype html><meta charset="utf-8"><style>${BASE_CSS}
  body{width:${t.w * k.w / t.w}px;height:${k.h}px;background:${c.color}}
  #z{position:relative;width:${t.w}px;height:${t.h}px;zoom:${k.w / t.w};background:
     radial-gradient(120% 60% at 50% 0,rgba(255,255,255,.14),transparent 70%),linear-gradient(180deg,${c.color},color-mix(in srgb,${c.color} 78%,#12121a))}
  #t{position:absolute;inset:0 0 auto 0;height:${t.altoTitulo}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${t.titulo * 0.12}px;
     color:#fff;font-weight:900;font-size:${t.titulo}px;line-height:1.16;letter-spacing:0}
  .l{white-space:nowrap}
  b{display:inline-block;background:#fff;color:${c.color};font-weight:900;border-radius:.28em;padding:0 .26em .05em;transform:rotate(-3deg);box-shadow:0 .09em 0 rgba(0,0,0,.35);margin:0 .06em}
  b i{font-style:normal}
  b.roja{color:#f01818}
  #p{position:absolute;left:${(t.w - ancho) / 2}px;top:${t.altoTitulo}px;width:${ancho}px;height:${alto}px;border-radius:${t.w * 0.06}px;overflow:hidden;background:#12121a;
     box-shadow:0 ${t.w * 0.012}px 0 rgba(0,0,0,.35),0 0 0 ${t.w * 0.008}px rgba(18,18,26,.9)}
  #p img{display:block;width:100%;height:100%}
  </style><div id="z"><div id="t">${titulo(texto, c.color, c.trampa)}</div><div id="p"><img src="data:image/png;base64,${b64(img)}"></div></div>`;
}

/** Gráfico de funciones: lo importante al centro, lejos de los bordes que Play puede recortar. */
function htmlGrafico(g) {
  const blk = (txt, x, y, w, h, r, color, vida, roja) =>
    `<div class="k" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${color};transform:rotate(${r}deg);font-size:${h * 0.5}px;${roja ? 'color:#ff2a2a;text-shadow:0 2px 0 rgba(0,0,0,.4)' : ''}">${txt}<s style="width:${vida}%"></s></div>`;
  return `<!doctype html><meta charset="utf-8"><style>${BASE_CSS}
  body{width:1024px;height:500px;background:radial-gradient(70% 90% at 50% 45%,#23233a,#12121a 75%);position:relative}
  .k{position:absolute;border-radius:24px;overflow:hidden;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800}
  .k s{position:absolute;left:0;bottom:0;height:9px;background:rgba(255,255,255,.85)}
  #m{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;text-align:center}
  #a{font-weight:700;font-size:54px;letter-spacing:.3em;margin-right:-.3em;line-height:1;color:#e8e8f0}
  #b{font-weight:900;font-size:124px;line-height:1.15;background:#0091ff;border-radius:34px;padding:0 48px;transform:rotate(-3deg);margin:20px 0 34px;box-shadow:0 10px 0 rgba(0,0,0,.45)}
  #c{font-weight:700;font-size:33px;line-height:1.28}
  </style>
  ${blk('4', 62, 48, 138, 138, -8, '#30a46c', 70)}${blk('2+3', 18, 232, 196, 120, 5, '#f76b15', 45)}${blk('9', 120, 372, 104, 104, -5, '#8e4ec6', 30)}
  ${blk('8÷2', 800, 40, 196, 120, 6, '#e5484d', 60)}${blk('7', 842, 206, 132, 132, -6, '#e5a50a', 80, true)}${blk('6', 778, 366, 108, 108, 7, '#12a594', 50)}
  <div id="m"><div id="a">TOUCHED</div><div id="b">Block</div><div id="c">${g.frase.replace('|', '<br>')}</div></div>`;
}

/** Ancho, alto, profundidad y tipo de color de la cabecera del PNG (2 = RGB sin alfa). */
function revisar(buf, w, h, maxMB, nombre) {
  const r = [buf.readUInt32BE(16), buf.readUInt32BE(20), buf[24], buf[25]];
  if (r.join() !== [w, h, 8, 2].join()) throw new Error(`${nombre}: ${r} y debía ser ${[w, h, 8, 2]}`);
  if (buf.includes('tRNS')) throw new Error(`${nombre}: trae transparencia`);
  if (buf.length > maxMB * 1048576) throw new Error(`${nombre}: pesa ${(buf.length / 1048576).toFixed(1)} MB`);
}

const browser = await abrirChromium();
async function sacar(contenido, w, h, archivo, maxMB) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(contenido);
  await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); });
  // ningún título puede salirse del margen ni pisar la pantalla
  const mal = await page.evaluate(() => {
    const p = document.querySelector('#p')?.getBoundingClientRect();
    return [...document.querySelectorAll('.l')].some((l) => { const s = [...l.childNodes].map((n) => { const r = document.createRange(); r.selectNode(n); return r.getBoundingClientRect(); }); return s.some((r) => r.left < innerWidth * 0.035 || r.right > innerWidth * 0.965 || r.bottom > p.top); });
  });
  if (mal) throw new Error(`El título no cabe: ${archivo}`);
  const buf = await page.screenshot();
  revisar(buf, w, h, maxMB, archivo);
  writeFileSync(archivo, buf);
  await page.close();
  console.log(`${w}x${h} ${(buf.length / 1024).toFixed(0)} KB ${archivo.replace(DOCS, 'docs')}`);
}

const hojas = [];
for (const [tienda, t] of Object.entries(TIENDAS))
  for (const [idioma, carpetaIdioma] of Object.entries(t.idiomas))
    for (const k of t.salidas) {
      const dir = t.carpeta(carpetaIdioma, k.sub);
      mkdirSync(dir, { recursive: true });
      const lista = [];
      for (const c of CAPTURAS) {
        const [slug, texto] = c[idioma];
        const f = join(dir, `${c.archivo}-${slug}.png`);
        await sacar(html(t, k, c, texto, join(AQUI, 'base', tienda, idioma, c.base + '.png')), k.w, k.h, f, t.maxMB);
        lista.push(f);
      }
      hojas.push({ nombre: `${tienda}-${idioma}${k.sub ? '-' + k.sub : ''}`, lista, razon: k.h / k.w });
    }

const dirG = join(DOCS, 'play-store/grafico-funciones-v2');
mkdirSync(dirG, { recursive: true });
for (const g of Object.values(GRAFICO)) await sacar(htmlGrafico(g), 1024, 500, join(dirG, g.archivo + '.png'), 15);

const dirHojas = arg('hojas');
if (dirHojas) {
  mkdirSync(dirHojas, { recursive: true });
  for (const h of hojas)
    for (const [tipo, ancho, cols] of [['grande', 460, 4], ['miniatura', 120, 8]]) {
      const page = await browser.newPage({ viewport: { width: cols * (ancho + 16) + 16, height: 100 } });
      await page.setContent(`<style>body{margin:8px;background:${tipo === 'grande' ? '#888' : '#fff'};display:flex;flex-wrap:wrap}img{width:${ancho}px;height:${ancho * h.razon}px;margin:8px;border-radius:${ancho * 0.04}px}</style>${h.lista.map((f) => `<img src="data:image/png;base64,${b64(f)}">`).join('')}`);
      await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
      await page.screenshot({ path: join(dirHojas, `${h.nombre}-${tipo}.png`), fullPage: true });
      await page.close();
    }
}
await browser.close();
