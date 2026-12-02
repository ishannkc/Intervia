'use client';

import { usePathname } from 'next/navigation';
import { signOut } from 'firebase/auth';
import { auth } from '@/firebase/client';
import { signOutSession } from '@/lib/actions/auth.action';
import { Button } from './ui/button';
import { useEffect, useState } from 'react';

export default function AuthButton() {
  const pathname = usePathname();
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      setIsAuthenticated(!!user);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleSignOut = async () => {
    // Clear the server-side session cookie as well, otherwise the server
    // still treats the user as signed in after a reload.
    try {
      await signOutSession();
    } catch (error) {
      console.error('Error clearing session:', error);
    }

    try {
      await signOut(auth);
    } catch (error) {
      console.error('Error signing out:', error);
    }

    // Full navigation so the server sees the cleared session cookie.
    window.location.assign('/sign-in');
  };


  if (isLoading) return null;

  // Only show log out button on the homepage when authenticated
  return isAuthenticated && pathname === '/' ? (
    <Button
      variant="outline"
      className="bg-black text-white hover:bg-gray-900 hover:text-white"
      onClick={handleSignOut}
    >
      Log Out
    </Button>
  ) : null;
}
