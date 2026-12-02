import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { apiRequest, getAuthToken, setAuthToken } from "../api/client";
import type { AuthStatus, AuthTokenResponse, UserRole } from "../api/types";

interface AuthContextValue {
  status: AuthStatus | null;
  isLoading: boolean;
  token: string | null;
  role: UserRole;
  isMaster: boolean;
  isReadOnly: boolean;
  login: (username: string, password: string) => Promise<void>;
  setup: (payload: {
    username: string;
    password: string;
    display_name: string;
    load_demo_data: boolean;
  }) => Promise<void>;
  logout: () => void;
  refreshStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [token, setTokenState] = useState<string | null>(() => getAuthToken());

  const refreshStatus = useCallback(async () => {
    try {
      const res = await apiRequest<AuthStatus>("/api/auth/status");
      setStatus(res);
    } catch {
      setStatus({
        auth_enabled: false,
        initialized: true,
        authenticated: true,
        user: null,
        public_base_url: "",
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStatus();
    const onUnauthorized = () => {
      setTokenState(null);
      setAuthToken(null);
      queryClient.clear();
      refreshStatus();
    };
    window.addEventListener("brewforge:unauthorized", onUnauthorized);
    return () => window.removeEventListener("brewforge:unauthorized", onUnauthorized);
  }, [queryClient, refreshStatus]);

  const login = async (username: string, password: string) => {
    const res = await apiRequest<AuthTokenResponse>("/api/auth/login", {
      method: "POST",
      skipAuth: true,
      body: JSON.stringify({ username, password }),
    });
    setAuthToken(res.access_token);
    setTokenState(res.access_token);
    queryClient.clear();
    await refreshStatus();
  };

  const setup = async (payload: {
    username: string;
    password: string;
    display_name: string;
    load_demo_data: boolean;
  }) => {
    const res = await apiRequest<AuthTokenResponse>("/api/auth/setup", {
      method: "POST",
      skipAuth: true,
      body: JSON.stringify(payload),
    });
    setAuthToken(res.access_token);
    setTokenState(res.access_token);
    queryClient.clear();
    await refreshStatus();
  };

  const logout = () => {
    setAuthToken(null);
    setTokenState(null);
    queryClient.clear();
    refreshStatus();
  };

  const role: UserRole =
    !status?.auth_enabled ||
    status.user?.role === "braumeister" ||
    Boolean(status.user?.is_admin)
      ? "braumeister"
      : "braugeselle";
  const isMaster = role === "braumeister";
  const isReadOnly = Boolean(status?.auth_enabled && status?.authenticated && !isMaster);

  return (
    <AuthContext.Provider
      value={{ status, isLoading, token, role, isMaster, isReadOnly, login, setup, logout, refreshStatus }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
