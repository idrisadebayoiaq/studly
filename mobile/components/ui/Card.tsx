import { StyleSheet, View, ViewStyle } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { Elevation, Radius, Spacing } from '@/constants/theme';

type CardProps = {
  children: React.ReactNode;
  style?: ViewStyle;
  padding?: number;
  elevated?: boolean;
};

export function Card({ children, style, padding = Spacing.md, elevated = false }: CardProps) {
  const { colors } = useTheme();
  const elevation = elevated ? Elevation.raised : Elevation.card;
  return (
    <View
      style={[
        styles.card,
        elevation,
        {
          backgroundColor: elevated ? colors.surfaceElevated : colors.surface,
          borderColor: colors.border,
          shadowColor: colors.cardShadow,
          padding,
        },
        style,
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
});
