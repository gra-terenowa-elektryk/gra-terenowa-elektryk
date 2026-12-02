import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const css = readFileSync(new URL('../admin/src/styles/tokens.css', import.meta.url), 'utf8');
const mobile = readFileSync(new URL('../mobile/src/theme/tokens.ts', import.meta.url), 'utf8');
const cssColor = (name) => css.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1];
const mobileColor = (name) => mobile.match(new RegExp(`${name}: '([^']+)'`))?.[1];

function color(value, background = [1, 1, 1]) {
  assert.ok(value, 'Token koloru musi istnieć');
  if (value.startsWith('#')) return [1, 3, 5].map((i) => Number.parseInt(value.slice(i, i + 2), 16) / 255);
  const parts = value.match(/[\d.]+/g).map(Number);
  assert.equal(parts.length, 4);
  return parts.slice(0, 3).map((channel, index) => channel / 255 * parts[3] + background[index] * (1 - parts[3]));
}
function luminance(rgb) {
  return rgb.map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
}
function assertReadable(fg, bg, label) {
  const background = color(bg);
  const values = [luminance(color(fg, background)), luminance(background)].sort((a, b) => a - b);
  const ratio = (values[1] + 0.05) / (values[0] + 0.05);
  assert.ok(ratio >= 4.5, `${label}: ${ratio.toFixed(2)}:1, wymagane 4,5:1`);
}
test('Panel: biały tekst CTA oraz tekst pomocniczy mają czytelny kontrast', () => {
  for (const token of ['primary', 'destructive', 'tomato-pressed']) assertReadable('#ffffff', cssColor(token), token);
  for (const token of ['color-oat', 'oat-raised', 'oat-sunken']) assertReadable(cssColor('forest-muted'), cssColor(token), token);
});
test('Gracz: kontrast CTA i tekstu pomocniczego na każdej powierzchni', () => {
  for (const token of ['tomatoAction', 'tomatoPressed']) assertReadable(mobileColor('onTomato'), mobileColor(token), token);
  for (const token of ['oat', 'oatRaised', 'oatSunken']) assertReadable(mobileColor('forestMuted'), mobileColor(token), token);
});
