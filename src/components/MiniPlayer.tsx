import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { dayChapters, useApp } from '../lib/AppState';
import { label, segmentCount } from '../lib/bible';
import { makeStyles, radius, space, useTheme } from '../lib/theme';
import { Cover } from './Cover';

/** Shown above the Read tab bar; always visible with the active or next chapter for the day. */
export function MiniPlayer() {
  const { colors } = useTheme();
  const s = useStyles();
  const { active, paused, spoken, pos, done, play, togglePause, day } = useApp();

  const chs = dayChapters(day);
  const current = active && spoken ? spoken : (chs.find((x) => !done(x)) ?? chs[0]);
  const isPlaying = active && !!spoken && !paused;
  const total = segmentCount(current) || 1;
  const progress = Math.min(1, pos(current) / total);
  const stateLabel = active && spoken ? (paused ? 'Paused' : 'Playing') : 'Ready';

  const onPlayPress = () => {
    if (active && spoken) return togglePause();
    const startIdx = Math.max(0, chs.findIndex((x) => x[2] === current[2]));
    play(chs.slice(startIdx));
  };

  return (
    <Pressable
      onPress={() => router.push('/player')}
      accessibilityRole="button"
      accessibilityLabel={`${stateLabel} ${label(current)}. Open the player`}
      style={({ pressed }) => [s.wrap, pressed && { opacity: 0.9 }]}
    >
      <Cover title={current[0]} size={40} />
      <View style={s.text}>
        <Text style={s.title} numberOfLines={1}>
          {label(current)}
        </Text>
        <Text style={s.sub} numberOfLines={1}>
          {stateLabel} · Day {day + 1} · {Math.round(progress * 100)}%
        </Text>
      </View>
      <Pressable
        onPress={onPlayPress}
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
        hitSlop={8}
        style={({ pressed }) => [s.play, pressed && { opacity: 0.8 }]}
      >
        <Ionicons name={isPlaying ? 'pause' : 'play'} size={20} color={colors.onGold} style={!isPlaying && { marginLeft: 2 }} />
      </Pressable>
      <View style={s.track} pointerEvents="none">
        <View style={[s.fill, { width: `${progress * 100}%` }]} />
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginHorizontal: space.sm,
    marginBottom: 32,
    paddingLeft: space.sm,
    paddingRight: space.md,
    height: 58,
    borderRadius: radius.md,
    backgroundColor: colors.cardRaised,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  text: { flex: 1 },
  title: { color: colors.text, fontSize: 15, fontWeight: '700' },
  sub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  play: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  track: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, backgroundColor: colors.border },
  fill: { height: 2, backgroundColor: colors.gold },
}));
