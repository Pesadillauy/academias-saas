# Lanzamiento: qué configurar

`SITIO` es la URL pública con su prefijo, por ejemplo `https://noxpory.com/academias` o `https://pulsolook.com`. Las claves se cargan en Railway, nunca en el repo. Railway publica solo cada cambio que se fusiona en `main`.

## 1. Base de datos
Railway aplica solo las migraciones nuevas de `supabase/migrations` en cada publicación. El registro tiene que decir `[migrar] Base al día.` Si no logra conectar, pegar en el SQL Editor de Supabase las que falten, en orden (`supabase/pegar/`).

## 2. Dominio
- `NEXT_PUBLIC_SITIO_URL=SITIO`. Si la app deja de vivir en una subruta, vaciar `NEXT_PUBLIC_BASE_PATH` y volver a construir.
- Supabase, Authentication, URL Configuration: Site URL = `SITIO`, Redirect URLs = `SITIO/auth/callback**`.
- `next.config.ts` ya admite `noxpory.com` y `pulsolook.com` para formularios detrás de proxy.
- Los buscadores solo leen `robots.txt` en la raíz del dominio. Bajo `/academias`, las reglas van en el repo Noxpory (`public/robots.txt`) y el mapa se envía en Search Console.

## 3. Video grabado y replay: Mux
1. Variables: `PROVEEDOR_VIDEO=mux`, `MUX_TOKEN_ID`, `MUX_TOKEN_SECRET`, `MUX_SIGNING_KEY_ID`, `MUX_SIGNING_PRIVATE_KEY`.
2. Webhook en Mux: `SITIO/api/webhooks/video/mux`. Copiar su secreto en `MUX_WEBHOOK_SECRET`.

Con Mux activo, el docente puede grabar su clase directa si el plan tiene `grabacion_vivos`. La grabación sale del teléfono del docente mientras transmite, así que usa más datos y batería. Si cierra la página antes de terminar la subida, el replay puede perderse.

## 4. Salas grandes: Daily (opcional)
Sin proveedor, un vivo admite 4 alumnos. Comparación y costos en `docs/13-vivos.md`.
1. Variables: `PROVEEDOR_VIVO=daily`, `DAILY_API_KEY`, `DAILY_DOMINIO`.
2. Crear el webhook por la API de Daily hacia `SITIO/api/webhooks/vivo/daily` con los eventos `meeting.started`, `participant.left` y `recording.ready-to-download`. Guardar el `hmac` en `DAILY_WEBHOOK_SECRET`.

Los webhooks y la grabación en la nube requieren un plan pago de Daily. El replay se copia a Mux.

## 5. Correo: Resend
1. Agregar `pulsolook.com` en Resend y copiar en Cloudflare los registros SPF, DKIM y MX que muestra (sin proxy, nube gris).
2. Sumar DMARC: TXT `_dmarc` con `v=DMARC1; p=none;`. Pasar a `quarantine` cuando los envíos salgan bien.
3. Variables: `PROVEEDOR_CORREO=resend`, `RESEND_API_KEY`, `CORREO_REMITENTE`, `CORREO_RESPUESTA`.
4. Supabase, Authentication, SMTP Settings: `smtp.resend.com`, puerto 465, usuario `resend`, contraseña = clave de Resend.
5. Supabase, Email Templates: pegar `supabase/plantillas/confirmar-cuenta.html` en "Confirm signup" y `recuperar-clave.html` en "Reset password".

La app envía: compra confirmada, práctica aprobada o a rehacer, y Founder Pass activo. En modo `demo` solo quedan en el log.

## 6. Founder Pass
- `FOUNDER_PASS=0` apaga la campaña.
- `WHATSAPP_NUMERO`: código de país y número, solo dígitos (`5989…`). Vacío, el botón no aparece.
- El pase guarda el período de 3 meses. No cambia el plan ni la comisión, y no cobra nada al vencer.

## 7. Cobros con Mercado Pago y cuotas
1. Variables: `PROVEEDOR_PAGOS=mercadopago`, `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`.
2. Webhook en Mercado Pago (Tus integraciones, Webhooks): `SITIO/api/webhooks/pagos/mercadopago`, eventos de pagos y suscripciones.
3. Probar primero con las credenciales y tarjetas de prueba. Antes de cobrar de verdad, compensar en el libro las ventas simuladas.
4. Mientras la clave sea de prueba, `PAGOS_DE_PRUEBA=1`: mantiene los avisos de "no se cobra dinero real". Al cargar la clave real hay que quitarla en el mismo deploy.
5. Los cursos que se cobren con esta cuenta van en pesos uruguayos: en dólares, Mercado Pago muestra el total convertido a pesos.

Las compras únicas admiten hasta 12 cuotas (`CUOTAS_MAXIMAS`). En Uruguay Mercado Pago solo las muestra si la cuenta que cobra tiene activado "Ofrecer cuotas sin interés" (Comisiones y cuotas, Checkout); si no, el cobro es siempre al contado. Está activado desde el 2026-12-22. El costo es de quien vende: 2,49 % que se suma al 4,99 % por cobro, y se descuenta de la venta. Quien compra no paga interés. Los planes se cobran todos los meses, sin cuotas.

## 8. Legales
Textos en `src/contenido/legales.ts`, escritos según la ley uruguaya. Qué pide cada ley, cómo se cumple y qué trámites quedan: `docs/11-legales-uruguay.md`. Los datos de la empresa se cargan en `/admin/empresa`; mientras falten, las páginas muestran "Versión preliminar" y no se puede cobrar de verdad. Trámites y orden: `docs/14-empresa-y-facturacion.md`.

Al cambiar un texto, actualizar `VERSION_LEGAL`. Si el cambio es importante, también `VERSION_ACEPTACION` (`src/lib/aceptacion.ts`): todas las personas vuelven a aceptar al entrar.

Las comisiones y los plazos salen de la tabla `planes`.
