import api from './api';
import type { User } from '../types';
import { cartService } from './cart';

const STORAGE_KEY = 'user';

export const authService = {
  async register(formData: FormData): Promise<{ success: boolean; message?: string; error?: string; user?: User }> {
    try {
      const response = await api.post('/user/create-user', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const user = response.data.user;
      if (user) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
      }
      return { success: true, message: response.data.message || 'Registration successful!', user };
    } catch (error: any) {
      return { success: false, error: error.response?.data?.message || 'Registration failed' };
    }
  },

  async activate(activationToken: string): Promise<{ success: boolean; user?: User; error?: string }> {
    try {
      const response = await api.post('/user/activation', { activation_token: activationToken });
      const user = response.data.user;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
      return { success: true, user };
    } catch (error: any) {
      return { success: false, error: error.response?.data?.message || 'Activation failed' };
    }
  },

  async login(email: string, password: string): Promise<{ success: boolean; user?: User; error?: string }> {
    try {
      // Save guest cart before login
      cartService.saveGuestCart();
      
      const response = await api.post('/user/login-user', { email, password });
      const user = response.data.user;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
      
      // Merge guest cart with user cart
      const guestCart = cartService.loadGuestCart();
      const userCart = cartService.loadCartForUser(user.id);
      
      // Merge carts: combine quantities for same products, keep unique items
      const mergedCart = [...userCart];
      guestCart.forEach(guestItem => {
        const existingItem = mergedCart.find(item => item.productId === guestItem.productId);
        if (existingItem) {
          existingItem.quantity += guestItem.quantity;
        } else {
          mergedCart.push(guestItem);
        }
      });
      
      // Set merged cart as active cart (always set, even if empty)
      localStorage.setItem('cart', JSON.stringify(mergedCart));
      window.dispatchEvent(new Event('cartUpdated'));
      
      // Save merged cart for user
      cartService.saveCartForUser(user.id);
      
      // Dispatch event to notify components that auth state changed
      window.dispatchEvent(new Event('authStateChanged'));
      return { success: true, user };
    } catch (error: any) {
      return { success: false, error: error.response?.data?.message || 'Login failed' };
    }
  },

  async logout(): Promise<void> {
    try {
      // Save current cart for user before logout
      const currentUser = this.getCurrentUser();
      if (currentUser) {
        cartService.saveCartForUser(currentUser.id);
      }
      
      await api.get('/user/logout');
    } catch (error) {
      console.error('Logout error:', error);
    }
    
    // Clear active cart (but keep saved user cart for later restore)
    localStorage.removeItem('cart');
    localStorage.removeItem(STORAGE_KEY);
    
    // Dispatch events
    window.dispatchEvent(new Event('cartUpdated'));
    window.dispatchEvent(new Event('authStateChanged'));
  },
 async updateUser(formData: any): Promise<{ success: boolean; user?: User; error?: string }> {
    try {
      const response = await api.put('/user/update-user-info', formData);
      const updatedUser = response.data.user;

      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedUser));
      return { success: true, user: updatedUser };
    } catch (error: any) {
      return { success: false, error: error.response?.data?.message || 'Update failed' };
    }
  },
  async validateSession(): Promise<User | null> {
    try {
      // Store what we expect to validate
      const expectedUser = this.getCurrentUser();
      if (!expectedUser) {
        // No user in localStorage, nothing to validate
        return null;
      }

      // Make API call with user token ONLY (not seller token)
      const response = await api.get('/user/getuser', {
        headers: {
          // Explicitly use user token only - don't let interceptor use seller token
          Authorization: expectedUser.token ? `Bearer ${expectedUser.token}` : undefined,
        },
      });
      
      const user = response.data.user;
      if (user && user.id === expectedUser.id) {
        // Valid user session - update localStorage with fresh data
        localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
        return user;
      }
      
      // Backend returned different user or no user - clear session
      // This means the session is invalid
      if (expectedUser) {
        localStorage.removeItem(STORAGE_KEY);
      }
      return null;
    } catch (error: any) {
      // Only clear localStorage on 401/403 errors (authentication/authorization failures)
      // Don't clear on network errors or other issues
      if (error.response?.status === 401 || error.response?.status === 403) {
        const currentUser = this.getCurrentUser();
        if (currentUser) {
          localStorage.removeItem(STORAGE_KEY);
        }
      }
      // Return null but don't clear on other errors
      return null;
    }
  },

  getCurrentUser(): User | null {
    const userStr = localStorage.getItem(STORAGE_KEY);
    if (!userStr) return null;
    try {
      return JSON.parse(userStr);
    } catch {
      return null;
    }
  },

  isAuthenticated(): boolean {
    return this.getCurrentUser() !== null;
  },
};


