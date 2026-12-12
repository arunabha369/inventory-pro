import { useEffect, useState } from 'react';
import { authService } from '../services/authService';
import type { UserSession } from '../types';

/**
 * The signed-in user. isLoading stays true until the stored session has been read,
 * including refreshing an expired one, so pages never redirect before that is known.
 */
export const useSession = (): { session: UserSession | null; isLoading: boolean } => {
  const [session, setSession] = useState<UserSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    authService.getSession().then(current => {
      if (!active) return;
      setSession(current);
      setIsLoading(false);
    });

    const unsubscribe = authService.onAuthStateChange(next => {
      if (!active) return;
      setSession(next);
      setIsLoading(false);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return { session, isLoading };
};
