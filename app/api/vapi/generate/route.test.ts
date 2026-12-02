import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { addMock, collectionMock, generateTextMock } = vi.hoisted(() => {
  const addMock = vi.fn();
  const collectionMock = vi.fn(() => ({ add: addMock }));

  return { addMock, collectionMock, generateTextMock: vi.fn() };
});

vi.mock('@/firebase/admin', () => ({
  db: { collection: collectionMock },
}));

vi.mock('ai', () => ({
  generateText: generateTextMock,
}));

vi.mock('@ai-sdk/google', () => ({
  google: vi.fn(() => 'google-model'),
}));

import { GET, POST } from './route';

const validArgs = {
  role: 'Frontend Developer',
  type: 'technical',
  level: 'senior',
  techstack: 'React, TypeScript',
  amount: 3,
  userid: 'user-1',
};

const post = (body: unknown) =>
  POST(
    new Request('http://localhost/api/vapi/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );

let errorSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.stubEnv('GOOGLE_GENERATIVE_AI_API_KEY', 'test-key');
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  generateTextMock.mockResolvedValue({ text: '["Q1", "Q2"]' });
  addMock.mockResolvedValue({ id: 'interview-1' });
});

afterEach(() => {
  errorSpy.mockRestore();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('POST', () => {
  it('reads arguments from a Vapi tool call', async () => {
    const response = await post({
      message: {
        toolCallList: [{ id: 'call-1', arguments: validArgs }],
      },
    });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.result).toMatch(/^Success/);
    expect(json.results).toEqual([
      { toolCallId: 'call-1', result: json.result },
    ]);
  });

  it('falls back to the raw body when there is no tool call', async () => {
    const response = await post(validArgs);

    expect((await response.json()).result).toMatch(/^Success/);
  });

  it('accepts stringified arguments', async () => {
    const response = await post({
      toolCall: { id: 'call-2', arguments: JSON.stringify(validArgs) },
    });

    expect((await response.json()).result).toMatch(/^Success/);
  });

  it('asks for the missing details instead of calling the model', async () => {
    const response = await post({ role: 'Developer' });
    const json = await response.json();

    expect(json.result).toMatch(/^Error: interview details are missing/);
    expect(generateTextMock).not.toHaveBeenCalled();
  });

  it('treats an invalid JSON body as empty', async () => {
    const response = await post('not json');

    expect((await response.json()).result).toMatch(/missing/);
  });

  it('saves the generated interview', async () => {
    await post(validArgs);

    expect(collectionMock).toHaveBeenCalledWith('interviews');

    const saved = addMock.mock.calls[0][0];
    expect(saved).toMatchObject({
      role: 'Frontend Developer',
      type: 'technical',
      level: 'senior',
      techstack: ['React', 'TypeScript'],
      questions: ['Q1', 'Q2'],
      userId: 'user-1',
      finalized: true,
    });
    expect(typeof saved.createdAt).toBe('string');
  });

  it('splits a comma separated tech stack and drops blanks', async () => {
    await post({ ...validArgs, techstack: ' React , Node ,, ' });

    expect(addMock.mock.calls[0][0].techstack).toEqual(['React', 'Node']);
  });

  it('keeps an array tech stack', async () => {
    await post({ ...validArgs, techstack: [' React ', 'Node'] });

    expect(addMock.mock.calls[0][0].techstack).toEqual(['React', 'Node']);
  });

  it.each([
    [100, 30],
    [-5, 1],
    ['abc', 5],
  ])('clamps amount %s to %i questions', async (amount, expected) => {
    await post({ ...validArgs, amount });

    const prompt = generateTextMock.mock.calls[0][0].prompt;
    expect(prompt).toContain(`Prepare ${expected} questions`);
  });

  it.each([[0], [undefined]])(
    'asks for the missing details when amount is %s',
    async (amount) => {
      const response = await post({ ...validArgs, amount });

      expect((await response.json()).result).toMatch(/missing/);
      expect(generateTextMock).not.toHaveBeenCalled();
    },
  );

  it('reports a missing Google API key', async () => {
    vi.stubEnv('GOOGLE_GENERATIVE_AI_API_KEY', '');

    const response = await post(validArgs);
    const json = await response.json();

    expect(json.result).toMatch(/^Error: the server is missing/);
    expect(generateTextMock).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalled();
  });

  it('returns an error when generation fails', async () => {
    generateTextMock.mockRejectedValue(new Error('boom'));

    const response = await post(validArgs);
    const json = await response.json();

    expect(json.result).toMatch(/^Error: the interview could not be generated/);
    expect(addMock).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalled();
  });
});

describe('GET', () => {
  it('answers with a health check payload', async () => {
    const response = await GET();
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json).toEqual({ success: true, data: 'Thank you!' });
  });
});
