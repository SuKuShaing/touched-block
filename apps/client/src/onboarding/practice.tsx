import { useCallback, useEffect, useRef, useState } from 'react';
import { type GestureResponderEvent, type HostInstance, Platform, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Block } from '@/components/Block';
import { APP_FONT } from '@/components/appFont';
import { C } from '@/theme';

/**
 * Piezas de la práctica interactiva del tutorial: la capa que recibe los toques, los textos
 * grandes de tiempo ganado/perdido, el bloque que se escapa y la barra de tiempo que sube o baja.
 */

// ---------------------------------------------------------------- toques

/**
 * Distancia (px) que puede moverse el dedo y seguir contando como toque. Más que eso es un
 * deslizamiento para cambiar de slide: no debe tocar nada (en "Vidas" costaría un corazón).
 */
const TAP_SLOP = 10;

interface Down {
  /** Posición en px del campo al bajar el dedo (lo que se toca). */
  x: number;
  y: number;
  /** Posición en la página, para medir cuánto se movió. */
  px: number;
  py: number;
}

const moved = (d: Down, px: number, py: number) => Math.abs(px - d.px) > TAP_SLOP || Math.abs(py - d.py) > TAP_SLOP;

/**
 * Capa transparente sobre el campo de una demo: cada toque llega con su posición en px del campo
 * (la de cuando el dedo bajó). A diferencia de la partida, cuenta al levantar el dedo y solo si
 * casi no se movió: así deslizar desde el escenario cambia de slide sin tocar nada. Multitáctil.
 * En la web escucha eventos `pointer` del DOM (como `fieldTaps.web`: el Pressable no recibe los
 * toques dentro del GestureDetector del carrusel); en la app, `onTouchStart`/`onTouchEnd`, que no
 * compiten con el deslizamiento. Va como último hijo del campo. No es un control para lectores de
 * pantalla: la demo es una ayuda visual y el texto de la slide explica lo mismo.
 */
export function TouchLayer({ onTouch }: { onTouch: (x: number, y: number) => void }) {
  const cb = useRef(onTouch);
  cb.current = onTouch;
  const ref = useRef<HostInstance>(null);
  const downs = useRef(new Map<number, Down>());

  // web: eventos pointer del DOM
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = ref.current as unknown as HTMLElement | null;
    if (!el || typeof el.addEventListener !== 'function') return;
    const map = downs.current;
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const r = el.getBoundingClientRect();
      map.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top, px: e.clientX, py: e.clientY });
    };
    const move = (e: PointerEvent) => {
      const d = map.get(e.pointerId);
      if (d && moved(d, e.clientX, e.clientY)) map.delete(e.pointerId);
    };
    const up = (e: PointerEvent) => {
      const d = map.get(e.pointerId);
      map.delete(e.pointerId);
      if (d && !moved(d, e.clientX, e.clientY)) cb.current(d.x, d.y);
    };
    const cancel = (e: PointerEvent) => map.delete(e.pointerId);
    const noMenu = (e: Event) => e.preventDefault();
    // sin addEventListener en `window`: el carrusel (RNGH) necesita los mismos eventos; aquí solo se leen
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', cancel);
    el.addEventListener('pointerleave', cancel);
    el.addEventListener('dblclick', noMenu);
    el.addEventListener('contextmenu', noMenu);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', cancel);
      el.removeEventListener('pointerleave', cancel);
      el.removeEventListener('dblclick', noMenu);
      el.removeEventListener('contextmenu', noMenu);
      map.clear();
    };
  }, []);

  // app: toques de React Native (locationX/Y: relativas a esta capa, que no tiene hijos)
  const onTouchStart = useCallback((e: GestureResponderEvent) => {
    for (const t of e.nativeEvent.changedTouches) {
      if (Number.isFinite(t.locationX) && Number.isFinite(t.locationY)) {
        downs.current.set(Number(t.identifier), { x: t.locationX, y: t.locationY, px: t.pageX, py: t.pageY });
      }
    }
  }, []);
  const onTouchEnd = useCallback((e: GestureResponderEvent) => {
    for (const t of e.nativeEvent.changedTouches) {
      const id = Number(t.identifier);
      const d = downs.current.get(id);
      downs.current.delete(id);
      if (d && !moved(d, t.pageX, t.pageY)) cb.current(d.x, d.y);
    }
  }, []);
  const onTouchCancel = useCallback(() => downs.current.clear(), []);

  return (
    <View
      ref={ref}
      {...(Platform.OS === 'web' ? null : { onTouchStart, onTouchEnd, onTouchCancel })}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, styles.touch]}
    />
  );
}

/**
 * Invitación a probar ("Pruébalo: toca el bloque"), latiendo suave. Va justo debajo del escenario
 * (`top`), en el espacio que lo separa del texto, para no tapar nada del campo.
 */
export function TryHint({ text, visible, reduced, top }: { text: string; visible: boolean; reduced: boolean; top: number }) {
  const p = useSharedValue(1);
  useEffect(() => {
    if (visible && !reduced) p.value = withRepeat(withSequence(withTiming(0.55, { duration: 700 }), withTiming(1, { duration: 700 })), -1);
    else p.value = 1;
  }, [visible, reduced, p]);
  const style = useAnimatedStyle(() => ({ opacity: p.value }));
  if (!visible) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.hint, { top }, style]}
    >
      <Text style={styles.hintT} numberOfLines={1} selectable={false}>
        {text}
      </Text>
    </Animated.View>
  );
}

// ---------------------------------------------------------------- lista con vida

function useTimedList<T>(lifeMs: number) {
  const [items, setItems] = useState<(T & { id: number })[]>([]);
  const next = useRef(1);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const t = timers.current;
    return () => {
      t.forEach(clearTimeout);
      t.clear();
    };
  }, []);
  const add = useCallback(
    (item: T) => {
      const id = next.current++;
      setItems((prev) => [...prev, { ...item, id }]);
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        setItems((prev) => prev.filter((i) => i.id !== id));
      }, lifeMs);
      timers.current.add(timer);
    },
    [lifeMs],
  );
  return { items, add };
}

// ---------------------------------------------------------------- "+4 s" / "−15 s" grandes

interface BigSpec {
  /** Centro (px del campo). */
  x: number;
  y: number;
  text: string;
  neg?: boolean;
  /** Ancho del campo, para no salirse. */
  maxW: number;
}

const BIG_LIFE = 1500;
const BIG_W = 170;

function BigDelta({ x, y, text, neg, maxW }: BigSpec) {
  // con movimiento reducido, quieto y visible toda su vida (las animaciones saltarían al final)
  const reduced = useReducedMotion();
  const p = useSharedValue(0);
  const s = useSharedValue(reduced ? 1 : 0.3);
  useEffect(() => {
    if (reduced) return;
    s.value = withSequence(
      withTiming(1.3, { duration: 160, easing: Easing.out(Easing.back(2)) }),
      withTiming(1, { duration: 160, easing: Easing.out(Easing.quad) }),
    );
    p.value = withDelay(850, withTiming(1, { duration: 550, easing: Easing.in(Easing.quad) }));
  }, [p, s, reduced]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - p.value,
    transform: [{ translateY: -34 * p.value }, { scale: s.value }],
  }));
  const bw = Math.min(BIG_W, maxW);
  const left = Math.max(0, Math.min(maxW - bw, x - bw / 2));
  return (
    <Animated.View pointerEvents="none" style={[styles.bigBox, { left, top: y - 34, width: bw }, style]}>
      <Text style={[styles.big, { color: neg ? C.bad : C.good }]} selectable={false} numberOfLines={1}>
        {text}
      </Text>
    </Animated.View>
  );
}

/** Textos grandes de tiempo ganado o perdido, para que no se pasen por alto. */
export function useBigDeltas() {
  return useTimedList<BigSpec>(BIG_LIFE);
}

export function BigLayer({ items }: { items: (BigSpec & { id: number })[] }) {
  return (
    <>
      {items.map((it) => (
        <BigDelta key={it.id} {...it} />
      ))}
    </>
  );
}

// ---------------------------------------------------------------- bloque que se escapa

interface EscapeSpec {
  x: number;
  y: number;
  w: number;
  h: number;
}

const ESCAPE_LIFE = 1000;

/** El bloque escapado: se pone gris con una ✕, tiembla y cae fuera del campo. */
function EscapeGhost({ x, y, w, h }: EscapeSpec) {
  const reduced = useReducedMotion();
  const shake = useSharedValue(0);
  const fall = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    shake.value = withSequence(
      withTiming(-6, { duration: 45 }),
      withTiming(6, { duration: 45 }),
      withTiming(-5, { duration: 45 }),
      withTiming(5, { duration: 45 }),
      withTiming(0, { duration: 45 }),
    );
    fall.value = withDelay(260, withTiming(1, { duration: 650, easing: Easing.in(Easing.quad) }));
  }, [shake, fall, reduced]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - fall.value,
    transform: [{ translateX: shake.value }, { translateY: 70 * fall.value }, { rotate: `${22 * fall.value}deg` }, { scale: 1 - 0.35 * fall.value }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.ghost, { left: x, top: y, width: w, height: h }, style]}>
      <Block x={0} y={0} w={w} h={h} label="✕" color={C.gone} spawn={false} />
    </Animated.View>
  );
}

export function useEscapes() {
  return useTimedList<EscapeSpec>(ESCAPE_LIFE);
}

export function EscapeLayer({ items }: { items: (EscapeSpec & { id: number })[] }) {
  return (
    <>
      {items.map((it) => (
        <EscapeGhost key={it.id} {...it} />
      ))}
    </>
  );
}

// ---------------------------------------------------------------- reloj: saltos

/** Contador de saltos del reloj (verde al ganar, rojo al perder), para `Clock`. */
export function usePop() {
  const [pop, setPop] = useState<{ key: number; kind: 'gain' | 'hurt' }>({ key: 0, kind: 'gain' });
  const fire = useCallback((kind: 'gain' | 'hurt') => setPop((p) => ({ key: p.key + 1, kind })), []);
  return { ...pop, fire };
}

// ---------------------------------------------------------------- barra de tiempo

export interface GaugePulse {
  key: number;
  /** Proporciones 0..1 antes y después del salto. */
  from: number;
  to: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * Barra de tiempo del tutorial: como la del juego, pero cuando el reloj salta (`pulse`) la barra
 * sube o baja con una animación y el tramo ganado (verde) o perdido (rojo) se ilumina un momento.
 */
export function TimeGauge({ ratio, low, pulse, width }: { ratio: number; low: boolean; pulse: GaugePulse | null; width: number }) {
  const fill = useSharedValue(clamp01(ratio));
  const seg = useSharedValue(0);
  const lastKey = useRef(pulse?.key ?? 0);
  const animUntil = useRef(0);
  const [segment, setSegment] = useState<{ from: number; to: number } | null>(null);

  useEffect(() => {
    const r = clamp01(ratio);
    const now = Date.now();
    if (pulse && pulse.key !== lastKey.current) {
      lastKey.current = pulse.key;
      const from = clamp01(pulse.from);
      const to = clamp01(pulse.to);
      fill.value = from;
      fill.value = withTiming(r, { duration: 520, easing: Easing.out(Easing.cubic) });
      animUntil.current = now + 520;
      setSegment({ from, to });
      seg.value = withSequence(withTiming(1, { duration: 80 }), withDelay(650, withTiming(0, { duration: 450 })));
      return;
    }
    if (now >= animUntil.current) fill.value = r;
  }, [ratio, pulse, fill, seg]);

  const fillStyle = useAnimatedStyle(() => ({ width: fill.value * width }));
  const segStyle = useAnimatedStyle(() => ({ opacity: seg.value }));
  const gain = segment ? segment.to >= segment.from : true;
  return (
    <View style={[styles.bar, { width }]}>
      <Animated.View style={[styles.fill, { backgroundColor: low ? C.danger : C.accent }, fillStyle]} />
      {segment ? (
        <Animated.View
          style={[
            styles.seg,
            { left: Math.min(segment.from, segment.to) * width, width: Math.max(3, Math.abs(segment.to - segment.from) * width), backgroundColor: gain ? C.good : C.bad },
            segStyle,
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  touch: { zIndex: 10 },
  hint: {
    position: 'absolute',
    alignSelf: 'center',
    paddingVertical: 1,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: C.accentSoft,
    maxWidth: '100%',
  },
  hintT: { color: C.accent, fontSize: 12, lineHeight: 16, fontWeight: '700' },
  bigBox: { position: 'absolute', alignItems: 'center', zIndex: 6 },
  big: {
    ...APP_FONT,
    fontSize: 46,
    lineHeight: 54,
    fontWeight: '900',
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  ghost: { position: 'absolute', zIndex: 4 },
  bar: { height: 10, borderRadius: 5, backgroundColor: C.barBg, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 5 },
  seg: { position: 'absolute', top: 0, bottom: 0, borderRadius: 5 },
});
