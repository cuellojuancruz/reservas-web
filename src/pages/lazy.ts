import { lazy } from "react";

// Code splitting por ruta: la home y la página de reserva cargan rápido, y el resto
// (formularios con zod + react-hook-form, panel del dueño) se descarga solo si se usa.
export const LoginPage = lazy(() => import("./AuthPages").then((m) => ({ default: m.LoginPage })));
export const RegisterPage = lazy(() => import("./AuthPages").then((m) => ({ default: m.RegisterPage })));
export const MyBookingsPage = lazy(() => import("./MyBookingsPage").then((m) => ({ default: m.MyBookingsPage })));
export const DashboardPage = lazy(() => import("./dashboard/DashboardPage"));
