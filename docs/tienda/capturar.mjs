// Captura las pantallas base del juego publicado (web.touchedblock.app) para las fichas de las tiendas.
// La interfaz es la real; la cuenta, sus números y las filas del ranking son inventados y TODA la API
// se responde aquí mismo: ninguna petición llega a api.touchedblock.app.
// Uso: node docs/tienda/capturar.mjs [--tienda=apple|play] [--idioma=es|en] [--escena=nombre]
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dailyModsFor, dailyNumber, missionsFor } from '../../packages/engine/dist/index.js'; // pnpm --filter @tb/engine build
import { abrirChromium } from './navegador.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const WEB = process.env.TB_WEB ?? 'https://web.touchedblock.app';
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1];

/** Pantalla con que se dibuja el juego en cada tienda (px lógicos): cabe entera bajo el título. */
const PANTALLA = {
  apple: { width: 402, height: 770 },
  play: { width: 360, height: 568 },
};
// Día del reto que se ve en el inicio (dailyModsFor del motor lo decide; aquí solo se repite).
const AHORA = process.env.TB_FECHA ?? '2026-12-19T15:20:00';
const DIA = AHORA.slice(0, 10);
const RETO = { number: dailyNumber(DIA), ...dailyModsFor(DIA) };

const YO = {
  id: '00000000-0000-4000-8000-000000000004',
  username: 'nube.veloz',
  country: 'AR',
  countryChangedAt: null,
  nextCountryChangeAt: null,
  invitedBy: null,
  invitedCount: 0,
  maxLives: 5,
  followingCount: 3,
  followersCount: 4,
  createdAt: '2026-11-20T12:00:00.000Z',
  stats: { bestTicks: 60 * 338, bestStreak: 64, totalKilled: 2960, totalRuns: 74, bonusXp: 310, bestDailyPct: 62, dailyStreakBest: 8 },
  tier: { tier: 'plata', step: 1 },
};
// Números con que están desbloqueados los fondos y efectos que se muestran.
const YO_TODO = { ...YO, stats: { bestTicks: 60 * 900, bestStreak: 600, totalKilled: 90000, totalRuns: 6500, bonusXp: 900, bestDailyPct: 99, dailyStreakBest: 400 }, tier: { tier: 'diamante', step: 1 } };

// Los 9 nombres inventados que aprobó el dueño (7 dic 2026).
const FILAS = [
  ['rayo_azul', 'MX', 214, 9, 'oro'],
  ['sumamaestra', 'ES', 197, 6, 'oro'],
  ['pixel_fox', 'US', 183, 11, 'plata'],
  ['nube.veloz', 'AR', 171, 8, 'plata'],
  ['tap_tap_kai', 'JP', 158, 12, 'plata'],
  ['lunacalcula', 'CO', 146, 7, 'bronce'],
  ['quickmath_ben', 'GB', 133, 10, 'bronce'],
  ['dedos_de_oro', 'CL', 121, 9, 'bronce'],
  ['marie_count', 'FR', 109, 13, 'madera'],
];

const PREMIOS = { sound: false, haptics: false, installDismissed: true, silentTipSeen: true, seenScore: 99999 };
const ESCENAS = {
  // Partidas: `desde` es el segundo de dificultad en que empiezan (el modificador startAt del motor,
  // el mismo de los retos diarios), para no jugar 5 minutos hasta las multiplicaciones.
  '1-numeros': { partida: true, desde: 70, semillas: { apple: 6, play: 6 } },
  '2-calculo': { partida: true, desde: 300, semillas: { apple: 7, play: 7 } },
  '3-trampas': { partida: true, desde: 80, semillas: { apple: 6, play: 4 } },
  '4-combos': { partida: true, desde: 100, yo: YO_TODO, premios: { background: 'galaxia', palette: 'neon', effect: 'fuegos' }, semillas: { apple: 6, play: 6 } },
  '8-premios': { partida: true, desde: 100, yo: YO_TODO, premios: { background: 'oceano', palette: 'cristal', effect: 'burbujas' }, semillas: { apple: 3, play: 5 } },
  inicio: { ruta: '/' },
  rankings: { ruta: '/rankings', bajar: { apple: 0, play: 0 } },
  coleccion: { ruta: '/coleccion' },
};

/** Nota de un momento de la partida: se guarda la foto del más alto (−1 = no sirve). */
const DURACION = 40; // segundos que se juegan
const comun = (m) => {
  if (m.reloj > 120 || m.reloj < 8 || m.bloques.length < 4) return -1;
  if (m.bloques.some((b) => b.vida < 0.1 || b.girado)) return -1;
  return Math.min(m.bloques.length, 6) * 2 + (m.racha >= 5 ? 3 : 0) + (m.textos.some((t) => /^\+\d+s$/.test(t)) ? 4 : 0) - m.reloj / 20 - (m.textos.some((t) => /^−\d+s$/.test(t)) ? 6 : 0) + new Set(m.bloques.map((b) => b.color)).size;
};
const trampas = (m) => m.bloques.filter((b) => b.trampa).length;
const NOTA = {
  '1-numeros': (m) => (trampas(m) ? -1 : comun(m) + (m.bloques.some((b) => b.label === '4' && b.vida > 0.5) ? 8 : 0)),
  '2-calculo': (m) => (trampas(m) ? -1 : comun(m) + ['+', '−', '×', '÷'].filter((c) => m.bloques.some((b) => b.label.includes(c))).length * 5),
  '3-trampas': (m) => (trampas(m) ? comun(m) + (trampas(m) === 1 ? 4 : 0) : -1),
  '4-combos': (m) => (trampas(m) || m.racha < 8 ? -1 : comun(m) + (m.textos.some((t) => /combo/i.test(t)) ? 12 : 0)),
  '8-premios': (m) => (trampas(m) ? -1 : comun(m) + (m.textos.some((t) => /^\+\d+s$/.test(t)) ? 4 : 0)),
};

/** Responde la API entera con datos inventados. */
async function api(ctx, escena, semilla) {
  const yo = escena.yo ?? YO;
  const login = { accessToken: 'demo', accessTokenExpiresIn: 9e5, refreshToken: 'demo', refreshTokenExpiresAt: '2030-01-01T00:00:00.000Z', isNew: false, user: yo };
  await ctx.route('**/*', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(body) });
    if (!u.hostname.startsWith('api.')) {
      if (req.method() !== 'GET' || /cloudflareinsights|sukushaing/.test(u.hostname)) return route.abort();
      return route.continue();
    }
    if (req.method() === 'OPTIONS') return json({});
    const p = u.pathname;
    if (p === '/health') return json({ status: 'ok', db: 'ok', rulesVersion: 6, version: 'demo', features: ['moderation', 'leaderboardPages'], time: new Date().toISOString() });
    if (p === '/auth/refresh') return json(login);
    if (p === '/me') return json(yo);
    if (p === '/runs' && req.method() === 'POST') {
      const b = req.postDataJSON();
      return json({ runId: 'demo', seed: semilla, maxLives: 5, rulesVersion: 6, fieldW: b.fieldW, fieldH: b.fieldH, startedAt: new Date().toISOString(), mode: 'normal', mods: { startAt: escena.desde } }, 201);
    }
    if (p === '/daily') {
      const date = u.searchParams.get('date');
      const dia = (n) => new Date(Date.parse(date + 'T12:00:00Z') - n * 864e5).toISOString().slice(0, 10);
      return json({ date, ...RETO, fieldW: 360, fieldH: 540, attemptsMax: 3, attemptsUsed: 0, best: null, total: 9, streak: { current: 4, best: 8 }, week: [4, 3, 2, 1].map(dia), yesterday: null });
    }
    if (p === '/missions') {
      const missions = missionsFor(DIA).map((m, i) => ({ ...m, value: [m.target, Math.floor(m.target * 0.6), 0][i], done: i === 0, rewarded: i === 0 }));
      return json({ date: DIA, missions, bonusXp: yo.stats.bonusXp });
    }
    if (p === '/leaderboards') {
      const entries = FILAS.map(([username, country, killed, missed, tier], i) => ({ rank: i + 1, userId: 'u' + i, username, country, killed, missed, achievedAt: '2026-12-15T12:00:00.000Z', tier: { tier, step: tier === 'madera' ? 3 : 1 }, isMe: username === yo.username }));
      const me = entries.find((e) => e.isMe);
      return json({ scope: u.searchParams.get('scope') ?? 'world', period: u.searchParams.get('period') ?? 'all', periodKey: '7d', from: '2026-12-12T12:00:00.000Z', total: 9, entries, me: { ...me, inTop: true }, page: 1, pageSize: 25, pages: 1, visibleTotal: 9, cap: 100 });
    }
    return json({ statusCode: 404, code: 'not_found', message: 'demo' }, 404);
  });
}

/** Deja que React pinte lo pendiente (MessageChannel no está en el reloj simulado). */
const pintar = (page) => page.evaluate(async () => { for (let i = 0; i < 3; i++) await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); }); });

/** Lee la partida desde el DOM y toca como una persona rápida (nunca una trampa). */
const turno = (page, paso, ritmo) =>
  page.evaluate(({ paso, ritmo }) => {
    const campo = [...document.querySelectorAll('div')].find((d) => d.style.touchAction === 'none');
    if (!campo) return null;
    const bot = (window.__bot ??= { hechos: new WeakMap(), credito: 0 });
    const valor = (t) => { const m = /^(\d+)([+−×÷])(\d+)$/.exec(t); if (!m) return /^\d+$/.test(t) ? +t : NaN; const a = +m[1], b = +m[3]; return { '+': a + b, '−': a - b, '×': a * b, '÷': a / b }[m[2]]; };
    const bloques = [];
    for (const d of campo.querySelectorAll('div')) {
      const st = getComputedStyle(d);
      if (st.position !== 'absolute' || st.borderTopLeftRadius !== '16px' || st.pointerEvents !== 'none') continue;
      const hijos = [...d.children];
      const num = hijos.find((h) => /^\d+([+−×÷]\d+)?$/.test(h.textContent));
      const barra = hijos.find((h) => h.style.width.endsWith('%'));
      if (!num || !barra) continue;
      const label = num.textContent;
      const op = /[+−×÷]/.test(label);
      const v = valor(label);
      const r = d.getBoundingClientRect();
      const roja = getComputedStyle(num).color === 'rgb(255, 42, 42)';
      bloques.push({ d, label, op, quedan: op ? v - (bot.hechos.get(d) ?? 0) : v, roja, trampa: roja || v <= 0, vida: parseFloat(barra.style.width) / 100, color: st.backgroundColor, w: r.width, x: r.left + r.width / 2, y: r.top + r.height / 2, girado: Math.abs(r.height - parseFloat(d.style.height)) > 3 });
    }
    const textos = [...document.querySelectorAll('div')].filter((d) => !d.children.length && d.textContent).map((d) => d.textContent);
    const r = textos.find((t) => /^\d+:\d\d$/.test(t));
    const reloj = r ? +r.split(':')[0] * 60 + +r.split(':')[1] : 0;
    const racha = +(textos.map((t) => /^(?:Racha|Streak) (\d+)$/.exec(t)?.[1]).find(Boolean) ?? 0);
    const destruidos = +(textos.find((t, i) => /^(DESTRUIDOS|DESTROYED)$/i.test(textos[i - 1] ?? '')) ?? 0);
    const foto = { reloj, racha, destruidos, textos: textos.filter((t) => t.length < 40), bloques: bloques.map(({ d, ...b }) => b) };
    // ritmo: rápido con poco tiempo, tranquilo cuando el reloj sobra (así el reloj se ve como el de una persona)
    if (!ritmo) return foto;
    // deja escapar un bloque barato de vez en cuando, que es lo que le pasa a cualquiera
    bot.dejados ??= new WeakSet();
    bot.t = (bot.t ?? 0) + paso;
    if (reloj > 85 && bot.t - (bot.ultimo ?? -1e9) > 5000) {
      const b = bloques.filter((x) => !x.trampa && !bot.hechos.get(x.d) && valor(x.label) * 7 < reloj - 50).sort((a, c) => valor(c.label) - valor(a.label))[0];
      if (b) { bot.dejados.add(b.d); bot.ultimo = bot.t; }
    }
    bot.credito = Math.min(3, bot.credito + (paso / 1000) * (reloj < 30 ? 14 : ritmo));
    const libres = bloques.filter((b) => !b.trampa && b.quedan > 0 && !bot.dejados.has(b.d)).sort((a, b) => a.vida - b.vida || a.x - b.x);
    while (bot.credito >= 1 && libres.length) {
      const b = libres[0];
      campo.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 1, clientX: b.x, clientY: b.y }));
      bot.hechos.set(b.d, (bot.hechos.get(b.d) ?? 0) + 1);
      bot.credito--;
      if (--b.quedan <= 0) libres.shift();
      else if (!b.op) libres.shift(); // el número se vuelve a leer en el próximo turno; mientras, el otro dedo sigue con otro
    }
    return foto;
  }, { paso, ritmo });

async function escenaDe(browser, tienda, idioma, nombre) {
  const e = ESCENAS[nombre];
  const salida = join(process.env.TB_SALIDA ?? join(AQUI, 'base'), tienda, idioma);
  mkdirSync(salida, { recursive: true });
  const ctx = await browser.newContext({ viewport: PANTALLA[tienda], deviceScaleFactor: tienda === 'play' ? 5 : 3, hasTouch: true, isMobile: true, locale: idioma === 'es' ? 'es-MX' : 'en-US', timezoneId: 'America/Mexico_City', serviceWorkers: 'block' });
  await api(ctx, e, +(process.env.TB_SEMILLA ?? e.semillas?.[tienda] ?? 1));
  const yo = e.yo ?? YO;
  await ctx.addInitScript(({ datos, host }) => {
    if (location.host !== host) return;
    let a = 12345; // mismo azar en los dos idiomas
    Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    for (const [k, v] of Object.entries(datos)) localStorage.setItem(k, v);
  }, {
    host: new URL(WEB).host,
    datos: {
      tb_lang1: idioma, tb_onb1: '1', tb_onb_adv1: '1', tb_visits1: '9', tb_last1: String(Date.parse(AHORA)), tb_mig1: '1', tb_resexp1: '1', tb_unlock1: '1', tb_rt1: 'demo', tb_best6: '171',
      tb_me2: JSON.stringify(yo), tb_set1: JSON.stringify({ ...PREMIOS, sound: !e.partida, ...e.premios }),
      tb_stats2: JSON.stringify({ bestTicks: yo.stats.bestTicks, bestStreak: yo.stats.bestStreak, totalKilled: yo.stats.totalKilled, runs: yo.stats.totalRuns, bonusXp: yo.stats.bonusXp }),
      tb_nav1: JSON.stringify({ play: 1, rankings: 1, coleccion: 1, perfil: 1 }),
    },
  });
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', (x) => errores.push(x.message));
  await page.clock.install({ time: new Date(AHORA) });
  await page.goto(WEB + (e.ruta ?? '/'), { waitUntil: 'load' });
  // Chrome en Windows no dibuja banderas: se usa Noto Color Emoji solo para ellas
  if (process.env.TB_BANDERAS) {
    const { readFileSync } = await import('node:fs');
    const b64 = readFileSync(process.env.TB_BANDERAS).toString('base64');
    await page.addStyleTag({ content: `@font-face{font-family:Banderas;src:url(data:font/woff2;base64,${b64});unicode-range:U+1F1E6-1F1FF}[dir=auto]{font-family:Banderas,"Roboto Variable",Roboto,sans-serif!important}` });
    await page.evaluate(() => document.fonts.load('20px Banderas', '🇲🇽'));
  }
  for (let i = 0; i < 40; i++) { await page.clock.runFor(100); await pintar(page); await page.waitForTimeout(20); }
  const foto = (id) => page.screenshot({ path: join(salida, id + '.png') });
  if (!e.partida) {
    // celebraciones pendientes de la cuenta de ejemplo: se pasan para ver la pantalla limpia
    for (let i = 0; i < 12; i++) {
      const b = page.getByText(/^(Siguiente|Next|¡Genial!|Great!)$/).first();
      if (!(await b.count())) break;
      await b.dispatchEvent('click');
      for (let k = 0; k < 8; k++) { await page.clock.runFor(100); await pintar(page); }
    }
    if (e.bajar) await page.evaluate((px) => { for (const d of document.querySelectorAll('div')) if (d.scrollHeight > d.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(d).overflowY)) d.scrollTop = px; }, e.bajar[tienda]);
    await page.clock.runFor(300); await pintar(page);
    await foto(nombre);
  } else {
    await page.getByText(idioma === 'es' ? 'Jugar' : 'Play', { exact: true }).first().dispatchEvent('click');
    // desde aquí el tiempo solo avanza con runFor: con la misma semilla sale casi siempre la misma partida en los dos idiomas
    await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
    const PASO = 50;
    let mejor = 0, t = 0, vacios = 0;
    while (t < DURACION) {
      await page.clock.runFor(PASO);
      await pintar(page);
      const ritmo = e.desde > 200 ? 8 : 5;
      const m = await turno(page, PASO, 0); // solo mira: la foto va antes de los toques de este turno
      if (!m || !m.reloj) { if (++vacios > 100) break; continue; }
      t += PASO / 1000;
      const nota = t < 4 || comun(m) < 0 ? -1 : NOTA[nombre](m);
      if (nota <= mejor) {
        await turno(page, PASO, ritmo);
        continue;
      }
      mejor = nota;
      await foto(nombre);
      console.log(tienda, idioma, nombre, 't', t.toFixed(1), 'nota', nota.toFixed(1), 'reloj', m.reloj, 'racha', m.racha, m.bloques.map((b) => b.label + (b.trampa ? '!' : '')).join(' '));
      await turno(page, PASO, ritmo);
    }
  }
  if (errores.length) console.log('errores de la página:', errores.slice(0, 3));
  await ctx.close();
}

const browser = await abrirChromium();
const trabajos = [];
for (const tienda of arg('tienda') ? [arg('tienda')] : ['apple', 'play'])
  for (const idioma of arg('idioma') ? [arg('idioma')] : ['es', 'en'])
    for (const nombre of arg('escena') ? arg('escena').split(',') : Object.keys(ESCENAS)) trabajos.push([tienda, idioma, nombre]);
await Promise.all(Array.from({ length: 2 }, async () => { for (let j; (j = trabajos.shift()); ) await escenaDe(browser, ...j).catch((x) => console.error(j.join(' '), x)); }));
await browser.close();
