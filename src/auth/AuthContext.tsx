import { useCallback, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, tokenStore, unwrap } from "../api/client";
import { keys } from "../api/queries";
import { AuthContext, type AuthState } from "./useAuth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const token = useSyncExternalStore(tokenStore.subscribe, tokenStore.get);

  const me = useQuery({
    queryKey: [...keys.me, token],
    queryFn: () => unwrap(api.GET("/auth/me")),
    enabled: Boolean(token),
    staleTime: Infinity,
    retry: false,
  });

  const fetchMe = useCallback(async () => {
    const user = await unwrap(api.GET("/auth/me"));
    qc.setQueryData([...keys.me, tokenStore.get()], user);
    return user;
  }, [qc]);

  const login = useCallback(
    async (email: string, password: string) => {
      const { token } = await unwrap(api.POST("/auth/login", { body: { email, password } }));
      tokenStore.set(token);
      return fetchMe();
    },
    [fetchMe],
  );

  const register = useCallback<AuthState["register"]>(
    async (data) => {
      const { token, user } = await unwrap(api.POST("/auth/register", { body: data }));
      tokenStore.set(token);
      qc.setQueryData([...keys.me, token], user);
      return user;
    },
    [qc],
  );

  const logout = useCallback(() => {
    tokenStore.set(null);
    // Nada de datos del usuario anterior en caché.
    qc.removeQueries({ queryKey: keys.myBookings });
    qc.removeQueries({ queryKey: keys.myBusinesses });
    qc.removeQueries({ queryKey: ["agenda"] });
  }, [qc]);

  const value = useMemo<AuthState>(
    () => ({
      user: token ? (me.data ?? null) : null,
      isLoading: Boolean(token) && me.isPending,
      login,
      register,
      logout,
    }),
    [token, me.data, me.isPending, login, register, logout],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
