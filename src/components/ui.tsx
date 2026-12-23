import { Check, ChevronDown, ChevronRight, CircleExclamationPoint, Search, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type DimensionValue,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { ApiError } from '../lib/api';
import { Illustration, type IllustrationName } from './illustrations';
import { addDays, isIsoDate } from '../lib/dates';
import { formatNaira, maskNaira, type Kobo } from '../lib/money';
import { haptic, useReducedMotion } from '../lib/motion';
import { elevation, font, radius, space, useColors, useTheme, type Colors } from '../lib/theme';

// ---------- Text ----------

type Variant = 'display' | 'title' | 'heading' | 'body' | 'label' | 'caption' | 'overline';
const variants: Record<Variant, TextStyle> = {
  display: { fontSize: 32, lineHeight: 38, fontFamily: font.bold, letterSpacing: -0.6 },
  title: { fontSize: 22, lineHeight: 28, fontFamily: font.semibold, letterSpacing: -0.3 },
  heading: { fontSize: 16, lineHeight: 22, fontFamily: font.semibold },
  body: { fontSize: 15, lineHeight: 21, fontFamily: font.regular },
  label: { fontSize: 14, lineHeight: 19, fontFamily: font.medium },
  caption: { fontSize: 12.5, lineHeight: 17, fontFamily: font.regular },
  overline: { fontSize: 11, lineHeight: 14, fontFamily: font.semibold, letterSpacing: 0.8, textTransform: 'uppercase' },
};

export function Txt({
  variant = 'body',
  color,
  muted,
  faint,
  weight,
  align,
  numberOfLines,
  style,
  children,
}: {
  variant?: Variant;
  color?: string;
  muted?: boolean;
  faint?: boolean;
  weight?: keyof typeof font;
  align?: TextStyle['textAlign'];
  numberOfLines?: number;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
}) {
  const c = useColors();
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        variants[variant],
        { color: color ?? (faint ? c.textFaint : muted ? c.textMuted : c.text) },
        weight && { fontFamily: font[weight] },
        align && { textAlign: align },
        { fontVariant: ['tabular-nums'] },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/** A kobo amount, coloured by direction when `tone` is set. */
export function Money({
  value,
  variant = 'label',
  tone,
  sign,
  whole,
  style,
}: {
  value: Kobo | null | undefined;
  variant?: Variant;
  tone?: 'income' | 'expense' | 'auto';
  sign?: boolean;
  whole?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const c = useColors();
  const n = typeof value === 'string' ? BigInt(value || '0') : BigInt(value ?? 0);
  const color =
    tone === 'income' ? c.income : tone === 'expense' ? c.expense : tone === 'auto' ? (n < 0n ? c.expense : c.text) : undefined;
  return (
    <Txt variant={variant} color={color} weight={variant === 'body' || variant === 'label' ? 'semibold' : undefined} style={style}>
      {formatNaira(value, { sign, whole })}
    </Txt>
  );
}

// ---------- Layout ----------

/**
 * Pull-to-refresh state. The spinner shows only for a pull, until `refetch` settles; refreshes
 * the app starts itself (coming back to a screen, after a save) stay quiet.
 */
export function usePullRefresh(refetch?: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(() => {
    if (!refetch) return;
    setRefreshing(true);
    const done = () => setRefreshing(false);
    refetch().then(done, done);
  }, [refetch]);
  return { refreshing, onRefresh };
}

export function Screen({
  children,
  onRefresh,
  safeTop,
  padded = true,
  footer,
}: {
  children: ReactNode;
  /** Turns on pull-to-refresh; the spinner shows until the promise settles. */
  onRefresh?: () => Promise<unknown>;
  /** For screens without a navigation header. */
  safeTop?: boolean;
  padded?: boolean;
  footer?: ReactNode;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const pull = usePullRefresh(onRefresh);
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.background }}
      // Android too: with edge-to-edge the window no longer resizes for the keyboard.
      behavior="padding"
    >
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          padded && { padding: space.lg },
          { paddingBottom: space.xxl + (footer ? 0 : insets.bottom) },
          safeTop && { paddingTop: insets.top + space.sm },
        ]}
        refreshControl={
          onRefresh ? (
            <RefreshControl {...pull} tintColor={c.primary} colors={[c.primary]} />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
      {footer ? (
        <View
          style={{
            padding: space.lg,
            paddingBottom: space.lg + insets.bottom,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: c.border,
            backgroundColor: c.background,
          }}
        >
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

export function Card({
  children,
  style,
  onPress,
  padded = true,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  padded?: boolean;
}) {
  const { colors: c, isDark } = useTheme();
  // The shadow lives on the outer view and the rounded clip on the inner one: iOS drops a
  // shadow on any view that clips its children. Padding and corner radius go to the inner view.
  const { outer, inner } = splitCardStyle(style);
  const r = (inner.borderRadius as number | undefined) ?? radius.lg;
  const shell: ViewStyle = {
    backgroundColor: c.surface,
    borderRadius: r,
    borderWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderColor: c.border,
    ...elevation(isDark),
  };
  const content = <View style={[{ borderRadius: r, overflow: 'hidden', padding: padded ? space.lg : 0 }, inner]}>{children}</View>;
  if (!onPress) return <View style={[shell, outer]}>{content}</View>;
  return (
    <PressScale onPress={onPress} style={[shell, outer]}>
      {content}
    </PressScale>
  );
}

const innerKeys = new Set([
  'padding',
  'paddingVertical',
  'paddingHorizontal',
  'paddingTop',
  'paddingBottom',
  'paddingLeft',
  'paddingRight',
  'paddingStart',
  'paddingEnd',
  'borderRadius',
]);

function splitCardStyle(style: StyleProp<ViewStyle>) {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(flat)) (innerKeys.has(k) ? inner : outer)[k] = v;
  return { outer: outer as ViewStyle, inner: inner as ViewStyle };
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * A pressable that sinks slightly while held and springs back: the app's press feedback.
 * With Reduce Motion on it dims instead. Optional haptic on press.
 */
export function PressScale({
  children,
  onPress,
  style,
  scaleTo = 0.97,
  feedback = 'tap',
  disabled,
  accessibilityLabel,
  accessibilityRole = 'button',
  accessibilityState,
  hitSlop,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  feedback?: 'tap' | 'select' | 'none';
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'tab' | 'link';
  accessibilityState?: { disabled?: boolean; busy?: boolean; selected?: boolean };
  hitSlop?: number;
}) {
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const [opacity] = useState(() => new Animated.Value(1));
  const to = (pressed: boolean) => {
    if (reduced) {
      opacity.setValue(pressed ? 0.8 : 1);
      return;
    }
    Animated.spring(scale, { toValue: pressed ? scaleTo : 1, useNativeDriver: true, speed: 40, bounciness: pressed ? 0 : 6 }).start();
  };
  return (
    <AnimatedPressable
      onPress={
        disabled || !onPress
          ? undefined
          : () => {
              if (feedback !== 'none') haptic[feedback]();
              onPress();
            }
      }
      onPressIn={disabled ? undefined : () => to(true)}
      onPressOut={() => to(false)}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      style={[style, { transform: [{ scale }], opacity }]}
    >
      {children}
    </AnimatedPressable>
  );
}

export const Row = ({
  children,
  gap = space.sm,
  justify,
  align = 'center',
  style,
  wrap,
}: {
  children: ReactNode;
  gap?: number;
  justify?: ViewStyle['justifyContent'];
  align?: ViewStyle['alignItems'];
  style?: StyleProp<ViewStyle>;
  wrap?: boolean;
}) => (
  <View
    style={[{ flexDirection: 'row', alignItems: align, gap, justifyContent: justify, flexWrap: wrap ? 'wrap' : undefined }, style]}
  >
    {children}
  </View>
);

export const Stack = ({ children, gap = space.md, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ gap }, style]}>{children}</View>
);

export function Divider({ inset = 0 }: { inset?: number }) {
  const c = useColors();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginLeft: inset }} />;
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const c = useColors();
  return (
    <Row justify="space-between" style={{ marginTop: space.xl, marginBottom: space.sm }}>
      <Txt variant="heading">{title}</Txt>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <Txt variant="label" color={c.primary}>
            {action}
          </Txt>
        </Pressable>
      ) : null}
    </Row>
  );
}

// ---------- Buttons ----------

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  icon,
  size = 'md',
  style,
}: {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const palette: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
    primary: { bg: c.primary, fg: c.onPrimary },
    secondary: { bg: c.surface, fg: c.text, border: c.border },
    ghost: { bg: 'transparent', fg: c.primary },
    danger: { bg: c.dangerSoft, fg: c.danger },
  };
  const p = palette[variant];
  const inactive = disabled || loading;
  return (
    <PressScale
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      onPress={inactive ? undefined : onPress}
      disabled={inactive}
      scaleTo={0.98}
      style={[
        {
          backgroundColor: p.bg,
          borderColor: p.border ?? p.bg,
          borderWidth: p.border ? StyleSheet.hairlineWidth : 0,
          borderRadius: radius.md + 2,
          minHeight: size === 'sm' ? 38 : 52,
          paddingHorizontal: size === 'sm' ? space.md : space.lg,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: space.sm,
        },
        disabled && { opacity: 0.45 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={p.fg} /> : icon}
      <Txt variant="label" weight="semibold" color={p.fg} style={{ fontSize: size === 'sm' ? 13.5 : 15 }}>
        {title}
      </Txt>
    </PressScale>
  );
}

export function IconButton({
  children,
  onPress,
  label,
  badge,
}: {
  children: ReactNode;
  onPress: () => void;
  label: string;
  badge?: number;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => ({
        width: 40,
        height: 40,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? c.surfaceMuted : c.surface,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: c.border,
      })}
    >
      {children}
      {badge ? (
        <View
          style={{
            position: 'absolute',
            top: 4,
            right: 4,
            minWidth: 16,
            height: 16,
            borderRadius: 8,
            backgroundColor: c.expense,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 3,
          }}
        >
          <Text style={{ color: '#fff', fontSize: 10, fontFamily: font.bold }}>{badge > 9 ? '9+' : badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

// ---------- Inputs ----------

function inputStyle(c: Colors, focused: boolean, error?: string): ViewStyle {
  return {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: c.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: error ? c.danger : focused ? c.primary : c.border,
    paddingHorizontal: space.md,
    minHeight: 50,
  };
}

export function FieldShell({
  label,
  error,
  hint,
  children,
}: {
  label?: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      {label ? (
        <Txt variant="label" muted>
          {label}
        </Txt>
      ) : null}
      {children}
      {error ? (
        <Txt variant="caption" color={c.danger}>
          {error}
        </Txt>
      ) : hint ? (
        <Txt variant="caption" faint>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

export function Field({
  label,
  error,
  hint,
  prefix,
  right,
  ...props
}: TextInputProps & { label?: string; error?: string; hint?: string; prefix?: string; right?: ReactNode }) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  // Android spells the new-password hint 'password-new'; 'new-password' there is
  // treated as invalid and switches autofill off for the field.
  const autoComplete =
    Platform.OS === 'android' && props.autoComplete === 'new-password' ? 'password-new' : props.autoComplete;
  return (
    <FieldShell label={label} error={error} hint={hint}>
      <View style={inputStyle(c, focused, error)}>
        {prefix ? (
          <Txt variant="body" muted style={{ marginRight: 4 }}>
            {prefix}
          </Txt>
        ) : null}
        <TextInput
          placeholderTextColor={c.textFaint}
          selectionColor={c.primary}
          {...props}
          autoComplete={autoComplete}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          style={[{ flex: 1, color: c.text, fontFamily: font.regular, fontSize: 16, paddingVertical: 12 }, props.style]}
        />
        {right}
      </View>
    </FieldShell>
  );
}

/** Naira amounts typed as text, grouped while typing; parse with parseNaira on submit. */
export function MoneyField({
  value,
  onChangeText,
  allowNegative,
  ...props
}: Omit<TextInputProps, 'onChangeText'> & {
  label?: string;
  error?: string;
  hint?: string;
  value: string;
  onChangeText: (text: string) => void;
  allowNegative?: boolean;
}) {
  return (
    <Field
      {...props}
      value={value}
      prefix="₦"
      placeholder={props.placeholder ?? '0.00'}
      keyboardType={allowNegative ? 'numbers-and-punctuation' : 'decimal-pad'}
      onChangeText={(text) => {
        const negative = allowNegative && text.trim().startsWith('-');
        const masked = maskNaira(text);
        onChangeText(negative ? `-${masked}` : masked);
      }}
    />
  );
}

/** Dates as YYYY-MM-DD with quick picks, so no native date picker is needed. */
export function DateField({
  label,
  value,
  onChange,
  today,
  error,
  hint,
  optional,
  quick = 'past',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  today: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  quick?: 'past' | 'future';
}) {
  const invalid = value !== '' && !isIsoDate(value) ? 'Use the format YYYY-MM-DD' : undefined;
  const picks =
    quick === 'past'
      ? [
          ['Today', today],
          ['Yesterday', addDays(today, -1)],
        ]
      : [
          ['Today', today],
          ['In a week', addDays(today, 7)],
          ['In a month', addDays(today, 30)],
        ];
  return (
    <View style={{ gap: space.sm }}>
      <Field
        label={label}
        value={value}
        onChangeText={(t) => onChange(t.replace(/[^\d-]/g, '').slice(0, 10))}
        placeholder={optional ? 'Optional · YYYY-MM-DD' : 'YYYY-MM-DD'}
        keyboardType="numbers-and-punctuation"
        autoCorrect={false}
        error={error ?? invalid}
        hint={hint}
        right={
          optional && value ? (
            <Pressable onPress={() => onChange('')} hitSlop={8} accessibilityLabel="Clear date">
              <X size={18} color="#888" />
            </Pressable>
          ) : null
        }
      />
      <Row wrap>
        {picks.map(([text, day]) => (
          <Chip key={text} label={text} selected={value === day} onPress={() => onChange(day)} />
        ))}
      </Row>
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => {
        if (!selected) haptic.select();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={{
        paddingHorizontal: space.md,
        paddingVertical: 7,
        borderRadius: radius.pill,
        backgroundColor: selected ? c.primary : c.surface,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: selected ? c.primary : c.border,
      }}
    >
      <Txt variant="caption" weight="medium" color={selected ? c.onPrimary : c.textMuted}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const c = useColors();
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: c.surfaceMuted,
        borderRadius: radius.md,
        padding: 3,
        gap: 3,
      }}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              if (!active) haptic.select();
              onChange(o.value);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={{
              flex: 1,
              paddingVertical: 9,
              borderRadius: radius.sm + 1,
              alignItems: 'center',
              backgroundColor: active ? c.surface : 'transparent',
              shadowColor: '#000',
              shadowOpacity: active ? 0.06 : 0,
              shadowRadius: 3,
              shadowOffset: { width: 0, height: 1 },
              elevation: active ? 1 : 0,
            }}
          >
            <Txt variant="caption" weight={active ? 'semibold' : 'medium'} color={active ? c.text : c.textMuted}>
              {o.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export type Option = { value: string; label: string; detail?: string };

/** A field that opens a searchable list in a sheet. */
export function SelectField({
  label,
  value,
  options,
  onChange,
  placeholder = 'Choose',
  error,
  hint,
  allowClear,
}: {
  label: string;
  value: string | null | undefined;
  options: Option[];
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  hint?: string;
  allowClear?: boolean;
}) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(
    () => options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase())),
    [options, query],
  );
  return (
    <FieldShell label={label} error={error} hint={hint}>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? placeholder}`}
        style={inputStyle(c, false, error)}
      >
        <Txt variant="body" color={selected ? c.text : c.textFaint} style={{ flex: 1 }} numberOfLines={1}>
          {selected?.label ?? placeholder}
        </Txt>
        <ChevronDown size={18} color={c.textMuted} />
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={label}>
        {options.length > 8 ? (
          <View style={{ paddingHorizontal: space.lg, paddingBottom: space.sm }}>
            <Field
              value={query}
              onChangeText={setQuery}
              placeholder="Search"
              autoCorrect={false}
              right={<Search size={16} color={c.textFaint} />}
            />
          </View>
        ) : null}
        <FlatList
          data={allowClear ? [{ value: '', label: 'None' }, ...filtered] : filtered}
          keyExtractor={(o) => o.value || 'none'}
          keyboardShouldPersistTaps="handled"
          style={{ maxHeight: 420 }}
          ListEmptyComponent={
            <Txt muted align="center" style={{ padding: space.xl }}>
              Nothing to choose yet.
            </Txt>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => {
                onChange(item.value);
                setOpen(false);
                setQuery('');
              }}
              style={({ pressed }) => ({
                paddingHorizontal: space.lg,
                paddingVertical: 14,
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: pressed ? c.surfaceMuted : 'transparent',
              })}
            >
              <View style={{ flex: 1 }}>
                <Txt>{item.label}</Txt>
                {'detail' in item && item.detail ? (
                  <Txt variant="caption" muted>
                    {item.detail}
                  </Txt>
                ) : null}
              </View>
              {(item.value || null) === (value || null) ? <Check size={18} color={c.primary} /> : null}
            </Pressable>
          )}
        />
      </Sheet>
    </FieldShell>
  );
}

export function Sheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const c = useColors();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: c.overlay }} onPress={onClose} accessibilityLabel="Close" />
      <KeyboardAvoidingView behavior="padding">
        <SafeAreaView
          edges={['bottom']}
          style={{
            backgroundColor: c.surface,
            borderTopLeftRadius: radius.lg + 4,
            borderTopRightRadius: radius.lg + 4,
            paddingTop: space.sm,
          }}
        >
          <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: c.border }} />
          <Row justify="space-between" style={{ paddingHorizontal: space.lg, paddingVertical: space.md }}>
            <Txt variant="heading">{title}</Txt>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close">
              <X size={20} color={c.textMuted} />
            </Pressable>
          </Row>
          {children}
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function ToggleRow({
  label,
  detail,
  value,
  onChange,
  disabled,
}: {
  label: string;
  detail?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  const c = useColors();
  return (
    <Row justify="space-between" style={{ paddingVertical: space.sm }} gap={space.lg}>
      <View style={{ flex: 1 }}>
        <Txt>{label}</Txt>
        {detail ? (
          <Txt variant="caption" muted>
            {detail}
          </Txt>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: c.primary, false: c.border }}
        thumbColor="#FFFFFF"
        accessibilityLabel={label}
      />
    </Row>
  );
}

// ---------- Lists & status ----------

export function ListItem({
  icon,
  title,
  subtitle,
  right,
  onPress,
  chevron,
}: {
  icon?: ReactNode;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
}) {
  const c = useColors();
  const content = (
    <Row gap={space.md} style={{ paddingVertical: space.md, paddingHorizontal: space.lg }}>
      {icon}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt variant="label" numberOfLines={1}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="caption" muted numberOfLines={1}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {right}
      {chevron ? <ChevronRight size={18} color={c.textFaint} /> : null}
    </Row>
  );
  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => pressed && { backgroundColor: c.surfaceMuted }}>
      {content}
    </Pressable>
  );
}

export function IconBadge({
  children,
  tone = 'neutral',
  background,
  size = 38,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'income' | 'expense' | 'accent';
  /** Overrides the tone, e.g. a category's soft color. */
  background?: string;
  size?: number;
}) {
  const c = useColors();
  const bg = background ?? { neutral: c.surfaceMuted, income: c.incomeSoft, expense: c.dangerSoft, accent: c.accentSoft }[tone];
  return (
    <View
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.35), backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}
    >
      {children}
    </View>
  );
}

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'accent' }) {
  const c = useColors();
  const palette = {
    neutral: [c.surfaceMuted, c.textMuted],
    success: [c.incomeSoft, c.income],
    warning: [c.warningSoft, c.warning],
    danger: [c.dangerSoft, c.danger],
    accent: [c.accentSoft, c.text],
  }[tone];
  return (
    <View style={{ backgroundColor: palette[0], borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <Txt variant="caption" weight="semibold" color={palette[1]} style={{ fontSize: 11.5 }}>
        {label}
      </Txt>
    </View>
  );
}

export function ProgressBar({ value, tone = 'primary', height = 6 }: { value: number; tone?: 'primary' | 'warning' | 'danger' | 'accent'; height?: number }) {
  const c = useColors();
  const color = { primary: c.primary, warning: c.warning, danger: c.danger, accent: c.accent }[tone];
  const pct = Math.max(0, Math.min(1, value));
  const fill = useGrow(pct);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={{ height, borderRadius: height, backgroundColor: c.surfaceMuted, overflow: 'hidden' }}
    >
      <Animated.View
        style={{
          width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
          height: '100%',
          borderRadius: height,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

/** An animated value that eases from 0 (or its last value) to `to`; jumps there with Reduce Motion on. */
export function useGrow(to: number, duration = 700) {
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      v.setValue(to);
      return;
    }
    const anim = Animated.timing(v, { toValue: to, duration, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    anim.start();
    return () => anim.stop();
  }, [to, reduced, duration, v]);
  return v;
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Progress as a ring, with its content (a percentage, an icon) in the middle. */
export function ProgressRing({
  value,
  size = 56,
  stroke = 6,
  color,
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: ReactNode;
}) {
  const c = useColors();
  const pct = Math.max(0, Math.min(1, value));
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const fill = useGrow(pct);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.surfaceMuted} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color ?? c.accent}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={fill.interpolate({ inputRange: [0, 1], outputRange: [circumference, 0] })}
        />
      </Svg>
      {children}
    </View>
  );
}

/** A placeholder block that gently pulses while content loads. */
export function Skeleton({ width = '100%', height = 14, round = 7, style }: { width?: DimensionValue; height?: number; round?: number; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  const reduced = useReducedMotion();
  const [pulse] = useState(() => new Animated.Value(0.55));
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.55, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, pulse]);
  return <Animated.View style={[{ width, height, borderRadius: round, backgroundColor: c.border, opacity: pulse }, style]} />;
}

/** Rows of placeholder list items, for lists that are loading. */
export function SkeletonList({ rows = 5, icon = true }: { rows?: number; icon?: boolean }) {
  return (
    <View accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: rows }, (_, i) => (
        <Row key={i} gap={space.md} style={{ paddingVertical: space.md, paddingHorizontal: space.lg }}>
          {icon ? <Skeleton width={38} height={38} round={13} /> : null}
          <View style={{ flex: 1, gap: 6 }}>
            <Skeleton width="60%" height={13} />
            <Skeleton width="35%" height={11} />
          </View>
          <Skeleton width={64} height={13} />
        </Row>
      ))}
    </View>
  );
}

export function Empty({
  title,
  body,
  action,
  onAction,
  icon,
  illustration,
}: {
  title: string;
  body?: string;
  action?: string;
  onAction?: () => void;
  icon?: ReactNode;
  /** A drawing above the title; preferred over `icon`. */
  illustration?: IllustrationName;
}) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: space.xl, paddingHorizontal: space.lg, gap: space.sm }}>
      {illustration ? (
        <View style={{ marginBottom: space.xs }}>
          <Illustration name={illustration} width={168} />
        </View>
      ) : (
        icon
      )}
      <Txt variant="heading" align="center">
        {title}
      </Txt>
      {body ? (
        <Txt muted align="center">
          {body}
        </Txt>
      ) : null}
      {action && onAction ? <Button title={action} onPress={onAction} size="sm" style={{ marginTop: space.sm }} /> : null}
    </View>
  );
}

export function ErrorBanner({ error }: { error: unknown }) {
  const c = useColors();
  if (!error) return null;
  const message = error instanceof Error ? error.message : 'Something went wrong.';
  const details = error instanceof ApiError ? error.details : [];
  return (
    <View style={{ backgroundColor: c.dangerSoft, borderRadius: radius.md, padding: space.md, gap: 4 }}>
      <Row align="flex-start">
        <CircleExclamationPoint size={18} color={c.danger} />
        <Txt variant="label" color={c.danger} style={{ flex: 1 }}>
          {message}
        </Txt>
      </Row>
      {details.map((d, i) => (
        <Txt key={`${d.path}-${i}`} variant="caption" color={c.danger} style={{ marginLeft: 26 }}>
          • {d.message}
        </Txt>
      ))}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <View style={{ padding: space.lg, gap: space.md }}>
      <ErrorBanner error={error} />
      {onRetry ? <Button title="Try again" variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

/** Label/value pair for detail screens. */
export function DetailRow({ label, value, children }: { label: string; value?: string | null; children?: ReactNode }) {
  return (
    <Row justify="space-between" align="flex-start" style={{ paddingVertical: 10 }} gap={space.lg}>
      <Txt muted>{label}</Txt>
      {children ?? (
        <Txt variant="label" align="right" style={{ flex: 1 }}>
          {value ?? '—'}
        </Txt>
      )}
    </Row>
  );
}

export type SheetAction = { label: string; onPress: () => void; destructive?: boolean; detail?: string };

/** A list of choices in a bottom sheet. Android alerts only show three buttons, so menus use this. */
export function ActionSheet({
  visible,
  title,
  message,
  actions,
  onClose,
}: {
  visible: boolean;
  title: string;
  message?: string;
  actions: SheetAction[];
  onClose: () => void;
}) {
  const c = useColors();
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      {message ? (
        <Txt muted style={{ paddingHorizontal: space.lg, paddingBottom: space.sm }}>
          {message}
        </Txt>
      ) : null}
      <View style={{ paddingBottom: space.md }}>
        {actions.map((a) => (
          <Pressable
            key={a.label}
            accessibilityRole="button"
            onPress={() => {
              onClose();
              a.onPress();
            }}
            style={({ pressed }) => ({
              paddingHorizontal: space.lg,
              paddingVertical: 14,
              backgroundColor: pressed ? c.surfaceMuted : 'transparent',
            })}
          >
            <Txt variant="label" color={a.destructive ? c.danger : c.text}>
              {a.label}
            </Txt>
            {a.detail ? (
              <Txt variant="caption" muted>
                {a.detail}
              </Txt>
            ) : null}
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}
