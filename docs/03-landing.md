# Landing (Home + Footer) · "Modern Clean & Electric"

> Los colores de esta página quedaron reemplazados por la marca PulsoLook: ver `05-marca.md`.

## Tokens (Tailwind v4, `src/app/globals.css`)

| Token | Valor | Uso | Clase |
|---|---|---|---|
| `--fondo` | `#F4F5F7` | Fondo general | `bg-fondo` |
| `--tarjeta` | `#FFFFFF` | Superficies y cards | `bg-tarjeta` / `bg-white` |
| `--borde` | `#E5E7EB` | Bordes | `border-borde` |
| `--texto` | `#0B0D12` | Texto principal | `text-texto` |
| `--suave` | `#4B5563` | Texto secundario | `text-suave` |
| `--electrico` | `#4F46E5` | CTAs, pestaña activa | `bg-electrico` |
| `--electrico-hondo` | `#4338CA` | Hover de CTAs | `hover:bg-electrico-hondo` |
| `--lima` | `#C8F135` | Solo badges EN VIVO / NUEVO, siempre con texto tinta | `bg-lima text-tinta` |
| `--tinta` | `#0B0D12` | Footer y bloque B2B invertido | `bg-tinta` |
| `--radius-tarjeta` | `1.25rem` | Cards | `rounded-[1.25rem]` |
| `--shadow-flotante` | doble sombra suave | Navbar, hover de cards | `shadow-flotante` |

Tipografía: Plus Jakarta Sans (`font-display`, títulos 700–800, tracking negativo) + Inter (`font-sans`, cuerpo). Precios y métricas con `tabular-nums`.
Las academias siguen pudiendo sobreescribir `--color-primario/secundario/acento` con `ProveedorTema`.

## Componentes (`src/componentes/landing/`)

```
page.tsx (app/(publico))          server: carga datos y arma la página
└─ ProveedorMoneda (client)       país/moneda compartido entre Planes, B2B y Footer
   ├─ Navbar                      sticky flotante con glass; menú móvil con <details>
   ├─ Hero                        pill NUEVO, titular, CTAs, collage de rubros + vivo + práctica aprobada
   ├─ ExploradorRubros (client)   tabs WAI-ARIA (flechas/Inicio/Fin) que filtran 3 cards por rubro
   ├─ ComoFunciona                3 pasos: Ver módulo → Entregar práctica → Vivo y certificado
   ├─ Planes (client)             Por academia vs Pase total, con selector de país
   ├─ BloqueCreadores (client)    bloque invertido B2B con niveles y % que se queda el creador
   └─ Footer                      CTA, 4 columnas (incluye país/moneda), legales, firma gigante
datos.ts       server-only: rubros y cursos reales de Supabase; si no hay cursos, ejemplos
tipos.ts       RubroLanding, CursoLanding, DatosLanding
Iconos.tsx     íconos SVG; IconoRubro usa `rubros.icono` → slug → genérico
tonos.ts       tintes de portada por posición del rubro (no por nombre)
Moneda.tsx     contexto, PAISES, precioMensual, SelectorPais
marca.ts       nombre comercial: NEXT_PUBLIC_NOMBRE_MARCA (por defecto "Academias")
```

Nada depende de un rubro concreto: tabs, collage y el subtítulo del hero salen de la tabla `rubros`.
Los precios replican `planes_precios` (USD y UYU); los países sin precio local ven USD.

## Microcopy clave

- Pill: **NUEVO** · Mentorías en vivo dentro de cada curso
- H1: Aprendé el oficio practicando, no solo mirando.
- CTAs: Empezar gratis / Ver cursos por rubro · Garantías: Sin tarjeta para empezar · Cancelás cuando quieras · Pagás en tu moneda
- Explorador: Elegí tu rubro y empezá hoy · vacío: "Todavía no hay cursos de X. ¿Lo enseñás vos? Abrí tu academia y publicá el primero."
- Cómo funciona: Avanzás cuando lo hacés bien. Así funciona.
- Planes: Pagá por una academia o tené el pase total · Quiero el pase total
- B2B: Enseñá lo que sabés hacer. Cobrá por cada alumno. · Abrir mi academia gratis
- Footer: Tu próximo trabajo puede ser el que te aprueben hoy.

## Pendiente

- Páginas legales (Términos, Privacidad, Reembolsos): los links apuntan a `#`.
- Precio local para AR/MX/CL/CO/PE cuando se carguen en `planes_precios`.

## Imágenes

- Fotos de Unsplash (licencia libre, sin atribución obligatoria), guardadas en `public/landing/` para no depender de hosts externos.
- Cada rubro tiene `rubros.imagen_url` (migración `0005_rubros_imagen.sql`), editable como dato. Sin imagen, se usa el tinte con ícono.
- `PorDentro.tsx`: mockup de vivo (reloj en curso, chat, participantes, controles) y de clase grabada con módulos desbloqueables.
