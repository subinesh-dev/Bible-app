import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';
import { GroupNote, SubScreen } from '../components/settings-ui';
import { dark, light, makeStyles, Palette, radius, space, ThemeMode, useTheme } from '../lib/theme';

/** A tiny phone showing a palette: background, a card and the accent. */
function Phone({ p, half }: { p: Palette; half?: Palette }) {
  const s = useStyles();
  return (
    <View style={[s.phone, { backgroundColor: p.bg, borderColor: p.border }]}>
      {half ? <View style={[s.half, { backgroundColor: half.bg }]} /> : null}
      <View style={[s.phoneCard, { backgroundColor: p.card, borderColor: p.border }]} />
      <View style={[s.phoneAccent, { backgroundColor: p.gold }]} />
      <View style={[s.phoneBar, { backgroundColor: p.card, borderColor: p.border }]} />
    </View>
  );
}

const OPTIONS: { mode: ThemeMode; label: string; sub: string }[] = [
  { mode: 'system', label: 'Match my phone', sub: 'Follows your phone’s light or dark setting' },
  { mode: 'light', label: 'Light', sub: 'Sandal background with navy accents' },
  { mode: 'dark', label: 'Dark', sub: 'Navy background with sandal-gold accents' },
];

export default function Appearance() {
  const { colors } = useTheme();
  const s = useStyles();
  const { mode, setMode } = useTheme();

  return (
    <SubScreen title="Appearance">
      <View style={s.group} accessibilityRole="radiogroup">
        {OPTIONS.map((o, i) => {
          const on = mode === o.mode;
          return (
            <Pressable
              key={o.mode}
              onPress={() => setMode(o.mode)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${o.label}. ${o.sub}`}
              style={({ pressed }) => [s.row, i > 0 && s.rowBorder, pressed && { backgroundColor: colors.cardRaised }]}
            >
              {o.mode === 'system' ? <Phone p={light} half={dark} /> : <Phone p={o.mode === 'light' ? light : dark} />}
              <View style={{ flex: 1 }}>
                <Text style={s.label}>{o.label}</Text>
                <Text style={s.sub}>{o.sub}</Text>
              </View>
              <View style={[s.radio, on && s.radioOn]}>{on ? <Ionicons name="checkmark" size={16} color={colors.onGold} /> : null}</View>
            </Pressable>
          );
        })}
      </View>
      <GroupNote>Your choice is remembered on this device. Book covers keep their colours in both themes.</GroupNote>
    </SubScreen>
  );
}

const useStyles = makeStyles((colors) => ({
  group: {
    marginTop: space.lg,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  label: { color: colors.text, fontSize: 16, fontWeight: '700' },
  sub: { color: colors.faint, fontSize: 12, marginTop: 2 },
  radio: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: colors.inputBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  phone: { width: 36, height: 60, borderRadius: 7, borderWidth: 1, overflow: 'hidden', padding: 4, gap: 4 },
  half: { position: 'absolute', top: 0, bottom: 0, right: 0, width: '50%' },
  phoneCard: { height: 18, borderRadius: 3, borderWidth: 1 },
  phoneAccent: { height: 7, width: 18, borderRadius: 4 },
  phoneBar: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 9, borderTopWidth: 1 },
}));
