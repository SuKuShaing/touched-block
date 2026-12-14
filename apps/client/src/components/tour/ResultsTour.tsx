import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, type HostInstance, type LayoutChangeEvent, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/i18n';
import {
  type Rect,
  type ScrollState,
  type TourStepId,
  TOUR_STEPS,
  bubbleWidth,
  nextStepIndex,
  placeBubble,
  scrollDelta,
  spotRect,
  tourStepText,
} from '@/lib/resultsTour';
import { C } from '@/theme';
import type { TourRegistry } from './tourTargets';

/** Lo que el recorrido necesita de la pantalla que se desplaza (la `ScrollView` de la pantalla final). */
export interface TourScroller {
  state(): Promise<ScrollState | null>;
  scrollBy(dy: number, animated: boolean): void;
}

const DIM = 'rgba(6,6,12,0.78)';
const RADIUS = 12;
/** Alto que se supone para la burbuja antes de medirla. */
const BUBBLE_H_GUESS = 130;
const MOVE_MS = 380;
const SCROLL_SETTLE_MS = 460;
const FLY_MS = 560;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Lo que muestra la burbuja: un paso o el aviso final del "?". */
type Shown = { k: 'step'; idx: number; text: string; last: boolean } | { k: 'end' };

/**
 * Recorrido guiado de la pantalla final: oscurece todo (también la barra de pestañas, por eso va
 * en un `Modal`) menos un "hueco" con el elemento del paso, con una burbuja con "Siguiente" y
 * "Saltar". Antes de cada paso desplaza la pantalla para que el elemento y la burbuja se vean.
 * Al terminar o al saltar, el hueco vuela hasta el "?" del camino de etapas, que late un momento,
 * con "Para repetir el tutorial, presiona aquí". Con movimiento reducido no vuela ni late: el
 * hueco cambia de lugar y la burbuja aparece con un fundido. Atrás (Android) y Escape (web)
 * saltan el recorrido; en el aviso final, lo cierran.
 *
 * No toca la partida ni las reglas: solo mide y desplaza la pantalla final.
 */
export function ResultsTour({
  registry,
  scroller,
  onClose,
  bottomSpace = 0,
}: {
  registry: TourRegistry;
  scroller: TourScroller;
  onClose: () => void;
  /** Lo que la burbuja evita tapar abajo (la barra de pestañas), si puede. */
  bottomSpace?: number;
}) {
  const t = useT();
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const [screen, setScreen] = useState<{ w: number; h: number } | null>(null);
  // la burbuja queda montada mientras se mueve (para encogerse hacia el "?"), sin botones activos
  const [shown, setShown] = useState<Shown | null>(null);
  const [moving, setMoving] = useState(true);
  const [spot, setSpot] = useState<Rect | null>(null);
  const spotRef = useRef<Rect | null>(null);
  spotRef.current = spot;
  const [bubbleH, setBubbleH] = useState(BUBBLE_H_GUESS);
  const bubbleHRef = useRef(BUBBLE_H_GUESS);
  bubbleHRef.current = bubbleH;
  // cada movimiento tiene su número: uno nuevo invalida al anterior (toques rápidos)
  const run = useRef(0);
  const closed = useRef(false);

  // hueco (posición y tamaño), su radio, la capa oscura, la burbuja y el latido del "?"
  const hx = useSharedValue(0);
  const hy = useSharedValue(0);
  const hw = useSharedValue(0);
  const hh = useSharedValue(0);
  const hr = useSharedValue(RADIUS);
  const dim = useSharedValue(0);
  const bub = useSharedValue(0);
  const bubScale = useSharedValue(1);
  const bubDx = useSharedValue(0);
  const bubDy = useSharedValue(0);
  const pulse = useSharedValue(0);

  const big = screen ? Math.max(screen.w, screen.h) + 40 : 2000;

  const moveHole = useCallback(
    (r: Rect, ms: number, round = false) => {
      const radius = round ? Math.min(r.w, r.h) / 2 : RADIUS;
      const cfg = { duration: ms, easing: Easing.inOut(Easing.cubic) };
      if (ms <= 0) {
        hx.value = r.x;
        hy.value = r.y;
        hw.value = r.w;
        hh.value = r.h;
        hr.value = radius;
        return;
      }
      hx.value = withTiming(r.x, cfg);
      hy.value = withTiming(r.y, cfg);
      hw.value = withTiming(r.w, cfg);
      hh.value = withTiming(r.h, cfg);
      hr.value = withTiming(radius, cfg);
    },
    [hx, hy, hw, hh, hr],
  );

  /**
   * Lleva el hueco al elemento `id`: lo mide, desplaza la pantalla si hace falta (el hueco viaja a
   * la vez hasta donde va a quedar), vuelve a medir y lo ajusta. Devuelve el marco final o null
   * si el elemento no está (o si otro movimiento lo reemplazó).
   */
  const goTo = useCallback(
    async (id: TourStepId | 'help', first: boolean, my: number): Promise<Rect | null> => {
      const target = registry.get(id);
      if (!target) return null;
      const round = id === 'help';
      const pad = round ? 8 : 6;
      const shape = (r: Rect) => {
        const s = spotRect(r, pad, round ? 40 : 36);
        if (!round) return s;
        const d = Math.max(s.w, s.h);
        return { x: s.x + s.w / 2 - d / 2, y: s.y + s.h / 2 - d / 2, w: d, h: d };
      };
      const r1 = await target.measure();
      if (!r1 || my !== run.current) return null;
      const s1 = shape(r1);
      const st = await scroller.state();
      if (my !== run.current) return null;
      const dy = st ? scrollDelta(s1, bubbleHRef.current, st) : 0;
      const animate = !reduced && !first;
      if (dy) scroller.scrollBy(dy, !reduced);
      const predicted = { ...s1, y: s1.y - dy };
      moveHole(predicted, animate ? (round ? FLY_MS : MOVE_MS) : 0, round);
      await wait(dy && !reduced ? SCROLL_SETTLE_MS : animate ? (round ? FLY_MS : MOVE_MS) : 40);
      if (my !== run.current) return null;
      // la medida de verdad después del desplazamiento
      const r2 = await target.measure();
      if (my !== run.current) return null;
      const s2 = r2 ? shape(r2) : predicted;
      moveHole(s2, reduced ? 0 : 120, round);
      return s2;
    },
    [registry, scroller, reduced, moveHole],
  );

  const hideBubble = useCallback(
    (ms: number) => {
      bub.value = withTiming(0, { duration: reduced ? 0 : ms });
    },
    [bub, reduced],
  );
  const showBubble = useCallback(() => {
    bubScale.value = 1;
    bubDx.value = 0;
    bubDy.value = 0;
    bub.value = withTiming(1, { duration: reduced ? 120 : 180 });
  }, [bub, bubScale, bubDx, bubDy, reduced]);

  const step = useCallback(
    async (from: number, first: boolean) => {
      const my = ++run.current;
      setMoving(true);
      hideBubble(120);
      let i = from;
      for (;;) {
        i = nextStepIndex(i, (id) => registry.has(id));
        if (i < 0) break;
        const id = TOUR_STEPS[i];
        const s = await goTo(id, first, my);
        if (my !== run.current) return;
        if (!s) continue; // no está en pantalla: se salta
        const last = nextStepIndex(i, (x) => registry.has(x)) < 0;
        setSpot(s);
        setShown({ k: 'step', idx: i, text: tourStepText(id, registry.get(id)?.ctx), last });
        setMoving(false);
        if (first) dim.value = withTiming(1, { duration: reduced ? 120 : 220 });
        showBubble();
        return;
      }
      // sin más pasos: al "?"
      void finishRef.current(my);
    },
    [registry, goTo, hideBubble, showBubble, dim, reduced],
  );

  const finish = useCallback(
    async (myIn?: number) => {
      const my = myIn ?? ++run.current;
      setMoving(true);
      cancelAnimation(pulse);
      // la burbuja se encoge hacia el "?" (con movimiento reducido, solo se apaga)
      const help = registry.get('help');
      const hr0 = help ? await help.measure() : null;
      if (my !== run.current) return;
      if (!hr0) {
        closed.current = true;
        onClose();
        return;
      }
      const spot = spotRef.current;
      if (!reduced && spot) {
        bubDx.value = withTiming((hr0.x + hr0.w / 2 - (spot.x + spot.w / 2)) * 0.6, { duration: 220 });
        bubDy.value = withTiming((hr0.y + hr0.h / 2 - (spot.y + spot.h / 2)) * 0.6, { duration: 220 });
        bubScale.value = withTiming(0.2, { duration: 220 });
      }
      hideBubble(220);
      dim.value = withTiming(1, { duration: 160 });
      const s = await goTo('help', false, my);
      if (my !== run.current) return;
      if (!s) {
        closed.current = true;
        onClose();
        return;
      }
      setSpot(s);
      setShown({ k: 'end' });
      setMoving(false);
      showBubble();
      if (!reduced) {
        pulse.value = 0;
        pulse.value = withRepeat(
          withSequence(withTiming(1, { duration: 520, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 0 })),
          4,
          false,
        );
      }
    },
    [registry, reduced, goTo, hideBubble, showBubble, dim, bubDx, bubDy, bubScale, pulse, onClose],
  );
  const finishRef = useRef(finish);
  finishRef.current = finish;

  // empieza cuando se conoce el tamaño de la pantalla del Modal
  const started = useRef(false);
  useEffect(() => {
    if (!screen || started.current) return;
    started.current = true;
    void step(-1, true);
  }, [screen, step]);

  useEffect(
    () => () => {
      run.current++; // al desmontar, nada pendiente sigue
    },
    [],
  );

  const close = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    run.current++;
    onClose();
  }, [onClose]);

  const onNext = () => {
    if (moving || shown?.k !== 'step') return;
    if (shown.last) void finish();
    else void step(shown.idx, false);
  };
  // Saltar, Atrás y Escape: durante los pasos, al aviso del "?"; en el aviso, cierran
  const onSkip = () => {
    if (shown?.k === 'end' && !moving) close();
    else if (shown?.k === 'end') return;
    else void finish();
  };

  // la burbuja recibe el foco del lector de pantalla (y del teclado en la web) en cada paso
  const bubbleRef = useRef<HostInstance | null>(null);
  const textRef = useRef<HostInstance | null>(null);
  const shownKey = !shown || moving ? null : shown.k === 'step' ? `s${shown.idx}` : 'end';
  useEffect(() => {
    if (!shownKey) return;
    const n = bubbleRef.current as unknown as { focus?: () => void } | null;
    const id = setTimeout(() => {
      try {
        if (Platform.OS === 'web') n?.focus?.();
        else if (textRef.current) AccessibilityInfo.sendAccessibilityEvent(textRef.current, 'focus');
      } catch {
        // sin foco no pasa nada
      }
    }, 60);
    return () => clearTimeout(id);
  }, [shownKey]);

  const holeStyle = useAnimatedStyle(() => ({
    left: hx.value - big,
    top: hy.value - big,
    width: hw.value + big * 2,
    height: hh.value + big * 2,
    borderRadius: hr.value + big,
  }));
  const ringStyle = useAnimatedStyle(() => ({ left: hx.value, top: hy.value, width: hw.value, height: hh.value, borderRadius: hr.value }));
  const pulseStyle = useAnimatedStyle(() => ({
    left: hx.value,
    top: hy.value,
    width: hw.value,
    height: hh.value,
    borderRadius: hr.value,
    opacity: (1 - pulse.value) * 0.9,
    transform: [{ scale: 1 + pulse.value * 0.7 }],
  }));
  const dimStyle = useAnimatedStyle(() => ({ opacity: dim.value }));
  const bubbleAnim = useAnimatedStyle(() => ({
    opacity: bub.value,
    transform: [{ translateX: bubDx.value }, { translateY: bubDy.value }, { scale: bubScale.value }],
  }));

  const onRoot = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) setScreen((s) => (s && s.w === width && s.h === height ? s : { w: width, h: height }));
  };
  const onBubble = (e: LayoutChangeEvent) => {
    const h = Math.round(e.nativeEvent.layout.height);
    if (h > 0 && Math.abs(h - bubbleH) > 1) setBubbleH(h);
  };

  const bw = screen ? bubbleWidth(screen.w) : 0;
  const place =
    screen && spot ? placeBubble(spot, bw, bubbleH, { w: screen.w, h: screen.h, top: insets.top, bottom: Math.max(insets.bottom, bottomSpace) }) : null;
  const text = shown?.k === 'step' ? shown.text : shown?.k === 'end' ? t.game.tour.help : '';

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onSkip}>
      <View style={StyleSheet.absoluteFill} onLayout={onRoot} accessibilityViewIsModal>
        {/* capa oscura con el hueco: un borde enorme alrededor del marco, con las esquinas redondeadas */}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, dimStyle]}>
          <Animated.View style={[styles.hole, { borderWidth: big }, holeStyle]} />
          <Animated.View style={[styles.ring, ringStyle]} />
          {shown?.k === 'end' && !moving ? <Animated.View style={[styles.ring, styles.pulse, pulseStyle]} /> : null}
        </Animated.View>
        {/* toda la pantalla bloquea los toques; en el aviso final, tocar en cualquier parte lo cierra */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={shown?.k === 'end' && !moving ? close : undefined}
          accessible={false}
          importantForAccessibility="no"
        />
        {place && shown ? (
          <Animated.View
            ref={bubbleRef}
            onLayout={onBubble}
            style={[styles.bubble, { top: place.top, left: place.left, width: bw }, bubbleAnim]}
            pointerEvents={moving ? 'none' : 'auto'}
            aria-label={t.game.tour.a11y}
            accessibilityLiveRegion="polite"
            // la web: la burbuja puede recibir el foco del teclado
            {...(Platform.OS === 'web' ? { tabIndex: -1 } : {})}
          >
            <View style={[styles.arrow, place.side === 'below' ? styles.arrowTop : styles.arrowBottom, { left: place.arrowX - 7 }]} />
            <Text ref={textRef} style={styles.text} accessibilityRole="text">
              {text}
            </Text>
            <View style={styles.actions}>
              {shown.k === 'step' ? (
                <>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t.game.tour.skip}
                    onPress={onSkip}
                    hitSlop={8}
                    style={({ pressed }) => [styles.skip, pressed && styles.pressed]}
                  >
                    <Text style={styles.skipT} selectable={false}>
                      {t.game.tour.skip}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={shown.last ? t.game.tour.finish : t.game.tour.next}
                    onPress={onNext}
                    hitSlop={6}
                    style={({ pressed }) => [styles.next, pressed && styles.pressed]}
                  >
                    <Text style={styles.nextT} selectable={false}>
                      {shown.last ? t.game.tour.finish : t.game.tour.next}
                    </Text>
                  </Pressable>
                </>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t.game.guide.ok}
                  onPress={close}
                  hitSlop={6}
                  style={({ pressed }) => [styles.next, pressed && styles.pressed]}
                >
                  <Text style={styles.nextT} selectable={false}>
                    {t.game.guide.ok}
                  </Text>
                </Pressable>
              )}
            </View>
          </Animated.View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  hole: { position: 'absolute', borderColor: DIM, backgroundColor: 'transparent' },
  ring: { position: 'absolute', borderWidth: 2, borderColor: C.accent },
  pulse: { borderColor: C.gold, borderWidth: 3 },
  bubble: {
    position: 'absolute',
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.panelBorder,
    borderRadius: 16,
    paddingTop: 12,
    paddingBottom: 10,
    paddingHorizontal: 14,
    gap: 10,
    boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
  },
  arrow: {
    position: 'absolute',
    width: 14,
    height: 14,
    backgroundColor: C.panel,
    borderColor: C.panelBorder,
    transform: [{ rotate: '45deg' }],
  },
  arrowTop: { top: -8, borderLeftWidth: 1, borderTopWidth: 1 },
  arrowBottom: { bottom: -8, borderRightWidth: 1, borderBottomWidth: 1 },
  text: { color: C.text, fontSize: 15, lineHeight: 21 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
  skip: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999 },
  skipT: { color: C.text, opacity: 0.7, fontSize: 15, fontWeight: '600' },
  next: { backgroundColor: C.accent, paddingVertical: 8, paddingHorizontal: 18, borderRadius: 999 },
  nextT: { color: C.bg, fontSize: 15, fontWeight: '800' },
  pressed: { transform: [{ scale: 0.95 }] },
});
