import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, isCrossOriginApi, setAuthToken } from '../lib/api.ts';
import { User } from '../types.ts';

interface AuthContextValue {
  user: User | null;
  authLoading: boolean;
  hasAdmin: boolean;
  requiresBootstrapPasscode: boolean;
  bootstrapEnabled: boolean;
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
  const [authLoading, setAuthLoading] = useState(true);
  const [hasAdmin, setHasAdmin] = useState(true);
  const [requiresBootstrapPasscode, setRequiresBootstrapPasscode] = useState(false);
  const [bootstrapEnabled, setBootstrapEnabled] = useState(false);
  const [loadingAdminStatus, setLoadingAdminStatus] = useState(true);

  const refreshAdminStatus = useCallback(async () => {
    try {
      const res = await apiRequest<{
        hasAdmin: boolean;
        requiresBootstrapPasscode: boolean;
        bootstrapEnabled: boolean;
      }>('/api/auth/admin-status');
      setHasAdmin(res.hasAdmin);
      setRequiresBootstrapPasscode(res.requiresBootstrapPasscode);
      setBootstrapEnabled(Boolean(res.bootstrapEnabled));
    } catch {
      // ignore transient error
    } finally {
      setLoadingAdminStatus(false);
    }
  }, []);

  const restoreSession = useCallback(async () => {
    try {
      const res = await apiRequest<{ user: User | null }>('/api/auth/session');
      setUser(res.user);
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.all([refreshAdminStatus(), restoreSession()]);
  }, [refreshAdminStatus, restoreSession]);

  const login = useCallback(async (identifier: string, password: string): Promise<User> => {
    const res = await apiRequest<{ token?: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setAuthToken(isCrossOriginApi() ? res.token || null : null);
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
      const res = await apiRequest<{ token?: string; user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(isCrossOriginApi() ? res.token || null : null);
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
      const res = await apiRequest<{ token?: string; user: User }>('/api/auth/claim-admin', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(isCrossOriginApi() ? res.token || null : null);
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
      // ignore logout error if session already expired
    }
    setAuthToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiRequest<{ user: User | null }>('/api/auth/session');
      setUser(res.user);
    } catch {
      // keep existing state on transient error
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        hasAdmin,
        requiresBootstrapPasscode,
        bootstrapEnabled,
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
