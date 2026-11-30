import { describe, expect, it } from 'vitest';
import { FIGURES, FIGURE_KEYS, isFigureKey, splitFigures } from './figure-keys';

describe('splitFigures', () => {
  it('takes a Figure line out of the text and names it', () => {
    const out = splitFigures('Figure: urinary-system\n\nThe urinary system makes urine.');
    expect(out.figures).toEqual(['urinary-system']);
    expect(out.text).toBe('The urinary system makes urine.');
    expect(out.unknown).toEqual([]);
  });

  it('keeps several figures in the order written, once each', () => {
    const out = splitFigures(
      'Figure: body-anatomy\nFigure: urinary-system\nFigure: body-anatomy\n\nText.',
    );
    expect(out.figures).toEqual(['body-anatomy', 'urinary-system']);
  });

  it('is case-tolerant and ignores surrounding spaces and a CR', () => {
    const out = splitFigures('  figure:   Bladder-Wall-Layers  \r\n\r\nText.');
    expect(out.figures).toEqual(['bladder-wall-layers']);
    expect(out.text).toBe('Text.');
  });

  it('removes a line naming an unknown figure and reports it, rather than showing it as text', () => {
    const out = splitFigures('Figure: heart\n\nText.');
    expect(out.figures).toEqual([]);
    expect(out.unknown).toEqual(['heart']);
    expect(out.text).toBe('Text.');
  });

  it('leaves a body with no Figure line exactly as it was', () => {
    const body = '# A heading\n\nOne paragraph.\n\n- a\n- b';
    const out = splitFigures(body);
    expect(out.text).toBe(body);
    expect(out.figures).toEqual([]);
  });

  it('does not take "Figure" used inside a sentence', () => {
    const body = 'See the Figure: above for detail.';
    expect(splitFigures(body).text).toBe(body);
  });

  it('collapses the gap a removed line leaves in the middle of the text', () => {
    const out = splitFigures('One.\n\nFigure: urinary-system\n\nTwo.');
    expect(out.text).toBe('One.\n\nTwo.');
  });
});

describe('the registry', () => {
  it('describes every figure, with a usable proportion', () => {
    for (const key of FIGURE_KEYS) {
      expect(isFigureKey(key)).toBe(true);
      expect(FIGURES[key].description.length).toBeGreaterThan(40);
      expect(FIGURES[key].aspectRatio).toBeGreaterThan(0.5);
      expect(FIGURES[key].aspectRatio).toBeLessThan(1.5);
    }
  });
});
