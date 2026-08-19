import { Stack } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';
import type { ComponentProps } from 'react';

type Props = ComponentProps<typeof Stack>;

/** Stack navigator styled for current light/dark theme (fixes invisible headers in dark mode). */
export function ThemedStack({ screenOptions, children, ...rest }: Props) {
  const { colors } = useTheme();
  return (
    <Stack
      {...rest}
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.primary,
        headerTitleStyle: { fontWeight: '700', color: colors.text },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
        ...(typeof screenOptions === 'object' ? screenOptions : null),
      }}>
      {children}
    </Stack>
  );
}
