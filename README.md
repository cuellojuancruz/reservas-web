# Turnero · Frontend de reservas

App web para reservar turnos en negocios (barberías, consultorios, talleres), hecha con
**React 19, TypeScript, TanStack Query, React Router y Tailwind CSS**.

Consume [**Reservas API**](https://github.com/cuellojuancruz/reservas-api), mi backend en
Fastify + PostgreSQL: los dos proyectos forman una aplicación completa.

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

**Demo en vivo:** [turnero-juancruz.vercel.app](https://turnero-juancruz.vercel.app) — probá
[reservar un turno](https://turnero-juancruz.vercel.app/n/barberia-centro). La API corre en el
plan gratuito de Render, así que la primera carga puede tardar ~30 s mientras se despierta.

![Página de reserva](docs/reserva-desktop.png)

**Cuentas de demo:** `cliente@demo.com` y `duenio@demo.com`, con contraseña `password123`. En el
login hay botones para completarlas.

---

## Qué hace

**Para clientes**

- Elegir servicio, día y horario, con disponibilidad en tiempo real (se refresca cada 30 s y al volver a la pestaña).
- Reservar, ver las próximas reservas y el historial, y cancelar.
- **Pagar la seña** cuando el servicio la pide: el horario queda retenido unos minutos, se paga
  en el checkout (Mercado Pago, o el simulado de la demo) y al volver la app consulta a la API
  hasta que el pago se acredita. La URL de retorno no se toma como prueba de pago: el estado
  real llega a la API por webhook. Si la retención vence con la pantalla abierta, la reserva
  pasa a "vencida" sola.

**Para dueños de negocio**

- Crear el negocio con su dirección pública (`/n/mi-negocio`).
- **Agenda semanal** tipo calendario: los turnos posicionados por hora y duración, el horario
  de atención resaltado, una línea de "ahora", navegación entre semanas y detalle del turno
  con opción de cancelarlo.
- **Agenda en lista** de los próximos 14 días, la vista por defecto en celulares.
- **Servicios**: alta, precio, duración, seña opcional, mostrar u ocultar.
- Las reservas que esperan la seña se ven distintas en la agenda, y al cancelar se avisa qué
  pasa con la seña según la política (devolución con 24 h o más de anticipación).
- **Horarios**: editor semanal con varias franjas por día, validación y "copiar lunes a días hábiles".

![Agenda semanal del dueño](docs/agenda-semanal.jpg)

<p align="center"><img src="docs/reserva-mobile.png" width="300" alt="Vista mobile" /></p>

### Seña con Mercado Pago

Si el servicio pide seña, el resumen la muestra y el botón pasa a "Reservar y pagar seña":

![Reserva de un servicio con seña](docs/sena-reserva.png)

Al reservar, el horario queda retenido y la app redirige al checkout. En la demo es un
checkout simulado de la API, marcado como modo demo; con credenciales es el de Mercado Pago.

<p align="center"><img src="docs/sena-checkout.png" width="360" alt="Checkout simulado de la seña" /></p>

En "Mis reservas", una reserva sin pagar muestra cuánto falta para que se libere el horario y
un botón para retomar el pago; al acreditarse pasa a "Seña pagada":

![Mis reservas con una seña pagada y otra pendiente](docs/sena-mis-reservas.png)

En la agenda del negocio, las reservas que esperan la seña se ven con borde punteado:

![Agenda con una reserva pagada y otra esperando la seña](docs/sena-agenda.png)

---

## Decisiones técnicas

### Tipos generados desde el contrato de la API

`src/api/schema.d.ts` se genera con `openapi-typescript` a partir del OpenAPI que expone el
backend. El cliente (`openapi-fetch`) queda tipado de punta a punta: rutas, parámetros,
bodies y respuestas. Si la API cambia un campo, `pnpm gen:api` regenera los tipos y el
compilador marca cada lugar del front que hay que ajustar.

### Concurrencia: dos personas, el mismo turno

- Cada intento de reserva envía un header `Idempotency-Key` (UUID). Un doble click o un
  reintento de red devuelve la misma reserva en lugar de crear dos.
- Si otra persona ganó el horario, la API responde `409 SLOT_TAKEN`. El front avisa,
  deselecciona el turno y vuelve a pedir la disponibilidad, que ya llega sin ese horario.

### El estado de la reserva vive en la URL

`/n/barberia-centro?servicio=…&fecha=…&hora=…`: se puede compartir, sobrevive a una recarga,
y si hay que iniciar sesión, **al volver del login la reserva sigue armada**. El parámetro
`?next=` solo acepta rutas internas, para evitar redirecciones abiertas.

### Zonas horarias

Los horarios se muestran siempre en la **zona del negocio**, no en la del navegador: un turno
a las 10:00 en Buenos Aires dice "10:00" aunque lo mire alguien en Madrid. Hay tests que lo
verifican, incluido el caso de un día que cambia según la zona.

### Calendario semanal sin librerías

La grilla está hecha a mano con CSS Grid: cada turno se posiciona en absoluto según su hora
de inicio y su duración, calculadas en la zona horaria del negocio. Las conversiones de
"lunes a las 00:00 en Buenos Aires" a UTC (`lib/calendar.ts`) usan `Intl` y están testeadas
con un día de cambio de horario. El detalle usa `<dialog>` nativo, que resuelve el foco y
el cierre con Escape sin código extra.

### Server state con TanStack Query

- Claves de caché centralizadas (`api/queries.ts`) e invalidación tras cada mutación.
- **Updates optimistas** al cancelar una reserva o mostrar u ocultar un servicio, con rollback si falla.
- No se reintentan los errores 4xx; solo los de red y los 5xx.

### Rendimiento

Code splitting por ruta: el panel del dueño y los formularios (zod + react-hook-form) se
descargan solo cuando se usan. La home y la página de reserva cargan lo mínimo.

### Accesibilidad

Navegación completa con teclado, foco visible, roles ARIA en los selectores (`radiogroup`,
`tablist`, `switch`), mensajes de error anunciados con `role="alert"` y link para saltar al
contenido.

---

## Tests

```bash
pnpm test
```

- **Componentes** con Testing Library + **MSW**, que mockea la API a nivel de red: el flujo de
  reserva completo, la redirección al login conservando la selección, el header de
  idempotencia y el manejo del 409.
- **Lógica pura**: zonas horarias, cálculo de días, validación de franjas horarias.

## Correr en local

Requiere la [API](https://github.com/cuellojuancruz/reservas-api) corriendo en `localhost:3000`.

```bash
pnpm install
cp .env.example .env.local
pnpm dev                 # http://localhost:5173
```

| Script         | Qué hace                                                  |
| -------------- | --------------------------------------------------------- |
| `pnpm dev`     | Servidor de desarrollo                                    |
| `pnpm build`   | Typecheck + build de producción                           |
| `pnpm test`    | Tests                                                     |
| `pnpm lint`    | oxlint                                                    |
| `pnpm gen:api` | Regenera los tipos desde la API local (`../reservas-api`) |

## Estructura

```
src/
  api/          cliente tipado, tipos generados, hooks de TanStack Query
  auth/         sesión (token + usuario), rutas protegidas
  components/   UI base (Button, Field, Card…), layout
  lib/          fechas y zonas horarias, editor de horarios (lógica pura)
  pages/        home, reserva, login/registro, mis reservas, panel del dueño
  test/         setup de Vitest, servidor MSW, helper de render
```

## Sobre el desarrollo

Lo desarrollé con asistencia de IA (Claude Code). Las decisiones de producto y de
arquitectura son mías: el estado en la URL, la idempotencia, el manejo de zonas horarias y
el flujo de pago. Cada cambio lo revisé, lo probé y lo mantengo yo.
