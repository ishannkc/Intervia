import { describe, expect, it } from 'vitest';
import { parseQuestions } from './questions';

describe('parseQuestions', () => {
  it('parses a bare JSON array', () => {
    expect(parseQuestions('["What is a closure?", "Explain REST"]')).toEqual([
      'What is a closure?',
      'Explain REST',
    ]);
  });

  it('parses a fenced json block', () => {
    expect(parseQuestions('```json\n["A", "B"]\n```')).toEqual(['A', 'B']);
  });

  it('parses an object with a questions key', () => {
    expect(parseQuestions('{"questions": ["A", "B"]}')).toEqual(['A', 'B']);
  });

  it('ignores prose around the array', () => {
    expect(parseQuestions('Here you go: ["A", "B"] enjoy')).toEqual(['A', 'B']);
  });

  it('trims and drops blank entries', () => {
    expect(parseQuestions('["  A  ", "", "   "]')).toEqual(['A']);
  });

  it('falls back to quoted strings when JSON fails', () => {
    expect(parseQuestions('Question one: "A"; two: "B"')).toEqual(['A', 'B']);
  });

  it('throws when nothing usable is found', () => {
    expect(() => parseQuestions('no questions here')).toThrow(
      'Model did not return a valid questions array',
    );
  });
});
