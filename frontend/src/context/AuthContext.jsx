import { useCallback, useEffect, useState } from "react";
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from "../services/api";
import { accountService } from "../services/accountService";
import { authService } from "../services/authService";
import { pushService } from "../services/pushService";
import { AuthContext } from "./contexts";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [activeAccountId, setActiveAccountId] = useState(null);
  const [initializing, setInitializing] = useState(() =>
    Boolean(getStoredToken())
  );

  const [unreachable, setUnreachable] = useState(false);

  const applySession = useCallback((payload) => {
    setUser(payload.user);
    const userAccounts = payload.accounts || [];
    setAccounts(userAccounts);
    setActiveAccountId((prev) => {
      if (prev && userAccounts.some((acc) => acc.id === prev)) return prev;
      return userAccounts[0]?.id ?? null;
    });
  }, []);

  const refreshAccounts = useCallback(async () => {
    const list = await accountService.list();
    setAccounts(list);
    setActiveAccountId((prev) => {
      if (prev && list.some((acc) => acc.id === prev)) return prev;
      return list[0]?.id ?? null;
    });
    return list;
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;

    let active = true;
    authService
      .me()
      .then((data) => {
        if (active) applySession(data);
      })
      .catch((err) => {
        // Offline or server trouble must not sign anyone out. The API client
        // has already cleared the token if the server rejected it.
        if (active) setUnreachable(err.status !== 401);
      })
      .finally(() => {
        if (active) setInitializing(false);
      });

    return () => {
      active = false;
    };
  }, [applySession]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setAccounts([]);
      setActiveAccountId(null);
    };
    window.addEventListener("personal-tracker:unauthorized", handleUnauthorized);
    return () =>
      window.removeEventListener(
        "personal-tracker:unauthorized",
        handleUnauthorized
      );
  }, []);

  const login = async (credentials) => {
    const data = await authService.login(credentials);
    setStoredToken(data.token);
    applySession(data);
    return data;
  };

  const register = async (details) => {
    const data = await authService.register(details);
    setStoredToken(data.token);
    applySession(data);
    return data;
  };

  const loginWithGoogle = async (idToken) => {
    const data = await authService.google(idToken);
    setStoredToken(data.token);
    applySession(data);
    return data;
  };

  const linkGoogle = async (details) => {
    const data = await authService.linkGoogle(details);
    setStoredToken(data.token);
    applySession(data);
    return data;
  };

  const logout = () => {
    pushService.disable().catch(() => {});
    clearStoredToken();
    setUser(null);
    setAccounts([]);
    setActiveAccountId(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        accounts,
        activeAccountId,
        setActiveAccountId,
        refreshAccounts,
        isAuthenticated: Boolean(user),
        initializing,
        unreachable,
        login,
        register,
        loginWithGoogle,
        linkGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
