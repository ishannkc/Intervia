import { describe, expect, it } from 'vitest';
import { extractToolCall, parseArguments, type VapiBody } from './parse';

describe('extractToolCall', () => {
  it('reads a message toolCallList array', () => {
    expect(
      extractToolCall({ message: { toolCallList: [{ id: 'a' }] } }),
    ).toEqual({ id: 'a' });
  });

  it('reads message toolCallList.toolCalls', () => {
    expect(
      extractToolCall({
        message: { toolCallList: { toolCalls: [{ id: 'b' }] } },
      }),
    ).toEqual({ id: 'b' });
  });

  it('reads a top-level toolCall', () => {
    expect(extractToolCall({ toolCall: { id: 'c' } })).toEqual({ id: 'c' });
  });

  it('reads a top-level toolCalls array', () => {
    expect(extractToolCall({ toolCalls: [{ id: 'd' }] })).toEqual({ id: 'd' });
  });

  it('returns undefined when there is no tool call', () => {
    expect(extractToolCall({})).toBeUndefined();
  });
});

describe('parseArguments', () => {
  it('reads arguments from the tool call', () => {
    expect(parseArguments({ arguments: { role: 'Dev' } }, {})).toEqual({
      role: 'Dev',
    });
  });

  it('parses stringified arguments', () => {
    expect(parseArguments({ arguments: '{"role":"Dev"}' }, {})).toEqual({
      role: 'Dev',
    });
  });

  it('falls back to an empty object on invalid JSON', () => {
    expect(parseArguments({ arguments: 'not json' }, {})).toEqual({});
  });

  it('reads function.arguments', () => {
    expect(
      parseArguments({ function: { arguments: { level: 'senior' } } }, {}),
    ).toEqual({ level: 'senior' });
  });

  it('falls back to the body when there is no tool call', () => {
    const body = { role: 'FromBody' } as unknown as VapiBody;

    expect(parseArguments(undefined, body)).toEqual({ role: 'FromBody' });
  });

  it('prefers tool call arguments over the body', () => {
    const body = { role: 'FromBody' } as unknown as VapiBody;

    expect(parseArguments({ arguments: { role: 'FromCall' } }, body)).toEqual({
      role: 'FromCall',
    });
  });
});
