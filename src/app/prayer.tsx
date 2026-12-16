import Ionicons from '@expo/vector-icons/Ionicons';
import * as Speech from 'expo-speech';
import { ComponentProps, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../lib/AppState';
import { PRAYERS, prayerSentences, prayerText } from '../lib/prayers';
import { colors, radius, serif, space } from '../lib/theme';

const MIC = 84;
const RINGS = [104, 128, 150];

/** Concentric rings around the mic that ripple outward while a prayer is read. */
function Rings({ active }: { active: boolean }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active) {
      t.stopAnimation();
      t.setValue(0);
      return;
    }
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [active, t]);

  return (
    <>
      {RINGS.map((size, i) => {
        const scale = active ? t.interpolate({ inputRange: [0, 1], outputRange: [0.92 + i * 0.02, 1.08 + i * 0.04] }) : 1;
        const opacity = active ? t.interpolate({ inputRange: [0, 1], outputRange: [0.55 - i * 0.12, 0.08] }) : 0.35 - i * 0.1;
        return (
          <Animated.View
            key={size}
            pointerEvents="none"
            style={[
              s.ring,
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                borderColor: colors.gold,
                opacity,
                transform: [{ scale }],
              },
            ]}
          />
        );
      })}
    </>
  );
}


type IconName = ComponentProps<typeof Ionicons>['name'];

function SideButton({ icon, label, onPress, disabled }: { icon: IconName; label: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [s.side, disabled && { opacity: 0.3 }, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name={icon} size={20} color={colors.text} />
    </Pressable>
  );
}

type PlayState = 'idle' | 'speaking' | 'paused';

export default function Prayer() {
  const app = useApp();
  const [index, setIndex] = useState(0);
  const [picking, setPicking] = useState(false);
  const [play, setPlay] = useState<PlayState>('idle');
  const [line, setLine] = useState(0);

  const prayer = PRAYERS[index];
  const sentences = useMemo(() => prayerSentences(prayerText(prayer)), [prayer]);
  const generation = useRef(0);
  const lineRef = useRef(0);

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
        rate: 0.85,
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

  // Android cannot pause speech: pausing stops the current sentence and resuming replays it.
  const onMain = () => {
    if (play === 'speaking') {
      halt();
      setPlay('paused');
    } else {
      if (app.active) app.stop(); // stop Bible read-aloud first
      speakFrom(play === 'paused' ? lineRef.current : 0);
    }
  };
  const restart = () => {
    halt();
    if (app.active) app.stop();
    speakFrom(0);
  };
  const stop = () => {
    halt();
    setPlay('idle');
    setLine(0);
    lineRef.current = 0;
  };
  const choose = (i: number) => {
    stop();
    setIndex(i);
    setPicking(false);
  };

  // If Bible read-aloud starts elsewhere, this prayer has been interrupted.
  useEffect(() => {
    if (app.active && play === 'speaking') {
      generation.current++;
      setPlay('paused');
    }
  }, [app.active, play]);

  // Stop speaking when the screen goes away.
  useEffect(() => () => halt(), [halt]);

  const speaking = play === 'speaking';
  const label = speaking ? 'Praying aloud…' : play === 'paused' ? 'Paused' : 'Play prayer';
  const sub = play === 'idle' ? `${sentences.length} lines · device voice` : `Line ${line + 1} of ${sentences.length}`;

  return (
    <SafeAreaView style={s.screen} edges={['top', 'left', 'right']}>
      <View style={s.header}>
        <Text style={s.tag}>TIME WITH GOD</Text>
        <Text style={s.title} accessibilityRole="header">
          Prayer
        </Text>
      </View>

      <View style={s.stage}>
        <View style={s.panelWrap}>
          <View style={s.panel}>
            {/* Prayer: title bar on top of the text */}
            <View style={s.prayerBox}>
            <Pressable
              onPress={() => setPicking(true)}
              accessibilityRole="button"
              accessibilityLabel={`${prayer.title}, ${prayer.ref}. Choose another prayer`}
              style={({ pressed }) => [s.picker, pressed && { opacity: 0.8 }]}
            >
              <Text style={s.prayerTitle} numberOfLines={1}>
                {prayer.title}
              </Text>
              <Text style={s.prayerRef} numberOfLines={1}>
                {prayer.ref}
              </Text>
              <Ionicons name="chevron-down" size={16} color={colors.gold} />
            </Pressable>

            <ScrollView style={s.textBox} contentContainerStyle={{ padding: space.md }}>
              <Text style={s.text}>
                {sentences.map((t, i) => (
                  <Text key={i} style={play !== 'idle' && i === line ? s.textNow : play !== 'idle' && i < line ? s.textDone : undefined}>
                    {t}{' '}
                  </Text>
                ))}
              </Text>
            </ScrollView>
            </View>

            <View style={s.center}>
              <View style={s.micRow}>
                <SideButton icon="refresh" label="Start the prayer again" onPress={restart} disabled={play === 'idle'} />
                <View style={s.micStage}>
                  <Rings active={speaking} />
                  <Pressable
                    onPress={onMain}
                    accessibilityRole="button"
                    accessibilityLabel={speaking ? 'Pause prayer' : play === 'paused' ? 'Resume prayer' : `Play ${prayer.title}`}
                    style={({ pressed }) => [s.mic, pressed && { transform: [{ scale: 0.95 }] }]}
                  >
                    <Ionicons name={speaking ? 'pause' : 'play'} size={36} color={colors.onGold} style={!speaking && { marginLeft: 4 }} />
                  </Pressable>
                </View>
                <SideButton icon="stop" label="Stop prayer" onPress={stop} disabled={play === 'idle'} />
              </View>
              <Text style={s.label}>{label}</Text>
              <Text style={s.status} accessibilityLiveRegion="polite">
                {sub}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <Modal visible={picking} transparent animationType="fade" onRequestClose={() => setPicking(false)}>
        <Pressable style={s.backdrop} onPress={() => setPicking(false)} accessibilityLabel="Close prayer list">
          <Pressable style={s.sheet} onPress={() => {}}>
            <Text style={s.sheetTitle}>Choose a prayer</Text>
            {PRAYERS.map((p, i) => (
              <Pressable
                key={p.title}
                onPress={() => choose(i)}
                accessibilityRole="button"
                accessibilityState={{ selected: i === index }}
                style={({ pressed }) => [s.option, i === index && s.optionOn, pressed && { opacity: 0.8 }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[s.optionTitle, i === index && { color: colors.gold }]}>{p.title}</Text>
                  <Text style={s.prayerRef}>{p.ref}</Text>
                </View>
                {i === index ? <Ionicons name="checkmark" size={20} color={colors.gold} /> : null}
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: space.lg, paddingTop: space.lg },
  tag: { color: colors.gold, letterSpacing: 1.8, fontSize: 12, fontWeight: '600' },
  title: { color: colors.text, fontFamily: serif, fontSize: 30, lineHeight: 38, marginTop: 4 },
  stage: { flex: 1, marginTop: space.sm },
  panelWrap: { flex: 1 },
  panel: { flex: 1, paddingHorizontal: space.lg, paddingBottom: space.lg },
  prayerBox: { flex: 1, marginTop: space.md, borderRadius: radius.md, backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  picker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.cardRaised,
  },
  prayerTitle: { flex: 1, color: colors.gold, fontFamily: serif, fontSize: 19, lineHeight: 25 },
  prayerRef: { color: colors.muted, fontSize: 12 },
  textBox: { flex: 1 },
  text: { color: colors.muted, fontFamily: serif, fontSize: 17, lineHeight: 27, textAlign: 'justify' },
  textNow: { color: colors.text, backgroundColor: colors.goldSoft },
  textDone: { color: colors.faint },
  center: { alignItems: 'center', justifyContent: 'center', paddingTop: space.lg },
  micRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.md },
  micStage: { width: RINGS[2], height: RINGS[2], alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', borderWidth: 1.5 },
  mic: {
    width: MIC,
    height: MIC,
    borderRadius: MIC / 2,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  side: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { color: colors.text, fontSize: 18, fontWeight: '600' },
  status: { color: colors.muted, fontSize: 13, marginTop: 4 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: space.lg },
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space.md },
  sheetTitle: { color: colors.text, fontFamily: serif, fontSize: 22, marginBottom: space.sm, paddingHorizontal: space.sm },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 10, paddingHorizontal: space.sm, borderRadius: radius.sm },
  optionOn: { backgroundColor: colors.goldSoft },
  optionTitle: { color: colors.text, fontSize: 16, fontWeight: '600' },
});
