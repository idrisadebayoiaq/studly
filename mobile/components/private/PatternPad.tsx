import { useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, PanResponder, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { Spacing } from '@/constants/theme';

type Props = {
  value: number[];
  onChange: (cells: number[]) => void;
  onComplete?: (cells: number[]) => void;
  title?: string;
  error?: string;
  disabled?: boolean;
};

const COLS = 3;
const CELLS = 9;

function cellCenter(index: number, size: number) {
  const cell = size / COLS;
  const row = Math.floor(index / COLS);
  const col = index % COLS;
  return { x: col * cell + cell / 2, y: row * cell + cell / 2 };
}

function hitTest(x: number, y: number, size: number): number | null {
  const cell = size / COLS;
  for (let i = 0; i < CELLS; i++) {
    const c = cellCenter(i, size);
    const dx = x - c.x;
    const dy = y - c.y;
    if (dx * dx + dy * dy <= (cell * 0.35) ** 2) return i;
  }
  return null;
}

export function PatternPad({ value, onChange, onComplete, title, error, disabled }: Props) {
  const { colors, fontSize: fs } = useTheme();
  const [size, setSize] = useState(280);
  const drawing = useRef(false);
  const current = useRef<number[]>(value);

  const onLayout = (e: LayoutChangeEvent) => {
    setSize(Math.min(e.nativeEvent.layout.width, 300));
  };

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !disabled,
        onMoveShouldSetPanResponder: () => !disabled,
        onPanResponderGrant: (evt) => {
          drawing.current = true;
          current.current = [];
          const hit = hitTest(evt.nativeEvent.locationX, evt.nativeEvent.locationY, size);
          if (hit != null) {
            current.current = [hit];
            onChange([hit]);
          }
        },
        onPanResponderMove: (evt) => {
          if (!drawing.current) return;
          const hit = hitTest(evt.nativeEvent.locationX, evt.nativeEvent.locationY, size);
          if (hit == null) return;
          if (current.current.includes(hit)) return;
          current.current = [...current.current, hit];
          onChange(current.current);
        },
        onPanResponderRelease: () => {
          drawing.current = false;
          if (current.current.length >= 4) onComplete?.(current.current);
        },
        onPanResponderTerminate: () => {
          drawing.current = false;
        },
      }),
    [disabled, onChange, onComplete, size]
  );

  return (
    <View style={styles.wrap} onLayout={onLayout}>
      {title ? <Text style={{ color: colors.text, fontWeight: '700', fontSize: fs.md }}>{title}</Text> : null}
      <View style={{ width: size, height: size }} {...pan.panHandlers}>
        {Array.from({ length: CELLS }).map((_, i) => {
          const c = cellCenter(i, size);
          const order = value.indexOf(i);
          const active = order >= 0;
          return (
            <View
              key={i}
              style={[
                styles.dot,
                {
                  left: c.x - 18,
                  top: c.y - 18,
                  borderColor: active ? colors.primary : colors.border,
                  backgroundColor: active ? colors.primary : colors.surface,
                },
              ]}>
              {active ? (
                <Text style={{ color: colors.background, fontWeight: '800', fontSize: fs.sm }}>{order + 1}</Text>
              ) : null}
            </View>
          );
        })}
      </View>
      {error ? <Text style={{ color: colors.error, fontSize: fs.sm }}>{error}</Text> : null}
      <Text style={{ color: colors.textMuted, fontSize: fs.xs }}>Connect at least 4 dots</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: Spacing.md, width: '100%' },
  dot: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
