/**
 * Authentication Context
 * Manages authentication state and provides auth methods
 */

import { API_BASE_URL as API_URL } from "../config.js";
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";

interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  avatar?: string;
  isEmailVerified: boolean;
  createdAt?: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshToken: () => Promise<void>;
  getCurrentUser: () => Promise<User>;
  setUser: (user: User) => void;
  setAccessToken: (token: string | null) => void;
  forgotPassword: (email: string) => Promise<void>;
  resetPassword: (token: string, password: string) => Promise<void>;
  verifyEmail: (token: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  resendVerificationEmail: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const ACCESS_TOKEN_KEY = "accessToken";
class SessionExpiredError extends Error {}

function refreshDelay(token: string): number {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const expiry = JSON.parse(atob(payload)).exp;
    if (typeof expiry === "number") {
      const lifetime = expiry * 1000 - Date.now();
      return Math.max(1000, lifetime - Math.min(60_000, Math.max(0, lifetime / 10)));
    }
  } catch {
    // Let the authentication endpoint validate malformed tokens.
  }
  return 1000;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [accessToken, setAccessToken] = useState<string | null>(
    localStorage.getItem(ACCESS_TOKEN_KEY)
  );

  // Account changes in another tab must update the displayed identity before
  // this tab makes requests with the new shared access token.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== ACCESS_TOKEN_KEY && event.key !== null) return;
      const next = localStorage.getItem(ACCESS_TOKEN_KEY);
      setUser(null);
      setIsLoading(!!next);
      setAccessToken(next);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const isAuthenticated = !!user;

  // Fetch current user
  const getCurrentUser = useCallback(async (): Promise<User> => {
    const token = localStorage.getItem(ACCESS_TOKEN_KEY);
    if (!token) {
      throw new Error("No access token");
    }

    const response = await fetch(`${API_URL}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      if (response.status === 401) throw new SessionExpiredError("Session expired");
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error?.message || "Failed to fetch user");
    }

    const data = await response.json();
    return data.data;
  }, []);

  const refreshInProgress = useRef<Promise<void> | null>(null);

  const refreshToken = useCallback((): Promise<void> => {
    if (refreshInProgress.current) return refreshInProgress.current;

    const currentToken = localStorage.getItem(ACCESS_TOKEN_KEY);
    const operation = async () => {
      const response = await fetch(`${API_URL}/api/auth/refresh`, {
        method: "POST",
        credentials: "include",
      });
      // Another sign-in or sign-out may have happened during the request.
      if (localStorage.getItem(ACCESS_TOKEN_KEY) !== currentToken) return;
      if (!response.ok) {
        if (response.status === 401) {
          localStorage.removeItem(ACCESS_TOKEN_KEY);
          setAccessToken(null);
          setUser(null);
        }
        throw new Error("Could not refresh session");
      }
      const data = await response.json();
      if (localStorage.getItem(ACCESS_TOKEN_KEY) !== currentToken) return;
      const newToken = data.data.accessToken;
      localStorage.setItem(ACCESS_TOKEN_KEY, newToken);
      setAccessToken(newToken);
    };

    refreshInProgress.current = operation().finally(() => {
      refreshInProgress.current = null;
    });
    return refreshInProgress.current;
  }, []);

  useEffect(() => {
    let active = true;
    const initAuth = async () => {
      try {
        if (!accessToken) return;
        try {
          const currentUser = await getCurrentUser();
          if (active && localStorage.getItem(ACCESS_TOKEN_KEY) === accessToken) setUser(currentUser);
        } catch (error) {
          if (active && error instanceof SessionExpiredError) await refreshToken();
        }
      } catch (error) {
        console.error("Could not restore session", error);
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void initAuth();
    return () => { active = false; };
  }, [accessToken, getCurrentUser, refreshToken]);

  useEffect(() => {
    if (!accessToken) return;

    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const renew = async () => {
      try {
        await refreshToken();
      } catch {
        if (active && localStorage.getItem(ACCESS_TOKEN_KEY) === accessToken) {
          timer = setTimeout(renew, 30_000);
        }
      }
    };
    timer = setTimeout(renew, refreshDelay(accessToken));
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [accessToken, refreshToken]);

  // Login
  const login = useCallback(async (email: string, password: string) => {
    const response = await fetch(`${API_URL}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error?.message || "Login failed");
    }

    const data = await response.json();
    const newAccessToken = data.data.accessToken;
    
    localStorage.setItem(ACCESS_TOKEN_KEY, newAccessToken);
    setAccessToken(newAccessToken);
    setUser(data.data.user);
  }, []);

  // Register
  const register = useCallback(async (email: string, password: string, name: string) => {
    const response = await fetch(`${API_URL}/api/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ email, password, name }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error?.message || "Registration failed");
    }

    const data = await response.json();
    const newAccessToken = data.data.accessToken;
    
    localStorage.setItem(ACCESS_TOKEN_KEY, newAccessToken);
    setAccessToken(newAccessToken);
    setUser(data.data.user);
  }, []);

  // Logout
  const logout = useCallback(async () => {
    try {
      await fetch(`${API_URL}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  // Forgot password
  const forgotPassword = useCallback(async (email: string) => {
    const response = await fetch(`${API_URL}/api/auth/forgot-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error?.message || "Failed to send reset email");
    }
  }, []);

  // Reset password
  const resetPassword = useCallback(async (token: string, password: string) => {
    const response = await fetch(`${API_URL}/api/auth/reset-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ token, password }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error?.message || "Failed to reset password");
    }
  }, []);

  // Verify email
  const verifyEmail = useCallback(async (token: string) => {
    const response = await fetch(`${API_URL}/api/auth/verify-email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ token }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error?.message || "Failed to verify email");
    }

    // Refresh user data after verification
    if (user) {
      const updatedUser = await getCurrentUser();
      setUser(updatedUser);
    }
  }, [user, getCurrentUser]);

  // Change password
  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const token = localStorage.getItem(ACCESS_TOKEN_KEY);
    if (!token) {
      throw new Error("Not authenticated");
    }

    const response = await fetch(`${API_URL}/api/auth/change-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ currentPassword, newPassword }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error?.message || "Failed to change password");
    }

    // Logout after password change (security best practice)
    await logout();
  }, [logout]);

  // Resend verification email
  const resendVerificationEmail = useCallback(async (email: string) => {
    const response = await fetch(`${API_URL}/api/auth/resend-verification`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error?.message || "Failed to resend verification email");
    }
  }, []);

  const value: AuthContextType = {
    user,
    isLoading,
    isAuthenticated,
    login,
    register,
    logout,
    refreshToken,
    getCurrentUser,
    setUser,
    setAccessToken,
    forgotPassword,
    resetPassword,
    verifyEmail,
    changePassword,
    resendVerificationEmail,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
