import {
  resolveTheme,
  scaleFontSizes,
  parseFontScale,
  parseThemePalette,
  FontSize,
  scaleTypography,
} from '@/constants/theme';

describe('resolveTheme', () => {
  it('returns light theme colors', () => {
    const theme = resolveTheme(false, 'academicBlue');
    expect(theme.background).toBeDefined();
    expect(theme.text).toBeDefined();
    expect(theme.primary).toBeDefined();
  });

  it('returns dark theme colors', () => {
    const theme = resolveTheme(true, 'academicBlue');
    expect(theme.background).toBeDefined();
    expect(theme.text).not.toBe(resolveTheme(false, 'academicBlue').text);
  });

  it('supports different palettes', () => {
    const blue = resolveTheme(false, 'academicBlue');
    const indigo = resolveTheme(false, 'indigoStudy');
    expect(blue.primary).not.toBe(indigo.primary);
  });
});

describe('scaleFontSizes', () => {
  it('scales font sizes by multiplier', () => {
    const scaled = scaleFontSizes(1.5);
    expect(scaled.md).toBe(Math.round(FontSize.md * 1.5));
  });

  it('1x multiplier preserves sizes', () => {
    const scaled = scaleFontSizes(1);
    expect(scaled.md).toBe(FontSize.md);
  });
});

describe('parseFontScale', () => {
  it('returns moderate for null', () => {
    const result = parseFontScale(null);
    expect(result.preset).toBe('moderate');
    expect(result.multiplier).toBe(1);
  });

  it('parses stored preset name', () => {
    const result = parseFontScale('large');
    expect(result.preset).toBe('large');
    expect(result.multiplier).toBeGreaterThan(1);
  });
});

describe('parseThemePalette', () => {
  it('returns academicBlue for null', () => {
    expect(parseThemePalette(null)).toBe('academicBlue');
  });

  it('returns valid palette unchanged', () => {
    expect(parseThemePalette('indigoStudy')).toBe('indigoStudy');
  });

  it('falls back for invalid value', () => {
    expect(parseThemePalette('nonexistent')).toBe('academicBlue');
  });
});

describe('scaleTypography', () => {
  it('returns typography map with expected roles', () => {
    const typo = scaleTypography(1);
    expect(typo.h1).toBeDefined();
    expect(typo.body).toBeDefined();
    expect(typo.h1.fontSize).toBeGreaterThan(typo.body.fontSize);
  });
});
