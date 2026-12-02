import { clsx } from "clsx";
import { CalendarCheck, LogOut } from "lucide-react";
import { Link, NavLink, Outlet, useNavigate } from "react-router";
import { useAuth } from "../auth/useAuth";

const navLink = ({ isActive }: { isActive: boolean }) =>
  clsx(
    "rounded-lg px-3 py-2 text-sm font-medium transition",
    isActive ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100",
  );

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2"
      >
        Saltar al contenido
      </a>
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4">
          <Link to="/" className="flex items-center gap-2 font-semibold text-slate-900">
            <CalendarCheck className="size-6 text-brand-600" aria-hidden />
            Turnero
          </Link>
          <nav aria-label="Principal" className="flex items-center gap-1">
            {user ? (
              <>
                {user.role !== "CUSTOMER" && (
                  <NavLink to="/panel" className={navLink}>
                    Mi negocio
                  </NavLink>
                )}
                <NavLink to="/mis-reservas" className={navLink}>
                  Mis reservas
                </NavLink>
                <span className="hidden px-2 text-sm text-slate-500 sm:inline">{user.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    navigate("/");
                  }}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                  aria-label="Cerrar sesión"
                  title="Cerrar sesión"
                >
                  <LogOut className="size-5" aria-hidden />
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={navLink}>
                  Ingresar
                </NavLink>
                <Link
                  to="/registro"
                  className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700"
                >
                  Crear cuenta
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        Proyecto de portafolio · Frontend en React + TypeScript sobre{" "}
        <a className="underline hover:text-slate-700" href="https://github.com/cuellojuancruz/reservas-api">
          Reservas API
        </a>
      </footer>
    </div>
  );
}
