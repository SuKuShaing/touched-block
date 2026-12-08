import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ComponentType, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import {
  BASE_LIVES,
  BOMB_PENALTY,
  COMBO_CYCLE,
  HEART_COMBO,
  HEART_LIFE,
  MAX_LIVES_CAP,
  MISS_MULT_ADD_STAGE,
  MISS_MULT_MUL_STAGE,
  MISS_MULT_NUM_STAGE,
  START_TIME,
} from '@tb/engine';
import { MainButton } from '@/components/ui';
import { features } from '@/config';
import { type OnbLevel, markViewSeen, parseView, requestStart } from '@/lib/onboarding';
import { escapePenaltyFor, gainFor } from '@/lib/tutorialSandbox';
import { HEART } from '@/components/heart';
import { useT } from '@/i18n';
import type { Seg, SlideKey, SlideNums } from '@/i18n/strings/onboarding';
import { C } from '@/theme';
import {
  DemoCombo,
  DemoEscape,
  DemoGain,
  DemoHeart,
  DemoInvite,
  DemoMiss,
  DemoOps,
  DemoPositive,
  type DemoProps,
  DemoRanking,
  DemoTap,
  DemoTrap,
  DemoZero,
} from './demos';

function B({ children }: { children: ReactNode }) {
  return <Text style={styles.bold}>{children}</Text>;
}

function Red({ children }: { children: ReactNode }) {
  return <Text style={styles.red}>{children}</Text>;
}

interface Slide {
  key: SlideKey;
  Demo: ComponentType<DemoProps>;
  /** Solo con cuentas (features.accounts). */
  accounts?: boolean;
  /** Tutorial en que aparece: el básico (dinámica del juego) o el avanzado (operaciones). */
  level: OnbLevel;
}

// Los números salen de las constantes del motor: si cambia el balance, el texto se actualiza solo.
// Los textos (con esos números) están en i18n/strings/onboarding.ts.
const NUMS: SlideNums = {
  start: START_TIME,
  gainN: 4,
  gain: gainFor(4),
  escN: 3,
  escPenalty: escapePenaltyFor(3),
  missNum: MISS_MULT_NUM_STAGE,
  missAdd: MISS_MULT_ADD_STAGE,
  missMul: MISS_MULT_MUL_STAGE,
  lives: BASE_LIVES,
  bomb: BOMB_PENALTY,
  heartCombo: HEART_COMBO,
  heartLife: HEART_LIFE,
  heart: HEART,
  cycle: COMBO_CYCLE,
  cap: MAX_LIVES_CAP,
};

const ALL_SLIDES: Slide[] = [
  { key: 'tocar', level: 'basico', Demo: DemoTap },
  { key: 'tiempo', level: 'basico', Demo: DemoGain },
  { key: 'escapa', level: 'basico', Demo: DemoEscape },
  { key: 'vidas', level: 'basico', Demo: DemoMiss },
  { key: 'trampas', level: 'basico', Demo: DemoTrap },
  { key: 'operaciones', level: 'avanzado', Demo: DemoOps },
  { key: 'restas', level: 'avanzado', Demo: DemoZero },
  { key: 'positivos', level: 'avanzado', Demo: DemoPositive },
  { key: 'corazon', level: 'avanzado', Demo: DemoHeart },
  { key: 'combos', level: 'basico', Demo: DemoCombo },
  { key: 'invitar', level: 'basico', accounts: true, Demo: DemoInvite },
  { key: 'ranking', level: 'basico', accounts: true, Demo: DemoRanking },
];

/** Dibuja los trozos de una slide: negrita ({ b }) o rojo de trampa ({ red }). */
function renderSegs(segs: Seg[]): ReactNode {
  return segs.map((s, i) =>
    typeof s === 'string' ? s : 'b' in s ? <B key={i}>{s.b}</B> : <Red key={i}>{s.red}</Red>,
  );
}

const SPRING = { duration: 280, easing: Easing.out(Easing.cubic) };

/**
 * Onboarding ("¿Cómo se juega?"): carrusel deslizable de slides animadas. Hay dos niveles
 * (parámetro ?nivel=basico|avanzado|completo): el básico se abre solo en la 1.ª visita y el avanzado
 * en la 3.ª (ver lib/onboarding.ts). Desde el perfil se repite el básico o, si ya vio los dos, el
 * completo (básico y después avanzado).
 */
export function Onboarding() {
  const t = useT();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const view = parseView(useLocalSearchParams<{ nivel?: string }>().nivel);
  const slides = useMemo(() => {
    const pick = (l: OnbLevel) => ALL_SLIDES.filter((s) => s.level === l && (!s.accounts || features.accounts));
    // el completo: primero todo el básico y después el avanzado
    return view === 'completo' ? [...pick('basico'), ...pick('avanzado')] : pick(view);
  }, [view]);
  const last = slides.length - 1;

  const W = Math.min(width, 520);
  const stageW = Math.min(W - 40, 340);
  const stageH = Math.max(200, Math.min(270, height * 0.36));

  const [index, setIndex] = useState(0);
  const idx = useSharedValue(0);
  const pos = useSharedValue(0);

  // Basta con verla una vez (o saltarla) para que no se vuelva a abrir sola.
  useEffect(() => markViewSeen(view), [view]);

  const goTo = useCallback(
    (i: number) => {
      const n = Math.max(0, Math.min(last, i));
      idx.value = n;
      pos.value = withTiming(-n * W, SPRING);
      setIndex(n);
    },
    [W, last, idx, pos],
  );

  // si cambia el ancho (rotación, ventana), recolocar sin animar
  const prevW = useRef(W);
  useEffect(() => {
    if (prevW.current !== W) {
      prevW.current = W;
      pos.value = -idx.value * W;
    }
  }, [W, idx, pos]);

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  const play = useCallback(() => {
    requestStart();
    router.dismissTo('/');
  }, [router]);

  const pan = usePanGesture({
    activeOffsetX: [-12, 12],
    failOffsetY: [-24, 24],
    onUpdate: (e) => {
      'worklet';
      let x = -idx.value * W + e.translationX;
      // resistencia en los extremos
      if (x > 0) x = x / 3;
      const min = -last * W;
      if (x < min) x = min + (x - min) / 3;
      pos.value = x;
    },
    onDeactivate: (e) => {
      'worklet';
      let i = idx.value;
      if (e.translationX < -W * 0.2 || e.velocityX < -500) i++;
      else if (e.translationX > W * 0.2 || e.velocityX > 500) i--;
      i = Math.max(0, Math.min(last, i));
      idx.value = i;
      pos.value = withTiming(-i * W, SPRING);
      scheduleOnRN(setIndex, i);
    },
  });

  // flechas del teclado en web
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') goTo(idx.value + 1);
      else if (e.key === 'ArrowLeft') goTo(idx.value - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goTo, idx]);

  const track = useAnimatedStyle(() => ({ transform: [{ translateX: pos.value }] }));

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={[styles.col, { width: W }]}>
        <View style={styles.top}>
          <Text style={styles.kicker}>{view === 'avanzado' ? t.onboarding.kickerAdvanced : t.onboarding.kicker}</Text>
          {index < last ? (
            <Pressable accessibilityRole="button" hitSlop={10} onPress={close} style={styles.skip}>
              <Text style={styles.skipT}>{t.onboarding.skip}</Text>
            </Pressable>
          ) : null}
        </View>

        <GestureDetector gesture={pan}>
          <View style={styles.viewport} collapsable={false}>
            <Animated.View style={[styles.track, { width: W * slides.length }, track]}>
              {slides.map((s, i) => {
                const txt = t.onboarding.slides[s.key];
                const note = txt.note(NUMS);
                return (
                  <View key={s.key} style={[styles.slide, { width: W }]} accessibilityElementsHidden={i !== index} importantForAccessibility={i === index ? 'auto' : 'no-hide-descendants'}>
                    <s.Demo w={stageW} h={stageH} active={i === index} reduced={reduced} />
                    <Text style={styles.text}>{renderSegs(txt.text(NUMS))}</Text>
                    {note ? <Text style={styles.note}>{note}</Text> : null}
                  </View>
                );
              })}
            </Animated.View>
          </View>
        </GestureDetector>

        <View style={styles.dots}>
          {slides.map((s, i) => (
            <Pressable key={s.key} accessibilityRole="button" accessibilityLabel={t.onboarding.goToSlide(i + 1)} hitSlop={6} onPress={() => goTo(i)}>
              <View style={[styles.dot, i === index && styles.dotOn]} />
            </Pressable>
          ))}
        </View>

        <View style={styles.bottom}>
          <MainButton title={index < last ? t.onboarding.next : t.onboarding.play} onPress={index < last ? () => goTo(index + 1) : play} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg, alignItems: 'center' },
  col: { flex: 1 },
  top: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 },
  kicker: { color: C.text, opacity: 0.6, fontSize: 12, textTransform: 'uppercase', letterSpacing: 1.2, fontWeight: '600' },
  skip: { paddingVertical: 8, paddingHorizontal: 4 },
  skipT: { color: C.text, opacity: 0.75, fontSize: 16, fontWeight: '600' },
  viewport: { flex: 1, overflow: 'hidden' },
  track: { flex: 1, flexDirection: 'row' },
  slide: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, gap: 22 },
  text: { color: C.text, fontSize: 21, lineHeight: 29, fontWeight: '600', textAlign: 'center', maxWidth: 360 },
  bold: { fontWeight: '800', color: C.accent },
  red: { fontWeight: '800', color: C.trapNumber },
  note: { color: C.text, opacity: 0.6, fontSize: 14, textAlign: 'center', marginTop: -10 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 10, paddingVertical: 14 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.heartOff },
  dotOn: { width: 22, backgroundColor: C.accent },
  bottom: { alignItems: 'center', paddingBottom: 22 },
});
