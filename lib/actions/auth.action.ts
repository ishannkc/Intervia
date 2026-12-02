'use server';

import { db, auth } from '@/firebase/admin';
import { cookies } from 'next/headers';

const ONE_WEEK = 60 * 60 * 24 * 7;

const buildProfile = (data: { email?: string; name?: string }) => ({
  name: data.name?.trim() || data.email?.split('@')[0] || 'User',
  email: data.email ?? '',
});

/**
 * A valid Firebase session is not enough on its own: the rest of the app
 * expects a matching document in the `users` collection. Accounts created
 * outside the sign-up flow (or whose profile write failed) have no document,
 * which made them look signed out even with a valid session cookie.
 */
async function ensureUserProfile(
  uid: string,
  fallback: { email?: string; name?: string },
) {
  const userRef = db.collection('users').doc(uid);
  const snapshot = await userRef.get();

  if (!snapshot.exists) {
    await userRef.set(buildProfile(fallback));
    return userRef.get();
  }

  return snapshot;
}

export async function signUp(params: SignUpParams) {
  const { uid, name, email } = params;

  try {
    const userRecord = await db.collection('users').doc(uid).get();

    if (userRecord.exists) {
      return {
        success: false,
        message: 'Email already in Use',
      };
    }

    await db.collection('users').doc(uid).set({
      name,
      email,
    });

    return {
      success: true,
      message: 'Account created successfully!',
    };
  } catch (e) {
    if (
      typeof e === 'object' &&
      e !== null &&
      'code' in e &&
      e.code === 'auth/email-already-exists'
    ) {
      return {
        success: false,
        message: 'Email already in Use',
      };
    }
    return {
      success: false,
      message: 'Account creation Failed',
    };
  }
}

export async function signIn(params: SignInParams) {
  const { email, idToken } = params;

  try {
    const userRecord = await auth.getUserByEmail(email);

    // Create the Firestore profile if it is missing so the session is usable.
    await ensureUserProfile(userRecord.uid, {
      email: userRecord.email ?? email,
      name: userRecord.displayName ?? undefined,
    });

    await setSessionCookie(idToken);

    return {
      success: true,
    };
  } catch {
    return {
      success: false,
      message: 'Invalid email or password',
    };
  }
}

export async function setSessionCookie(idToken: string) {
  const cookieStore = await cookies();

  const sessionCookie = await auth.createSessionCookie(idToken, {
    expiresIn: ONE_WEEK * 1000,
  });

  cookieStore.set('session', sessionCookie, {
    maxAge: ONE_WEEK,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    sameSite: 'lax',
  });
}

export async function signOutSession() {
  const cookieStore = await cookies();

  cookieStore.delete('session');
}

export async function getCurrentUser(): Promise<User | null> {
  const cookieStore = await cookies();

  const sessionCookie = cookieStore.get('session')?.value;

  if (!sessionCookie) return null;

  try {
    const decodedClaims = await auth.verifySessionCookie(sessionCookie, true);

    // Heal accounts that predate the profile document (or whose write failed).
    const userRecord = await ensureUserProfile(decodedClaims.uid, {
      email: decodedClaims.email,
      name: decodedClaims.name as string | undefined,
    });

    return {
      ...userRecord.data(),
      id: userRecord.id,
    } as User;
  } catch {
    return null;
  }
}

export async function isAuthenticated() {
  const user = await getCurrentUser();

  return !!user;
}
