# Ingreso con Google y Apple

El código ya está listo: `/registro` e `/ingresar` muestran "Continuar con Google". Apple está descartado por ahora (costo de Apple Developer); el código lo soporta y se activa descomentando su línea en `src/componentes/comun/BotonesSociales.tsx`.
Un mismo botón crea la cuenta si no existe o ingresa si ya existe. El perfil se crea solo (trigger `crear_perfil_nuevo_usuario`, toma `full_name` y `avatar_url`).
Si un proveedor no está activado en Supabase, el botón muestra un aviso en vez de una página de error.

URL de callback de Supabase (la que piden Google y Apple):
`https://rntsexchqyfiswytsevq.supabase.co/auth/v1/callback`

## 1. Supabase › Authentication › URL Configuration
- Site URL: `https://noxpory.com/academias`
- Redirect URLs: agregar `https://noxpory.com/academias/**`
- En Railway, `NEXT_PUBLIC_SITIO_URL` debe ser `https://noxpory.com/academias` (o `https://noxpory.com`, el código agrega `/academias`).

## 2. Google (gratis, ~10 min)
1. https://console.cloud.google.com/ › crear proyecto "Academias".
2. APIs y servicios › Pantalla de consentimiento OAuth › Externo. Nombre de la app, email de soporte, dominio autorizado `noxpory.com` y `supabase.co`. Publicar la app ("En producción").
3. Credenciales › Crear credenciales › ID de cliente OAuth › Aplicación web.
   - Orígenes autorizados: `https://noxpory.com`
   - URI de redireccionamiento: `https://rntsexchqyfiswytsevq.supabase.co/auth/v1/callback`
4. Copiar Client ID y Client Secret › Supabase › Authentication › Sign In / Providers › Google › activar y pegar.

## 3. Apple (descartado por ahora; requiere Apple Developer Program, USD 99/año)
1. https://developer.apple.com/account › Certificates, IDs & Profiles.
2. Identifiers › App IDs › nuevo, activar "Sign In with Apple".
3. Identifiers › Services IDs › nuevo (ej. `com.noxpory.academias.web`) › activar Sign In with Apple › Configure:
   - Domains: `rntsexchqyfiswytsevq.supabase.co`
   - Return URLs: `https://rntsexchqyfiswytsevq.supabase.co/auth/v1/callback`
4. Keys › nueva clave con Sign In with Apple › descargar el `.p8` (se baja una sola vez). Anotar Key ID y Team ID.
5. Supabase › Providers › Apple › activar. Client IDs: el Services ID. Secret Key: generarla con la herramienta que ofrece el propio panel de Supabase a partir del `.p8`, Key ID y Team ID. Esa clave vence cada 6 meses: hay que regenerarla.

Apple entrega el nombre solo la primera vez; si no viene, el perfil usa la parte del email antes de la @.
