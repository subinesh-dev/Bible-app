import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Share, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Cover } from '../components/Cover';
import { Status } from '../components/ui';
import { prettyVoiceName, VoicePickerSheet } from '../components/VoicePickerSheet';
import { dayChapters, SPEEDS, useApp } from '../lib/AppState';
import { clock, gatewayUrl, label, listenSeconds, segmentCount } from '../lib/bible';
import { makeStyles, radius, serif, space, useTheme } from '../lib/theme';

const speedLabel = (x: number) => `${x}×`;

/** Full-screen player for the day's chapters, after Dwell's listening screen. */
export default function Player() {
  const { colors } = useTheme();
  const s = useStyles();
  const { width } = useWindowDimensions();
  const { day, active, paused, spoken, pos, done, play, togglePause, stop, seek, speed, setSpeed, voiceId, error } = useApp();
  const chs = dayChapters(day);

  // The chapter on screen: the one playing, else the first one not yet heard.
  const playingNow = active && spoken ? spoken : null;
  const c = playingNow ?? chs.find((x) => !done(x)) ?? chs[0];
  const isThis = !!playingNow && playingNow[2] === c[2];
  const n = segmentCount(c) || 1;
  const p = Math.min(pos(c), n);
  const totalSec = listenSeconds(c, speed);
  const elapsed = totalSec * (p / n);
  const [trackW, setTrackW] = useState(1);
  const [optionsOpen, setOptionsOpen] = useState(false);

  const shareChapter = () => {
    Share.share({ message: `${label(c)} (NKJV)\n${gatewayUrl([c])}` }).catch(() => {});
  };

  const fromHere = () => chs.slice(Math.max(0, chs.findIndex((x) => x[2] === c[2])));
  const mainPress = () => (isThis ? togglePause() : play(fromHere()));
  const cycleSpeed = () => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]);
  const art = Math.min(width - space.xl * 3, 260);

  return (
    <SafeAreaView style={s.screen} edges={['top', 'left', 'right', 'bottom']}>
      <View style={s.bar}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityRole="button"
          accessibilityLabel="Close player"
          hitSlop={10}
          style={s.barBtn}
        >
          <Ionicons name="chevron-down" size={26} color={colors.text} />
        </Pressable>
        <Text style={s.barTitle}>Day {day + 1} · Listening</Text>
        <View style={s.barBtn} />
      </View>

      <ScrollView contentContainerStyle={s.body}>
        <View style={s.artWrap}>
          <Cover title={c[0]} size={art} badge={`Chapter ${c[1]}`} />
        </View>

        <View style={s.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.title} numberOfLines={1}>
              {label(c)}
            </Text>
            <Text style={s.sub}>World English Bible · {voiceId ? prettyVoiceName(voiceId) : 'your phone’s voice'}</Text>
          </View>
          <Pressable
            onPress={shareChapter}
            accessibilityRole="button"
            accessibilityLabel={`Share ${label(c)}`}
            style={({ pressed }) => [s.iconBtn, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name="share-social-outline" size={20} color={colors.text} />
          </Pressable>
        </View>

        {/* Scrubber: tap anywhere along it to jump there */}
        <Pressable
          onPress={(e) => seek(c, (e.nativeEvent.locationX / trackW) * n)}
          onLayout={(e) => setTrackW(e.nativeEvent.layout.width || 1)}
          accessibilityRole="adjustable"
          accessibilityLabel={`Position in ${label(c)}`}
          accessibilityValue={{ min: 0, max: n, now: p }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => seek(c, p + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
          style={s.scrub}
        >
          <View style={s.scrubTrack}>
            <View style={[s.scrubFill, { width: `${(p / n) * 100}%` }]} />
          </View>
          <View style={[s.scrubDot, { left: `${(p / n) * 100}%` }]} />
        </Pressable>
        <View style={s.times}>
          <Text style={s.time}>{clock(elapsed)}</Text>
          <Text style={s.time}>-{clock(totalSec - elapsed)}</Text>
        </View>

        {/* Transport */}
        <View style={s.controls}>
          <Pressable onPress={cycleSpeed} accessibilityRole="button" accessibilityLabel={`Speed ${speed} times. Change speed`} style={s.speed}>
            <Text style={s.speedText}>{speedLabel(speed)}</Text>
          </Pressable>
          <Pressable
            onPress={() => seek(c, p - 1)}
            disabled={p === 0}
            accessibilityRole="button"
            accessibilityLabel="Back a little"
            style={[s.ctrl, p === 0 && { opacity: 0.35 }]}
          >
            <Ionicons name="play-back" size={26} color={colors.text} />
          </Pressable>
          <Pressable
            onPress={mainPress}
            accessibilityRole="button"
            accessibilityLabel={isThis && !paused ? 'Pause' : 'Play'}
            style={({ pressed }) => [s.big, pressed && { transform: [{ scale: 0.96 }] }]}
          >
            <Ionicons name={isThis && !paused ? 'pause' : 'play'} size={36} color={colors.onGold} style={!(isThis && !paused) && { marginLeft: 4 }} />
          </Pressable>
          <Pressable
            onPress={() => seek(c, p + 1)}
            disabled={p >= n - 1}
            accessibilityRole="button"
            accessibilityLabel="Forward a little"
            style={[s.ctrl, p >= n - 1 && { opacity: 0.35 }]}
          >
            <Ionicons name="play-forward" size={26} color={colors.text} />
          </Pressable>
          <Pressable
            onPress={stop}
            disabled={!active}
            accessibilityRole="button"
            accessibilityLabel="Stop"
            style={[s.speed, !active && { opacity: 0.35 }]}
          >
            <Ionicons name="stop" size={18} color={colors.text} />
          </Pressable>
        </View>
        <Status text={error} tone="error" />

        {/* Today's chapters, Dwell-style chips */}
        <Text style={s.label}>Today’s chapters</Text>
        <View style={s.chips}>
          {chs.map((x, i) => {
            const on = x[2] === c[2];
            const heard = done(x);
            return (
              <Pressable
                key={x[2]}
                onPress={() => play(chs.slice(i))}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`Play ${label(x)}${heard ? ', heard' : ''}`}
                style={({ pressed }) => [s.chip, on && s.chipOn, pressed && { opacity: 0.8 }]}
              >
                {heard ? <Ionicons name="checkmark" size={14} color={on ? colors.onGold : colors.success} /> : null}
                <Text style={[s.chipText, on && { color: colors.onGold }]}>{label(x)}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Bottom actions */}
        <View style={s.actions}>
          <Pressable onPress={() => seek(c, 0)} accessibilityRole="button" style={s.action}>
            <Ionicons name="refresh" size={22} color={colors.muted} />
            <Text style={s.actionText}>Restart</Text>
          </Pressable>
          <Pressable onPress={cycleSpeed} accessibilityRole="button" style={s.action}>
            <Ionicons name="speedometer-outline" size={22} color={colors.muted} />
            <Text style={s.actionText}>Speed {speedLabel(speed)}</Text>
          </Pressable>
          <Pressable onPress={() => setOptionsOpen(true)} accessibilityRole="button" accessibilityLabel="Options and voice" style={s.action}>
            <Ionicons name="options-outline" size={22} color={colors.muted} />
            <Text style={s.actionText}>Options</Text>
          </Pressable>
          <Pressable onPress={() => router.navigate('/read')} accessibilityRole="button" style={s.action}>
            <Ionicons name="reader-outline" size={22} color={colors.muted} />
            <Text style={s.actionText}>Read along</Text>
          </Pressable>
        </View>
      </ScrollView>
      <VoicePickerSheet visible={optionsOpen} onClose={() => setOptionsOpen(false)} />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm },
  barBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  barTitle: { flex: 1, textAlign: 'center', color: colors.muted, fontSize: 13, fontWeight: '700', letterSpacing: 0.5 },
  body: { paddingHorizontal: space.xl, paddingBottom: space.xl },
  artWrap: {
    alignItems: 'center',
    marginTop: space.md,
    elevation: 12,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xl },
  title: { color: colors.text, fontFamily: serif, fontSize: 26, lineHeight: 32 },
  sub: { color: colors.muted, fontSize: 13, marginTop: 2 },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrub: { height: 30, justifyContent: 'center', marginTop: space.lg },
  scrubTrack: { height: 4, borderRadius: 2, backgroundColor: colors.border, overflow: 'hidden' },
  scrubFill: { height: 4, backgroundColor: colors.gold },
  scrubDot: { position: 'absolute', width: 14, height: 14, borderRadius: 7, marginLeft: -7, backgroundColor: colors.gold },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  time: { color: colors.faint, fontSize: 12, fontVariant: ['tabular-nums'] },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.lg },
  speed: {
    width: 46,
    height: 34,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedText: { color: colors.text, fontSize: 13, fontWeight: '800' },
  ctrl: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  big: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
  },
  label: { color: colors.faint, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', marginTop: space.xl, marginBottom: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.md,
    height: 34,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  chipOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  chipText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  actions: { flexDirection: 'row', justifyContent: 'space-around', marginTop: space.xl },
  action: { alignItems: 'center', gap: 4, minWidth: 72, paddingVertical: space.sm },
  actionText: { color: colors.muted, fontSize: 11 },
}));
