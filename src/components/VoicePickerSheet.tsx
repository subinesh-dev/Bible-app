import Ionicons from '@expo/vector-icons/Ionicons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useApp } from '../lib/AppState';
import { makeStyles, radius, serif, space, useTheme } from '../lib/theme';

const PREVIEW_TEXT = 'In the beginning, God created the heavens and the earth.';

const FLAG: Record<string, string> = {
  US: '🇺🇸',
  GB: '🇬🇧',
  UK: '🇬🇧',
  AU: '🇦🇺',
  IN: '🇮🇳',
  CA: '🇨🇦',
  IE: '🇮🇪',
  NZ: '🇳🇿',
  ZA: '🇿🇦',
  SG: '🇸🇬',
};

const REGION_LABEL: Record<string, string> = {
  US: 'American English',
  GB: 'British English',
  UK: 'British English',
  AU: 'Australian English',
  IN: 'Indian English',
  CA: 'Canadian English',
  IE: 'Irish English',
  NZ: 'New Zealand English',
  ZA: 'South African English',
  SG: 'Singapore English',
};

type StudioVoice = {
  id: string;
  name: string;
  subtitle: string;
  flag: string;
  source: number;
};

/** Open-source Kokoro-82M voices with human names matching each voice's gender & accent. */
const STUDIO_VOICES: StudioVoice[] = [
  { id: 'kokoro:af_heart', name: 'Clara', subtitle: 'Warm & Gentle · US Female', flag: '🇺🇸', source: require('../../assets/voices/clara.mp3') },
  { id: 'kokoro:am_michael', name: 'Michael', subtitle: 'Warm & Steady · US Male', flag: '🇺🇸', source: require('../../assets/voices/michael.mp3') },
  { id: 'kokoro:am_adam', name: 'Adam', subtitle: 'Deep & Calm · US Male', flag: '🇺🇸', source: require('../../assets/voices/adam.mp3') },
  { id: 'kokoro:bf_emma', name: 'Emma', subtitle: 'Clear & Calm · UK Female', flag: '🇬🇧', source: require('../../assets/voices/emma.mp3') },
  { id: 'kokoro:bm_george', name: 'George', subtitle: 'Classic Narrator · UK Male', flag: '🇬🇧', source: require('../../assets/voices/george.mp3') },
  { id: 'kokoro:bm_lewis', name: 'Lewis', subtitle: 'Rich & Grounded · UK Male', flag: '🇬🇧', source: require('../../assets/voices/lewis.mp3') },
];

function regionOf(language: string): string {
  return language.split(/[-_]/)[1]?.toUpperCase() ?? '';
}

function flagFor(language: string): string {
  return FLAG[regionOf(language)] ?? '🌐';
}

function isNetworkVoice(v: Speech.Voice): boolean {
  return /[-_]network$/i.test(v.name || v.identifier);
}

/** Human-readable name shown in the player subtitle and picker. */
export function prettyVoiceName(id: string): string {
  const studio = STUDIO_VOICES.find((v) => v.id === id);
  if (studio) return studio.name;
  if (/^[a-z]{2}[-_][a-z]{2}[-_]/i.test(id)) {
    const region = regionOf(id);
    return REGION_LABEL[region] ?? `English (${region})`;
  }
  return id;
}

type DeviceOption = {
  id: string | null;
  name: string;
  subtitle: string;
  flag: string;
};

/** Half-screen bottom sheet for auditioning open-source Kokoro voices and deduplicated device voices. */
export function VoicePickerSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const s = useStyles();
  const { height } = useWindowDimensions();
  const { voiceId, setVoiceId, speed, pauseIfPlaying } = useApp();

  const [deviceOptions, setDeviceOptions] = useState<DeviceOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'studio' | 'device' | null>(null);
  const [previewError, setPreviewError] = useState('');

  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);

  // Clear preview highlight when the Kokoro audio sample ends.
  useEffect(() => {
    if (previewMode === 'studio' && status.didJustFinish) {
      setPreviewKey(null);
      setPreviewMode(null);
    }
  }, [previewMode, status.didJustFinish]);

  useEffect(() => {
    if (!visible) {
      Speech.stop();
      try {
        player.pause();
      } catch {}
      setPreviewKey(null);
      setPreviewMode(null);
      setPreviewError('');
      return;
    }
    let alive = true;
    setLoading(true);
    Speech.getAvailableVoicesAsync()
      .then((voices) => {
        if (!alive) return;
        // Keep only ONE best offline voice per English region so Android doesn't show 20+ identical-sounding variants.
        const byRegion = new Map<string, Speech.Voice>();
        for (const v of voices) {
          if (!v.language?.toLowerCase().startsWith('en')) continue;
          const region = regionOf(v.language) || 'EN';
          const existing = byRegion.get(region);
          const better =
            !existing ||
            (isNetworkVoice(existing) && !isNetworkVoice(v)) ||
            (isNetworkVoice(existing) === isNetworkVoice(v) &&
              String(existing.quality) !== 'Enhanced' &&
              String(v.quality) === 'Enhanced');
          if (better) byRegion.set(region, v);
        }
        const unique = Array.from(byRegion.entries())
          .sort(([ra], [rb]) => ra.localeCompare(rb))
          .map<DeviceOption>(([region, v]) => ({
            id: v.identifier,
            name: REGION_LABEL[region] ?? `English (${region})`,
            subtitle: `${isNetworkVoice(v) ? 'Online' : 'Offline'} · ${v.language}`,
            flag: flagFor(v.language ?? ''),
          }));
        setDeviceOptions([
          { id: null, name: 'System default', subtitle: 'Phone TTS setting · Offline', flag: '🔊' },
          ...unique,
        ]);
      })
      .catch(() => {
        if (alive) setDeviceOptions([{ id: null, name: 'System default', subtitle: 'Phone TTS setting · Offline', flag: '🔊' }]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const stopAllPreviews = async () => {
    await Speech.stop();
    try {
      player.pause();
    } catch {}
    setPreviewKey(null);
    setPreviewMode(null);
  };

  const toggleStudioPreview = async (voice: StudioVoice) => {
    if (previewKey === voice.id) {
      await stopAllPreviews();
      return;
    }
    setPreviewError('');
    pauseIfPlaying();
    await stopAllPreviews();
    try {
      player.replace(voice.source);
      player.seekTo(0).catch(() => {});
      player.play();
      setPreviewKey(voice.id);
      setPreviewMode('studio');
    } catch {
      setPreviewError(`Could not play ${voice.name}'s preview.`);
    }
  };

  const toggleDevicePreview = async (opt: DeviceOption) => {
    const key = opt.id ?? '__default__';
    if (previewKey === key) {
      await stopAllPreviews();
      return;
    }
    setPreviewError('');
    pauseIfPlaying();
    await stopAllPreviews();
    setPreviewKey(key);
    setPreviewMode('device');
    Speech.speak(PREVIEW_TEXT, {
      language: 'en',
      rate: 0.9 * speed,
      ...(opt.id ? { voice: opt.id } : {}),
      onDone: () => setPreviewKey((cur) => (cur === key ? null : cur)),
      onStopped: () => setPreviewKey((cur) => (cur === key ? null : cur)),
      onError: () => {
        setPreviewKey((cur) => (cur === key ? null : cur));
        setPreviewError(`Could not play "${opt.name}" on this device.`);
      },
    });
  };

  const selectVoice = async (id: string | null) => {
    await stopAllPreviews();
    setVoiceId(id);
  };

  const close = async () => {
    await stopAllPreviews();
    onClose();
  };

  const sheetHeight = Math.min(height * 0.62, 560);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
      <View style={s.backdrop}>
        <Pressable style={s.scrim} onPress={close} accessibilityLabel="Close options" />
        <View style={[s.sheet, { maxHeight: sheetHeight }]}>
          <View style={s.handle} />
          <View style={s.head}>
            <View style={{ flex: 1 }}>
              <Text style={s.title} accessibilityRole="header">
                Pick a voice
              </Text>
              <Text style={s.sub}>Tap play to preview, tap a row to select</Text>
            </View>
            <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close" hitSlop={8} style={s.closeBtn}>
              <Ionicons name="close" size={20} color={colors.text} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={s.list} showsVerticalScrollIndicator={false}>
            {/* Open-source Kokoro voices */}
            <View style={s.group}>
              <View style={s.groupHead}>
                <Text style={s.groupTitle}>Open-source voices</Text>
                <View style={s.badge}>
                  <Text style={s.badgeText}>KOKORO</Text>
                </View>
              </View>

              {STUDIO_VOICES.map((v) => {
                const selected = voiceId === v.id;
                const playing = previewKey === v.id;
                return (
                  <Pressable
                    key={v.id}
                    onPress={() => selectVoice(v.id)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${v.name}, ${v.subtitle}`}
                    style={({ pressed }) => [s.row, selected && s.rowSelected, pressed && { opacity: 0.85 }]}
                  >
                    <Pressable
                      onPress={() => toggleStudioPreview(v)}
                      accessibilityRole="button"
                      accessibilityLabel={playing ? `Stop preview of ${v.name}` : `Preview ${v.name}`}
                      hitSlop={6}
                      style={s.playRail}
                    >
                      <View style={[s.playCircle, playing && s.playCircleOn]}>
                        <Ionicons
                          name={playing ? 'stop' : 'play'}
                          size={15}
                          color={playing ? colors.onGold : colors.text}
                          style={!playing && { marginLeft: 2 }}
                        />
                      </View>
                    </Pressable>

                    <View style={s.rowText}>
                      <Text style={s.rowTitle} numberOfLines={1}>
                        {v.name} {v.flag}
                      </Text>
                      <Text style={s.rowSub} numberOfLines={1}>
                        {v.subtitle}
                      </Text>
                    </View>

                    <View style={[s.radio, selected && s.radioOn]}>
                      {selected ? <Ionicons name="checkmark" size={14} color={colors.onGold} /> : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Deduplicated device voices (1 per accent) */}
            <View style={s.group}>
              <View style={s.groupHead}>
                <Text style={s.groupTitle}>Device voices</Text>
                <View style={s.badge}>
                  <Text style={s.badgeText}>OFFLINE</Text>
                </View>
              </View>

              {loading ? (
                <View style={s.loading}>
                  <ActivityIndicator color={colors.gold} />
                </View>
              ) : (
                deviceOptions.map((opt) => {
                  const key = opt.id ?? '__default__';
                  const selected = voiceId === opt.id;
                  const playing = previewKey === key;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => selectVoice(opt.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`${opt.name}, ${opt.subtitle}`}
                      style={({ pressed }) => [s.row, selected && s.rowSelected, pressed && { opacity: 0.85 }]}
                    >
                      <Pressable
                        onPress={() => toggleDevicePreview(opt)}
                        accessibilityRole="button"
                        accessibilityLabel={playing ? `Stop preview of ${opt.name}` : `Preview ${opt.name}`}
                        hitSlop={6}
                        style={s.playRail}
                      >
                        <View style={[s.playCircle, playing && s.playCircleOn]}>
                          <Ionicons
                            name={playing ? 'stop' : 'play'}
                            size={15}
                            color={playing ? colors.onGold : colors.text}
                            style={!playing && { marginLeft: 2 }}
                          />
                        </View>
                      </Pressable>

                      <View style={s.rowText}>
                        <Text style={s.rowTitle} numberOfLines={1}>
                          {opt.name} {opt.flag}
                        </Text>
                        <Text style={s.rowSub} numberOfLines={1}>
                          {opt.subtitle}
                        </Text>
                      </View>

                      <View style={[s.radio, selected && s.radioOn]}>
                        {selected ? <Ionicons name="checkmark" size={14} color={colors.onGold} /> : null}
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>

            {previewError ? <Text style={s.err}>{previewError}</Text> : null}
            <Text style={s.hint}>
              Kokoro voices preview their real studio audio here. Full chapter audio can be generated and connected once you pick your favorite narrator.
            </Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  scrim: { flex: 1 },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.xl,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: space.md,
  },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: space.md },
  title: { color: colors.text, fontFamily: serif, fontSize: 26, lineHeight: 32 },
  sub: { color: colors.muted, fontSize: 13, marginTop: 2 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loading: { paddingVertical: space.lg, alignItems: 'center' },
  list: { paddingBottom: space.lg, gap: space.md },
  group: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.md,
    gap: space.sm,
  },
  groupHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  groupTitle: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  badge: {
    backgroundColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  badgeText: { color: colors.text, fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    paddingRight: space.md,
    minHeight: 58,
  },
  rowSelected: { borderColor: colors.gold, borderWidth: 1.5 },
  playRail: {
    width: 58,
    alignSelf: 'stretch',
    backgroundColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopLeftRadius: radius.pill,
    borderBottomLeftRadius: radius.pill,
  },
  playCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.cardRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCircleOn: { backgroundColor: colors.gold },
  rowText: { flex: 1, paddingHorizontal: space.md, paddingVertical: space.sm },
  rowTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  rowSub: { color: colors.faint, fontSize: 12, marginTop: 1 },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.inputBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  err: { color: colors.danger, fontSize: 12, lineHeight: 17, textAlign: 'center', paddingHorizontal: space.sm },
  hint: { color: colors.faint, fontSize: 12, lineHeight: 18, textAlign: 'center', paddingHorizontal: space.sm },
}));
