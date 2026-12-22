# Ingreso con otras cuentas

`/registro` e `/ingresar` muestran un botón por cada proveedor activado en Supabase (`src/lib/proveedores.ts`). Al activar uno, su botón aparece solo en un minuto; no hay que tocar código.
Un mismo botón crea la cuenta si no existe o ingresa si ya existe. Si el correo ya tenía cuenta, Supabase une las dos. El perfil se crea solo (trigger `crear_perfil_nuevo_usuario`, toma `full_name` y `avatar_url`).

| Cuenta | Estado |
|---|---|
| Google | En uso |
| Facebook | App creada en Meta (id 1173682935651429); falta la clave en Supabase y publicarla (sección 3) |
| Apple | Descartado por costo; el código lo soporta |
| Instagram | No se puede: Meta solo permite cuentas profesionales y Supabase no lo ofrece |

URL de callback de Supabase (la que piden todos):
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

## 3. Facebook (gratis)
1. https://developers.facebook.com/apps › Crear app › caso de uso "Autenticar y solicitar datos a usuarios con el inicio de sesión con Facebook". Nombre: PulsoLook.
2. Casos de uso › Personalizar: `public_profile` y `email` tienen que estar agregados. Sin `email` el ingreso falla.
3. Inicio de sesión con Facebook › Configuración › URI de redireccionamiento de OAuth válidos: `https://rntsexchqyfiswytsevq.supabase.co/auth/v1/callback`
4. Configuración › Básica:
   - Dominio: `noxpory.com`
   - Política de privacidad: `https://noxpory.com/academias/legales/privacidad`
   - Condiciones: `https://noxpory.com/academias/legales/terminos`
   - Eliminación de datos: `https://noxpory.com/academias/legales/eliminar-datos`
   - Ícono de 1024 × 1024 y categoría Educación.
5. Copiar identificador y clave secreta › Supabase › Authentication › Sign In / Providers › Facebook › activar y pegar. Nunca guardarlos en el repo.
6. Publicar la app. Mientras esté en desarrollo solo entran quienes tengan un rol en ella, así que conviene activar Supabase recién al publicarla.

Al 2026-12-22 Meta no habilita Publicar: para `email` pide verificación de la empresa y las preguntas de tratamiento de datos, aunque su documentación diga que ese permiso no requiere revisión. Quien tenga Facebook solo con teléfono no comparte correo: la página le pide registrarse con email.

## 4. Apple (descartado por ahora; requiere Apple Developer Program, USD 99/año)
1. https://developer.apple.com/account › Certificates, IDs & Profiles.
2. Identifiers › App IDs › nuevo, activar "Sign In with Apple".
3. Identifiers › Services IDs › nuevo (ej. `com.noxpory.academias.web`) › activar Sign In with Apple › Configure:
   - Domains: `rntsexchqyfiswytsevq.supabase.co`
   - Return URLs: `https://rntsexchqyfiswytsevq.supabase.co/auth/v1/callback`
4. Keys › nueva clave con Sign In with Apple › descargar el `.p8` (se baja una sola vez). Anotar Key ID y Team ID.
5. Supabase › Providers › Apple › activar. Client IDs: el Services ID. Secret Key: generarla con la herramienta que ofrece el propio panel de Supabase a partir del `.p8`, Key ID y Team ID. Esa clave vence cada 6 meses: hay que regenerarla.

Apple entrega el nombre solo la primera vez; si no viene, el perfil usa la parte del email antes de la @.
