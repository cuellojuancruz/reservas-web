import { createContext, useContext } from "react";
import type { User } from "../api/client";

export interface AuthState {
  user: User | null;
  /** true mientras se valida un token guardado al cargar la página. */
  isLoading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (data: { name: string; email: string; password: string; role: "CUSTOMER" | "OWNER" }) => Promise<User>;
  logout: () => void;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return ctx;
}
