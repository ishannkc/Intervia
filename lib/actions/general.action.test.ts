import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { chain, collectionMock, docGetMock, generateObjectMock } = vi.hoisted(
  () => {
    const docGetMock = vi.fn();
    const chain: Record<string, any> = {};
    chain.where = vi.fn(() => chain);
    chain.orderBy = vi.fn(() => chain);
    chain.limit = vi.fn(() => chain);
    chain.get = vi.fn();
    chain.add = vi.fn();
    chain.doc = vi.fn(() => ({ id: 'doc-1', get: docGetMock }));

    return {
      chain,
      collectionMock: vi.fn(() => chain),
      docGetMock,
      generateObjectMock: vi.fn(),
    };
  },
);

vi.mock('@/firebase/admin', () => ({
  db: { collection: collectionMock },
}));

vi.mock('ai', () => ({
  generateObject: generateObjectMock,
}));

vi.mock('@ai-sdk/google', () => ({
  google: vi.fn(() => 'google-model'),
}));

import {
  createFeedback,
  getFeedbackByInterviewId,
  getInterviewById,
  getInterviewByUserId,
  getLatestInterviews,
} from './general.action';

let errorSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  errorSpy.mockRestore();
  vi.clearAllMocks();
});

describe('getInterviewByUserId', () => {
  it('maps interview documents and filters by user', async () => {
    chain.get.mockResolvedValue({
      docs: [
        { id: '1', data: () => ({ role: 'Developer', userId: 'u1' }) },
        { id: '2', data: () => ({ role: 'Designer', userId: 'u1' }) },
      ],
    });

    await expect(getInterviewByUserId('u1')).resolves.toEqual([
      { id: '1', role: 'Developer', userId: 'u1' },
      { id: '2', role: 'Designer', userId: 'u1' },
    ]);

    expect(collectionMock).toHaveBeenCalledWith('interviews');
    expect(chain.where).toHaveBeenCalledWith('userId', '==', 'u1');
    expect(chain.orderBy).toHaveBeenCalledWith('createdAt', 'desc');
  });
});

describe('getLatestInterviews', () => {
  it('filters finalized interviews from other users', async () => {
    chain.get.mockResolvedValue({ docs: [] });

    await getLatestInterviews({ userId: 'u1' });

    expect(chain.orderBy).toHaveBeenCalledWith('createdAt', 'desc');
    expect(chain.where).toHaveBeenCalledWith('finalized', '==', true);
    expect(chain.where).toHaveBeenCalledWith('userId', '!=', 'u1');
    expect(chain.limit).toHaveBeenCalledWith(20);
  });

  it('honours a custom limit', async () => {
    chain.get.mockResolvedValue({ docs: [] });

    await getLatestInterviews({ userId: 'u1', limit: 5 });

    expect(chain.limit).toHaveBeenCalledWith(5);
  });
});

describe('getInterviewById', () => {
  it('returns the document data', async () => {
    docGetMock.mockResolvedValue({ data: () => ({ role: 'Developer' }) });

    await expect(getInterviewById('interview-1')).resolves.toEqual({
      role: 'Developer',
    });
    expect(chain.doc).toHaveBeenCalledWith('interview-1');
  });
});

describe('createFeedback', () => {
  const feedbackObject = {
    totalScore: 82,
    categoryScores: [
      { name: 'Communication Skills', score: 80, comment: 'Clear' },
    ],
    strengths: ['Structured answers'],
    areasForImprovement: ['Deeper trade-off analysis'],
    finalAssessment: 'Solid mid-level performance.',
  };

  it('saves the generated feedback', async () => {
    generateObjectMock.mockResolvedValue({ object: feedbackObject });
    chain.add.mockResolvedValue({ id: 'feedback-1' });

    await expect(
      createFeedback({
        interviewId: 'interview-1',
        userId: 'u1',
        transcript: [
          { role: 'assistant', content: 'Tell me about closures.' },
          { role: 'user', content: 'A closure captures its scope.' },
        ],
      }),
    ).resolves.toEqual({ success: true, feedbackId: 'feedback-1' });

    const saved = chain.add.mock.calls[0][0];
    expect(saved).toMatchObject({
      interviewId: 'interview-1',
      userId: 'u1',
      ...feedbackObject,
    });
    expect(typeof saved.createdAt).toBe('string');

    const prompt = generateObjectMock.mock.calls[0][0].prompt;
    expect(prompt).toContain('- assistant: Tell me about closures.');
    expect(prompt).toContain('- user: A closure captures its scope.');
  });

  it('returns a failure result when generation throws', async () => {
    generateObjectMock.mockRejectedValue(new Error('model unavailable'));

    await expect(
      createFeedback({
        interviewId: 'interview-1',
        userId: 'u1',
        transcript: [],
      }),
    ).resolves.toEqual({ success: false });

    expect(chain.add).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalled();
  });
});

describe('getFeedbackByInterviewId', () => {
  const params = { interviewId: 'interview-1', userId: 'u1' };

  it('returns null when nothing matches', async () => {
    chain.get.mockResolvedValue({ empty: true, docs: [] });

    await expect(getFeedbackByInterviewId(params)).resolves.toBeNull();
  });

  it('converts a Firestore timestamp to ISO', async () => {
    chain.get.mockResolvedValue({
      empty: false,
      docs: [
        {
          id: 'feedback-1',
          data: () => ({
            totalScore: 90,
            createdAt: {
              toDate: () => new Date('2026-01-02T03:04:05.000Z'),
            },
          }),
        },
      ],
    });

    await expect(getFeedbackByInterviewId(params)).resolves.toEqual({
      id: 'feedback-1',
      totalScore: 90,
      createdAt: '2026-01-02T03:04:05.000Z',
    });
  });

  it('keeps an ISO string timestamp as is', async () => {
    chain.get.mockResolvedValue({
      empty: false,
      docs: [
        {
          id: 'feedback-1',
          data: () => ({
            totalScore: 70,
            createdAt: '2026-01-02T03:04:05.000Z',
          }),
        },
      ],
    });

    await expect(getFeedbackByInterviewId(params)).resolves.toEqual({
      id: 'feedback-1',
      totalScore: 70,
      createdAt: '2026-01-02T03:04:05.000Z',
    });
  });
});
