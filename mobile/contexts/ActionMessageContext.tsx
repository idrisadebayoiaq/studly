import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import { useTheme } from '@/contexts/ThemeContext';
import { Radius, Spacing } from '@/constants/theme';

export type ActionMessageType = 'success' | 'error' | 'info' | 'warning';

export type ActionMessageInput = {
  type?: ActionMessageType;
  title: string;
  message?: string;
  durationMs?: number;
};

type ActionMessageState = ActionMessageInput & {
  id: number;
  type: ActionMessageType;
};

type ActionMessageContextValue = {
  show: (input: ActionMessageInput) => void;
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
  warning: (title: string, message?: string) => void;
};

const ActionMessageContext = createContext<ActionMessageContextValue | null>(null);

const ICONS: Record<ActionMessageType, keyof typeof Ionicons.glyphMap> = {
  success: 'checkmark-circle',
  error: 'alert-circle',
  info: 'information-circle',
  warning: 'warning',
};

export function ActionMessageProvider({ children }: { children: React.ReactNode }) {
  const { colors, fontSize: fs, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState<ActionMessageState | null>(null);
  const [offline, setOffline] = useState(false);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-12)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idRef = useRef(0);

  useEffect(() => {
    const sub = NetInfo.addEventListener((state) => {
      setOffline(!(state.isConnected && state.isInternetReachable !== false));
    });
    return () => sub();
  }, []);

  const hide = useCallback(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: -12, duration: 180, useNativeDriver: true }),
    ]).start(() => setCurrent(null));
  }, [opacity, translateY]);

  const show = useCallback(
    (input: ActionMessageInput) => {
      if (timer.current) clearTimeout(timer.current);
      const next: ActionMessageState = {
        id: ++idRef.current,
        type: input.type ?? 'info',
        title: input.title,
        message: input.message,
        durationMs: input.durationMs ?? 3200,
      };
      setCurrent(next);
      opacity.setValue(0);
      translateY.setValue(-12);
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 0, duration: 220, useNativeDriver: true }),
      ]).start();
      timer.current = setTimeout(hide, next.durationMs);
    },
    [hide, opacity, translateY]
  );

  const value = useMemo<ActionMessageContextValue>(
    () => ({
      show,
      success: (title, message) => show({ type: 'success', title, message }),
      error: (title, message) => show({ type: 'error', title, message, durationMs: 4200 }),
      info: (title, message) => show({ type: 'info', title, message }),
      warning: (title, message) => show({ type: 'warning', title, message, durationMs: 3800 }),
    }),
    [show]
  );

  const tint =
    current?.type === 'success'
      ? colors.success
      : current?.type === 'error'
        ? colors.error
        : current?.type === 'warning'
          ? colors.warning
          : colors.primary;

  return (
    <ActionMessageContext.Provider value={value}>
      {children}
      {current ? (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.host,
            {
              top: insets.top + 8 + (offline ? 36 : 0),
              opacity,
              transform: [{ translateY }],
            },
          ]}>
          <Pressable
            onPress={hide}
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: tint,
                shadowColor: isDark ? '#000' : colors.cardShadow,
              },
            ]}>
            <View style={[styles.accentBar, { backgroundColor: tint }]} />
            <View style={[styles.iconWrap, { backgroundColor: `${tint}22` }]}>
              <Ionicons name={ICONS[current.type]} size={22} color={tint} />
            </View>
            <View style={styles.textWrap}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: fs.md }}>{current.title}</Text>
              {current.message ? (
                <Text style={{ color: colors.textSecondary, fontSize: fs.sm, marginTop: 2 }}>{current.message}</Text>
              ) : null}
            </View>
            <Ionicons name="close" size={18} color={colors.textMuted} />
          </Pressable>
        </Animated.View>
      ) : null}
    </ActionMessageContext.Provider>
  );
}

export function useActionMessage() {
  const ctx = useContext(ActionMessageContext);
  if (!ctx) throw new Error('useActionMessage must be used within ActionMessageProvider');
  return ctx;
}

/** Safe hook when provider may be missing (e.g. early boot). */
export function useOptionalActionMessage() {
  return useContext(ActionMessageContext);
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: Spacing.md,
    right: Spacing.md,
    zIndex: 1000,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
    overflow: 'hidden',
  },
  accentBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    borderTopLeftRadius: Radius.lg,
    borderBottomLeftRadius: Radius.lg,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: { flex: 1 },
});
