import type { AchievementId, MilestoneKind } from '@tb/engine';
import type { Dict } from '../types';

// Textos del área "share" (textos para compartir, tarjetas PNG y la ventana de un premio en grande).
// Español original (no se reescribe); inglés con las mismas claves.
//
// Los números ya llegan formateados (`c`, con `fmtInt`) cuando el texto los muestra con separador de
// miles; el número crudo (`n`, `t`) solo decide el plural o va sin separador, como hoy.
//
// Los nombres y metas de insignias, materiales y logros vienen traducidos de `cosmetics/tiers.ts`
// (`t.cosmetics`); aquí solo las frases que los rodean. La etapa (`stage`) en español usa el nombre
// del hito del motor, como antes.

type CosmeticKind = 'palette' | 'sound' | 'effect' | 'background';

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** 2nd, 3rd, 11th… */
const ordinalEn = (n: number) => {
  const m100 = n % 100;
  const suf = m100 >= 11 && m100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${suf}`;
};

export const es = {
  /** Texto para invitar amigos con mi usuario (lo ponen en "¿Quién te invitó?"). */
  invite: (username: string) => `¡Juega Touched Block! Al registrarte, en '¿Quién te invitó?' pon mi usuario: @${username}`,
  /** Texto que acompaña la tarjeta del resultado. */
  result: (killed: number, worldRank?: number | null) => {
    const b = killed === 1 ? 'bloque' : 'bloques';
    const rank = worldRank ? ` y voy #${worldRank} en el mundo` : '';
    return `¡Destruí ${killed} ${b} en Touched Block${rank}! ¿Me superas?`;
  },
  /** Etapa alcanzada (tarjeta del resultado): "Llegué al 7", "Llegué a las sumas y restas". */
  stage: (m: { kind: MilestoneKind; value: number; name: string }) => `Llegué a ${m.name}`.replace(/\ba el\b/, 'al'),
  /** Tarjeta (imagen) del resultado. */
  card: {
    guest: 'Invitado',
    blocks: (n: number): string => (n === 1 ? 'bloque' : 'bloques'),
    worldRank: (rank: number) => `#${rank} en el mundo`,
    countryRank: (rank: number, country: string | null | undefined) => `#${rank} en ${country || 'mi país'}`,
  },
  /** Hoja de compartir de Android y su aviso. */
  sheet: {
    result: 'Compartir resultado',
    prize: 'Compartir premio',
    textCopied: 'Texto copiado: pégalo junto a la imagen',
  },
  /** Texto del reto diario para compartir (sin spoilers). */
  daily: {
    title: (n: number) => `Touched Block · Reto #${n}`,
    stats: (killed: number, streak: number) => `${killed} ${killed === 1 ? 'bloque' : 'bloques'} · racha ${streak}`,
    betterThan: (pct: number) => `Mejor que el ${pct} %`,
    rankOf: (rank: number, total: number) => `${rank}.º de ${total}`,
  },
  prize: {
    /** Texto para compartir cuando la referencia no existe. */
    fallback: '¡Juega Touched Block! ¿Me superas?',
    tierShare: (name: string) => `¡Conseguí la insignia ${name} en Touched Block! ¿Me superas?`,
    achievementShare: (title: string) => `¡Logro ${title} en Touched Block!`,
    itemShare: (type: CosmeticKind, name: string) => {
      const phrase = { palette: 'la paleta', sound: 'el sonido', effect: 'el efecto', background: 'el fondo' }[type];
      return `¡Desbloqueé ${phrase} ${name} en Touched Block! ¿Me superas?`;
    },
    kickerTier: 'Insignia',
    kickerAchievement: 'Logro',
    unlocked: 'Premio desbloqueado',
    /** "Máximo combo · Oro". */
    achievementTitle: (name: string, material: string) => `${name} · ${material}`,
    /** La meta de una insignia ya cumplida, en primera persona (tarjeta). */
    tierReachedMe: (goal: string) => goal.replace(/^Llegar\b/, 'Llegué'),
    /** En segunda persona (ventana): "Llegaste a las sumas y restas." */
    tierReachedYou: (goal: string) => `${goal.replace(/^Llegar\b/, 'Llegaste')}.`,
    /** De otro jugador: "Llegó a las sumas y restas." */
    tierReachedThey: (goal: string) => `${goal.replace(/^Llegar\b/, 'Llegó')}.`,
    /** Sin insignia: "Llega al 4 para ganar Papel." */
    tierFirstHow: (goal: string, name: string) => `${goal.replace(/^Llegar\b/, 'Llega')} para ganar ${name}.`,
    /** Otro jugador sin insignia: "La primera, Papel, se gana al llegar al 4." */
    tierFirstHowThey: (goal: string, name: string) => `La primera, ${name}, se gana al ${lowerFirst(goal)}.`,
  },
  /** Ventana de una insignia o un logro en grande. */
  detail: {
    notYet: 'Todavía no lo tienes',
    noTier: 'Sin insignia',
    yourTier: 'Tu insignia',
    yourAchievement: 'Tu logro',
    whose: (username: string) => `de @${username}`,
    noTierThey: (username: string) => `@${username} todavía no tiene insignia`,
    notYetThey: (username: string) => `@${username} todavía no lo consigue`,
    notHaveThey: (username: string) => `@${username} todavía no lo tiene`,
    longestRun: (time: string) => `Tu partida más larga: ${time}`,
    topMaterial: (me: boolean): string => (me ? '¡Tienes el material más alto!' : '¡Tiene el material más alto!'),
    /** " (te faltan 63)"; `c` ya formateado. */
    missing: (me: boolean, left: number, c: string) => ` (${me ? 'te' : 'le'} ${left === 1 ? 'falta' : 'faltan'} ${c})`,
    /** Siguiente material de otro jugador: "Siguiente: Plata, con una racha de 200 (le faltan 63)". */
    nextOwner: (material: string, earned: string, missing: string) => `Siguiente: ${material}, ${earned}${missing}`,
    /** Siguiente material propio: "Siguiente: Madera · Racha de 50". */
    next: (material: string, goal: string) => `Siguiente: ${material} · ${goal}`,
    level: (level: number, total: number) => `Nivel ${level} de ${total}.`,
    firstMaterial: (material: string, earned: string) => `El primer material, ${material}, se gana ${earned}.`,
    /** Cómo se gana un material, sin imperativo: "con una racha de 200". */
    earnedBy: (id: AchievementId, level: number, t: number, c: string) => {
      switch (id) {
        case 'racha':
          return `con una racha de ${c}`;
        case 'partidas':
          return `con ${c} partidas jugadas`;
        case 'diasReto':
          return `con ${c} días seguidos de reto diario`;
        case 'mejorReto':
          return level === 1 ? 'al participar en un reto diario' : `con un resultado mejor que el ${t} % en un reto diario`;
      }
    },
    /**
     * Lo que lleva el jugador: `me` en segunda persona ("Tu máximo combo"), si no en tercera ("Su…").
     * `owner` = visto desde un perfil (el % va con espacio duro); sin él, la Colección.
     */
    progress: (id: AchievementId, value: number | null, c: string, me: boolean, owner: boolean) => {
      const su = me ? 'Tu' : 'Su';
      const v = value ?? 0;
      switch (id) {
        case 'racha':
          return `${su} máximo combo: ${c}`;
        case 'partidas':
          return `Partidas jugadas: ${c}`;
        case 'diasReto':
          return `${su} mejor racha en el reto: ${c} ${v === 1 ? 'día' : 'días'}`;
        case 'mejorReto':
          if (value === null) return me ? 'Aún no participas en un reto diario' : 'Aún no participa en un reto diario';
          return `${su} mejor resultado: mejor que el ${v}${owner ? ' ' : ' '}%`;
      }
    },
  },
};

export const en: Dict<typeof es> = {
  invite: (username) => `Play Touched Block! When you sign up, enter my username in 'Who invited you?': @${username}`,
  result: (killed, worldRank) => {
    const b = killed === 1 ? 'block' : 'blocks';
    const rank = worldRank ? ` and I'm #${worldRank} in the world` : '';
    return `I destroyed ${killed} ${b} in Touched Block${rank}! Can you beat me?`;
  },
  stage: (m) => {
    switch (m.kind) {
      case 'num':
        return `I reached number ${m.value}`;
      case 'add':
        return 'I reached additions and subtractions';
      case 'mul':
        return 'I reached multiplications and divisions';
      case 'life':
        return `I reached the ${m.value} s blocks`;
    }
  },
  card: {
    guest: 'Guest',
    blocks: (n) => (n === 1 ? 'block' : 'blocks'),
    worldRank: (rank) => `#${rank} in the world`,
    countryRank: (rank, country) => `#${rank} in ${country || 'my country'}`,
  },
  sheet: {
    result: 'Share result',
    prize: 'Share reward',
    textCopied: 'Text copied: paste it with the image',
  },
  daily: {
    title: (n) => `Touched Block · Daily #${n}`,
    stats: (killed, streak) => `${killed} ${killed === 1 ? 'block' : 'blocks'} · streak ${streak}`,
    betterThan: (pct) => `Better than ${pct}%`,
    rankOf: (rank, total) => `${ordinalEn(rank)} of ${total}`,
  },
  prize: {
    fallback: 'Play Touched Block! Can you beat me?',
    tierShare: (name) => `I earned the ${name} badge in Touched Block! Can you beat me?`,
    achievementShare: (title) => `${title} achievement in Touched Block!`,
    itemShare: (type, name) => {
      const word = { palette: 'palette', sound: 'sound', effect: 'effect', background: 'background' }[type];
      return `I unlocked the ${name} ${word} in Touched Block! Can you beat me?`;
    },
    kickerTier: 'Badge',
    kickerAchievement: 'Achievement',
    unlocked: 'Reward unlocked',
    achievementTitle: (name, material) => `${name} · ${material}`,
    tierReachedMe: (goal) => goal.replace(/^Reach\b/, 'I reached'),
    tierReachedYou: (goal) => `${goal.replace(/^Reach\b/, 'You reached')}.`,
    tierReachedThey: (goal) => `${goal.replace(/^Reach\b/, 'Reached')}.`,
    tierFirstHow: (goal, name) => `${goal} to earn ${name}.`,
    tierFirstHowThey: (goal, name) => `The first one, ${name}, is earned by ${goal.replace(/^Reach\b/, 'reaching')}.`,
  },
  detail: {
    notYet: "You don't have it yet",
    noTier: 'No badge',
    yourTier: 'Your badge',
    yourAchievement: 'Your achievement',
    whose: (username) => `@${username}'s`,
    noTierThey: (username) => `@${username} has no badge yet`,
    notYetThey: (username) => `@${username} hasn't earned it yet`,
    notHaveThey: (username) => `@${username} doesn't have it yet`,
    longestRun: (time) => `Your longest run: ${time}`,
    topMaterial: (me) => (me ? 'You have the top material!' : 'They have the top material!'),
    missing: (_me, _left, c) => ` (${c} to go)`,
    nextOwner: (material, earned, missing) => `Next: ${material}, ${earned}${missing}`,
    next: (material, goal) => `Next: ${material} · ${goal}`,
    level: (level, total) => `Level ${level} of ${total}.`,
    firstMaterial: (material, earned) => `The first material, ${material}, is earned ${earned}.`,
    earnedBy: (id, level, t, c) => {
      switch (id) {
        case 'racha':
          return `with a combo of ${c}`;
        case 'partidas':
          return `with ${c} games played`;
        case 'diasReto':
          return `with a ${c}-day daily challenge streak`;
        case 'mejorReto':
          return level === 1 ? 'by playing a daily challenge' : `with a result better than ${t}% in a daily challenge`;
      }
    },
    progress: (id, value, c, me) => {
      const your = me ? 'Your' : 'Their';
      const v = value ?? 0;
      switch (id) {
        case 'racha':
          return `${your} max combo: ${c}`;
        case 'partidas':
          return `Games played: ${c}`;
        case 'diasReto':
          return `${your} best daily streak: ${c} ${v === 1 ? 'day' : 'days'}`;
        case 'mejorReto':
          if (value === null) return me ? "You haven't played a daily challenge yet" : "Hasn't played a daily challenge yet";
          return `${your} best result: better than ${v}%`;
      }
    },
  },
};
