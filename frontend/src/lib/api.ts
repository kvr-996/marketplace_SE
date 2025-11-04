import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:3000/api", // ✅ matches your backend
  withCredentials: true,
});

// Attach token for authorized routes - support user, seller, and admin tokens
api.interceptors.request.use((config) => {
  // Public endpoints that don't require authentication
  const publicEndpoints = [
    '/shop/all-shops',
    '/shop/get-shop-info',
    '/product/get-all-products',
    '/product/get-product',
  ];
  
  const isPublicEndpoint = publicEndpoints.some(endpoint => config.url?.includes(endpoint));
  
  // Don't attach auth headers for public endpoints
  if (isPublicEndpoint) {
    // Explicitly remove Authorization header if it exists
    delete config.headers.Authorization;
    return config;
  }
  
  // If Authorization header is already explicitly set, don't override it
  // This allows validateSession to set the correct token type
  if (config.headers.Authorization !== undefined) {
    return config;
  }
  
  // Check for admin token first (admin endpoints)
  if (config.url?.includes('/admin/')) {
    const adminToken = localStorage.getItem("adminToken");
    if (adminToken) {
      config.headers.Authorization = `Bearer ${adminToken}`;
      return config;
    }
  }
  
  // Check for seller token
  const seller = JSON.parse(localStorage.getItem("seller") || "{}");
  if (seller?.token) {
    config.headers.Authorization = `Bearer ${seller.token}`;
  } else {
    // If no seller token, check for user token
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    if (user?.token) {
      config.headers.Authorization = `Bearer ${user.token}`;
    }
  }
  return config;
});

// Response interceptor - don't auto-logout on public endpoint failures
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Don't auto-clear localStorage for public endpoints or cross-session errors
    // Only actual authentication endpoints should trigger logout
    const url = error.config?.url || '';
    const isPublicEndpoint = url.includes('/all-shops') || 
                             url.includes('/get-shop-info') ||
                             url.includes('/get-all-products') ||
                             url.includes('/get-product');
    
    // For public endpoints, don't do anything - let the error propagate
    // For auth endpoints, the validateSession functions handle clearing
    if (isPublicEndpoint && (error.response?.status === 401 || error.response?.status === 403)) {
      // This is likely a cross-session issue (e.g., seller viewing shop with user token)
      // Don't auto-logout, just let it fail gracefully
      console.warn('Auth error on public endpoint (likely cross-session):', url);
    }
    
    return Promise.reject(error);
  }
);

export default api;
