#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const palettes = JSON.parse(readFileSync(join(root, 'constants/theme-tokens.json'), 'utf8'));

function hexToRgb(hex) {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function channel(c) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(fg, bg) {
  const a = luminance(fg);
  const b = luminance(bg);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

function rgbDistance(a, b) {
  const left = hexToRgb(a);
  const right = hexToRgb(b);
  return Math.hypot(left.r - right.r, left.g - right.g, left.b - right.b);
}

const TYPE_ROLES = {
  display: { size: 32, lineHeight: 40 },
  screenTitle: { size: 22, lineHeight: 28 },
  sectionTitle: { size: 18, lineHeight: 24 },
  body: { size: 16, lineHeight: 24 },
  bodyStrong: { size: 16, lineHeight: 24 },
  label: { size: 14, lineHeight: 20 },
  caption: { size: 12, lineHeight: 16 },
  numericMetric: { size: 28, lineHeight: 34 },
};

const failures = [];

for (const [paletteId, modes] of Object.entries(palettes)) {
  for (const [mode, tokens] of Object.entries(modes)) {
    const label = `${paletteId}/${mode}`;
    const textPairs = [
      ['text', 'background', 4.5],
      ['text', 'surface', 4.5],
      ['textSecondary', 'background', 4.5],
      ['textMuted', 'background', 4.5],
      ['onPrimary', 'primary', 4.5],
      ['onSuccess', 'success', 4.5],
      ['onWarning', 'warning', 4.5],
      ['onError', 'error', 4.5],
      ['onInfo', 'info', 4.5],
    ];
    for (const [fg, bg, min] of textPairs) {
      const ratio = contrast(tokens[fg], tokens[bg]);
      if (ratio < min) {
        failures.push(`${label} ${fg} on ${bg}: ${ratio.toFixed(2)} < ${min}`);
      }
    }
    const uiPairs = [
      ['primary', 'background', 3],
      ['error', 'background', 3],
      ['success', 'background', 3],
    ];
    for (const [fg, bg, min] of uiPairs) {
      const ratio = contrast(tokens[fg], tokens[bg]);
      if (ratio < min) {
        failures.push(`${label} ${fg} vs ${bg} (UI): ${ratio.toFixed(2)} < ${min}`);
      }
    }

    const charts = ['chart1', 'chart2', 'chart3', 'chart4', 'chart5'].map((key) => tokens[key]);
    for (let i = 0; i < charts.length; i += 1) {
      for (let j = i + 1; j < charts.length; j += 1) {
        const distance = rgbDistance(charts[i], charts[j]);
        if (distance < 80) {
          failures.push(`${label} chart${i + 1} vs chart${j + 1} too similar (${distance.toFixed(0)})`);
        }
      }
    }
  }
}

const scales = [0.85, 1, 1.15, 1.3, 1.5];
for (const multiplier of scales) {
  for (const [role, spec] of Object.entries(TYPE_ROLES)) {
    const fontSize = Math.round(spec.size * multiplier);
    const lineHeight = Math.round(spec.lineHeight * multiplier);
    if (lineHeight < fontSize) {
      failures.push(`typography ${role} @${multiplier}: lineHeight ${lineHeight} < fontSize ${fontSize}`);
    }
  }
  const body = Math.round(16 * multiplier);
  const caption = Math.round(12 * multiplier);
  const display = Math.round(32 * multiplier);
  if (!(caption < body && body < display)) {
    failures.push(`typography scale inverted at ${multiplier}`);
  }
}

const scanRoots = ['app', 'components', 'contexts', 'constants'];
const skipFiles = new Set(['constants/theme-tokens.json', 'constants/theme.ts', 'constants/Colors.ts']);
const banned = [
  /colors\.butter\b/,
  /colors\.brown\b/,
  /\bBrand\./,
  /#075EE6/i,
  /butterLight/,
  /brownDark/,
];

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const rel = full.slice(root.length + 1).replaceAll('\\', '/');
    if (name === 'node_modules' || name === '.expo') continue;
    if (statSync(full).isDirectory()) walk(full, files);
    else if (['.ts', '.tsx', '.js', '.jsx'].includes(extname(name))) files.push({ full, rel });
  }
  return files;
}

const scanned = scanRoots.flatMap((folder) => walk(join(root, folder)));
for (const file of scanned) {
  if (skipFiles.has(file.rel)) continue;
  const source = readFileSync(file.full, 'utf8');
  for (const pattern of banned) {
    if (pattern.test(source)) {
      failures.push(`legacy brand in ${file.rel}: ${pattern}`);
    }
  }
}

assert.equal(Object.keys(palettes).sort().join(','), 'academicBlue,amberEnergy,emeraldGrowth,indigoStudy,roseCalm');

if (failures.length) {
  console.error('Theme verification failed:\n' + failures.map((item) => ` - ${item}`).join('\n'));
  process.exit(1);
}

console.log('Theme tokens: 5 palettes × light/dark contrast, charts, scaling, and legacy-brand scan passed.');
