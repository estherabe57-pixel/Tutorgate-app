import React, { createContext, useState, useContext, useEffect } from 'react';
import { base44 } from '@/api/base44Client';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [authError, setAuthError] = useState(null);

  const checkUserAuth = async () => {
    try {
      setUser(await base44.auth.me());
      setAuthError(null);
    } catch (error) {
      setUser(null);
      if (error.status !== 401) setAuthError({ type: 'unknown', message: error.message });
    } finally {
      setIsLoadingAuth(false);
    }
  };
  useEffect(() => { checkUserAuth(); }, []);

  const logout = (redirect = true) => {
    setUser(null);
    base44.auth.logout(redirect ? '/login' : undefined);
  };

  return (
    <AuthContext.Provider value={{
      user, isAuthenticated: !!user, isLoadingAuth, isLoadingPublicSettings: false,
      authError, appPublicSettings: null, authChecked: !isLoadingAuth, logout,
      navigateToLogin: () => base44.auth.redirectToLogin(window.location.href),
      checkUserAuth, checkAppState: checkUserAuth,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
