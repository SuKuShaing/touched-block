import { useEffect } from 'react';
import { usePathname } from 'expo-router';
import { Platform } from 'react-native';
import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useViewer } from '@/api/hooks';
import { BlurScreen, TabBarBackground } from '@/components/TabBarBlur';
import { PersonIcon, PlayIcon, PodiumIcon, TAB_ICON_PX, TAB_ICON_PX_BIG, TrophyIcon } from '@/components/TabIcons';
import { features } from '@/config';
import { useT } from '@/i18n';
import { useActiveCosmetics } from '@/cosmetics/active';
import { tierRefForTicks } from '@tb/engine';
import { fx } from '@/platform/fx';
import { useCollectionNews } from '@/lib/collectionNews';
import { navTracker, tabForPath } from '@/lib/navLabels';
import { usePlaying } from '@/lib/playing';
import { TAB_BAR_GAP, TAB_BAR_H, TAB_BAR_RADIUS } from '@/lib/tabBar';
import { APP_FONT } from '@/components/appFont';
import { C } from '@/theme';

/**
 * Pestañas de abajo: Jugar / Rankings / Colección / Perfil (solo con cuentas; sin API el juego se
 * ve como antes, sin barra, y la Colección se abre desde el Perfil). La barra flota sobre las
 * pantallas (position: absolute, redondeada y separada de los bordes) para que esconderla durante
 * la partida no cambie el tamaño del campo; cada pantalla deja su espacio con useTabBarSpace().
 */
export default function TabsLayout() {
  const nav = useT().account.nav;
  const playing = usePlaying();
  const hidden = !features.accounts || playing;
  const insets = useSafeAreaInsets();
  const news = useCollectionNews();
  const tier = useMyTier();
  // La barra dibuja dos copias de cada ícono (activa e inactiva) y solo cambia cuál se ve: con el
  // "focused" que entrega, ninguna copia cambia de estado y no habría animación. Por eso el estado
  // sale de la ruta: las dos copias lo reciben igual y la que se ve anima el cambio.
  const path = usePathname();
  const on = (name: string) => (name === 'index' ? path === '/' : path === '/' + name);
  const tap = { tabPress: () => fx.buzz(10) };
  // Sin textos (solo íconos, más grandes) cuando ya entró a cada pestaña lo suficiente
  // (lib/navLabels.ts). Se decide al abrir el juego y no cambia durante la sesión.
  const iconsOnly = navTracker.labelsHidden();
  const size = iconsOnly ? TAB_ICON_PX_BIG : TAB_ICON_PX;
  useEffect(() => {
    const tab = tabForPath(path);
    if (tab) navTracker.visit(tab);
  }, [path]);
  // sin texto visible, el nombre de la pestaña queda para el lector de pantalla
  const a11y = (label: string) => (iconsOnly ? label : undefined);
  return (
    <Tabs
      backBehavior="history"
      screenLayout={({ route, children }) => <BlurScreen active={on(route.name)}>{children}</BlurScreen>}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: C.bg },
        tabBarStyle: [
          {
            position: 'absolute',
            // left/right en 0 + margen: en Android la barra ignora left/right distintos de 0
            left: 0,
            right: 0,
            marginHorizontal: TAB_BAR_GAP,
            bottom: TAB_BAR_GAP + insets.bottom,
            height: TAB_BAR_H,
            paddingTop: 6,
            paddingBottom: 6,
            // fondo transparente: lo pone TabBarBackground (desenfoque + velo)
            backgroundColor: 'transparent',
            borderRadius: TAB_BAR_RADIUS,
            borderWidth: 1,
            borderTopWidth: 1,
            borderColor: 'rgba(255,255,255,0.09)',
            borderTopColor: 'rgba(255,255,255,0.09)',
            // La barra trae por defecto elevation 8 (sombra nativa de Android). Con el fondo
            // transparente, esa sombra se veía como una mancha debajo de la barra: se apaga.
            elevation: 0,
            shadowOpacity: 0,
            // sombra solo en la web
            boxShadow: Platform.OS === 'web' ? '0 8px 24px rgba(0,0,0,0.45)' : undefined,
          },
          hidden && { display: 'none' },
        ],
        tabBarBackground: () => <TabBarBackground off={hidden} radius={TAB_BAR_RADIUS} />,
        tabBarItemStyle: { borderRadius: 18 },
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: 'rgba(255,255,255,0.55)',
        tabBarLabelStyle: { ...APP_FONT, fontSize: 12, lineHeight: 16, fontWeight: '700' },
        tabBarLabelPosition: 'below-icon',
        tabBarShowLabel: !iconsOnly,
        // La caja del ícono mide 31×28 y va arriba en la pestaña: sin texto se agranda al alto útil
        // (barra menos relleno y bordes, menos los 5 px de cada lado de la pestaña) para que el
        // ícono grande quede centrado.
        tabBarIconStyle: iconsOnly ? { width: TAB_ICON_PX_BIG + 8, height: TAB_BAR_H - 6 - 6 - 2 - 10 } : undefined,
      }}
    >
      <Tabs.Screen
        name="index"
        listeners={tap}
        options={{
          title: nav.titleHome,
          tabBarLabel: nav.play,
          tabBarAccessibilityLabel: a11y(nav.play),
          tabBarIcon: ({ color }) => <PlayIcon color={String(color)} focused={on('index')} size={size} />,
        }}
      />
      <Tabs.Screen
        name="rankings"
        listeners={tap}
        options={{
          title: nav.titleRankings,
          tabBarLabel: nav.rankings,
          href: features.accounts ? undefined : null,
          tabBarAccessibilityLabel: a11y(nav.rankings),
          tabBarIcon: ({ color }) => <PodiumIcon color={String(color)} focused={on('rankings')} size={size} />,
        }}
      />
      <Tabs.Screen
        name="coleccion"
        listeners={tap}
        options={{
          title: nav.titleCollection,
          tabBarLabel: nav.collection,
          tabBarAccessibilityLabel: news ? nav.collectionNews : nav.collection,
          tabBarIcon: ({ color }) => <TrophyIcon color={String(color)} focused={on('coleccion')} dot={news && !on('coleccion')} size={size} />,
        }}
      />
      <Tabs.Screen
        name="perfil"
        listeners={tap}
        options={{
          title: nav.titleProfile,
          tabBarLabel: nav.profile,
          tabBarAccessibilityLabel: a11y(nav.profile),
          tabBarIcon: ({ color }) => <PersonIcon color={String(color)} focused={on('perfil')} tier={tier} size={size} />,
        }}
      />
    </Tabs>
  );
}

/** Insignia actual (la de la cuenta con sesión; la local como invitado), para el pecho del ícono de Perfil. */
function useMyTier() {
  const viewer = useViewer();
  const { stats } = useActiveCosmetics();
  if (viewer.user) return viewer.user.tier ?? null;
  return stats.runs > 0 ? tierRefForTicks(stats.bestTicks) : null;
}
