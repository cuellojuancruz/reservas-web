/**
 * Navegación fuera de la app (por ejemplo, al checkout de Mercado Pago). Está en un objeto
 * para poder reemplazarla en los tests: jsdom no implementa location.assign.
 */
export const browser = {
  redirect(url: string) {
    window.location.assign(url);
  },
};
