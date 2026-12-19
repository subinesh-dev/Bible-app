import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { makeStyles, useTheme } from '../lib/theme';
import { MiniPlayer } from './MiniPlayer';

const BAR_HEIGHT = 50;
const BUBBLE = 42; // gold button
const BUBBLE_TOP = -20; // bubble's top edge, relative to the bar's top edge
const NOTCH_DEPTH = 27; // how far the curve dips into the bar
const NOTCH_HALF = 33; // half-width of the dip at its widest
const SHOULDER = 14; // length of the smooth shoulders where the dip meets the flat edge

/** Outline of the bar's top edge with a rounded dip centred on `cx`. */
function topEdge(cx: number, w: number) {
  const l = cx - NOTCH_HALF - SHOULDER;
  const r = cx + NOTCH_HALF + SHOULDER;
  return (
    `M0 0.5 H${l} ` +
    `C${l + SHOULDER} 0.5 ${cx - NOTCH_HALF + 2} ${NOTCH_DEPTH} ${cx} ${NOTCH_DEPTH} ` +
    `C${cx + NOTCH_HALF - 2} ${NOTCH_DEPTH} ${r - SHOULDER} 0.5 ${r} 0.5 ` +
    `H${w}`
  );
}

/**
 * Bottom tab bar where the active tab becomes a floating gold circle, cradled in a
 * curved dip cut into the bar's top edge. The circle and the dip slide to the
 * selected tab.
 */
export function RaisedTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors } = useTheme();
  const s = useStyles();
  const [width, setWidth] = useState(0);
  const tabWidth = width / state.routes.length;
  const height = BAR_HEIGHT + insets.bottom;

  const anim = useRef(new Animated.Value(0)).current;
  const [cx, setCx] = useState(0);
  const pop = useRef(new Animated.Value(1)).current;
  const first = useRef(true);

  useEffect(() => {
    const id = anim.addListener(({ value }) => setCx(value));
    return () => anim.removeListener(id);
  }, [anim]);

  useEffect(() => {
    if (!tabWidth) return;
    const to = state.index * tabWidth + tabWidth / 2;
    if (first.current) {
      first.current = false;
      anim.setValue(to);
      return;
    }
    pop.setValue(0.6);
    Animated.parallel([
      Animated.timing(anim, { toValue: to, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
      Animated.spring(pop, { toValue: 1, useNativeDriver: false, speed: 14, bounciness: 10 }),
    ]).start();
  }, [state.index, tabWidth, anim, pop]);

  const activeRoute = state.routes[state.index];
  const activeIcon = descriptors[activeRoute.key]?.options.tabBarIcon;
  const edge = width ? topEdge(cx, width) : '';

  return (
    <View style={{ backgroundColor: colors.bg }}>
    {activeRoute.name === 'read' ? <MiniPlayer /> : null}
    <View style={[s.bar, { height }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width ? (
        <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
          {/* Filled bar with the dip cut out of its top */}
          <Path d={`${edge} V${height} H0 Z`} fill={colors.card} />
          {/* Hairline along the top edge, following the dip */}
          <Path d={edge} stroke={colors.border} strokeWidth={1} fill="none" />
        </Svg>
      ) : null}

      {width ? (
        <Animated.View
          pointerEvents="none"
          style={[s.bubble, { left: cx - BUBBLE / 2, transform: [{ scale: pop }] }]}
        >
          {activeIcon?.({ focused: true, color: colors.onGold, size: 20 })}
        </Animated.View>
      ) : null}

      <View style={[s.row, { paddingBottom: insets.bottom }]}>
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const { options } = descriptors[route.key];
          const label = typeof options.tabBarLabel === 'string' ? options.tabBarLabel : (options.title ?? route.name);
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              style={s.tab}
            >
              <View style={[s.icon, focused && { opacity: 0 }]}>
                {options.tabBarIcon?.({ focused: false, color: colors.faint, size: 20 })}
              </View>
              <Text style={[s.label, focused && s.labelActive]} numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  bar: { backgroundColor: colors.bg, overflow: 'visible' },
  row: { flexDirection: 'row', flex: 1 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 6, gap: 2 },
  icon: { height: 22, alignItems: 'center', justifyContent: 'center' },
  label: { color: colors.faint, fontSize: 11, fontWeight: '500' },
  labelActive: { color: colors.gold, fontWeight: '700' },
  bubble: {
    position: 'absolute',
    top: BUBBLE_TOP,
    width: BUBBLE,
    height: BUBBLE,
    borderRadius: BUBBLE / 2,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
}));
