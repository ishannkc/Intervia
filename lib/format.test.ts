import { describe, expect, it } from 'vitest';
import { formatLevelText } from './format';

describe('formatLevelText', () => {
  it('appends "Level" when it is missing', () => {
    expect(formatLevelText('senior')).toBe('Senior Level');
  });

  it('does not duplicate the word "level"', () => {
    expect(formatLevelText('mid level')).toBe('Mid Level');
  });

  it('capitalises multi-word and hyphenated levels', () => {
    expect(formatLevelText('front-end')).toBe('Front End Level');
  });

  it('returns an empty string for empty input', () => {
    expect(formatLevelText('')).toBe('');
  });
});
