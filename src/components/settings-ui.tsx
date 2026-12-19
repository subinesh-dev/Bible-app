import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { ComponentProps, ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { makeStyles, radius, serif, space, useTheme } from '../lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** A screen pushed over the tabs: back arrow, centred title, scrolling body. */
export function SubScreen({ title, children, scroll = true }: { title: string; children: ReactNode; scroll?: boolean }) {
  const { colors } = useTheme();
  const s = useStyles();
  const body = scroll ? (
    <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={[s.body, { flex: 1 }]}>{children}</View>
  );
  return (
    <SafeAreaView style={s.screen} edges={['top', 'left', 'right']}>
      <View style={s.bar}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={10}
          style={({ pressed }) => [s.back, pressed && { opacity: 0.6 }]}
        >
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={s.barTitle} accessibilityRole="header" numberOfLines={1}>
          {title}
        </Text>
        <View style={s.back} />
      </View>
      {body}
    </SafeAreaView>
  );
}

/** A rounded group of rows, like the blocks on a settings screen. */
export function RowGroup({ children, label }: { children: ReactNode; label?: string }) {
  const s = useStyles();
  return (
    <View style={s.groupWrap}>
      {label ? <Text style={s.groupLabel}>{label}</Text> : null}
      <View style={s.group}>{children}</View>
    </View>
  );
}

export function SettingRow({
  icon,
  label,
  value,
  sub,
  onPress,
  tone = 'normal',
  last,
  right,
}: {
  icon?: IconName;
  label: string;
  /** Shown on the right, for the setting's current state. */
  value?: string;
  /** Shown under the label. */
  sub?: string;
  onPress?: () => void;
  tone?: 'normal' | 'accent' | 'danger';
  last?: boolean;
  right?: ReactNode;
}) {
  const { colors } = useTheme();
  const s = useStyles();
  const colour = tone === 'danger' ? colors.danger : tone === 'accent' ? colors.gold : colors.text;
  const inner = (
    <>
      {icon ? <Ionicons name={icon} size={20} color={tone === 'normal' ? colors.muted : colour} style={s.rowIcon} /> : null}
      <View style={s.rowText}>
        <Text style={[s.rowLabel, { color: colour }]}>{label}</Text>
        {sub ? <Text style={s.rowSub}>{sub}</Text> : null}
      </View>
      {value ? (
        <Text style={s.rowValue} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={colors.faint} /> : null)}
    </>
  );
  if (!onPress)
    return <View style={[s.row, !last && s.rowDivider]}>{inner}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      style={({ pressed }) => [s.row, !last && s.rowDivider, pressed && { backgroundColor: colors.cardRaised }]}
    >
      {inner}
    </Pressable>
  );
}

/** Explanatory text under a group. */
export function GroupNote({ children }: { children: ReactNode }) {
  const s = useStyles();
  return <Text style={s.note}>{children}</Text>;
}

/** Big headline used at the top of the sign-in and account screens. */
export function Display({ title, sub }: { title: string; sub?: string }) {
  const s = useStyles();
  return (
    <View style={s.display}>
      <Text style={s.displayTitle} accessibilityRole="header">
        {title}
      </Text>
      {sub ? <Text style={s.displaySub}>{sub}</Text> : null}
    </View>
  );
}

/** A benefit line with a gold tick, as used before sign-up. */
export function Tick({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const s = useStyles();
  return (
    <View style={s.tick}>
      <Ionicons name="checkmark-circle" size={18} color={colors.gold} />
      <Text style={s.tickText}>{children}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm, paddingBottom: space.sm },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  barTitle: { flex: 1, color: colors.text, fontSize: 17, fontWeight: '700', textAlign: 'center' },
  body: { paddingHorizontal: space.lg, paddingBottom: 40 },

  groupWrap: { marginTop: space.lg },
  groupLabel: { color: colors.faint, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', marginBottom: space.sm, marginLeft: space.xs },
  group: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },

  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingHorizontal: space.md },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  rowIcon: { width: 22, textAlign: 'center' },
  rowText: { flex: 1, paddingVertical: space.sm },
  rowLabel: { fontSize: 15, fontWeight: '600' },
  rowSub: { color: colors.faint, fontSize: 12, marginTop: 2 },
  rowValue: { color: colors.muted, fontSize: 14, maxWidth: 130 },

  note: { color: colors.faint, fontSize: 12, lineHeight: 18, marginTop: space.sm, marginHorizontal: space.xs },

  display: { marginTop: space.lg, marginBottom: space.sm },
  displayTitle: { color: colors.text, fontFamily: serif, fontSize: 28, lineHeight: 36 },
  displaySub: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: space.xs },

  tick: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, marginBottom: space.sm },
  tickText: { flex: 1, color: colors.muted, fontSize: 14, lineHeight: 20 },
}));

/** A full-width pill button, used for the sign-in choices. */
export function PillButton({
  title,
  icon,
  onPress,
  variant = 'outline',
  disabled,
  busy,
}: {
  title: string;
  icon?: IconName;
  onPress: () => void;
  variant?: 'gold' | 'outline' | 'plain';
  disabled?: boolean;
  busy?: boolean;
}) {
  const { colors } = useTheme();
  const p = usePillStyles();
  const gold = variant === 'gold';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      style={({ pressed }) => [
        p.btn,
        gold ? p.gold : variant === 'outline' ? p.outline : p.plain,
        (disabled || busy) && { opacity: 0.45 },
        pressed && { opacity: 0.8 },
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={gold ? colors.onGold : colors.text} /> : null}
      <Text style={[p.btnText, { color: gold ? colors.onGold : colors.text }]}>{busy ? 'Please wait…' : title}</Text>
    </Pressable>
  );
}

const usePillStyles = makeStyles((colors) => ({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    minHeight: 52,
    borderRadius: radius.pill,
    paddingHorizontal: space.lg,
    marginTop: space.md,
  },
  gold: { backgroundColor: colors.gold },
  outline: { borderWidth: 1, borderColor: colors.inputBorder, backgroundColor: colors.card },
  plain: { backgroundColor: 'transparent' },
  btnText: { fontSize: 15, fontWeight: '700' },
}));
