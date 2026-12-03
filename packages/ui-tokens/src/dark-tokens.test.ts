import { describe, expect, it } from 'vitest';
import { evaluateContrast, formatRatio } from './contrast.js';
import { brandPalette, darkPalette } from './palette.js';
import {
  darkTokens,
  requiredContrastPairs,
  requiredDarkContrastPairs,
  tokens,
  tokensFor,
} from './tokens.js';

/**
 * The dark theme (Celadon's dark direction) holds every obligation the light one does.
 *
 * Three things are pinned. **The two palettes have the same names**, so a component that asks for a
 * colour never finds it missing in one mode. **Every dark colour comes from the dark palette**, so a
 * literal cannot slip into the token file. **Every contrast pair that is checked for light is checked
 * for dark**, because a pair that passes on a pale ground says nothing about a near-black one.
 */
describe('the dark palette', () => {
  it('has exactly the names the light palette has', () => {
    expect(Object.keys(darkPalette).sort()).toEqual(Object.keys(brandPalette).sort());
  });

  it('is a near-black ground with light ink — a dark theme, not a tint of the light one', () => {
    expect(darkPalette.paper).not.toBe(brandPalette.paper);
    expect(darkPalette.ink).not.toBe(brandPalette.ink);
    // The page is darker than the cards on it, and the cards darker than the recessed wash on them.
    const lightness = (hex: string): number => Number.parseInt(hex.slice(1, 3), 16);
    expect(lightness(darkPalette.paper)).toBeLessThan(lightness(darkPalette.card));
    expect(lightness(darkPalette.card)).toBeLessThan(lightness(darkPalette.wash));
    expect(lightness(darkPalette.ink)).toBeGreaterThan(lightness(darkPalette.paper));
  });
});

describe('darkTokens', () => {
  it('draws every colour from the dark palette, so a brand swap is one file', () => {
    const palette: readonly string[] = Object.values(darkPalette);
    for (const [name, value] of Object.entries(darkTokens.color)) {
      expect(palette, `darkTokens.color.${name} is a literal, not a palette reference`).toContain(
        value,
      );
    }
  });

  it('carries every colour name the light tokens do', () => {
    expect(Object.keys(darkTokens.color).sort()).toEqual(Object.keys(tokens.color).sort());
  });

  it('changes colour and depth and nothing else — the scale, the type and the targets are shared', () => {
    expect(darkTokens.space).toEqual(tokens.space);
    expect(darkTokens.radius).toEqual(tokens.radius);
    expect(darkTokens.typography).toEqual(tokens.typography);
    expect(darkTokens.target).toEqual(tokens.target);
    expect(darkTokens.font).toEqual(tokens.font);
    expect(darkTokens.motion).toEqual(tokens.motion);
  });

  it('still bans a third grey', () => {
    expect(new Set([darkTokens.color.textPrimary, darkTokens.color.textSecondary]).size).toBe(2);
  });

  it('puts light ink on the hero and dark ink on the mint primary, which is why they are two names', () => {
    const { onHero, onAccent, accent } = darkTokens.color;
    // The hero's words stay light in dark; the primary button's label goes dark on its mint fill.
    expect(onHero).not.toBe(onAccent);
    const channel = (hex: string): number => Number.parseInt(hex.slice(1, 3), 16);
    expect(channel(onHero)).toBeGreaterThan(200);
    expect(channel(onAccent)).toBeLessThan(40);
    expect(channel(accent)).toBeGreaterThan(100);
  });

  it('casts its shadows in the dark palette’s own ink, so a shadow still traces to a palette entry', () => {
    const ink = darkPalette.shadow.toUpperCase();
    // Keyed rather than `Object.values`, which widens an interface's values to `any`.
    const { flat, hairline, card, raised, floating, sheet, dock, accent } = darkTokens.elevation;
    const layers = [flat, hairline, card, raised, floating, sheet, dock, accent].flatMap(
      (level) => level.layers,
    );
    expect(layers.length).toBeGreaterThan(0);
    const accentGlow = darkTokens.elevation.accent.layers[0]?.color ?? '';
    for (const layer of layers) {
      const rgb = layer.color.slice(0, 7).toUpperCase();
      expect([ink, darkPalette.accent.toUpperCase()]).toContain(rgb);
    }
    expect(accentGlow.slice(0, 7).toUpperCase()).toBe(darkPalette.accent.toUpperCase());
    expect(darkTokens.overlay.scrim.slice(0, 7).toUpperCase()).toBe(ink);
  });

  it('is what tokensFor returns for dark, and the light tokens for light', () => {
    expect(tokensFor('dark')).toBe(darkTokens);
    expect(tokensFor('light')).toBe(tokens);
  });
});

describe('required contrast pairs, dark', () => {
  it('checks the same obligations as light, pair for pair', () => {
    expect(requiredDarkContrastPairs.map((pair) => pair.name)).toEqual(
      requiredContrastPairs.map((pair) => pair.name),
    );
  });

  it.each(requiredDarkContrastPairs)('$name meets AA for $usage in dark', (pair) => {
    const result = evaluateContrast(pair.foreground, pair.background, pair.usage);
    expect(
      result.passes,
      `${pair.name}: ${formatRatio(result.ratio)} against a ${String(result.minimum)}:1 minimum`,
    ).toBe(true);
  });
});
