import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  fetchAuthConfig,
  fetchCurrentUser,
  loginUser,
  loginWithGoogleCredential,
  logoutUser,
  refreshAuthSession,
  registerUser,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authConfig, setAuthConfig] = useState({
    googleOAuthConfigured: false,
    googleClientId: null,
    smtpConfigured: false,
    cloudinaryConfigured: false,
  });
  const [loading, setLoading] = useState(true);

  const hydrateAuth = useCallback(async () => {
    setLoading(true);
    try {
      const cfgRes = await fetchAuthConfig().catch(() => null);
      if (cfgRes?.data) {
        setAuthConfig({
          googleOAuthConfigured: Boolean(cfgRes.data.googleOAuthConfigured),
          googleClientId: cfgRes.data.googleClientId || null,
          smtpConfigured: Boolean(cfgRes.data.smtpConfigured),
          cloudinaryConfigured: Boolean(cfgRes.data.cloudinaryConfigured),
        });
      }

      try {
        const meRes = await fetchCurrentUser();
        setUser(meRes.data?.user || null);
      } catch (err) {
        if (err.status === 401) {
          try {
            const refRes = await refreshAuthSession();
            setUser(refRes.data?.user || null);
          } catch {
            setUser(null);
          }
        } else {
          setUser(null);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrateAuth();
  }, [hydrateAuth]);

  const login = async (credentials) => {
    const res = await loginUser(credentials);
    setUser(res.data?.user || null);
    return res;
  };

  const register = async (formData) => {
    const res = await registerUser(formData);
    setUser(res.data?.user || null);
    return res;
  };

  const googleLogin = async (credential, rememberMe = true) => {
    const res = await loginWithGoogleCredential({ credential, rememberMe });
    setUser(res.data?.user || null);
    return res;
  };

  const logout = async () => {
    try {
      await logoutUser();
    } finally {
      setUser(null);
    }
  };

  const refreshUser = async () => {
    try {
      const meRes = await fetchCurrentUser();
      setUser(meRes.data?.user || null);
      return meRes.data?.user || null;
    } catch {
      return null;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authConfig,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        googleLogin,
        logout,
        refreshUser,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
