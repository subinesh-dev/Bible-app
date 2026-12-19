import Ionicons from '@expo/vector-icons/Ionicons';
import * as Speech from 'expo-speech';
import { ComponentProps, ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Cover } from '../../components/Cover';
import { VoicePickerSheet } from '../../components/VoicePickerSheet';
import { SPEEDS, useApp } from '../../lib/AppState';
import { PRAYERS, prayerSentences, prayerText } from '../../lib/prayers';
import { makeStyles, radius, serif, space, useTheme } from '../../lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** A cover look for each prayer, in the same style as the book covers. */
const LOOK: { icon: IconName; tone: string }[] = [
  { icon: 'hand-left-outline', tone: '#3e5294' },
  { icon: 'leaf-outline', tone: '#3f6b4a' },
  { icon: 'heart-outline', tone: '#8a3a4a' },
  { icon: 'partly-sunny-outline', tone: '#a97b2c' },
  { icon: 'sparkles-outline', tone: '#7b4068' },
  { icon: 'flame-outline', tone: '#b8613e' },
  { icon: 'water-outline', tone: '#2e7a72' },
  { icon: 'chatbubble-ellipses-outline', tone: '#4b6584' },
];

/** Width of one carousel slot; the cover inside is a little smaller. */
const SLOT = 156;
const COVER = 140;

type PlayState = 'idle' | 'speaking' | 'paused';

export default function Prayer() {
  const { colors } = useTheme();
  const s = useStyles();
  const app = useApp();
  const [index, setIndex] = useState(0);
  const [play, setPlay] = useState<PlayState>('idle');
  const [line, setLine] = useState(0);
  const [boxW, setBoxW] = useState(0);
  const [optionsOpen, setOptionsOpen] = useState(false);

  const prayer = PRAYERS[index];
  const sentences = useMemo(() => prayerSentences(prayerText(prayer)), [prayer]);
  const generation = useRef(0);
  const lineRef = useRef(0);
  const speedRef = useRef(app.speed);
  speedRef.current = app.speed;
  const voiceRef = useRef(app.voiceId);
  voiceRef.current = app.voiceId;

  // ---- speech -------------------------------------------------------------
  const speakFrom = useCallback(
    (i: number) => {
      if (i >= sentences.length) {
        setPlay('idle');
        setLine(0);
        lineRef.current = 0;
        return;
      }
      const gen = ++generation.current;
      lineRef.current = i;
      setLine(i);
      setPlay('speaking');
      Speech.speak(sentences[i], {
        language: 'en',
        rate: 0.85 * speedRef.current,
        ...(voiceRef.current && !voiceRef.current.startsWith('kokoro:') ? { voice: voiceRef.current } : {}),
        onDone: () => {
          if (gen === generation.current) speakFrom(i + 1);
        },
        onError: () => {
          if (gen === generation.current) setPlay('idle');
        },
      });
    },
    [sentences],
  );

  const halt = useCallback(() => {
    generation.current++;
    Speech.stop();
  }, []);

  /** Starts (or restarts) speaking at a line, stopping any Bible audio first. */
  const startAt = (i: number) => {
    halt();
    if (app.active) app.stop();
    speakFrom(Math.max(0, Math.min(sentences.length - 1, i)));
  };

  // Android cannot pause speech: pausing stops the current line and resuming replays it.
  const onMain = () => {
    if (play === 'speaking') {
      halt();
      setPlay('paused');
    } else startAt(play === 'paused' ? lineRef.current : 0);
  };
  const stop = () => {
    halt();
    setPlay('idle');
    setLine(0);
    lineRef.current = 0;
  };
  const step = (d: number) => {
    const to = lineRef.current + d;
    if (play === 'speaking') startAt(to);
    else {
      lineRef.current = Math.max(0, Math.min(sentences.length - 1, to));
      setLine(lineRef.current);
      if (play === 'idle') setPlay('paused');
    }
  };
  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(app.speed) + 1) % SPEEDS.length];
    app.setSpeed(next);
    speedRef.current = next; // so the line restarted below already uses it
    if (play === 'speaking') startAt(lineRef.current);
  };

  // If Bible read-aloud starts elsewhere, this prayer has been interrupted.
  useEffect(() => {
    if (app.active && play === 'speaking') {
      generation.current++;
      setPlay('paused');
    }
  }, [app.active, play]);

  useEffect(() => () => halt(), [halt]);

  // ---- carousel -------------------------------------------------------------
  const scrollX = useRef(new Animated.Value(0)).current;
  const carousel = useRef<ComponentRef<typeof ScrollView>>(null);
  const side = Math.max(0, (boxW - SLOT) / 2);

  const choose = (i: number, scroll = true) => {
    if (i === index) return;
    stop();
    setIndex(i);
    if (scroll) carousel.current?.scrollTo({ x: i * SLOT, animated: true });
  };

  const speaking = play === 'speaking';
  const started = play !== 'idle';
  const seconds = Math.max(15, Math.round(sentences.join(' ').length / (12 * app.speed)));

  return (
    <SafeAreaView style={s.screen} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={s.body}>
        <View style={s.topRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.tag}>Time with God</Text>
            <Text style={s.title} accessibilityRole="header">
              Prayer
            </Text>
          </View>
          <Pressable
            onPress={() => {
              if (speaking) {
                halt();
                setPlay('paused');
              }
              setOptionsOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Voice options"
            hitSlop={8}
            style={({ pressed }) => [s.roundBtn, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name="options-outline" size={20} color={colors.text} />
          </Pressable>
        </View>

        {/* One box: choose a prayer, then play it */}
        <View style={s.box} onLayout={(e) => setBoxW(e.nativeEvent.layout.width)}>
          {boxW ? (
            <Animated.ScrollView
              ref={carousel}
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={SLOT}
              decelerationRate="fast"
              contentContainerStyle={{ paddingHorizontal: side }}
              onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true })}
              scrollEventThrottle={16}
              onMomentumScrollEnd={(e) => choose(Math.round(e.nativeEvent.contentOffset.x / SLOT), false)}
              style={s.carousel}
            >
              {PRAYERS.map((p, i) => {
                const range = [(i - 1) * SLOT, i * SLOT, (i + 1) * SLOT];
                const scale = scrollX.interpolate({ inputRange: range, outputRange: [0.8, 1, 0.8], extrapolate: 'clamp' });
                const opacity = scrollX.interpolate({ inputRange: range, outputRange: [0.5, 1, 0.5], extrapolate: 'clamp' });
                const l = LOOK[i % LOOK.length];
                return (
                  <Pressable
                    key={p.title}
                    onPress={() => choose(i)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: i === index }}
                    accessibilityLabel={`${p.title}, ${p.ref}`}
                    style={s.slot}
                  >
                    <Animated.View style={{ transform: [{ scale }], opacity }}>
                      <Cover title={p.title} size={COVER} icon={l.icon} tone={l.tone} />
                    </Animated.View>
                  </Pressable>
                );
              })}
            </Animated.ScrollView>
          ) : (
            <View style={{ height: COVER + space.lg }} />
          )}

          {/* Dots: which prayer, out of how many */}
          <View style={s.dots}>
            {PRAYERS.map((p, i) => (
              <View key={p.title} style={[s.dot, i === index && s.dotOn]} />
            ))}
          </View>

          <View style={s.inner}>
            <Text style={s.prayerTitle} numberOfLines={2}>
              {prayer.title}
            </Text>
            <Text style={s.prayerSub}>
              {prayer.ref} · {sentences.length} lines · ≈ {seconds < 60 ? `${seconds} sec` : `${Math.round(seconds / 60)} min`}
            </Text>

            {/* One bar per line; tap a bar to start there */}
            <View style={s.bars}>
              {sentences.map((_, i) => (
                <Pressable
                  key={i}
                  onPress={() => startAt(i)}
                  accessibilityRole="button"
                  accessibilityLabel={`Start at line ${i + 1}`}
                  hitSlop={{ top: 10, bottom: 10 }}
                  style={[s.bar, started && i < line && s.barDone, started && i === line && s.barNow]}
                />
              ))}
            </View>
            <View style={s.barLabels}>
              <Text style={s.barLabel}>{started ? `Line ${line + 1} of ${sentences.length}` : 'Ready'}</Text>
              <Text style={s.barLabel}>{speaking ? 'Praying aloud' : play === 'paused' ? 'Paused' : 'Device voice'}</Text>
            </View>

            {/* Playback, inside the box */}
            <View style={s.controls}>
              <Pressable onPress={cycleSpeed} accessibilityRole="button" accessibilityLabel={`Speed ${app.speed} times. Change speed`} style={s.pill}>
                <Text style={s.pillText}>{app.speed}×</Text>
              </Pressable>
              <Pressable
                onPress={() => step(-1)}
                disabled={line === 0}
                accessibilityRole="button"
                accessibilityLabel="Previous line"
                style={[s.ctrl, line === 0 && { opacity: 0.35 }]}
              >
                <Ionicons name="play-back" size={24} color={colors.text} />
              </Pressable>
              <Pressable
                onPress={onMain}
                accessibilityRole="button"
                accessibilityLabel={speaking ? 'Pause prayer' : play === 'paused' ? 'Resume prayer' : `Play ${prayer.title}`}
                style={({ pressed }) => [s.big, pressed && { transform: [{ scale: 0.96 }] }]}
              >
                <Ionicons name={speaking ? 'pause' : 'play'} size={30} color={colors.onGold} style={!speaking && { marginLeft: 4 }} />
              </Pressable>
              <Pressable
                onPress={() => step(1)}
                disabled={line >= sentences.length - 1}
                accessibilityRole="button"
                accessibilityLabel="Next line"
                style={[s.ctrl, line >= sentences.length - 1 && { opacity: 0.35 }]}
              >
                <Ionicons name="play-forward" size={24} color={colors.text} />
              </Pressable>
              <Pressable onPress={stop} disabled={!started} accessibilityRole="button" accessibilityLabel="Stop prayer" style={[s.pill, !started && { opacity: 0.35 }]}>
                <Ionicons name="stop" size={15} color={colors.text} />
              </Pressable>
            </View>
          </View>
        </View>

        {/* Read along */}
        <Text style={s.section}>Pray along</Text>
        {sentences.map((t, i) => {
          const now = started && i === line;
          const past = started && i < line;
          return (
            <Pressable key={i} onPress={() => startAt(i)} accessibilityRole="button" accessibilityHint="Prays from this line" style={[s.line, now && s.lineOn]}>
              <Text style={[s.lineText, past && { color: colors.faint }, started && !now && !past && { color: colors.muted }]}>{t}</Text>
            </Pressable>
          );
        })}
        <Text style={s.foot}>Read aloud by your phone’s own voice · World English Bible</Text>
      </ScrollView>
      <VoicePickerSheet visible={optionsOpen} onClose={() => setOptionsOpen(false)} />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { paddingHorizontal: space.lg, paddingBottom: 48 },
  topRow: { flexDirection: 'row', alignItems: 'center', marginTop: space.lg },
  tag: { color: colors.gold, letterSpacing: 1.6, textTransform: 'uppercase', fontSize: 11, fontWeight: '700' },
  title: { color: colors.text, fontFamily: serif, fontSize: 30, lineHeight: 38, marginTop: 2 },
  roundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },

  box: {
    marginTop: space.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    paddingTop: space.lg,
  },
  carousel: { flexGrow: 0 },
  slot: { width: SLOT, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: space.md },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border },
  dotOn: { width: 18, backgroundColor: colors.gold },

  inner: { padding: space.md, paddingTop: space.sm },
  prayerTitle: { color: colors.text, fontFamily: serif, fontSize: 24, lineHeight: 30, textAlign: 'center', marginTop: space.xs },
  prayerSub: { color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: 2 },
  bars: { flexDirection: 'row', gap: 4, marginTop: space.lg },
  bar: { flex: 1, height: 5, borderRadius: 3, backgroundColor: colors.border },
  barDone: { backgroundColor: colors.gold, opacity: 0.55 },
  barNow: { backgroundColor: colors.gold },
  barLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm },
  barLabel: { color: colors.faint, fontSize: 12 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.md },
  pill: {
    width: 46,
    height: 34,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: { color: colors.text, fontSize: 13, fontWeight: '800' },
  ctrl: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  big: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
  },

  section: { color: colors.text, fontSize: 17, fontWeight: '800', marginTop: space.xl, marginBottom: space.sm },
  line: { paddingVertical: space.sm, paddingHorizontal: space.sm, marginHorizontal: -space.sm, borderRadius: radius.sm },
  lineOn: { backgroundColor: colors.goldSoft },
  lineText: { color: colors.text, fontFamily: serif, fontSize: 19, lineHeight: 30, textAlign: 'justify' },
  foot: { color: colors.faint, fontSize: 11, textAlign: 'center', marginTop: space.xl },
}));
