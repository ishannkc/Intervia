import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const docs = new Map<string, Record<string, unknown>>();
  const refs = new Map<string, any>();
  const cookieJar = new Map<string, string>();

  const createDocRef = (collectionName: string, id: string) => {
    const key = `${collectionName}/${id}`;
    const ref = {
      id,
      get: vi.fn(async () => {
        const data = docs.get(key);
        return {
          id,
          exists: data !== undefined,
          data: () => (data === undefined ? undefined : { ...data }),
        };
      }),
      set: vi.fn(async (data: Record<string, unknown>) => {
        docs.set(key, { ...data });
      }),
    };

    refs.set(key, ref);
    return ref;
  };

  const db = {
    collection: vi.fn((name: string): any => ({
      doc: (id: string) => createDocRef(name, id),
    })),
  };

  const auth = {
    getUserByEmail: vi.fn(),
    createSessionCookie: vi.fn(),
    verifySessionCookie: vi.fn(),
  };

  const cookieStore = {
    get: vi.fn((name: string) =>
      cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined,
    ),
    set: vi.fn((name: string, value: string) => {
      cookieJar.set(name, value);
    }),
    delete: vi.fn((name: string) => {
      cookieJar.delete(name);
    }),
  };

  return {
    docs,
    refs,
    cookieJar,
    db,
    auth,
    cookieStore,
    reset: () => {
      docs.clear();
      refs.clear();
      cookieJar.clear();
    },
  };
});

vi.mock('@/firebase/admin', () => ({ db: mocks.db, auth: mocks.auth }));
vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => mocks.cookieStore),
}));

import {
  getCurrentUser,
  isAuthenticated,
  setSessionCookie,
  signIn,
  signOutSession,
  signUp,
} from './auth.action';

beforeEach(() => {
  mocks.reset();
  vi.clearAllMocks();
});

describe('signUp', () => {
  it('creates the profile for a new account', async () => {
    await expect(
      signUp({
        uid: 'u1',
        name: 'Ishan',
        email: 'ishan@gmail.com',
        password: 'password123',
      }),
    ).resolves.toEqual({
      success: true,
      message: 'Account created successfully!',
    });

    expect(mocks.docs.get('users/u1')).toEqual({
      name: 'Ishan',
      email: 'ishan@gmail.com',
    });
  });

  it('rejects an email that already has a profile', async () => {
    mocks.docs.set('users/u1', { name: 'Existing', email: 'ishan@gmail.com' });

    await expect(
      signUp({
        uid: 'u1',
        name: 'Ishan',
        email: 'ishan@gmail.com',
        password: 'password123',
      }),
    ).resolves.toEqual({ success: false, message: 'Email already in Use' });
  });

  it('maps an existing Firebase account error', async () => {
    mocks.db.collection.mockImplementationOnce(() => ({
      doc: () => ({
        get: vi.fn().mockRejectedValue({ code: 'auth/email-already-exists' }),
        set: vi.fn(),
      }),
    }));

    await expect(
      signUp({
        uid: 'u1',
        name: 'Ishan',
        email: 'ishan@gmail.com',
        password: 'password123',
      }),
    ).resolves.toEqual({ success: false, message: 'Email already in Use' });
  });

  it('reports a generic failure', async () => {
    mocks.db.collection.mockImplementationOnce(() => ({
      doc: () => ({
        get: vi.fn().mockRejectedValue(new Error('network down')),
        set: vi.fn(),
      }),
    }));

    await expect(
      signUp({
        uid: 'u1',
        name: 'Ishan',
        email: 'ishan@gmail.com',
        password: 'password123',
      }),
    ).resolves.toEqual({ success: false, message: 'Account creation Failed' });
  });
});

describe('signIn', () => {
  it('creates a missing profile and stores the session cookie', async () => {
    mocks.auth.getUserByEmail.mockResolvedValue({
      uid: 'u1',
      email: 'ishan@gmail.com',
      displayName: 'Ishan',
    });
    mocks.auth.createSessionCookie.mockResolvedValue('session-cookie');

    await expect(
      signIn({ email: 'ishan@gmail.com', idToken: 'id-token' }),
    ).resolves.toEqual({ success: true });

    expect(mocks.docs.get('users/u1')).toEqual({
      name: 'Ishan',
      email: 'ishan@gmail.com',
    });
    expect(mocks.auth.createSessionCookie).toHaveBeenCalledWith('id-token', {
      expiresIn: 604800000,
    });
    expect(mocks.cookieStore.set).toHaveBeenCalledWith(
      'session',
      'session-cookie',
      {
        maxAge: 604800,
        httpOnly: true,
        secure: false,
        path: '/',
        sameSite: 'lax',
      },
    );
  });

  it('derives a name from the email when there is no display name', async () => {
    mocks.auth.getUserByEmail.mockResolvedValue({
      uid: 'u1',
      email: 'ishan@gmail.com',
      displayName: null,
    });
    mocks.auth.createSessionCookie.mockResolvedValue('session-cookie');

    await signIn({ email: 'ishan@gmail.com', idToken: 'id-token' });

    expect(mocks.docs.get('users/u1')).toEqual({
      name: 'ishan',
      email: 'ishan@gmail.com',
    });
  });

  it('leaves an existing profile untouched', async () => {
    mocks.docs.set('users/u1', { name: 'Stored', email: 'stored@gmail.com' });
    mocks.auth.getUserByEmail.mockResolvedValue({
      uid: 'u1',
      email: 'ishan@gmail.com',
      displayName: 'Ishan',
    });
    mocks.auth.createSessionCookie.mockResolvedValue('session-cookie');

    await signIn({ email: 'ishan@gmail.com', idToken: 'id-token' });

    expect(mocks.docs.get('users/u1')).toEqual({
      name: 'Stored',
      email: 'stored@gmail.com',
    });
    expect(mocks.refs.get('users/u1')?.set).not.toHaveBeenCalled();
  });

  it('fails when Firebase cannot find the user', async () => {
    mocks.auth.getUserByEmail.mockRejectedValue(new Error('not found'));

    await expect(
      signIn({ email: 'ishan@gmail.com', idToken: 'id-token' }),
    ).resolves.toEqual({
      success: false,
      message: 'Invalid email or password',
    });
    expect(mocks.cookieStore.set).not.toHaveBeenCalled();
  });
});

describe('setSessionCookie', () => {
  it('stores a hardened session cookie', async () => {
    mocks.auth.createSessionCookie.mockResolvedValue('session-cookie');

    await setSessionCookie('id-token');

    expect(mocks.cookieStore.set).toHaveBeenCalledWith(
      'session',
      'session-cookie',
      {
        maxAge: 604800,
        httpOnly: true,
        secure: false,
        path: '/',
        sameSite: 'lax',
      },
    );
  });
});

describe('signOutSession', () => {
  it('deletes the session cookie', async () => {
    mocks.cookieJar.set('session', 'session-cookie');

    await signOutSession();

    expect(mocks.cookieStore.delete).toHaveBeenCalledWith('session');
    expect(mocks.cookieJar.has('session')).toBe(false);
  });
});

describe('getCurrentUser', () => {
  it('returns null without a session cookie', async () => {
    await expect(getCurrentUser()).resolves.toBeNull();
    expect(mocks.auth.verifySessionCookie).not.toHaveBeenCalled();
  });

  it('returns the user and heals a missing profile', async () => {
    mocks.cookieJar.set('session', 'session-cookie');
    mocks.auth.verifySessionCookie.mockResolvedValue({
      uid: 'u1',
      email: 'ishan@gmail.com',
      name: 'Ishan',
    });

    await expect(getCurrentUser()).resolves.toEqual({
      name: 'Ishan',
      email: 'ishan@gmail.com',
      id: 'u1',
    });

    expect(mocks.docs.get('users/u1')).toEqual({
      name: 'Ishan',
      email: 'ishan@gmail.com',
    });
  });

  it('returns null when the session cookie is invalid', async () => {
    mocks.cookieJar.set('session', 'stale-cookie');
    mocks.auth.verifySessionCookie.mockRejectedValue(new Error('expired'));

    await expect(getCurrentUser()).resolves.toBeNull();
  });
});

describe('isAuthenticated', () => {
  it('is false without a session', async () => {
    await expect(isAuthenticated()).resolves.toBe(false);
  });

  it('is true with a valid session', async () => {
    mocks.cookieJar.set('session', 'session-cookie');
    mocks.auth.verifySessionCookie.mockResolvedValue({
      uid: 'u1',
      email: 'ishan@gmail.com',
      name: 'Ishan',
    });

    await expect(isAuthenticated()).resolves.toBe(true);
  });
});
