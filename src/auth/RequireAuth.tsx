import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { Spinner } from "../components/ui";
import { useAuth } from "./useAuth";

/** Protege una ruta: sin sesión manda al login y después vuelve a donde estaba. */
export function RequireAuth({ children, role }: { children: ReactNode; role?: "OWNER" }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <Spinner />;
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  if (role === "OWNER" && user.role === "CUSTOMER") return <Navigate to="/" replace />;
  return children;
}
