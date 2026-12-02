import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <div className="py-20 text-center">
      <p className="text-5xl font-bold text-slate-300">404</p>
      <p className="mt-2 text-slate-600">Esta página no existe.</p>
      <Link to="/" className="mt-4 inline-block text-brand-600 hover:underline">
        Volver al inicio
      </Link>
    </div>
  );
}
