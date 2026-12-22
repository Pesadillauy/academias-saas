# Definiciones cerradas de PulsoLook

Decididas por el dueño del proyecto. No volver a proponer alternativas descartadas. Marca: `docs/05-marca.md`.

- **Producto:** red social y SaaS multi-academia, primero en web móvil, para barbería, peluquería, colorimetría, uñas y estética.
- **Stack:** Next.js App Router y Tailwind; Supabase (Auth, RLS, migraciones); Railway y Cloudflare; video y vivos en proveedores externos; Mercado Pago y Stripe con webhooks idempotentes. Funciones por academia y plan.
- **Roles:** `student`, `instructor`, `academy_admin`, `platform_admin`.
- **Founder Pass:** 3 meses sin costo fijo para quienes se sumen al inicio.

| Plan | Comisión sobre venta neta | Retiro |
|---|---|---|
| Founder / Starter | 15 a 20 % | mensual |
| Academia Pro | 8 a 12 % | quincenal |
| Partner / Multi-Sede | 5 a 8 % o pactada | semanal |

**Dinero:** el libro solo agrega asientos. El neto queda retenido de 7 a 14 días y después pasa a disponible. El retiro pide un mínimo (ej. USD 50), cuenta verificada e identificación fiscal. El admin liquida con comprobante. Un reembolso de algo ya liquidado queda como saldo negativo.

**Orden de lo que se ve (2026-12-22):** cada persona ve primero los rubros que eligió y los que más usa, con cerca de un 20 % de otros.

**Publicidad (2026-12-22, reemplaza "quien paga más aparece más arriba"):** se presenta como promocionarse para llegar a más gente. Pagar da más apariciones, no un puesto. Después el algoritmo reubica cada anuncio según a quién le interesa y cómo responde la gente. Siempre con la etiqueta "Promocionado". No escribir en la página que gana quien paga más.

**Comisión según quién trae al alumno (2026-12-22, pedido por Agustín):** 10 % si llegó por el enlace del docente, con descuento real para el alumno; 50 % si lo trajo publicidad que paga PulsoLook. El detalle lo fijó Claude: si no vino por ninguno de los dos, vale la del plan (20, 10 u 8 %); el enlace nunca sube la comisión del plan; cuenta el primero que lo trajo; un toque en publicidad vale 30 días y no cuenta si ya era alumno de esa academia; el alumno que trajo el docente queda suyo. El descuento lo elige la academia (0 a 50 %, arranca en 5 %) y sale de su parte. No mostrar un precio anterior inventado: sería publicidad engañosa (Ley 17.250).

**Tienda (2026-12-22):** a los vendedores se les cobra comisión por venta, no cuota fija: si la compra se cierra afuera no hay forma de saber quién compró. Primero vidriera, con la compra cerrada por el vendedor y sin costo; la comisión empieza con la compra directa. Cada marca se aprueba a mano. Comisión: 10 %, confirmada por Agustín. El detalle lo fijó Claude: se cobra con IVA incluido, sobre los productos y no sobre el envío; cada vendedor cobra en su cuenta de Mercado Pago y PulsoLook recibe solo su comisión (`docs/12-tienda-cobros.md`). Abrir el pago adentro al público lo decide Agustín.

**Garantía (2026-12-22, confirmada por Agustín):** 7 días en cursos online de pago único, para quien vio poco. Claude fijó el detalle: hasta el 20 % de los módulos, una vez por curso.

**Mentoría uno a uno (2026-12-22):** paga la misma comisión que los cursos, según el plan del docente.

## Cómo quedó implementado
- `payout_accounts`, `ledger_entries` y `payout_requests` son `cuentas_cobro`, `movimientos_saldo` con `transacciones`, y `liquidaciones`. El libro y las liquidaciones ya existían.
- Valores elegidos dentro de esos rangos, a confirmar: comisión 20, 10 y 8 %; retiro cada 30, 15 y 7 días; retención de 14 días; mínimo de USD 50 o equivalente. Son datos en `planes` y `minimos_retiro`.
