import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import {
  BASE_LIVES,
  type Block as EngineBlock,
  COLORS,
  COMBO_CYCLE,
  COMBO_REWARDS,
  type GameEvent,
  type GameState,
  HEART_LIFE,
  LIFE_MAX,
  LIFE_MIN,
  MAX_LIVES_CAP,
  OP_SYMBOL,
  OP_WIDTH_RATIO,
  START_TIME,
} from '@tb/engine';
import { Block } from '@/components/Block';
import { Flash, FxLayer, useFxList, useHurtFx } from '@/components/Fx';
import { Clock, Hearts, Streak } from '@/components/Hud';
import { HEART } from '@/components/heart';
import { sounds } from '@/game/sounds';
import { tr, useT } from '@/i18n';
import { HEART_COLOR, type Piece, type Rect, escapePenaltyFor, gainFor, trapPenaltyFor } from '@/lib/tutorialSandbox';
import { C } from '@/theme';
import {
  BigLayer,
  EscapeLayer,
  type GaugePulse,
  TimeGauge,
  TouchLayer,
  TryHint,
  useBigDeltas,
  useEscapes,
  usePop,
} from './practice';
import { TapFinger } from './TapFinger';
import { passed, useCues, useLoopTime } from './timeline';
import { blockLabel, useSandbox } from './useSandbox';

/** Props comunes: tamaño del escenario, si la slide está a la vista y si hay movimiento reducido. */
export interface DemoProps {
  w: number;
  h: number;
  active: boolean;
  reduced: boolean;
}

const BS = 84; // tamaño de bloque en las demos

/*
 * Cada demo tiene dos modos:
 * - animación: se repite sola mientras nadie toca (para quien solo quiere leer);
 * - práctica: al primer toque en el escenario empieza una partida de práctica del motor
 *   (`useSandbox`) con los mismos bloques, y el motor decide qué pasa con cada toque.
 * Nada es obligatorio: "Siguiente" funciona siempre.
 */

// Valores que muestran las animaciones: los calcula el motor (lib/tutorialSandbox).
const GAIN_N = 4;
const GAIN = gainFor(GAIN_N); // un 4 completado suma 4 s
const ESC_N = 3;
const ESC_PENALTY = escapePenaltyFor(ESC_N); // un 3 que se escapa al comienzo: 3 × 5
const TRAP_PENALTY = trapPenaltyFor();

/** Reloj "infinito" para las prácticas sin reloj a la vista (nunca se acaba el tiempo). */
const NO_CLOCK = 1e6;

/** Espacio extra bajo los escenarios interactivos, donde va la píldora "Pruébalo". */
const HINT_GAP = 6;

/** Escenario: un trozo de campo de juego con su sacudida y destello. */
function Stage({
  w,
  h,
  children,
  top,
  hurt,
  onTouch,
  hint,
  reduced,
}: {
  w: number;
  h: number;
  children: ReactNode;
  top?: ReactNode;
  hurt?: ReturnType<typeof useHurtFx>;
  /** Toques en el campo (px del campo): sin esto, la demo no es interactiva. */
  onTouch?: (x: number, y: number) => void;
  /** Invitación a probar; se muestra mientras sea no nula. */
  hint?: string | null;
  reduced?: boolean;
}) {
  return (
    // HINT_GAP de más abajo: la píldora "Pruébalo" no queda pegada al texto de la slide
    <View style={{ width: w, height: onTouch ? h + HINT_GAP : h }}>
      <View style={[styles.stage, { width: w, height: h }]}>
        {top ? <View style={styles.stageTop}>{top}</View> : null}
        <Animated.View style={[styles.stageField, hurt?.shakeStyle]}>
          {children}
          {onTouch ? <TouchLayer onTouch={onTouch} /> : null}
        </Animated.View>
        {hurt ? <Flash style={hurt.flashStyle} /> : null}
      </View>
      <TryHint text={hint ?? ''} visible={!!hint} reduced={!!reduced} top={h + 4} />
    </View>
  );
}

/** Texto flotante quieto, para el cuadro fijo con movimiento reducido. */
function StaticFloat({ x, y, text, neg, big }: { x: number; y: number; text: string; neg?: boolean; big?: boolean }) {
  return (
    <Text
      pointerEvents="none"
      style={[big ? styles.staticBig : styles.staticFloat, { left: Math.max(4, x - (big ? 60 : 20)), top: y - (big ? 90 : 76), color: neg ? C.bad : C.good }]}
    >
      {text}
    </Text>
  );
}

const FIELD_TOP = 64; // alto de la franja superior (reloj / corazones) dentro del escenario

/** Los bloques de la práctica, dibujados como en la partida. */
function LiveBlocks({ s }: { s: GameState }) {
  return (
    <>
      {s.blocks.map((b) => (
        <Block key={b.id} x={b.x} y={b.y} w={b.w} h={b.h} label={blockLabel(b)} color={b.color} red={b.red} life={b.life / b.max} hitKey={b.total - b.left} />
      ))}
    </>
  );
}

// ------------------------------------------------------------------ efectos de la práctica

interface LiveFx {
  /** Ancho del campo. */
  w: number;
  fxl: ReturnType<typeof useFxList>;
  /** Con esto, el tiempo ganado o perdido se muestra en grande. */
  big?: ReturnType<typeof useBigDeltas>;
  /** Con esto, el bloque escapado tiembla y cae. */
  esc?: ReturnType<typeof useEscapes>;
  hurt?: ReturnType<typeof useHurtFx>;
  pop?: ReturnType<typeof usePop>;
  /** Salto de la barra de tiempo (segundos antes y después). */
  gauge?: (from: number, to: number) => void;
  /** "¡Así!" al destruir. */
  cheer?: boolean;
  /** "Sin castigo" cuando una trampa se va sola. */
  trapGoneNote?: boolean;
  /** Sacudida también al escaparse un bloque. */
  expireHurt?: boolean;
  /** Altura (px del campo) del cartel de combo; por defecto arriba del todo. */
  comboY?: number;
}

const centerOf = (b: EngineBlock) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/** Dibuja un evento del motor en la práctica, con los mismos sonidos y efectos que la partida. */
function playLive(ev: GameEvent, s: GameState, o: LiveFx) {
  switch (ev.type) {
    case 'hit':
      sounds.play('hit', ev.block.total - ev.block.left);
      break;
    case 'kill': {
      const c = centerOf(ev.block);
      sounds.play('kill');
      o.fxl.add({ kind: 'burst', x: c.x, y: c.y, color: ev.block.color });
      if (o.big) o.big.add({ x: c.x, y: c.y, text: `+${ev.gain} s`, maxW: o.w });
      else o.fxl.add({ kind: 'float', x: c.x, y: c.y, text: `+${ev.gain}s` });
      if (o.cheer) o.fxl.add({ kind: 'banner', x: o.w / 2, y: Math.max(0, ev.block.y - 30), text: tr().onboarding.demo.cheer, maxW: o.w });
      o.pop?.fire('gain');
      o.gauge?.(s.timeLeft - ev.gain, s.timeLeft);
      break;
    }
    case 'trap': {
      const c = centerOf(ev.block);
      o.fxl.add({ kind: 'burst', x: c.x, y: c.y, color: C.bad, count: 24 });
      if (o.big) o.big.add({ x: c.x, y: c.y, text: `−${ev.penalty} s`, neg: true, maxW: o.w });
      else o.fxl.add({ kind: 'float', x: c.x, y: c.y, text: `−${ev.penalty}s`, neg: true });
      o.hurt?.trigger();
      o.pop?.fire('hurt');
      o.gauge?.(s.timeLeft + ev.penalty, s.timeLeft);
      sounds.play('trap');
      break;
    }
    case 'heal': {
      const c = centerOf(ev.block);
      o.fxl.add({ kind: 'burst', x: c.x, y: c.y, color: ev.block.color, count: 20 });
      o.fxl.add({ kind: 'float', x: c.x, y: c.y, text: `+1 ${HEART}` });
      sounds.play('heal');
      break;
    }
    case 'expire': {
      const b = ev.block;
      const c = centerOf(b);
      if (o.esc) o.esc.add({ x: b.x, y: b.y, w: b.w, h: b.h });
      else o.fxl.add({ kind: 'ghost', block: { x: b.x, y: b.y, w: b.w, h: b.h, label: '✕', color: b.color } });
      // con el bloque que cae (esc), el castigo va encima de él para que la ✕ no tape los números
      if (o.big) o.big.add({ x: c.x, y: o.esc ? Math.max(34, b.y - 12) : c.y, text: `−${ev.penalty} s`, neg: true, maxW: o.w });
      else o.fxl.add({ kind: 'float', x: c.x, y: c.y, text: `−${ev.penalty}s`, neg: true });
      if (o.expireHurt) o.hurt?.trigger();
      o.pop?.fire('hurt');
      o.gauge?.(s.timeLeft + ev.penalty, s.timeLeft);
      sounds.play('expire');
      break;
    }
    case 'trapGone':
    case 'heartGone': {
      const b = ev.block;
      o.fxl.add({ kind: 'ghost', block: { x: b.x, y: b.y, w: b.w, h: b.h, label: '', color: b.color } });
      if (ev.type === 'trapGone' && o.trapGoneNote) {
        o.fxl.add({ kind: 'banner', x: b.x + b.w / 2, y: b.y + b.h / 2 - 12, text: tr().onboarding.demo.noPenalty, color: C.text, maxW: o.w, small: true });
      }
      break;
    }
    case 'miss':
      o.fxl.add({ kind: 'miss', x: ev.x, y: ev.y });
      o.hurt?.trigger();
      sounds.play('miss');
      break;
    case 'combo':
      o.fxl.add({ kind: 'banner', x: o.w / 2, y: o.comboY ?? 4, text: tr().onboarding.demo.combo(ev.bonus, ev.streak), maxW: o.w });
      sounds.play('combo', ev.bonus);
      break;
    case 'end':
      o.fxl.add({
        kind: 'banner',
        x: o.w / 2,
        y: 4,
        text: ev.reason === 'vidas' ? tr().onboarding.demo.endLives : tr().onboarding.demo.endTime,
        color: C.gold,
        maxW: o.w,
        small: true,
      });
      sounds.play('end');
      break;
  }
}

/** Barra de tiempo con saltos animados: estado + función para disparar un salto (segundos). */
function useGauge(scale: number) {
  const [pulse, setPulse] = useState<GaugePulse | null>(null);
  const fire = useCallback(
    (from: number, to: number) => setPulse((p) => ({ key: (p?.key ?? 0) + 1, from: from / scale, to: to / scale })),
    [scale],
  );
  return { pulse, fire };
}

/** Al primer toque, deja listo el paquete de sonidos (iOS y la web solo habilitan el audio en un gesto). */
function prepareSounds() {
  try {
    sounds.prepare();
  } catch {}
}

// ------------------------------------------------------------------ 1. tocar N veces

const T1 = { period: 2700, spawn: 200, taps: [700, 1150, 1600] as const };
const CUES1 = { kill: 1600 };
const TAP_PIECES: readonly Piece[] = [{ value: 3 }, { value: 2 }, { value: 3 }, { value: 1 }];

export function DemoTap({ w, h, active, reduced }: DemoProps) {
  const ui = useT().onboarding.demo;
  const fxl = useFxList();
  const bx = w / 2 - BS / 2;
  const by = (h - 20) / 2 - BS / 2;
  const rect: Rect = { x: bx, y: by, w: BS, h: BS };
  const sb = useSandbox(
    {
      w,
      h,
      time: NO_CLOCK,
      slots: [{ pieces: TAP_PIECES, rects: [rect], life: LIFE_MAX, respawn: 700 }],
      // si lo deja ir, vuelve la animación
      autoOnExpire: true,
      onEvent: (ev, s) => playLive(ev, s, { w, fxl, cheer: true }),
    },
    active,
  );
  const s = sb.s;
  const t = useLoopTime(T1.period, active && !s, reduced ? 1000 : null);
  const color = COLORS[2];
  useCues(t, CUES1, () => fxl.add({ kind: 'burst', x: bx + BS / 2, y: by + BS / 2, color }), active && !reduced && !s);
  const n = passed(t, T1.taps);
  const alive = t >= T1.spawn && n < 3;
  const onTouch = (x: number, y: number) => {
    if (!s) prepareSounds();
    sb.touch(x, y, [alive ? 3 - n : undefined]);
  };
  return (
    <Stage w={w} h={h} onTouch={onTouch} hint={s ? null : ui.hint.tap} reduced={reduced}>
      {s ? (
        <LiveBlocks s={s} />
      ) : alive ? (
        <Block x={bx} y={by} w={BS} h={BS} label={String(3 - n)} color={color} life={1 - (t - T1.spawn) / 4000} hitKey={n} />
      ) : null}
      <FxLayer items={fxl.items} />
      {!s ? <TapFinger x={bx + BS / 2 + 24} y={by + BS / 2 + 28} tapKey={n} visible={t >= 450 && t < 1900} /> : null}
    </Stage>
  );
}

// ------------------------------------------------------------------ 2. completar suma tiempo

const T2 = { period: 4200, spawn: 200, taps: [700, 1050, 1400, 1750] as const };
const CUES2 = { kill: 1750 };
/** Escala de la barra: el doble del tiempo inicial, para que se vea cuánto sube. */
const GAIN_SCALE = START_TIME * 2;
const GAIN_PIECES: readonly Piece[] = [{ value: GAIN_N }, { value: 3 }, { value: 2 }];

export function DemoGain({ w, h, active, reduced }: DemoProps) {
  const ui = useT().onboarding.demo;
  const fxl = useFxList();
  const big = useBigDeltas();
  const pop = usePop();
  const gauge = useGauge(GAIN_SCALE);
  const fh = h - FIELD_TOP;
  const bx = w / 2 - BS / 2;
  const by = fh / 2 - BS / 2;
  const sb = useSandbox(
    {
      w,
      h: fh,
      time: START_TIME,
      slots: [{ pieces: GAIN_PIECES, rects: [{ x: bx, y: by, w: BS, h: BS }], life: LIFE_MAX, respawn: 1100 }],
      autoOnExpire: true,
      onEvent: (ev, s) => playLive(ev, s, { w, fxl, big, pop, gauge: gauge.fire }),
    },
    active,
  );
  const s = sb.s;
  const t = useLoopTime(T2.period, active && !s, reduced ? 2050 : null);
  const color = COLORS[GAIN_N - 1];
  const n = passed(t, T2.taps);
  const killed = n >= GAIN_N;
  const autoSeconds = START_TIME - t / 1000 + (killed ? GAIN : 0);
  useCues(
    t,
    CUES2,
    () => {
      const cx = bx + BS / 2;
      const cy = by + BS / 2;
      fxl.add({ kind: 'burst', x: cx, y: cy, color });
      big.add({ x: cx, y: cy, text: `+${GAIN} s`, maxW: w });
      pop.fire('gain');
      const before = START_TIME - T2.taps[GAIN_N - 1] / 1000;
      gauge.fire(before, before + GAIN);
    },
    active && !reduced && !s,
  );
  const seconds = s ? s.timeLeft : autoSeconds;
  return (
    <Stage
      w={w}
      h={h}
      onTouch={(x, y) => {
        if (!s) prepareSounds();
        sb.touch(x, y, [t >= T2.spawn && !killed ? GAIN_N - n : undefined]);
      }}
      hint={s ? null : ui.hint.gain}
      reduced={reduced}
      top={
        <View style={styles.center}>
          <Clock seconds={seconds} popKey={pop.key} popKind={pop.kind} size={32} />
          <TimeGauge ratio={seconds / GAIN_SCALE} low={seconds <= 5} pulse={gauge.pulse} width={Math.min(180, w - 60)} />
        </View>
      }
    >
      {s ? (
        <LiveBlocks s={s} />
      ) : t >= T2.spawn && !killed ? (
        <Block x={bx} y={by} w={BS} h={BS} label={String(GAIN_N - n)} color={color} life={1 - (t - T2.spawn) / 4000} hitKey={n} />
      ) : null}
      {reduced && !s ? <StaticFloat x={bx + BS / 2} y={by + BS / 2 + 40} text={`+${GAIN} s`} big /> : null}
      <FxLayer items={fxl.items} />
      <BigLayer items={big.items} />
      {!s ? <TapFinger x={bx + BS / 2 + 24} y={by + BS / 2 + 28} tapKey={n} visible={t >= 450 && t < 1950} /> : null}
    </Stage>
  );
}

// ------------------------------------------------------------------ 3. bloque que se escapa

const T3 = { period: 4400, spawn: 200, expire: 2400 };
const CUES3 = { expire: 2400 };
/** Reloj de la demo: alcanza justo para dos escapes. */
const ESC_START = ESC_PENALTY * 2;
const ESC_PIECES: readonly Piece[] = [{ value: ESC_N }, { value: 2 }, { value: ESC_N }];

export function DemoEscape({ w, h, active, reduced }: DemoProps) {
  const ui = useT().onboarding.demo;
  const fxl = useFxList();
  const big = useBigDeltas();
  const esc = useEscapes();
  const hurt = useHurtFx();
  const pop = usePop();
  const gauge = useGauge(ESC_START);
  const fh = h - FIELD_TOP;
  const bx = w / 2 - BS / 2;
  const by = fh / 2 - BS / 2 - 8;
  const sb = useSandbox(
    {
      w,
      h: fh,
      time: ESC_START,
      slots: [{ pieces: ESC_PIECES, rects: [{ x: bx, y: by, w: BS, h: BS }], life: LIFE_MIN, respawn: 1300 }],
      onEvent: (ev, s) => playLive(ev, s, { w, fxl, big, esc, hurt, pop, gauge: gauge.fire, expireHurt: true }),
    },
    active,
  );
  const s = sb.s;
  const t = useLoopTime(T3.period, active && !s, reduced ? 2700 : null);
  const color = COLORS[ESC_N - 1];
  const gone = t >= T3.expire;
  const autoSeconds = ESC_START - t / 1000 - (gone ? ESC_PENALTY : 0);
  useCues(
    t,
    CUES3,
    () => {
      esc.add({ x: bx, y: by, w: BS, h: BS });
      big.add({ x: bx + BS / 2, y: by + BS / 2, text: `−${ESC_PENALTY} s`, neg: true, maxW: w });
      hurt.trigger();
      pop.fire('hurt');
      const before = ESC_START - T3.expire / 1000;
      gauge.fire(before, before - ESC_PENALTY);
    },
    active && !reduced && !s,
  );
  const seconds = s ? s.timeLeft : autoSeconds;
  return (
    <Stage
      w={w}
      h={h}
      hurt={hurt}
      onTouch={(x, y) => {
        if (!s) prepareSounds();
        sb.touch(x, y);
      }}
      hint={s ? null : ui.hint.escape}
      reduced={reduced}
      top={
        <View style={styles.center}>
          <Clock seconds={seconds} popKey={pop.key} popKind={pop.kind} size={32} />
          <TimeGauge ratio={seconds / ESC_START} low={seconds <= 5} pulse={gauge.pulse} width={Math.min(180, w - 60)} />
        </View>
      }
    >
      {s ? (
        <LiveBlocks s={s} />
      ) : t >= T3.spawn && !gone ? (
        <Block x={bx} y={by} w={BS} h={BS} label={String(ESC_N)} color={color} life={1 - (t - T3.spawn) / (T3.expire - T3.spawn)} />
      ) : null}
      {reduced && !s ? (
        <>
          <Block x={bx} y={by} w={BS} h={BS} label="✕" color={C.gone} spawn={false} />
          <StaticFloat x={bx + BS / 2} y={by + BS / 2 + 40} text={`−${ESC_PENALTY} s`} neg big />
        </>
      ) : null}
      <EscapeLayer items={esc.items} />
      <FxLayer items={fxl.items} />
      <BigLayer items={big.items} />
    </Stage>
  );
}

// ------------------------------------------------------------------ 4. tocar fuera quita una vida

const T4 = { period: 3200, tap: 1300 };
const CUES4 = { miss: 1300 };

export function DemoMiss({ w, h, active, reduced }: DemoProps) {
  const ui = useT().onboarding.demo;
  const fxl = useFxList();
  const hurt = useHurtFx();
  const fh = h - FIELD_TOP;
  const bx = 22;
  const by = fh / 2 - BS / 2;
  const tx = w - 70;
  const ty = fh / 2 + 6;
  const sb = useSandbox(
    {
      w,
      h: fh,
      time: NO_CLOCK,
      lives: BASE_LIVES,
      misses: true,
      // el bloque se queda (vida larga): aquí se practica tocar fuera
      slots: [{ pieces: [{ value: 2, color: COLORS[1] }], rects: [{ x: bx, y: by, w: BS, h: BS }], life: 600, respawn: 700 }],
      onEvent: (ev, s) => playLive(ev, s, { w, fxl, hurt }),
    },
    active,
  );
  const s = sb.s;
  const t = useLoopTime(T4.period, active && !s, reduced ? 1500 : null);
  const missed = t >= T4.tap;
  useCues(
    t,
    CUES4,
    () => {
      fxl.add({ kind: 'miss', x: tx, y: ty });
      hurt.trigger();
    },
    active && !reduced && !s,
  );
  return (
    <Stage
      w={w}
      h={h}
      hurt={hurt}
      onTouch={(x, y) => {
        if (!s) prepareSounds();
        sb.touch(x, y);
      }}
      hint={s ? null : ui.hint.miss}
      reduced={reduced}
      top={
        <View style={styles.center}>
          <Hearts lives={s ? s.lives : missed ? BASE_LIVES - 1 : BASE_LIVES} max={BASE_LIVES} size={26} />
        </View>
      }
    >
      {s ? <LiveBlocks s={s} /> : <Block x={bx} y={by} w={BS} h={BS} label="2" color={COLORS[1]} life={0.75} spawn={false} />}
      {reduced && !s ? <Text style={[styles.staticMiss, { left: tx - 12, top: ty - 24 }]}>✕</Text> : null}
      <FxLayer items={fxl.items} />
      {!s ? <TapFinger x={tx + 12} y={ty + 14} tapKey={missed ? 1 : 0} visible={t >= 700 && t < 1700} /> : null}
    </Stage>
  );
}

// ------------------------------------------------------------------ 5. trampas

const T5 = { period: 4300, spawn: 200, hiFrom: 800, hiTo: 1900, tap: 2500 };
const CUES5 = { trap: 2500 };
/** Reloj de la demo: alcanza justo para dos trampas. */
const TRAP_START = TRAP_PENALTY * 2;

function Highlight({ x, y, size, on }: { x: number; y: number; size: number; on: boolean }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = on ? withRepeat(withSequence(withTiming(1, { duration: 280 }), withTiming(0.35, { duration: 280 })), -1) : withTiming(0, { duration: 150 });
  }, [on, p]);
  const style = useAnimatedStyle(() => ({ opacity: p.value }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.hi, { left: x - 7, top: y - 7, width: size + 14, height: size + 14 }, style]}
    />
  );
}

export function DemoTrap({ w, h, active, reduced }: DemoProps) {
  const ui = useT().onboarding.demo;
  const fxl = useFxList();
  const big = useBigDeltas();
  const hurt = useHurtFx();
  const pop = usePop();
  const fh = h - FIELD_TOP;
  const gap = Math.min(40, (w - BS * 2) / 3);
  const ax = w / 2 - BS - gap / 2;
  const bx = w / 2 + gap / 2;
  const by = fh / 2 - BS / 2;
  const color = COLORS[3];
  const sb = useSandbox(
    {
      w,
      h: fh,
      time: TRAP_START,
      slots: [
        { pieces: [{ value: 4, color }, { value: 2, color: COLORS[1] }], rects: [{ x: ax, y: by, w: BS, h: BS }], life: LIFE_MAX, respawn: 900 },
        { pieces: [{ value: 4, color, red: true }, { value: 3, color: COLORS[5], red: true }], rects: [{ x: bx, y: by, w: BS, h: BS }], life: LIFE_MAX, respawn: 1100 },
      ],
      onEvent: (ev, s) => playLive(ev, s, { w, fxl, big, hurt, pop }),
    },
    active,
  );
  const s = sb.s;
  const t = useLoopTime(T5.period, active && !s, reduced ? 1300 : null);
  const hit = t >= T5.tap;
  const autoSeconds = TRAP_START - t / 1000 - (hit ? TRAP_PENALTY : 0);
  useCues(
    t,
    CUES5,
    () => {
      fxl.add({ kind: 'burst', x: bx + BS / 2, y: by + BS / 2, color: C.bad, count: 24 });
      big.add({ x: bx + BS / 2, y: by + BS / 2, text: `−${TRAP_PENALTY} s`, neg: true, maxW: w });
      hurt.trigger();
      pop.fire('hurt');
    },
    active && !reduced && !s,
  );
  const shown = t >= T5.spawn;
  return (
    <Stage
      w={w}
      h={h}
      hurt={hurt}
      onTouch={(x, y) => {
        if (!s) prepareSounds();
        sb.touch(x, y);
      }}
      hint={s ? null : ui.hint.trap}
      reduced={reduced}
      top={
        <View style={styles.center}>
          <Clock seconds={s ? s.timeLeft : autoSeconds} popKey={pop.key} popKind={pop.kind} size={32} />
        </View>
      }
    >
      {s ? (
        <LiveBlocks s={s} />
      ) : (
        <>
          {shown ? <Block x={ax} y={by} w={BS} h={BS} label="4" color={color} life={1 - (t - T5.spawn) / 6000} /> : null}
          {shown && !hit ? (
            <>
              <Highlight x={bx} y={by} size={BS} on={t >= T5.hiFrom && t < T5.hiTo} />
              <Block x={bx} y={by} w={BS} h={BS} label="4" color={color} red life={1 - (t - T5.spawn) / 6000} />
            </>
          ) : null}
        </>
      )}
      <FxLayer items={fxl.items} />
      <BigLayer items={big.items} />
      {!s ? <TapFinger x={bx + BS / 2 + 24} y={by + BS / 2 + 28} tapKey={hit ? 1 : 0} visible={t >= 2050 && t < 2800} /> : null}
    </Stage>
  );
}

// ------------------------------------------------------------------ operaciones

/** Puntos que se llenan con cada toque (el bloque con operación no cambia su texto). */
const DOT = 8;
const DOT_GAP = 6;
const dotsWidth = (of: number) => of * DOT + Math.max(0, of - 1) * DOT_GAP;

function TapDots({ x, y, n, of }: { x: number; y: number; n: number; of: number }) {
  return (
    <View pointerEvents="none" style={[styles.dots, { left: x, top: y, width: dotsWidth(of) }]}>
      {Array.from({ length: of }, (_, i) => (
        <View key={i} style={[styles.tapDot, i < n && styles.tapDotOn]} />
      ))}
    </View>
  );
}

const TOPS = { period: 4300, spawn: 200, taps: [700, 1000, 1300, 1600, 1900] as const, start: 8 };
const CUES_OPS = { kill: 1900 };
const op = (kind: 'add' | 'sub' | 'mul' | 'div', a: number, b: number, color: string): Piece => {
  const value = kind === 'add' ? a + b : kind === 'sub' ? a - b : kind === 'mul' ? a * b : a / b;
  return { kind, a, b, value, label: `${a}${OP_SYMBOL[kind]}${b}`, color };
};
const P_ADD = op('add', 2, 3, COLORS[4]);
const P_MUL = op('mul', 2, 3, COLORS[5]);
const P_DIV = op('div', 8, 2, COLORS[7]);
const OPS_PIECES: readonly Piece[] = [P_ADD, op('add', 4, 2, COLORS[2]), op('div', 6, 2, COLORS[6])];

export function DemoOps({ w, h, active, reduced }: DemoProps) {
  const ui = useT().onboarding.demo;
  const fxl = useFxList();
  const big = useBigDeltas();
  const pop = usePop();
  const fh = h - FIELD_TOP;
  // bloque principal "2+3" arriba; ejemplos "2×3" y "8÷2" abajo
  const mh = Math.min(70, fh * 0.36);
  const mw = mh * OP_WIDTH_RATIO;
  const mx = w / 2 - mw / 2;
  const my = 8;
  const sh = Math.min(50, fh * 0.26);
  const sw = sh * OP_WIDTH_RATIO;
  const sgap = Math.min(36, (w - sw * 2) / 3);
  const sy = fh - sh - 26;
  const s1 = w / 2 - sw - sgap / 2;
  const s2 = w / 2 + sgap / 2;
  const sb = useSandbox(
    {
      w,
      h: fh,
      time: START_TIME,
      slots: [{ pieces: OPS_PIECES, rects: [{ x: mx, y: my, w: mw, h: mh }], life: LIFE_MAX, respawn: 1000 }],
      autoOnExpire: true,
      onEvent: (ev, s) => playLive(ev, s, { w, fxl, big, pop }),
    },
    active,
  );
  const s = sb.s;
  const t = useLoopTime(TOPS.period, active && !s, reduced ? 1750 : null);
  const color = P_ADD.color ?? COLORS[4];
  const n = passed(t, TOPS.taps);
  const killed = n >= P_ADD.value;
  const autoSeconds = TOPS.start - t / 1000 + (killed ? P_ADD.value : 0);
  useCues(
    t,
    CUES_OPS,
    () => {
      fxl.add({ kind: 'burst', x: mx + mw / 2, y: my + mh / 2, color });
      big.add({ x: mx + mw / 2, y: my + mh / 2, text: `+${P_ADD.value} s`, maxW: w });
      pop.fire('gain');
    },
    active && !reduced && !s,
  );
  const liveBlock = s?.blocks[0];
  return (
    <Stage
      w={w}
      h={h}
      onTouch={(x, y) => {
        if (!s) prepareSounds();
        sb.touch(x, y, [t >= TOPS.spawn && !killed ? P_ADD.value - n : undefined]);
      }}
      hint={s ? null : ui.hint.ops}
      reduced={reduced}
      top={
        <View style={styles.center}>
          <Clock seconds={s ? s.timeLeft : autoSeconds} popKey={pop.key} popKind={pop.kind} size={32} />
        </View>
      }
    >
      {s ? (
        <>
          <LiveBlocks s={s} />
          {liveBlock ? (
            <TapDots x={w / 2 - dotsWidth(liveBlock.total) / 2} y={my + mh + 10} n={liveBlock.total - liveBlock.left} of={liveBlock.total} />
          ) : null}
        </>
      ) : t >= TOPS.spawn && !killed ? (
        <>
          <Block x={mx} y={my} w={mw} h={mh} label={P_ADD.label ?? ''} color={color} life={1 - (t - TOPS.spawn) / 4000} hitKey={n} />
          <TapDots x={w / 2 - dotsWidth(P_ADD.value) / 2} y={my + mh + 10} n={n} of={P_ADD.value} />
        </>
      ) : null}
      <Block x={s1} y={sy} w={sw} h={sh} label={P_MUL.label ?? ''} color={P_MUL.color ?? COLORS[5]} spawn={false} />
      <Block x={s2} y={sy} w={sw} h={sh} label={P_DIV.label ?? ''} color={P_DIV.color ?? COLORS[7]} spawn={false} />
      <Text style={[styles.opCap, { left: s1, top: sy + sh + 6, width: sw }]}>{ui.taps(P_MUL.value)}</Text>
      <Text style={[styles.opCap, { left: s2, top: sy + sh + 6, width: sw }]}>{ui.taps(P_DIV.value)}</Text>
      <FxLayer items={fxl.items} />
      <BigLayer items={big.items} />
      {!s ? <TapFinger x={mx + mw - 16} y={my + mh - 4} tapKey={n} visible={t >= 450 && t < 2200} /> : null}
    </Stage>
  );
}

// ------------------------------------------------------------------ resultados ≤ 0 y trampas con operación

const TPOS = { period: 4800, spawn: 200, hoverA: [700, 1300] as const, hoverB: [1300, 1900] as const, fade: 2100, tap: 3100 };
const CUES_POS = { fade: 2100, trap: 3100 };
const P_NEG = op('sub', 3, 4, COLORS[1]);
const P_ZERO3 = op('sub', 3, 3, COLORS[6]);
const P_RED_ADD = { ...op('add', 2, 3, COLORS[4]), red: true };

export function DemoPositive({ w, h, active, reduced }: DemoProps) {
  const ui = useT().onboarding.demo;
  const fxl = useFxList();
  const big = useBigDeltas();
  const hurt = useHurtFx();
  const pop = usePop();
  const fh = h - FIELD_TOP;
  const bh = Math.min(62, fh * 0.32);
  const bw = bh * OP_WIDTH_RATIO;
  const gap = Math.min(36, (w - bw * 2) / 3);
  const ax = w / 2 - bw - gap / 2;
  const bx = w / 2 + gap / 2;
  const ty = 8;
  const rx = w / 2 - bw / 2;
  const ry = fh - bh - 12;
  const sb = useSandbox(
    {
      w,
      h: fh,
      time: TRAP_START,
      // en cada lugar se alternan trampas y bloques buenos: hay que mirar antes de tocar
      slots: [
        { pieces: [P_NEG, op('sub', 5, 2, COLORS[2])], rects: [{ x: ax, y: ty, w: bw, h: bh }], life: LIFE_MAX, respawn: 900 },
        { pieces: [P_ZERO3, op('add', 2, 2, COLORS[3])], rects: [{ x: bx, y: ty, w: bw, h: bh }], life: LIFE_MAX, respawn: 900 },
        { pieces: [P_RED_ADD, op('add', 1, 2, COLORS[5])], rects: [{ x: rx, y: ry, w: bw, h: bh }], life: LIFE_MAX, respawn: 900 },
      ],
      onEvent: (ev, s) => playLive(ev, s, { w, fxl, big, hurt, pop, trapGoneNote: true }),
    },
    active,
  );
  const s = sb.s;
  const t = useLoopTime(TPOS.period, active && !s, reduced ? 1000 : null);
  const redColor = P_RED_ADD.color;
  const faded = t >= TPOS.fade;
  const hit = t >= TPOS.tap;
  const autoSeconds = TRAP_START - t / 1000 - (hit ? TRAP_PENALTY : 0);
  useCues(
    t,
    CUES_POS,
    (name) => {
      if (name === 'fade') {
        // las trampas que se van solas no castigan
        fxl.add({ kind: 'ghost', block: { x: ax, y: ty, w: bw, h: bh, label: '', color: P_NEG.color ?? COLORS[1] } });
        fxl.add({ kind: 'ghost', block: { x: bx, y: ty, w: bw, h: bh, label: '', color: P_ZERO3.color ?? COLORS[6] } });
        fxl.add({ kind: 'banner', x: w / 2, y: ty + bh + 6, text: ui.noPenalty, color: C.text, maxW: w, small: true });
      } else {
        fxl.add({ kind: 'burst', x: rx + bw / 2, y: ry + bh / 2, color: C.bad, count: 24 });
        big.add({ x: rx + bw / 2, y: ry + bh / 2, text: `−${TRAP_PENALTY} s`, neg: true, maxW: w });
        hurt.trigger();
        pop.fire('hurt');
      }
    },
    active && !reduced && !s,
  );
  const shown = t >= TPOS.spawn;
  const lifeOf = (dur: number) => 1 - (t - TPOS.spawn) / dur;
  // el dedo se acerca a cada resta sin tocarla y después toca la trampa roja
  let finger: { x: number; y: number } | null = null;
  if (t >= TPOS.hoverA[0] && t < TPOS.hoverA[1]) finger = { x: ax + bw / 2 + 10, y: ty + bh + 26 };
  else if (t >= TPOS.hoverB[0] && t < TPOS.hoverB[1]) finger = { x: bx + bw / 2 + 10, y: ty + bh + 26 };
  else if (t >= 2600 && t < 3400) finger = { x: rx + bw - 16, y: ry + bh - 4 };
  return (
    <Stage
      w={w}
      h={h}
      hurt={hurt}
      onTouch={(x, y) => {
        if (!s) prepareSounds();
        sb.touch(x, y);
      }}
      hint={s ? null : ui.hint.positive}
      reduced={reduced}
      top={
        <View style={styles.center}>
          <Clock seconds={s ? s.timeLeft : autoSeconds} popKey={pop.key} popKind={pop.kind} size={32} />
        </View>
      }
    >
      {s ? (
        <LiveBlocks s={s} />
      ) : (
        <>
          {shown && !faded ? (
            <>
              <Block x={ax} y={ty} w={bw} h={bh} label={P_NEG.label ?? ''} color={P_NEG.color ?? COLORS[1]} life={lifeOf(TPOS.fade - TPOS.spawn)} />
              <Block x={bx} y={ty} w={bw} h={bh} label={P_ZERO3.label ?? ''} color={P_ZERO3.color ?? COLORS[6]} life={lifeOf(TPOS.fade - TPOS.spawn)} />
            </>
          ) : null}
          {shown && !hit ? <Block x={rx} y={ry} w={bw} h={bh} label={P_RED_ADD.label ?? ''} color={redColor ?? COLORS[4]} red life={lifeOf(5000)} /> : null}
        </>
      )}
      <FxLayer items={fxl.items} />
      <BigLayer items={big.items} />
      {!s && finger ? <TapFinger x={finger.x} y={finger.y} tapKey={hit ? 1 : 0} /> : null}
    </Stage>
  );
}

// ------------------------------------------------------------------ restas con resultado ≤ 0

const TZ = { period: 4600, spawn: 200, resA: 800, resB: 1300, ask: 1900, answer: 2700, fade: 3400, start: 20 };
const CUES_Z = { fade: 3400 };
const Z_NEG = op('sub', 3, 4, COLORS[1]);
const Z_ZERO = op('sub', 2, 2, COLORS[6]);
const resultText = (v: number) => `= ${v < 0 ? `−${-v}` : v}`;

/** Una resta que da −1 y otra que da 0: habría que tocarlas −1 y 0 veces, o sea, dejarlas pasar. */
export function DemoZero({ w, h, active, reduced }: DemoProps) {
  const ui = useT().onboarding.demo;
  const fxl = useFxList();
  const big = useBigDeltas();
  const hurt = useHurtFx();
  const pop = usePop();
  const fh = h - FIELD_TOP;
  const bh = Math.min(62, fh * 0.32);
  const bw = bh * OP_WIDTH_RATIO;
  const gap = Math.min(36, (w - bw * 2) / 3);
  const ax = w / 2 - bw - gap / 2;
  const bx = w / 2 + gap / 2;
  const ty = 10;
  const sb = useSandbox(
    {
      w,
      h: fh,
      time: TRAP_START,
      slots: [
        { pieces: [Z_NEG], rects: [{ x: ax, y: ty, w: bw, h: bh }], life: LIFE_MIN, respawn: 900 },
        { pieces: [Z_ZERO], rects: [{ x: bx, y: ty, w: bw, h: bh }], life: LIFE_MIN, respawn: 900 },
      ],
      onEvent: (ev, s) => playLive(ev, s, { w, fxl, big, hurt, pop, trapGoneNote: true }),
    },
    active,
  );
  const s = sb.s;
  const t = useLoopTime(TZ.period, active && !s, reduced ? 3000 : null);
  useCues(
    t,
    CUES_Z,
    () => {
      fxl.add({ kind: 'ghost', block: { x: ax, y: ty, w: bw, h: bh, label: '', color: Z_NEG.color ?? COLORS[1] } });
      fxl.add({ kind: 'ghost', block: { x: bx, y: ty, w: bw, h: bh, label: '', color: Z_ZERO.color ?? COLORS[6] } });
      fxl.add({ kind: 'banner', x: w / 2, y: ty + bh + 6, text: ui.noPenalty, color: C.text, maxW: w, small: true });
    },
    active && !reduced && !s,
  );
  const shown = t >= TZ.spawn && t < TZ.fade;
  const life = 1 - (t - TZ.spawn) / (TZ.fade - TZ.spawn);
  const resY = ty + bh + 6;
  return (
    <Stage
      w={w}
      h={h}
      hurt={hurt}
      onTouch={(x, y) => {
        if (!s) prepareSounds();
        sb.touch(x, y);
      }}
      hint={s ? null : ui.hint.zero}
      reduced={reduced}
      top={
        <View style={styles.center}>
          <Clock seconds={s ? s.timeLeft : TZ.start - t / 1000} popKey={pop.key} popKind={pop.kind} size={32} />
        </View>
      }
    >
      {s ? (
        <>
          <LiveBlocks s={s} />
          {s.blocks.map((b) => (
            <Text key={b.id} style={[styles.zeroRes, { left: b.x, width: b.w, top: b.y + b.h + 6 }]}>
              {resultText(b.value)}
            </Text>
          ))}
        </>
      ) : shown ? (
        <>
          <Block x={ax} y={ty} w={bw} h={bh} label={Z_NEG.label ?? ''} color={Z_NEG.color ?? COLORS[1]} life={life} />
          <Block x={bx} y={ty} w={bw} h={bh} label={Z_ZERO.label ?? ''} color={Z_ZERO.color ?? COLORS[6]} life={life} />
          {t >= TZ.resA ? <Text style={[styles.zeroRes, { left: ax, width: bw, top: resY }]}>{resultText(Z_NEG.value)}</Text> : null}
          {t >= TZ.resB ? <Text style={[styles.zeroRes, { left: bx, width: bw, top: resY }]}>{resultText(Z_ZERO.value)}</Text> : null}
          {t >= TZ.ask ? (
            <Text style={[styles.zeroCap, { top: resY + 40 }]}>
              {t >= TZ.answer ? ui.zeroAnswer : ui.zeroAsk(Z_NEG.value < 0 ? `−${-Z_NEG.value}` : String(Z_NEG.value), Z_ZERO.value)}
            </Text>
          ) : null}
        </>
      ) : null}
      <FxLayer items={fxl.items} />
      <BigLayer items={big.items} />
    </Stage>
  );
}

// ------------------------------------------------------------------ combos

const TCOMBO = { period: 4600, kills: [700, 1200, 1700, 2200, 2700] as const, start: 12 };
const CUES_COMBO = { k0: 700, k1: 1200, k2: 1700, k3: 2200, k4: 2700 };
const COMBO_COLORS = [COLORS[4], COLORS[3], COLORS[5], COLORS[2], COLORS[7]];
const COMBO_PIECES: readonly Piece[] = COMBO_COLORS.map((color) => ({ value: 1, color }));
/** Lo que suma cada 1 completado (lo calcula el motor). */
const ONE_GAIN = gainFor(1);

export function DemoCombo({ w, h, active, reduced }: DemoProps) {
  const ui = useT().onboarding.demo;
  const fxl = useFxList();
  const hurt = useHurtFx();
  const fh = h - FIELD_TOP;
  const bs = Math.min(54, fh * 0.28);
  const pad = 16;
  const listH = 46;
  const span = w - pad * 2 - bs;
  const area = fh - listH - 18 - bs; // alto disponible para los bloques
  const pos = TCOMBO.kills.map((_, i) => ({ x: pad + (span * i) / 4, y: 6 + (i % 2 ? area * 0.95 : area * 0.4) }));
  const sb = useSandbox(
    {
      w,
      h: fh,
      time: START_TIME * 2,
      misses: true,
      slots: [{ pieces: COMBO_PIECES, rects: pos.map((p) => ({ x: p.x, y: p.y, w: bs, h: bs })), life: LIFE_MIN, respawn: 250 }],
      onEvent: (ev, s) => playLive(ev, s, { w, fxl, hurt, comboY: Math.max(0, area * 0.5 - 4) }),
    },
    active,
  );
  const s = sb.s;
  const t = useLoopTime(TCOMBO.period, active && !s, reduced ? 2600 : null);
  const autoStreak = passed(t, TCOMBO.kills);
  let bonus = 0;
  for (let i = 1; i <= autoStreak; i++) for (const [at, b] of COMBO_REWARDS) if (at === i) bonus += b;
  const autoSeconds = TCOMBO.start - t / 1000 + autoStreak * ONE_GAIN + bonus;
  useCues(
    t,
    CUES_COMBO,
    (name) => {
      const i = Number(name.slice(1));
      const p = pos[i];
      const cx = p.x + bs / 2;
      const cy = p.y + bs / 2;
      fxl.add({ kind: 'burst', x: cx, y: cy, color: COMBO_COLORS[i], count: 10 });
      fxl.add({ kind: 'float', x: cx, y: cy, text: `+${ONE_GAIN}s` });
      const reward = COMBO_REWARDS.find(([at]) => at === i + 1);
      if (reward) fxl.add({ kind: 'banner', x: w / 2, y: Math.max(0, area * 0.5 - 4), text: ui.combo(reward[1], reward[0]), maxW: w });
    },
    active && !reduced && !s,
  );
  // racha dentro del ciclo de premios (después de COMBO_CYCLE vuelve a empezar)
  const streak = s ? s.streak : autoStreak;
  const inCycle = streak > 0 ? ((streak - 1) % COMBO_CYCLE) + 1 : 0;
  const seconds = s ? s.timeLeft : autoSeconds;
  // cada bloque aparece ~0.5 s antes de que lo toquen; el dedo se queda un poco después del toque
  const current = TCOMBO.kills.findIndex((k) => t < k);
  const aim = TCOMBO.kills.findIndex((k) => t < k + 150);
  const chipW = Math.min(58, (w - pad * 2 - 4 * 6) / 5);
  return (
    <Stage
      w={w}
      h={h}
      hurt={hurt}
      onTouch={(x, y) => {
        if (!s) prepareSounds();
        sb.touch(x, y);
      }}
      hint={s ? null : ui.hint.combo}
      reduced={reduced}
      top={
        <View style={styles.center}>
          <Clock seconds={seconds} popKey={streak} popKind="gain" size={32} />
          <Streak n={streak} popKey={inCycle >= 3 ? (inCycle >= 5 ? 2 : 1) : 0} size={14} />
        </View>
      }
    >
      {s ? (
        <LiveBlocks s={s} />
      ) : (
        TCOMBO.kills.map((k, i) =>
          i === current && t >= k - 500 ? (
            <Block key={i} x={pos[i].x} y={pos[i].y} w={bs} h={bs} label="1" color={COMBO_COLORS[i]} life={1 - (t - (k - 500)) / 3000} />
          ) : null,
        )
      )}
      <View pointerEvents="none" style={[styles.comboList, { top: fh - listH - 8 }]}>
        {COMBO_REWARDS.map(([at, b]) => (
          <View key={at} style={[styles.comboChip, { width: chipW }, inCycle >= at && styles.comboChipOn]}>
            <Text style={[styles.comboAt, inCycle >= at && styles.comboOnT]}>{at}</Text>
            <Text style={[styles.comboB, inCycle >= at && styles.comboOnT]}>+{b}s</Text>
          </View>
        ))}
      </View>
      <FxLayer items={fxl.items} />
      {!s && aim >= 0 && t >= TCOMBO.kills[aim] - 300 ? (
        <TapFinger x={pos[aim].x + bs / 2 + 18} y={pos[aim].y + bs / 2 + 18} tapKey={autoStreak} />
      ) : null}
    </Stage>
  );
}

// ------------------------------------------------------------------ 6. invitar amigos (con cuentas)

const T6 = { period: 3800, friend: 900, plus: 1500 };
const CUES6 = { plus: 1500 };

export function DemoInvite({ w, h, active, reduced }: DemoProps) {
  const ui = useT().onboarding.demo;
  const t = useLoopTime(T6.period, active, reduced ? 2200 : null);
  const fxl = useFxList();
  const max = t >= T6.plus ? BASE_LIVES + 1 : BASE_LIVES;
  const cx = w / 2;
  const cy = (h - FIELD_TOP) / 2 - 10;
  useCues(t, CUES6, () => fxl.add({ kind: 'float', x: cx + 10, y: cy + 10, text: `+1 ${HEART}` }), active && !reduced);
  const friend = useSharedValue(0);
  useEffect(() => {
    friend.value = withTiming(t >= T6.friend ? 1 : 0, { duration: t >= T6.friend ? 300 : 0 });
  }, [t >= T6.friend, friend]); // eslint-disable-line react-hooks/exhaustive-deps
  const chip = useAnimatedStyle(() => ({ opacity: friend.value, transform: [{ translateY: 16 * (1 - friend.value) }] }));
  return (
    <Stage
      w={w}
      h={h}
      top={
        <View style={styles.center}>
          <Hearts lives={max} max={max} size={26} />
        </View>
      }
    >
      <Animated.View style={[styles.chip, chip]}>
        <Text style={styles.chipT}>{ui.inviteChip}</Text>
      </Animated.View>
      {reduced ? <StaticFloat x={cx + 10} y={cy + 30} text={`+1 ${HEART}`} /> : null}
      <FxLayer items={fxl.items} />
      <Text style={styles.capNote}>{ui.maxHearts(MAX_LIVES_CAP)}</Text>
    </Stage>
  );
}

// ------------------------------------------------------------------ corazón de recuperación

const T8 = { period: 3800, spawn: 500, tap: 1100 };
const CUES8 = { heal: 1100 };

export function DemoHeart({ w, h, active, reduced }: DemoProps) {
  const ui = useT().onboarding.demo;
  const fxl = useFxList();
  const fh = h - FIELD_TOP;
  const bx = w / 2 - BS / 2;
  const by = fh / 2 - BS / 2;
  const sb = useSandbox(
    {
      w,
      h: fh,
      time: NO_CLOCK,
      lives: BASE_LIVES - 1,
      slots: [{ pieces: [{ value: 1, heart: true }], rects: [{ x: bx, y: by, w: BS, h: BS }], life: HEART_LIFE, respawn: 1200 }],
      onEvent: (ev, s) => playLive(ev, s, { w, fxl }),
      // para poder repetirlo: cada corazón nuevo aparece con una vida menos, como en la partida
      onSpawn: (s) => {
        if (s.lives >= s.config.maxLives) s.lives = s.config.maxLives - 1;
      },
    },
    active,
  );
  const s = sb.s;
  const t = useLoopTime(T8.period, active && !s, reduced ? 1400 : null);
  const healed = t >= T8.tap;
  useCues(
    t,
    CUES8,
    () => {
      fxl.add({ kind: 'burst', x: bx + BS / 2, y: by + BS / 2, color: HEART_COLOR, count: 20 });
      fxl.add({ kind: 'float', x: bx + BS / 2, y: by + BS / 2, text: `+1 ${HEART}` });
    },
    active && !reduced && !s,
  );
  const shown = t >= T8.spawn && !healed;
  return (
    <Stage
      w={w}
      h={h}
      onTouch={(x, y) => {
        if (!s) prepareSounds();
        sb.touch(x, y);
      }}
      hint={s ? null : ui.hint.heart}
      reduced={reduced}
      top={
        <View style={styles.center}>
          <Hearts lives={s ? s.lives : healed ? BASE_LIVES : BASE_LIVES - 1} max={BASE_LIVES} size={26} />
        </View>
      }
    >
      {s ? (
        <LiveBlocks s={s} />
      ) : shown ? (
        <Block x={bx} y={by} w={BS} h={BS} label={HEART} color={HEART_COLOR} life={1 - (t - T8.spawn) / (HEART_LIFE * 1000)} />
      ) : null}
      {reduced && healed && !s ? <StaticFloat x={bx + BS / 2} y={by + BS / 2} text={`+1 ${HEART}`} /> : null}
      <FxLayer items={fxl.items} />
      {!s ? <TapFinger x={bx + BS / 2 + 24} y={by + BS / 2 + 28} tapKey={healed ? 1 : 0} visible={t >= 700 && t < 1500} /> : null}
    </Stage>
  );
}

// ------------------------------------------------------------------ 7. ranking (con cuentas)

const T7 = { period: 4200, up: 1400 };
const ROW_H = 34;

function RankRow({ pos, name, score, me, w }: { pos: number; name: string; score: number; me?: boolean; w: number }) {
  const y = useSharedValue(pos * ROW_H);
  useEffect(() => {
    y.value = withTiming(pos * ROW_H, { duration: 500 });
  }, [pos, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Animated.View style={[styles.rankRow, { width: w }, me && styles.rankMe, style]}>
      <Text style={[styles.rankPos, me && styles.rankMeT]}>{pos + 1}</Text>
      <Text style={[styles.rankName, me && styles.rankMeT]}>{name}</Text>
      <Text style={[styles.rankScore, me && styles.rankMeT]}>{score}</Text>
    </Animated.View>
  );
}

export function DemoRanking({ w, h, active, reduced }: DemoProps) {
  const ui = useT().onboarding.demo;
  const t = useLoopTime(T7.period, active, reduced ? 2500 : null);
  const up = t >= T7.up;
  const rw = Math.min(w - 32, 260);
  return (
    <Stage
      w={w}
      h={h}
      top={
        <View style={[styles.center, styles.tabs]}>
          <Text style={[styles.tab, styles.tabOn]}>{ui.tabCountry}</Text>
          <Text style={styles.tab}>{ui.tabWorld}</Text>
        </View>
      }
    >
      <View style={[styles.rankList, { width: rw, left: (w - rw) / 2 }]}>
        <RankRow w={rw} pos={0} name="camila" score={58} />
        <RankRow w={rw} pos={up ? 2 : 1} name="tomás" score={47} />
        <RankRow w={rw} pos={up ? 3 : 2} name="ana" score={39} />
        <RankRow w={rw} pos={up ? 1 : 3} name={ui.you} score={up ? 52 : 31} me />
      </View>
    </Stage>
  );
}

const styles = StyleSheet.create({
  stage: {
    backgroundColor: '#16161f',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.barBg,
    overflow: 'hidden',
  },
  stageTop: { height: FIELD_TOP, justifyContent: 'center' },
  stageField: { flex: 1, position: 'relative' },
  center: { alignItems: 'center', gap: 4 },
  staticFloat: { position: 'absolute', fontWeight: '800', fontSize: 22 },
  staticBig: { position: 'absolute', width: 120, textAlign: 'center', fontWeight: '900', fontSize: 40 },
  staticMiss: { position: 'absolute', fontWeight: '800', fontSize: 34, color: C.bad },
  hi: { position: 'absolute', borderRadius: 22, borderWidth: 3, borderColor: C.gold },
  chip: {
    position: 'absolute',
    alignSelf: 'center',
    top: 30,
    backgroundColor: C.panel,
    borderColor: C.panelBorder,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  chipT: { color: C.text, fontSize: 14 },
  dots: { position: 'absolute', flexDirection: 'row', gap: DOT_GAP },
  tapDot: { width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: C.heartOff },
  tapDotOn: { backgroundColor: C.accent },
  opCap: { position: 'absolute', textAlign: 'center', color: C.text, opacity: 0.7, fontSize: 12 },
  comboList: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  comboChip: {
    height: 46,
    borderRadius: 10,
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.panelBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  comboChipOn: { borderColor: C.gold, backgroundColor: 'rgba(255,209,102,0.12)' },
  comboAt: { color: C.text, opacity: 0.75, fontSize: 15, fontWeight: '800', lineHeight: 18 },
  comboB: { color: C.text, opacity: 0.6, fontSize: 12, fontWeight: '700', lineHeight: 15 },
  comboOnT: { color: C.gold, opacity: 1 },
  zeroRes: { position: 'absolute', textAlign: 'center', fontWeight: '800', fontSize: 20, color: C.bad },
  zeroCap: { position: 'absolute', left: 8, right: 8, textAlign: 'center', color: C.text, fontSize: 15, fontWeight: '700' },
  capNote: { position: 'absolute', bottom: 14, alignSelf: 'center', color: C.text, opacity: 0.55, fontSize: 12 },
  tabs: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  tab: { color: C.text, opacity: 0.6, fontSize: 13, paddingVertical: 5, paddingHorizontal: 12, borderRadius: 999, backgroundColor: C.panel },
  tabOn: { opacity: 1, backgroundColor: C.accentSoft, color: C.accent, fontWeight: '700' },
  rankList: { position: 'absolute', top: 4, height: ROW_H * 4 },
  rankRow: {
    position: 'absolute',
    left: 0,
    top: 0,
    height: ROW_H - 4,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: C.panel,
  },
  rankMe: { backgroundColor: C.accent },
  rankMeT: { color: C.bg, opacity: 1, fontWeight: '800' },
  rankPos: { color: C.text, opacity: 0.6, width: 24, fontSize: 14, fontWeight: '700' },
  rankName: { color: C.text, flex: 1, fontSize: 14 },
  rankScore: { color: C.text, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
