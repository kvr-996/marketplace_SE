import { useEffect, useState } from 'react';
import { authService } from '../lib/auth';
import { shopService } from '../lib/shop';

/**
 * Hook to sync authentication state across tabs
 * IMPORTANT: Only validates on initial mount - never on navigation or focus
 * Logouts ONLY happen when explicitly clicking logout button
 */
export function useAuthSync() {
  const [isValidating, setIsValidating] = useState(true);
  const [hasValidated, setHasValidated] = useState(false);

  useEffect(() => {
    let isValidatingSession = true;

    // Only validate once on initial mount - never again
    const validateSessionOnMount = async () => {
      if (hasValidated) return; // Already validated, don't do it again
      
      // Only validate the session type that exists in THIS tab
      const userExists = localStorage.getItem('user');
      const sellerExists = localStorage.getItem('seller');

      // Only validate if we have a session for this tab
      if (userExists && !sellerExists) {
        // This tab has a user session - only validate user
        try {
          const validatedUser = await authService.validateSession();
          if (!validatedUser && isValidatingSession) {
            // Validation failed - session invalid, but don't do anything else
            console.log('User session invalid on mount');
          }
        } catch (error) {
          console.error('Error validating user session:', error);
        }
      } else if (sellerExists && !userExists) {
        // This tab has a seller session - only validate seller
        try {
          const validatedSeller = await shopService.validateSession();
          if (!validatedSeller && isValidatingSession) {
            // Validation failed - session invalid, but don't do anything else
            console.log('Seller session invalid on mount');
          }
        } catch (error) {
          console.error('Error validating seller session:', error);
        }
      }

      if (isValidatingSession) {
        setIsValidating(false);
        setHasValidated(true);
      }
    };

    // Validate ONLY on mount (once per app load)
    validateSessionOnMount();

    // Listen for storage changes from other tabs - ONLY for logout events
    // Don't validate on storage changes - just accept them (trust other tabs)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'user' || e.key === 'seller') {
        if (e.newValue === null) {
          // localStorage was cleared in another tab - this is a logout
          // Just log it, don't validate or do anything
          console.log(`${e.key} logged out in another tab`);
        } else {
          // Something was set - this might be a login in another tab
          // Don't validate, just let it be (we trust the other tab's localStorage)
          console.log(`${e.key} updated in another tab`);
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);

    return () => {
      isValidatingSession = false;
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [hasValidated]); // Only depend on hasValidated to prevent re-validation

  return { isValidating };
}

