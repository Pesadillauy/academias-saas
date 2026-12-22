# Lanzamiento: qué configurar

`SITIO` es la URL pública con su prefijo, por ejemplo `https://noxpory.com/academias` o `https://pulsolook.com`. Las claves se cargan en Railway, nunca en el repo. Railway no despliega solo al fusionar en `main`: hay que lanzar el despliegue.

## 1. Base de datos
Aplicar en orden las migraciones que falten de `supabase/migrations`, hasta `0012_lanzamiento.sql`. Si `DATABASE_URL` es correcta, el predeploy las aplica; si no, pegarlas en el SQL Editor de Supabase.

Sin `0012`, el muro y los cursos siguen andando, pero no el filtro por rubro del muro, el botón para completar módulos, el orden de módulos ni el Founder Pass.

## 2. Dominio
- `NEXT_PUBLIC_SITIO_URL=SITIO`. Si la app deja de vivir en una subruta, vaciar `NEXT_PUBLIC_BASE_PATH` y volver a construir.
- Supabase, Authentication, URL Configuration: Site URL = `SITIO`, Redirect URLs = `SITIO/auth/callback**`.
- `next.config.ts` ya admite `noxpory.com` y `pulsolook.com` para formularios detrás de proxy.
- Los buscadores solo leen `robots.txt` en la raíz del dominio. Bajo `/academias`, enviar `SITIO/sitemap.xml` en Search Console.

## 3. Video grabado y replay: Mux
1. Variables: `PROVEEDOR_VIDEO=mux`, `MUX_TOKEN_ID`, `MUX_TOKEN_SECRET`, `MUX_SIGNING_KEY_ID`, `MUX_SIGNING_PRIVATE_KEY`.
2. Webhook en Mux: `SITIO/api/webhooks/video/mux`. Copiar su secreto en `MUX_WEBHOOK_SECRET`.

Con Mux activo, el docente puede grabar su clase directa si el plan tiene `grabacion_vivos`. La grabación sale del teléfono del docente mientras transmite, así que usa más datos y batería. Si cierra la página antes de terminar la subida, el replay puede perderse.

## 4. Salas grandes: Daily (opcional)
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

## 7. Legales
Textos en `src/contenido/legales.ts`. Son un borrador: los tiene que revisar un abogado antes de vender. `LEGAL_TITULAR`, `LEGAL_IDENTIFICACION`, `LEGAL_DOMICILIO` y `LEGAL_CORREO` completan los datos; mientras falte alguno, las páginas muestran "Versión preliminar". Al cambiar un texto, actualizar `VERSION_LEGAL`.

Suponen ley uruguaya. Las comisiones y los plazos salen de la tabla `planes`.
