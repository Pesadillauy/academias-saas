# 01 · Arquitectura de carpetas y rutas

Monolito modular en Next.js (App Router). Sin microservicios. Tres capas:

| Capa | Carpeta | Regla |
|---|---|---|
| **Dominio** | `src/dominio/` | TypeScript puro, sin IO. Reglas de mérito, comisión, acceso. 100 % testeable. |
| **Servicios** | `src/servicios/` | Orquestan DB + adaptadores. Solo se llaman desde Server Actions o Route Handlers. |
| **Adaptadores** | `src/adaptadores/` | Una interfaz por proveedor externo (pagos, video, vivo). Se elige por variable de entorno. |

Mutaciones de UI → **Server Actions** (`src/acciones/`). Route Handlers (`app/api/`) solo para lo que entra desde afuera: webhooks, retorno de checkout y tokens de sala.

## Árbol

```
academias/
├─ CLAUDE.md                     reglas para agentes
├─ estado_actual.md              qué está hecho / qué sigue
├─ docs/                         este documento, supuestos, decisiones
├─ supabase/
│  ├─ migrations/0001_esquema_inicial.sql
│  ├─ seed.sql                   rubros, categorías, planes
│  └─ tests/flujo_meritos.sql    prueba de humo del motor
└─ src/
   ├─ middleware.ts              refresca sesión Supabase, protege /aula /panel /admin
   ├─ app/
   │  ├─ layout.tsx · globals.css
   │  ├─ (publico)/
   │  │  ├─ page.tsx                                   Landing
   │  │  ├─ explorar/page.tsx                          Catálogo (?rubro=&categoria=&nivel=&q=&orden=)
   │  │  ├─ rubros/[rubro]/page.tsx                    Landing por rubro (SEO)
   │  │  ├─ a/[academia]/page.tsx                      Vitrina de academia con su tema
   │  │  ├─ a/[academia]/[curso]/page.tsx              Ficha de curso + temario + comprar
   │  │  ├─ planes/page.tsx                            Planes alumno / creador
   │  │  ├─ certificados/[codigo]/page.tsx             Verificación pública
   │  │  └─ u/[usuario]/page.tsx                       Perfil público (puntos, badges)
   │  ├─ (auth)/
   │  │  ├─ ingresar/page.tsx · registro/page.tsx
   │  │  └─ auth/callback/route.ts                     OAuth / magic link
   │  ├─ (alumno)/
   │  │  ├─ mi-aprendizaje/page.tsx                    Cursos inscriptos + progreso
   │  │  ├─ aula/[curso]/layout.tsx                    Sidebar de módulos (estado_modulos)
   │  │  ├─ aula/[curso]/page.tsx                      Redirige al primer módulo disponible
   │  │  ├─ aula/[curso]/[modulo]/page.tsx             Reproductor + pestañas: Contenido · Requisitos · Comentarios · Notas · En vivo
   │  │  ├─ aula/[curso]/vivo/[sesion]/page.tsx        Sala embebida a pantalla completa
   │  │  └─ cuenta/{page,suscripcion,compras}/page.tsx
   │  ├─ (creador)/panel/
   │  │  ├─ page.tsx                                   Dashboard: plan, ventas, saldo, entregas pendientes
   │  │  ├─ academia/nueva/page.tsx
   │  │  ├─ academia/[id]/{marca,equipo,rubros}/page.tsx
   │  │  ├─ cursos/page.tsx · cursos/nuevo/page.tsx
   │  │  ├─ cursos/[id]/page.tsx                       Datos, precio, modelo de acceso, publicar
   │  │  ├─ cursos/[id]/modulos/[modulo]/page.tsx      Contenido, video, requisitos (quiz builder)
   │  │  ├─ entregas/page.tsx · entregas/[id]/page.tsx Cola de revisión (aprobar / rehacer)
   │  │  ├─ vivos/page.tsx                             Agenda y grabaciones
   │  │  ├─ ingresos/page.tsx                          Transacciones, saldo, liquidaciones
   │  │  └─ plan/page.tsx                              Comparar tiers y cambiar plan
   │  ├─ (admin)/admin/
   │  │  ├─ page.tsx                                   Métricas globales
   │  │  ├─ academias/ · cursos/ (revisión) · rubros/ · planes/ · entregas/ · liquidaciones/ · webhooks/
   │  └─ api/
   │     ├─ checkout/route.ts                          POST → crea orden + URL de pago del proveedor
   │     ├─ checkout/retorno/route.ts                  GET  ← back_url / success_url (solo UX; no da acceso)
   │     ├─ webhooks/pagos/[proveedor]/route.ts        mercadopago | stripe → idempotente vía eventos_webhook
   │     ├─ webhooks/video/[proveedor]/route.ts        mux | cloudflare → video_assets.estado
   │     ├─ webhooks/vivo/[proveedor]/route.ts         daily | livekit → asistencias + grabaciones
   │     ├─ vivo/token/route.ts                        POST → token de sala si tiene acceso
   │     ├─ video/subida/route.ts                      POST → URL de subida directa (creador)
   │     ├─ video/reproduccion/route.ts                POST → token firmado de playback si tiene acceso
   │     └─ cron/liquidar-retenidos/route.ts           Pasa saldo retenido → disponible (Vercel Cron)
   ├─ acciones/                  Server Actions por feature (validación con zod)
   │  ├─ academias.ts · cursos.ts · modulos.ts · requisitos.ts
   │  ├─ entregas.ts · quiz.ts · inscripciones.ts · vivos.ts · liquidaciones.ts · perfil.ts
   ├─ dominio/
   │  ├─ meritos/{tipos.ts, motor.ts, motor.test.ts}
   │  ├─ comisiones/{calcular.ts, calcular.test.ts}
   │  ├─ acceso/{puede-acceder.ts}
   │  ├─ planes/{limites.ts}
   │  └─ dinero.ts                formato y aritmética en centavos
   ├─ servicios/
   │  ├─ pagos.ts                 checkout, procesar evento normalizado → orden/inscripción/transacción/ledger
   │  ├─ video.ts · vivo.ts · meritos.ts · catalogo.ts
   ├─ adaptadores/
   │  ├─ pagos/{tipos.ts, mercadopago.ts, stripe.ts, index.ts}
   │  ├─ video/{tipos.ts, mux.ts, cloudflare-stream.ts, index.ts}
   │  └─ vivo/{tipos.ts, daily.ts, livekit.ts, index.ts}
   ├─ lib/
   │  ├─ supabase/{servidor.ts, cliente.ts, admin.ts, middleware.ts}
   │  ├─ supabase/tipos.ts       generado con `supabase gen types`
   │  ├─ env.ts                  variables validadas con zod
   │  └─ utils.ts
   └─ componentes/
      ├─ ui/                     botones, tarjetas, tabs, modal (shadcn/ui)
      ├─ tema/ProveedorTema.tsx  inyecta CSS vars desde academias.tema
      ├─ catalogo/{FiltroRubros, TarjetaCurso, BuscadorCursos, GrillaCursos}
      ├─ aula/{ReproductorVideo, ListaModulos, PanelRequisitos, PanelVivo, Comentarios, Notas}
      ├─ meritos/{QuizRunner, SubirEntrega, EstadoEntrega, InsigniaBadge}
      ├─ creador/{TarjetaTier, ResumenIngresos, ColaRevision, EditorRequisitos, EditorQuiz}
      └─ admin/
```

## Decisiones clave

1. **Tema dinámico sin hardcodear rubros.** `academias.tema` (jsonb) se convierte en CSS variables (`--color-primario`, etc.) en `ProveedorTema`. Tailwind usa `bg-[var(--color-primario)]` vía `theme.extend.colors`. Los rubros son filas, con su color e ícono.
2. **La DB es la autoridad del progreso.** Quiz, revisión y asistencia llaman RPCs `SECURITY DEFINER` (`rendir_quiz`, `revisar_entrega`, `procesar_asistencia`). El motor TS en `dominio/meritos` replica la lógica solo para mostrar UI (qué falta, barra de progreso) y para tests.
3. **Acceso al video = token firmado.** El temario es público, pero el playback de un módulo no vista-previa requiere `POST /api/video/reproduccion`, que valida `estado_modulos()` y pide al adaptador un token de corta duración.
4. **El retorno de checkout no da acceso.** Solo el webhook confirmado crea inscripción/suscripción. Así evitamos fraude por URL.
5. **Webhooks idempotentes.** `insert into eventos_webhook ... on conflict do nothing`; si no insertó, devolvemos 200 sin reprocesar. Cada transacción tiene `unique (proveedor, id_externo, tipo)`.
6. **Saldo como ledger.** Nunca se guarda “saldo” como número editable: se suma `movimientos_saldo`. Ventas entran `retenido` los días que diga el plan (`planes.dias_retencion`, 14) y un cron las pasa a `disponible`. El libro no se edita ni se borra; un reembolso o contracargo se anota aparte y acompaña el estado de su venta.
   Retiros: `solicitada → aprobada → procesando → pagada` o `rechazada`. La base exige cuenta de cobro verificada, saldo, mínimo (`minimos_retiro`) y frecuencia (`planes.dias_entre_retiros`).
7. **Academia personal = creador.** Todo instructor opera dentro de una academia (tipo `personal`). El tier Estudio es la misma entidad con más docentes y marca propia. Una sola lógica de permisos.

## Esquema SQL

Ver `supabase/migrations/0001_esquema_inicial.sql`. Resumen de entidades:

- **Catálogo:** `rubros`, `categorias`, `cursos` (búsqueda full-text en español sin acentos), `modulos`.
- **Identidad y roles:** `perfiles` (trigger desde `auth.users`, rol `usuario|admin`), `academias`, `academia_miembros` (`propietario|instructor|revisor`), `academias_rubros`.
- **Planes:** `planes` (alumno o creador, con límites y `comision_bps`), `planes_precios` (por proveedor y moneda), `suscripciones`.
- **Méritos:** `requisitos_modulo` (quiz, entrega, asistencia, revisión), `quiz_preguntas` + `quiz_claves` (claves invisibles al alumno), `quiz_intentos`, `entregas` (pendiente/aprobado/rehacer con historial de intentos), `progreso_requisitos`, `modulos_completados`, `progreso_video`.
- **Reputación:** `eventos_reputacion` (ledger idempotente), `badges`, `perfil_badges`, `certificados`.
- **Vivos y video:** `video_assets`, `sesiones_vivo`, `asistencias_vivo`.
- **Comunidad:** `comentarios_modulo`, `notas_modulo`.
- **Dinero:** `ordenes`, `transacciones`, `movimientos_saldo`, `cuentas_cobro`, `liquidaciones`, `minimos_retiro`, vista `saldos_academia`, `eventos_webhook`.
- **Storage:** bucket `publico` (portadas, logos) y `entregas` (privado, ruta `<perfil>/<requisito>/<archivo>`).

Probado en Postgres 16 con stubs de Supabase (`supabase/tests/flujo_meritos.sql`): inscripción, quiz fallido y aprobado, desbloqueo secuencial, entrega con “rehacer” y reenvío, aprobación docente, puntos, certificado, y bloqueos de seguridad (alumna no lee claves, no se autoaprueba, no se hace admin, academia no verificada no publica).
