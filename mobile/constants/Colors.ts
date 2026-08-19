import { resolveTheme } from './theme';

const light = resolveTheme(false, 'academicBlue');
const dark = resolveTheme(true, 'academicBlue');

/** @deprecated use useTheme() from ThemeContext */
export default {
  light: {
    text: light.text,
    background: light.background,
    tint: light.primary,
    tabIconDefault: light.textMuted,
    tabIconSelected: light.primary,
  },
  dark: {
    text: dark.text,
    background: dark.background,
    tint: dark.primary,
    tabIconDefault: dark.textMuted,
    tabIconSelected: dark.primary,
  },
};
