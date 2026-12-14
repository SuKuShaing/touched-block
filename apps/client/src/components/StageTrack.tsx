import { useEffect, useRef } from 'react';
import { type HostInstance, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { MILESTONES, type MilestoneKind } from '@tb/engine';
import { useT } from '@/i18n';
import { fmtTime } from '@/lib/format';
import type { Rect } from '@/lib/resultsTour';
import { milestonePos, nextMilestonePhrase, reachedNewMilestone, stagePhrase, ticksToSeconds, trackPos } from '@/lib/stagePath';
import { C } from '@/theme';
import { measureNode, useTourMeasure, useTourTarget } from './tour/tourTargets';

const KNOB = 12;
const ICON_W = 30;

/** Duración jugada "m:ss", hacia abajo (fmtTime redondea hacia arriba porque es una cuenta regresiva). */
const fmtPlayed = (s: number) => fmtTime(Math.floor(s));

/**
 * Camino de etapas de la pantalla final: los hitos de la partida (cada uno con el mismo ancho),
 * hasta dónde llegó hoy y su mejor partida anterior, con una frase debajo ("Te faltaron 28 s
 * para las sumas y restas"). Con movimiento reducido, sin animación de llenado.
 *
 * Variante de reto (`challenge`, duel y daily): esas partidas no cuentan para la insignia (D6),
 * así que no hay marca "tu mejor" ni "¡Llegaste a…!"; solo hasta dónde llegó y cuánto faltó para
 * el siguiente hito. Con `startAt` (segundos, modificador del reto diario) el camino usa la
 * dificultad alcanzada: el llenado parte en ese punto y llega a `startAt` + lo jugado.
 *
 * Tocar el camino (o su "?") abre el recorrido guiado de la pantalla final (`onHelp`,
 * `components/tour/ResultsTour.tsx`). Registra para el recorrido la pista entera, la barra de hoy,
 * la marca de su mejor, cada grupo de tramos (números, sumas y restas, multiplicaciones y
 * divisiones, etapa final) y el "?".
 */
export function StageTrack({
  todayTicks,
  prevBestTicks = 0,
  challenge = false,
  startAt = 0,
  onHelp,
}: {
  todayTicks: number;
  prevBestTicks?: number;
  challenge?: boolean;
  startAt?: number;
  onHelp?: () => void;
}) {
  const t = useT();
  const reduced = useReducedMotion();
  const today = ticksToSeconds(todayTicks);
  const prev = challenge ? 0 : ticksToSeconds(prevBestTicks);
  const reached = startAt + today;
  const startP = trackPos(startAt);
  const todayP = trackPos(reached);
  // sin mejor anterior (o de menos de 1 s, que se vería "0:00"): sin marca ni leyenda
  const bestP = Math.floor(prev) >= 1 ? trackPos(prev) : null;
  const phrase = challenge ? nextMilestonePhrase(reached) : stagePhrase(todayTicks, prevBestTicks);
  const reachedNew = !challenge && reachedNewMilestone(todayTicks, prevBestTicks);

  const p = useSharedValue(reduced ? todayP : startP);
  useEffect(() => {
    if (reduced) {
      p.value = todayP;
      return;
    }
    p.value = startP;
    p.value = withDelay(120, withTiming(todayP, { duration: 750, easing: Easing.out(Easing.cubic) }));
  }, [p, startP, todayP, reduced]);
  const fillStyle = useAnimatedStyle(() => ({ left: `${startP * 100}%`, width: `${Math.max(0, p.value - startP) * 100}%` }));
  const knobStyle = useAnimatedStyle(() => ({ left: `${p.value * 100}%` }));

  const bestLabel = bestP === null ? null : today > prev ? t.game.stage.prevBest : t.game.stage.best;

  // ---- elementos que señala el recorrido (medidos sobre la pista: los tramos tienen el mismo ancho) ----
  const boxRef = useRef<HostInstance | null>(null);
  const part = (from: number, to: number, withIcons = true) => async (): Promise<Rect | null> => {
    const r = await measureNode(boxRef.current);
    if (!r) return null;
    const a = Math.max(0, Math.min(from, to));
    const b = Math.min(1, Math.max(from, to));
    // la pista ocupa el alto 3..11 del recuadro; los íconos, de 17 a 31
    const x0 = r.x + a * r.w;
    const x1 = r.x + b * r.w;
    return withIcons
      ? { x: x0, y: r.y, w: Math.max(2, x1 - x0), h: r.h }
      : { x: x0, y: r.y + 1, w: Math.max(2, x1 - x0), h: 12 };
  };
  const group = (kind: MilestoneKind) => {
    const first = MILESTONES.findIndex((m) => m.kind === kind);
    let last = first;
    while (last + 1 < MILESTONES.length && MILESTONES[last + 1].kind === kind) last++;
    const n = MILESTONES.length;
    // del comienzo del primer tramo al ícono del último (con su ancho)
    return async (): Promise<Rect | null> => {
      const r = await measureNode(boxRef.current);
      if (!r || first < 0) return null;
      // el primer grupo parte en el borde; los demás, después del ícono del grupo anterior
      const x0 = first === 0 ? r.x - 2 : r.x + milestonePos(first - 1) * r.w + ICON_W / 2 - 2;
      const x1 = r.x + milestonePos(last) * r.w + ICON_W / 2;
      return { x: x0, y: r.y, w: x1 - x0, h: r.h };
    };
  };
  useTourMeasure('track', async () => {
    const r = await measureNode(boxRef.current);
    return r ? { x: r.x - ICON_W / 2, y: r.y, w: r.w + ICON_W, h: r.h } : null;
  });
  useTourMeasure('fill', part(startP, todayP, false), { reached });
  useTourMeasure('best', part(bestP ?? 0, bestP ?? 0, false), undefined, bestP !== null);
  useTourMeasure('num', group('num'));
  useTourMeasure('add', group('add'));
  useTourMeasure('mul', group('mul'));
  useTourMeasure('life', group('life'));
  const helpRef = useTourTarget('help', !!onHelp);

  return (
    <View style={styles.wrap}>
      <Pressable
        style={({ pressed }) => [styles.group, pressed && styles.pressed]}
        onPress={onHelp}
        disabled={!onHelp}
        accessibilityRole="button"
        accessibilityLabel={t.game.stage.a11y(fmtPlayed(today), bestLabel ? `${bestLabel}: ${fmtPlayed(prev)}` : '', phrase)}
        accessibilityHint={t.game.stage.hint}
      >
        <View ref={boxRef} collapsable={false} style={styles.trackBox}>
          <View style={styles.track}>
            <Animated.View style={[styles.fill, fillStyle]} />
            {MILESTONES.slice(0, -1).map((m, i) => (
              <View key={m.at} style={[styles.sep, { left: `${milestonePos(i) * 100}%` }]} />
            ))}
          </View>
          {bestP !== null ? <View style={[styles.best, { left: `${bestP * 100}%` }]} /> : null}
          <Animated.View style={[styles.knob, knobStyle]} />
          {MILESTONES.map((m, i) => {
            const pos = milestonePos(i);
            return (
              <Text
                key={m.at}
                style={[styles.icon, { left: `${pos * 100}%` }, pos <= todayP + 1e-9 && styles.iconOn]}
                selectable={false}
                numberOfLines={1}
              >
                {m.icon}
              </Text>
            );
          })}
        </View>
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={styles.dotToday} />
            <Text style={styles.legendT} selectable={false}>
              {t.game.stage.today(fmtPlayed(today))}
            </Text>
          </View>
          {bestLabel ? (
            <View style={styles.legendItem}>
              <View style={styles.dotBest} />
              <Text style={styles.legendT} selectable={false}>
                {bestLabel} {fmtPlayed(prev)}
              </Text>
            </View>
          ) : null}
          {onHelp ? (
            <View ref={helpRef} collapsable={false} style={styles.help}>
              <Text style={styles.helpT} selectable={false}>
                ?
              </Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.phrase, reachedNew && styles.phraseNew]} selectable={false}>
          {phrase}
        </Text>
      </Pressable>
    </View>
  );
}

const HELP = 18;

const styles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 340, gap: 6, alignItems: 'center' },
  group: { alignSelf: 'stretch', gap: 6, alignItems: 'center', borderRadius: 10 },
  pressed: { opacity: 0.7 },
  help: {
    width: HELP,
    height: HELP,
    borderRadius: HELP / 2,
    borderWidth: 1,
    borderColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpT: { color: C.accent, fontSize: 12, lineHeight: 14, fontWeight: '800' },
  trackBox: { alignSelf: 'stretch', marginHorizontal: ICON_W / 2 + 2, height: 32 },
  track: { position: 'absolute', left: 0, right: 0, top: 3, height: 8, borderRadius: 4, backgroundColor: C.barBg, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, bottom: 0, backgroundColor: C.accent },
  sep: { position: 'absolute', top: 0, bottom: 0, width: 2, marginLeft: -1, backgroundColor: C.bg, opacity: 0.85 },
  best: { position: 'absolute', top: 0, width: 4, height: 14, marginLeft: -2, borderRadius: 2, backgroundColor: C.gold },
  knob: {
    position: 'absolute',
    top: 7 - KNOB / 2,
    width: KNOB,
    height: KNOB,
    marginLeft: -KNOB / 2,
    borderRadius: KNOB / 2,
    backgroundColor: C.accent,
    borderWidth: 2,
    borderColor: C.bg,
  },
  icon: {
    position: 'absolute',
    top: 17,
    width: ICON_W,
    marginLeft: -ICON_W / 2,
    textAlign: 'center',
    color: C.text,
    opacity: 0.35,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '800',
  },
  iconOn: { opacity: 0.9 },
  legend: { flexDirection: 'row', gap: 16, justifyContent: 'center', flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dotToday: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.accent },
  dotBest: { width: 4, height: 12, borderRadius: 2, backgroundColor: C.gold },
  legendT: { color: C.text, opacity: 0.75, fontSize: 13, fontVariant: ['tabular-nums'] },
  phrase: { color: C.text, opacity: 0.9, fontSize: 15, fontWeight: '700', textAlign: 'center', lineHeight: 20 },
  phraseNew: { color: C.gold, opacity: 1 },
});
