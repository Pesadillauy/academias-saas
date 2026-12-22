# 02 · Supuestos críticos (validar antes de codificar rutas)

Cada supuesto ya está reflejado en el esquema. Cambiarlo después es posible pero cuesta una migración.

| # | Supuesto adoptado | Alternativa | Impacto si cambia |
|---|---|---|---|
| 1 | **Liquidación manual.** La plataforma cobra el 100 % en su cuenta (MP / Stripe) y paga a los creadores por transferencia desde el panel de admin. | Split automático: MP Marketplace (OAuth por vendedor) o Stripe Connect. | Alto: cambia el checkout y el alta de creadores. Recomendado para fase 3. |
| 2 | **La suscripción de alumno es 100 % ingreso de plataforma.** Los creadores ganan solo por ventas de cursos sueltos. | Pool de regalías (estilo Skillshare) repartido por minutos vistos. | Medio: requiere tabla de minutos y cálculo mensual. |
| 3 | **La comisión del proveedor de pago la absorbe el creador.** neto = bruto − comisión proveedor − comisión plataforma, y la de plataforma se calcula sobre bruto − comisión proveedor (venta neta). | La absorbe la plataforma. | Bajo: una línea en `dominio/comisiones`. |
| 4 | **Comisión fija según el plan del creador al momento del cobro** (snapshot en `transacciones.comision_bps_aplicada`): Inicial 20 %, Pro 10 %, Estudio 8 %. | Escalonada por volumen. | Bajo. |
| 5 | **Retención de 14 días** antes de que una venta quede disponible para liquidar. | 7 o 30 días. | Ninguno (es un default). |
| 6 | **Precios por moneda local** (`planes_precios` por proveedor+moneda; curso con una moneda). MP cobra en moneda local, Stripe en USD. | Un único precio en USD convertido. | Medio. |
| 7 | **Un creador = una academia `personal`.** El tier Estudio agrega docentes y marca. | Instructores sueltos sin academia. | Alto: toca permisos. |
| 8 | **Primera publicación pasa por revisión de admin** hasta que la academia está `verificada`. | Publicación libre. | Bajo. |
| 9 | **`entrega_multimedia` siempre requiere revisión docente.** `revision_docente` es una validación sin archivo (ej. práctica presencial o 1:1). | Entregas autoaprobadas. | Bajo. |
| 10 | **Desbloqueo secuencial por defecto** (módulo N requiere N−1 completo); el creador puede desactivarlo por curso. | Reglas arbitrarias entre módulos (grafo). | Medio. Fuera del MVP. |
| 11 | **Sin dominios propios ni subdominios**: la marca vive en `/a/<slug-academia>`. | Subdominios. | Fuera del MVP por pedido. |
| 12 | **Proveedores iniciales:** Mux (video), Daily.co (vivos, tiene grabación y embed simple), Mercado Pago primero, Stripe segundo. | Cloudflare Stream / LiveKit. | Ninguno: son adaptadores. |
| 13 | **Hosting:** Vercel o Railway con dominio `noxory.com/academias` (link público nunca con dominio de Railway). | — | Requiere `basePath: '/academias'` en Next si va bajo subruta. |
