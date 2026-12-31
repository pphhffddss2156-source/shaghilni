import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setAuthToken } from '../lib/api.ts';
import { User } from '../types.ts';

interface AuthContextValue {
  user: User | null;
  hasAdmin: boolean;
  requiresBootstrapPasscode: boolean;
  loadingAdminStatus: boolean;
  login: (identifier: string, password: string) => Promise<User>;
  register: (payload: {
    role: 'seeker' | 'employer';
    fullName: string;
    companyName?: string;
    phone: string;
    email?: string;
    password: string;
    city: string;
    district: string;
    profession?: string;
    experienceYears?: number;
  }) => Promise<User>;
  claimAdmin: (payload: {
    fullName: string;
    phone: string;
    email?: string;
    password: string;
    bootstrapPasscode?: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUserDirect: (user: User) => void;
  refreshAdminStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [hasAdmin, setHasAdmin] = useState(true);
  const [requiresBootstrapPasscode, setRequiresBootstrapPasscode] = useState(false);
  const [loadingAdminStatus, setLoadingAdminStatus] = useState(true);

  const refreshAdminStatus = useCallback(async () => {
    try {
      const res = await apiRequest<{
        hasAdmin: boolean;
        requiresBootstrapPasscode: boolean;
      }>('/api/auth/admin-status');
      setHasAdmin(res.hasAdmin);
      setRequiresBootstrapPasscode(res.requiresBootstrapPasscode);
    } catch {
      // ignore transient error
    } finally {
      setLoadingAdminStatus(false);
    }
  }, []);

  useEffect(() => {
    void refreshAdminStatus();
  }, [refreshAdminStatus]);

  const login = useCallback(async (identifier: string, password: string): Promise<User> => {
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setAuthToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(
    async (payload: {
      role: 'seeker' | 'employer';
      fullName: string;
      companyName?: string;
      phone: string;
      email?: string;
      password: string;
      city: string;
      district: string;
      profession?: string;
      experienceYears?: number;
    }): Promise<User> => {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(res.token);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const claimAdmin = useCallback(
    async (payload: {
      fullName: string;
      phone: string;
      email?: string;
      password: string;
      bootstrapPasscode?: string;
    }): Promise<User> => {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/claim-admin', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(res.token);
      setUser(res.user);
      setHasAdmin(true);
      return res.user;
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore logout error if token expired
    }
    setAuthToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiRequest<{ user: User }>('/api/auth/me');
      setUser(res.user);
    } catch {
      // keep existing state or clear on 401
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        hasAdmin,
        requiresBootstrapPasscode,
        loadingAdminStatus,
        login,
        register,
        claimAdmin,
        logout,
        refreshUser,
        setUserDirect: setUser,
        refreshAdminStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
