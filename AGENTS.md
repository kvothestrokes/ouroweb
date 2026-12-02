# AGENTS.md — Ouroboros

> Guía de trabajo para agentes de IA en este repositorio. Léela completa antes de tocar código.
> Aplica a cualquier herramienta (Claude Code, Codex, Cursor, Gemini, opencode, Kiro…). Claude Code
> además tiene [`CLAUDE.md`](./CLAUDE.md); este archivo lo complementa y corrige las desviaciones
> documentadas en la [§16](#16-diferencias-conocidas-entre-docs-y-código).
>
> **Última revisión:** 2026-11-10, sobre `444d323` y un árbol de trabajo con el rediseño de
> encargos sin commitear. Si cambias una convención, actualiza este archivo en el mismo PR.

**Reglas de oro**

1. **Todo el dinero se calcula y valida en el servidor o en Postgres.** El navegador nunca manda
   precios y nunca es la fuente de un total.
2. **La lógica de negocio pura vive en `src/lib/domain/` y se prueba con Vitest.** Nada de reglas
   de negocio escondidas en componentes o rutas.
3. **Las migraciones aplicadas no se editan**: siempre una migración nueva, con RLS, grants y tipos
   regenerados.
4. **Cierra con `npm run check`, `npm run test` y el lint de tus archivos** (ver §5: `npm run lint`
   completo tiene un fallo ajeno preexistente). Si tocaste UI, revísala en navegador; si tocaste
   endpoints/RLS/imágenes, pasa al agente `revisor-seguridad`.
5. **No inventes datos del negocio.** Usa `TODO(negocio):` y anótalo en la §13 del spec.

---

## 0. Primeros 5 minutos

1. `git status` y `git log --oneline -10`: puede haber trabajo sin commitear del usuario. **Nunca lo
   reviertas ni lo descartes.**
2. Lee este archivo, [`CLAUDE.md`](./CLAUDE.md) y la sección del spec
   [`docs/OUROBOROS_ECOMMERCE.md`](./docs/OUROBOROS_ECOMMERCE.md) que aplica (§2 decisiones, §12
   roadmap, §13 pendientes de negocio).
3. Identifica el área: dominio/BD, servidor/seguridad, rutas/UI o datos de contenido. Carga la skill
   de proyecto correspondiente ([§14.8](#148-skills-agentes-y-mcp)).
4. Para trabajo de más de 3 archivos o una feature, escribe primero el plan en `odd/tasks/<slug>.md`
   ([§14.2](#142-plan-de-trabajo-oddtasks)).
5. Implementa en pasos pequeños (dominio + pruebas → servidor → rutas/UI) y verifica al cerrar
   ([§18](#18-checklist-de-cierre)).

## 1. Qué es el proyecto

**Ouroboros** es una tienda en línea de productos personalizados y con diseños de anime / cultura
pop: playeras y sudaderas estampadas (catálogo y personalizadas), sublimados (tazas, playmats,
mousepads), termos con grabado láser, velas, productos Cricut e impresión 3D.

- **No hay pago en línea.** El checkout crea un pedido con folio `OUR-YYMM-NNNN`, muestra el enlace
  `wa.me` con el mensaje prellenado y el negocio cierra la venta por WhatsApp. Anticipo y
  liquidación se registran a mano en el panel.
- **Un solo admin** (email + contraseña de Supabase Auth, rol en `app_metadata.role`). El cliente
  compra como invitado: no hay cuentas de cliente.
- **Encargos especiales** (`/encargos`) para piezas fuera de catálogo, con imágenes de referencia.
- **Canal B2B** (`/empresas`, `/admin/empresas`) para uniformes, regalos corporativos y mayoreo:
  landing personalizada por enlace, simulador de volumen, cotización que se convierte en pedido.
- **Seguimiento** (`/seguimiento`) por folio + últimos 4 dígitos del WhatsApp del cliente.

**Estado:** el roadmap por fases está en el spec §12; la **Fase 9 (pulido y lanzamiento)** sigue
abierta por pendientes técnicos (rendimiento, pruebas en dispositivos, catálogo real) y de negocio
([§17](#17-pendientes-de-negocio)). Después del roadmap se
agregaron features que **solo** están documentadas en `odd/tasks/`: canal B2B, importación masiva de
productos, pedidos manuales del admin, rediseño de `/encargos`, precios de oferta y rediseño visual.
El código es la realidad; el checklist del spec va atrás.

## 2. Fuentes de verdad (en orden de precedencia)

| Prioridad | Fuente                           | Qué manda                                            | Estado / advertencia                                                                    |
| --------- | -------------------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 1         | Código + `supabase/migrations/`  | Comportamiento real, esquema, RPCs, RLS              | Verdad ejecutable. Si un doc lo contradice, gana el código                              |
| 2         | `src/env.ts`                     | Variables de entorno (nombres, defaults, validación) | Fuente única; no declarar variables en otros lados                                      |
| 3         | `docs/OUROBOROS_ECOMMERCE.md` §2 | Decisiones de negocio ya tomadas                     | Vigentes; **no re-decidas** sin preguntar. Cabecera, §3, §7 y §10 están desactualizadas |
| 4         | `odd/tasks/<slug>.md`            | Planes y decisiones de las features post-roadmap     | Formato estable; su `Status`/`Log` es el contrato de la tarea                           |
| 5         | `CLAUDE.md` + `.claude/skills/`  | Reglas no negociables y procedimientos por área      | Vigentes salvo lo listado en §16                                                        |
| 6         | `README.md`                      | —                                                    | Obsoleto: 4 líneas sin instrucciones; no lo uses como guía                              |

**Regla de conciliación:** si ves una divergencia docs↔código, no la resuelvas en silencio. Si es un
detalle de implementación, actualiza el doc en el mismo PR (o anótalo en §16 de este archivo si es
estructural). Si es una **decisión de negocio** nueva, agrégala a spec §2 y pregúntale al usuario.

## 3. Stack y particularidades

| Capa       | Tecnología (versión instalada, resuelta de `package.json`)                                              |
| ---------- | ------------------------------------------------------------------------------------------------------- |
| Framework  | **SvelteKit 3.1.0** + **Svelte 5.57.2**, Vite 8.3.5, TypeScript 6.0.3 estricto                          |
| UI         | Tailwind CSS 4.3 (CSS-first, sin `tailwind.config`) + shadcn-svelte 1.7 (estilo `vega`) + bits-ui 2     |
| Datos      | Supabase: Postgres + Auth + RLS (`@supabase/supabase-js` 2.118, `@supabase/ssr` 0.12)                   |
| Imágenes   | ImageKit (SDK `@imagekit/nodejs` 7.13) + composición local con `sharp` 0.35                             |
| Validación | Zod 4.6                                                                                                 |
| Pruebas    | Vitest 4.1.12 (proyectos `server` y `client` con Playwright Chromium)                                   |
| Deploy     | Vercel (`@sveltejs/adapter-vercel` 7.0.1, runtime `nodejs22.x`)                                         |
| Runtime    | **Node 22.17+** (SvelteKit 3 exige `>=22.17`; aquí corre 22.17.1), npm 11, lockfile `package-lock.json` |

**Particularidades que un agente suele equivocar:**

- **No existe `svelte.config.js`.** SvelteKit 3 se configura dentro de `vite.config.ts` con el plugin
  `sveltekit({ compilerOptions: { runes: … }, adapter: adapter() })`; `runes` es una función que
  fuerza runes salvo en `node_modules`. No crees un `svelte.config.js`.
- **Runes obligatorias.** `compilerOptions.runes` fuerza Svelte 5 en todo el proyecto (menos
  `node_modules`). Nada de `export let`, `$:` ni slots: `$props`, `$state`, `$derived`, `$effect`,
  snippets con `{@render …}`, eventos con `onclick={…}`.
- **Variables de entorno con SvelteKit 3:** se declaran en `src/env.ts` con `defineEnvVars` y se
  importan desde `$app/env/public` o `$app/env/private`. **`$env/*` está deprecado; no lo uses.**
- **Alias `#lib`**, definido en los `imports` de `package.json` (mapea a `./src/lib/*`). Se importa
  con extensión explícita y siempre con subruta: `#lib/server/store.js` para `.ts` y
  `#lib/components/…/X.svelte` para componentes. **No existe `$lib`** en este repo, no se usa, y
  `#lib` a secas tampoco resuelve (`src/lib/index.js` no existe).
- **TypeScript estricto** y prettier con tabs, comillas simples y `printWidth: 100`
  (`.prettierrc`). No formatees a mano: `npm run format`.
- **`src/lib/types/database.ts` es generado** por `npm run db:types` a partir del proyecto Supabase
  enlazado. No lo edites a mano.

## 4. Entorno local y secretos

No hay Supabase local (Docker): el proyecto está **enlazado a un Supabase remoto** y las migraciones
se aplican ahí. Ten cuidado: `db push` y `db:smoke` escriben en el remoto.

```bash
nvm use                     # Node 22.17+ (SvelteKit 3 exige >=22.17)
npm ci                      # engine-strict; con Node < 22.17 la instalación falla
cp .env.example .env        # completa los valores reales
npm run dev                 # http://localhost:5173
```

Variables declaradas en `src/env.ts` (10):

| Pública (navegador)                                                                                                                                                                                                                                                               | Privada (solo servidor)                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `PUBLIC_SITE_URL`, `PUBLIC_FOLIO_PREFIX` (default `OUR`), `PUBLIC_WHATSAPP_NUMBER` (default `529612423984`), `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `PUBLIC_IMAGEKIT_URL_ENDPOINT`, `PUBLIC_IMAGEKIT_PUBLIC_KEY`, `PUBLIC_IMAGEKIT_ROOT` (default `ouroboros`) | `SUPABASE_SECRET_KEY`, `IMAGEKIT_PRIVATE_KEY` |

- `SUPABASE_PROJECT_REF` va solo en el shell (lo lee `.mcp.json`), no en `src/env.ts`.
- **Nunca** importes `SUPABASE_SECRET_KEY`/`IMAGEKIT_PRIVATE_KEY` desde componentes, `load` de tienda,
  ni código que llegue al navegador. Solo en archivos `*.server.ts` o `src/lib/server/**`.
- `.env` está ignorado por git: **no lo leas ni lo imprimas**, y no lo commitees.

## 5. Comandos y verificación

Todos se corren desde la raíz del repo.

| Comando                               | Qué hace                                                        | Notas                                                                                                    |
| ------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `npm run dev`                         | Servidor de desarrollo en `:5173`                               | Necesita `.env` válido                                                                                   |
| `npm run check`                       | `svelte-kit sync` + `svelte-check` (tipos, Svelte, a11y)        | Debe salir 0 errores y 0 warnings                                                                        |
| `npm run lint`                        | `prettier --check .` + `eslint .`                               | Caro (recorre todo el repo). **Hoy falla por un `.md` ajeno sin formatear**: ver estado verificado abajo |
| `npm run format`                      | `prettier --write .`                                            | Reescribe todo el repo: úsalo solo sobre tus archivos (`npx prettier --write <ruta>`)                    |
| `npm run test`                        | `vitest --run` (ambos proyectos)                                | Proyecto `client` requiere Chromium de Playwright                                                        |
| `npm run test:unit`                   | `vitest` en watch                                               | Para iterar                                                                                              |
| `npm run build`                       | Build de producción con adapter Vercel                          | Genera `.vercel/output/` (ignorado); **córrelo solo**, sin tareas pesadas en paralelo                    |
| `npm run db:smoke`                    | Smoke del **Supabase remoto** con llave secreta                 | Escribe/borra filas y un contador de folio `2099`; pide permiso antes                                    |
| `npm run db:types`                    | Regenera `src/lib/types/database.ts` desde el proyecto enlazado | Requiere `supabase link` y sesión del CLI                                                                |
| `npx supabase migration new <nombre>` | Crea un archivo de migración nuevo                              | Nunca edites una migración ya aplicada                                                                   |
| `npx supabase db push`                | Aplica migraciones al remoto                                    | **Pide aprobación**; afecta el proyecto enlazado                                                         |

**Estado verificado el 2026-11-10** (macOS, Node 22.17.1; referencia fechada, las duraciones varían
por máquina). Úsalo para distinguir fallos propios de deuda preexistente:

| Comando         | Exit  | Duración | Resultado                                                                                                                                                                                             |
| --------------- | ----- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check` | 0     | ~42 s    | `0 errors, 0 warnings`                                                                                                                                                                                |
| `npm run lint`  | **1** | ~219 s   | `prettier --check .` falla en 3 archivos ajenos; uno ya venía mal **en HEAD** (`odd/tasks/simplificacion-pedidos-cotizacion-pagos.md`) y dos del trabajo en curso. `npx eslint .` por separado: **0** |
| `npm run test`  | 0     | ~31 s    | 42 archivos, 251 pruebas; el proyecto `client` corrió Chromium                                                                                                                                        |
| `npm run build` | 0     | ~98 s    | En solitario. En paralelo con `lint` falló por timeout de 60 s del module runner de Vite (no es fallo de código)                                                                                      |

**Gate de cierre:** `npm run check && npm run test` en verde, **más** `npx prettier --check <tus
archivos>` y `npx eslint .` (no `npm run lint` completo mientras siga el `.md` ajeno roto). Si el
cambio toca el esquema/RPC/RLS, además `npm run db:smoke` (con permiso) y tipos regenerados. Si toca
UI, revisión en navegador a 375 px y 1280 px.

## 6. Mapa del repositorio

```
.
├── AGENTS.md                   # este archivo
├── CLAUDE.md                   # reglas y flujo para Claude Code (complementario)
├── docs/
│   ├── OUROBOROS_ECOMMERCE.md  # spec: visión, decisiones (§2), modelo (§10), roadmap (§12), pendientes (§13)
│   ├── guia-admin-empresas-b2b.md  # manual operativo del canal B2B
│   └── feedback/               # dudas/sugerencias del sitio capturadas por el bot de Telegram
├── odd/tasks/                  # planes de trabajo por feature (formato en §14.2)
├── .claude/
│   ├── skills/                 # ouroboros-ui, ouroboros-pedidos, ouroboros-imagekit, fase, progreso
│   ├── agents/                 # revisor-ui, revisor-seguridad (revisores de solo lectura)
│   └── settings.json           # permisos/allowlist de Claude Code
├── .mcp.json                   # MCPs: Svelte docs/autofix y Supabase (inspección de esquema)
├── setup/app.css               # OBSOLETO: tema oscuro antiguo; la verdad es src/app.css
├── supabase/
│   ├── migrations/             # 23 migraciones SQL versionadas (esquema, RLS, RPCs, límites)
│   ├── seed.sql                # semilla idempotente (ajustes, categorías, prendas, plantillas)
│   └── config.toml
├── scripts/
│   ├── db-smoke.mjs            # smoke test contra el Supabase remoto
│   └── telegram-bot/           # bot Telegram → DSH headless (feedback del sitio)
└── src/
    ├── app.css                 # tokens de los dos temas + utilidades (product-stage, image-guard)
    ├── app.html                # script anti-flash del tema; lang="es-MX"
    ├── app.d.ts                # tipos de App.Locals (supabase, admin, getAdmin)
    ├── env.ts                  # declaración/validación de variables de entorno
    ├── hooks.server.ts         # cliente Supabase por request, guard de /admin, no-store/noindex
    ├── lib/
    │   ├── domain/             # lógica pura + tests (26 módulos): dinero, precios, estados, folio…
    │   ├── server/             # SOLO servidor: supabase-admin, store (cliente anónimo), imagekit,
    │   │                       #   mockup/sharp, orders, tracking, b2b, rate limits, subidas…
    │   ├── components/
    │   │   ├── ui/             # shadcn-svelte generado (button, input, label) + DatePicker propio
    │   │   ├── store/          # tienda: ProductCard, ProtectedImage, Seo, StoreHeader…
    │   │   └── admin/          # panel: ProductForm, OrderStatusBadge, FormMessage…
    │   ├── stores/             # carrito, favoritos y tema (localStorage, runes)
    │   ├── client/             # lógica de navegador (vista del carrito, downscale, lector ZIP)
    │   ├── types/database.ts   # tipos generados de Supabase (no editar a mano)
    │   └── utils.ts            # cn()
    └── routes/
        ├── (store)/            # tienda pública (13 páginas) + layout con categorías y caché CDN
        ├── admin/              # panel protegido (23 páginas) + login; logout es `+server.ts`
        ├── api/pedidos/        # ÚNICO endpoint JSON público de negocio
        ├── img/                # 7 endpoints de imágenes WebP (mockups, fotos, galería, reseñas, B2B)
        ├── sitemap.xml/  robots.txt/
        └── +layout.svelte      # importa app.css
```

## 7. Arquitectura en una pantalla

**Ciclo de un request**

1. `src/hooks.server.ts` crea un cliente Supabase por request con la sesión de la cookie
   (`HttpOnly`), calcula el admin con `getClaims()` (JWT verificado, rol solo de `app_metadata`) y
   **protege todo `/admin`** (salvo login) usando `event.route.id`, no el pathname crudo.
2. **Tienda:** cada página tiene un `+page.server.ts` con `load` que lee del **cliente anónimo propio**
   (`src/lib/server/store.ts`, nunca la sesión del visitante) y transforma filas con
   `src/lib/domain/store-product.ts`. El layout `(store)/+layout.server.ts` carga el árbol de
   categorías y aplica `STORE_PAGE_HEADERS` (`s-maxage=60`). Caídas de BD → 503 amable vía
   `storeData()`.
3. **Admin:** `load` con `locals.supabase` (RLS del admin) o `supabase-admin` para las RPC que solo
   aceptan `service_role`; mutaciones con **form actions nombradas** (`?/cotizar`, `?/pago`,
   `?/estado`…), `fail(400, { message })`, `redirect(303)` y `use:enhance`.
4. **Pedido público:** `POST /api/pedidos` (JSON-only, 32 KB máx., Zod) → `placeOrder` →
   `buildOrderLines` **recalcula cada partida desde BD** → RPC `create_order` (transacción: folio,
   pedido, partidas, evento) → respuesta con `folio`, `whatsappUrl`, `lines`, `subtotal`,
   `descMayoreo`, `total` y `porCotizar` (el enlace `/seguimiento?folio=…` lo arma el cliente).
5. **Encargos y B2B:** form actions multiparte → `create_custom_order` → subida de referencias/logo a
   ImageKit (carpeta privada) y actualización de rutas en BD.
6. **Imágenes:** el navegador solo ve `/img/...` (7 endpoints WebP compuestos en servidor con
   `sharp` + marca de agua). Las URLs firmadas de ImageKit se usan en el servidor/panel, nunca en la
   tienda pública.

**Módulos clave de `src/lib/server/`** (26 módulos `.ts` + 11 specs + assets binarios; todo solo
servidor)

| Grupo          | Archivos                                                                                                                                                                                                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Datos          | `supabase-admin` (llave secreta, salta RLS), `store` (cliente anónimo cacheable de tienda), `admin-auth` (guard/rol)                                                                                                                                                                        |
| Imágenes       | `imagekit` (firmas/subidas/borrado), `imagekit-signing` (HMAC expiración fija), `mockup` (sharp + marca de agua), `garment-assets` (bases locales `?inline`), `garment-colors`, `sample-design`, `designs`, `design-files`, `product-photos`, `reference-images`, `store-images`, `orphans` |
| Catálogo/admin | `products`, `categories`, `collections`, `product-import`, `b2b`                                                                                                                                                                                                                            |
| Pedidos        | `orders`, `custom-orders`, `tracking`                                                                                                                                                                                                                                                       |
| Infra          | `rate-limit`, `durable-rate-limit`, `read-body`                                                                                                                                                                                                                                             |

**Patrón dominante y qué NO hacer**

- No hay **remote functions** (`$app/server`, `*.remote.ts`): usa `load` + form actions como en el
  resto del repo. Un formulario nuevo no crea un `api/*` nuevo; el único endpoint JSON de negocio es
  `/api/pedidos` porque el carrito es cliente.
- `depends('admin:pedidos')` + `invalidate()` cada 20 s (pestaña visible) es el "tiempo real" de la
  lista de pedidos y del dashboard del panel; no agregues Supabase Realtime (la sesión es `HttpOnly`).
- Enlaces internos siempre con `resolve()` de `$app/paths`; el tipo `RouteId` da seguridad en navs.
- Nada de datos de sesión en páginas de `(store)` (se cachean en CDN).

## 8. Reglas no negociables

1. **Precios y totales en el servidor.** Recalcula desde la BD con `src/lib/domain/pricing.ts`; nunca
   confíes en precios del carrito. (CLAUDE.md regla 1)
2. **Secretos solo en servidor.** Variables privadas solo en `src/lib/server/**` o `*.server.ts`,
   vía `$app/env/private`. Nada con `PRIVATE`/`SECRET` puede importarse desde componentes.
3. **RLS siempre activo.** El público solo lee catálogo activo, colecciones, galería y reseñas
   aprobadas (por columnas concedidas). Los pedidos se crean solo desde endpoints/RPC del servidor.
4. **Los diseños originales nunca se exponen.** Solo mockup compuesto, reducido, con marca de agua y
   URL firmada; el PNG privado jamás llega al navegador.
5. **URLs firmadas con expiración fija por periodo** (no "ahora + N"), para no romper la caché de CDN.
6. **Snapshot de precios en `order_items`.** Cambiar el catálogo no altera pedidos existentes.
7. **Sin colores hardcodeados.** Solo tokens de `src/app.css`; prohibido hex y paletas Tailwind
   (`bg-zinc-900`, `text-yellow-500`). Ver skill `ouroboros-ui`.
8. **Mobile-first y accesible:** contraste AA, foco visible, áreas táctiles de 44 px, `alt` en
   imágenes, `aria-label` en botones de ícono.
9. **Migraciones:** una aplicada nunca se edita; se crea otra nueva. Tablas nuevas nacen cerradas:
   RLS + políticas + grants explícitos; funciones nuevas: `revoke execute … from public, anon` + grant.
10. **No inventes datos del negocio** (banco, dirección, medidas, precios, dominio). Placeholder
    `TODO(negocio):` y anótalo en spec §13.
11. **Mutaciones de pedidos por RPC.** No hagas `UPDATE orders.estado/total` a mano: usa
    `change_order_status`, `quote_order`, `add_payment`, `admin_*` (así se respetan transiciones,
    fórmula de totales, límites y `order_events`).
12. **Español de México, tuteando.** Moneda MXN con `formatMoney` de `src/lib/domain/money.ts`.
13. **Documenta y verifica.** Cierra según §18 y registra el avance en spec §14 (skill `progreso`).
14. **Migra la documentación con el código.** Si tu cambio invalida una skill, el spec o este archivo,
    actualízalos en el mismo PR.

## 9. Dominio: invariantes que no se rompen

### 9.1 Dinero

- **Todos los montos son enteros en centavos MXN** en dominio y BD. `null` significa **"por
  cotizar" y no es 0** (`personalizacion`, `envio`, `anticipo_requerido`, `precio_final`).
- Formato/salida: `formatMoney` (`Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })`).
  Entrada de formulario: `parseMoney` (acepta `170`, `$1,200.00`; `null` = vacío, `NaN` = inválido).
- `basePrice()` puede devolver `null` = "sin precio aún": nunca lo trates como $0.

### 9.2 Totales

```
subtotal        = Σ (precio_unitario + recargo_talla) × cantidad   (snapshot)
desc_mayoreo    = descuento por mayoreo agrupado por tipo de prenda
desc_cupon      = descuento manual del admin (hoy "descuento especial", sin cupones)
personalizacion = capturada por admin; null = por cotizar
envio           = capturado por admin; null = por cotizar; 0 si recoge
total           = subtotal − desc_mayoreo − desc_cupon + coalesce(personalizacion,0) + coalesce(envio,0)
pagado          = Σ payments.monto ; saldo = total − pagado
```

La BD valida la fórmula con un `check` y `desc_mayoreo + desc_cupon <= subtotal`: si tu UPDATE no
cuadra, Postgres lo rechaza. `quote_order` además prohíbe dejar el total por debajo de lo pagado y un
anticipo mayor al total.

### 9.3 Estados y pagos

- 9 estados: `pendiente → esperando_anticipo → confirmado → en_produccion → listo →
(enviado | listo_para_recoger) → entregado`, más `cancelado` desde los tres primeros.
- La máquina está **duplicada** en `src/lib/domain/order-status.ts` y en la función SQL
  `change_order_status`; si la cambias, actualiza ambas.
- `listo → enviado` solo si la entrega es domicilio/paquetería; `listo → listo_para_recoger` solo si
  es recoger.
- **Confirmar exige al menos un pago tipo `anticipo`** (no exige cubrir `anticipo_requerido`: es una
  decisión de negocio pendiente). Cada cambio escribe en `order_events`.
- El admin puede corregir estados con `admin_override_order_status`, que exige nota y la prefija
  `[Corrección]`; no uses esa vía para el flujo normal.
- Pagos: `anticipo | abono | liquidacion`, monto > 0 y `pagado ≤ total`. El tipo se sugiere con
  `inferPaymentType` y el anticipo sugerido con `suggestedDeposit` (redondeo a peso).

### 9.4 Folio

- Formato `PREFIJO-YYMM-NNNN` (`OUR-2601-0042`), consecutivo **mensual** en hora de
  `America/Mexico_City`, tope 9999/mes.
- Solo lo genera la función SQL `next_folio` (solo `service_role`), dentro de la transacción del
  pedido. **Nunca generes folios en JS.**
- Validación de formato también en BD (`orders.folio`) y en `src/lib/domain/tracking.ts`.

### 9.5 Precios

- Solo existen **precio normal**, **mayoreo por tipo de prenda** (con piezas mínimas) y **oferta por
  producto** con fecha fin opcional (inclusive). Cupones y escalas `volume_pricing` están
  descartados ([§16](#16-diferencias-conocidas-entre-docs-y-código)).
- El mayoreo se modela como **descuento** (`desc_mayoreo`), no como precio de línea: la partida
  conserva el precio normal y la oferta se aplica en `precioBase`.
- Mayoreo solo aplica a productos que **heredan** el precio del tipo de prenda y agrupa piezas por
  tipo cruzando líneas.

### 9.6 Snapshot y stock

- `order_items` guarda `nombre_snapshot`, `color`, `talla`, `precio_unitario`, `recargo_talla` y
  personalización: el historial siempre se lee de ahí, nunca con JOIN a `products`.
- El stock **se valida al pedir pero no se descuenta**: el descuento es manual en el panel.

### 9.7 Encargos y B2B

- `/encargos`: tipo de producto, cantidad 1–999, descripción ≤1000, fecha ≥ hoy (CDMX) y hasta 3
  imágenes de referencia. Si hay `desglose_tallas`, la cantidad se fuerza a la suma de piezas. Nace
  como pedido `encargo` con `subtotal = 0` ("por cotizar").
- `/empresas`: cotización corporativa que reutiliza `create_custom_order` con descripción
  estructurada y puede heredar el logo de un prospecto guardado. Los enlaces personalizados
  (`?p=slug` / `?para=`) leen `b2b_prospects`.

### 9.8 WhatsApp, teléfono y seguimiento

- WhatsApp del negocio: `PUBLIC_WHATSAPP_NUMBER` (default `529612423984`).
- Teléfonos se guardan normalizados como `52XXXXXXXXXX` (10 dígitos nacionales); el enlace es
  `https://wa.me/<numero>?text=<encodeURIComponent(mensaje)>`.
- Plantillas en `wa_templates` con `{{variable}}`; `renderTemplate` sustituye variables `[a-z_]`
  conocidas y nunca deja `{{…}}` literales (valida las plantillas al guardarlas). `templateForStatus`
  mapea 7 estados (`pendiente` y `listo` no notifican); `pedido_nuevo`/`encargo_nuevo` son de creación
  ([`ouroboros-pedidos`](./.claude/skills/ouroboros-pedidos/SKILL.md)).
- `/seguimiento` pide folio + últimos 4 dígitos del WhatsApp, compara en tiempo constante y responde
  **igual** si el folio no existe o los dígitos no coinciden (anti-enumeración). Límites durables:
  15 intentos/IP/15 min y 8 fallos/folio/hora + 20/día.

### 9.9 Carrito y favoritos

- Viven en `localStorage` (`ouroboros:carrito`, `ouroboros:favoritos`) y **nunca guardan precios**:
  solo slug, color, talla, cantidad y texto de personalización. El servidor recalcula todo.

### 9.10 Módulos de dominio

| Área                   | Módulos en `src/lib/domain/`                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Dinero y totales       | `money`, `pricing`, `order-money`, `order-lines`                                                                          |
| Pedidos                | `checkout`, `order-status`, `order-admin`, `custom-request`, `tracking`, `dashboard`                                      |
| Catálogo               | `catalog`, `catalog-filters`, `product`, `store-product`, `garment-type`, `print-area`, `design-variant`, `color`, `slug` |
| Contenido y utilidades | `whatsapp`, `phone`, `b2b`, `csv`, `product-import`, `import-template`, `orphans`                                         |

## 10. Base de datos, RLS y migraciones

### 10.1 Esquema

**30 tablas** en `public` (agrupadas):

- Catálogo: `categories`, `collections`, `garment_types`, `garment_bases`, `designs`, `products`,
  `product_colors`, `product_images`, `product_stock`, `product_collections`.
- Pedidos: `orders`, `order_items`, `custom_requests`, `payments`, `order_events`, `order_notes`,
  `order_files`, `custom_request_types`, `folio_counters`, `rate_limits`.
- Contenido y ajustes: `settings`, `wa_templates`, `reviews`, `gallery_items`.
- B2B: `b2b_settings`, `b2b_packages`, `b2b_portfolio`, `b2b_prospects`.
- **Muertas/legado:** `coupons`, `volume_pricing` (y columnas `coupon_id`, `comprobante_path`,
  `personalizacion_archivo`). No construyas features nuevas sobre ellas sin preguntar.

### 10.2 Funciones SQL (RPC) y privilegios

19 funciones públicas expuestas en los tipos generados (16 de negocio + 3 helpers), más la función
de trigger `set_updated_at`. Regla de oro: **quién las llama define su seguridad**.

| Grupo                                                  | Funciones                                                                                                                                                                                         | Quién                                                                          |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Público/tienda (solo desde servidor con llave secreta) | `next_folio`, `guard_new_order`, `create_order`, `create_custom_order`, `hit_rate_limit`, `rate_limit_exceeded`                                                                                   | `service_role` únicamente                                                      |
| Alta/edición de producto                               | `save_product`                                                                                                                                                                                    | `authenticated` (RLS admin) + `service_role`                                   |
| Gestión de admin                                       | `quote_order`, `change_order_status`, `add_payment`, `admin_update_order_details`, `admin_save_order_items`, `admin_update_custom_request`, `admin_delete_payment`, `admin_override_order_status` | `authenticated` + `service_role` (con `assert_order_admin()` en la práctica)   |
| Creación manual de pedidos                             | `admin_create_order`                                                                                                                                                                              | **solo `service_role`** (el panel usa el cliente secreto) pese al nombre       |
| Helpers/consulta                                       | `is_admin`, `assert_order_admin`, `category_is_public`                                                                                                                                            | según grant; `category_is_public` es `security definer` con `search_path` fijo |

- Errores con nombre (`too_many_orders`, `deposit_required`, `quote_below_paid`,
  `discount_above_price`, `invalid_transition`, `order_closed`…) se traducen a mensajes en español en
  las rutas; no los muestres crudos al usuario.
- Las funciones de admin **no** son `security definer`: corren con el rol que las llama. No cambies
  eso sin revisar RLS.

### 10.3 RLS, grants y tablas nuevas

- Admin = usuario autenticado con `app_metadata.role = 'admin'` (`is_admin()` lee el JWT). Cada tabla
  tiene `admin_all` para `authenticated` **salvo `folio_counters` y `rate_limits`** (solo
  `service_role`); las públicas agregan su `public_read*` para `anon` (con filtros de fila y columnas).
- `anon` lee solo: catálogo activo (con `category_is_public`), colecciones, `garment_types`,
  `garment_bases`, tipos de encargo activos, galería, reseñas aprobadas y datos B2B públicos.
- **Columnas sensibles no se conceden**: `products.design_id`, rutas originales de
  `product_images`/`reviews.foto_path` están fuera del grant de `anon`.

**Checklist al crear una tabla o función:**

1. `create table` + constraints de dinero (`integer`, `>= 0`, `null` = por cotizar).
2. `alter table … enable row level security` + políticas (`admin_all` y, si aplica, lectura pública
   acotada).
3. Grants explícitos: las tablas nuevas nacen cerradas (`alter default privileges` revocado).
4. Función: `revoke execute … from public, anon` **antes** de otorgar; `security definer` solo con
   `set search_path = public` (o `''`) y validación explícita.
5. Semilla idempotente en `supabase/seed.sql` (`on conflict do nothing`).
6. `npm run db:types` y extender `scripts/db-smoke.mjs` (hoy **no** cubre B2B ni desglose de tallas).

### 10.4 Migraciones

- Nombre `YYYYMMDDHHMMSS_descripcion_en_snake_case.sql`, en `supabase/migrations/`.
- **Nunca** edites una migración aplicada. Corrección = migración nueva.
- No apliques migraciones al remoto sin pedir aprobación (`npx supabase db push`).
- Los cambios de esquema van siempre como archivo; el MCP de Supabase es de inspección, no de DDL.

## 11. Frontend, diseño y accesibilidad

### 11.1 Patrones de rutas y datos

- `+page.server.ts` con `load` para datos y `actions` con nombre para mutaciones. No hay `+page.ts`
  ni `+layout.ts` universales; todo es servidor.
- Formularios con `method="POST"` real + `use:enhance`; el fallo regresa con
  `fail(400, { message })` y los mensajes por campo usan `FormMessage` (`role="alert"`, foco).
- Errores de página con `+error.svelte` (tienda) / panel; 404/503 con copy propio.
- No hay `export const prerender/ssr/csr` en las rutas: no los agregues sin motivo.

### 11.2 Sistema de diseño

- **Dos temas: día (predeterminado) y noche.** Noche se activa con `.dark` en `<html>`; un script
  inline en `src/app.html` lo aplica antes del primer paint para evitar flash. Los componentes usan
  **solo tokens**; no `dark:` salvo ajuste puntual.
- Tokens en `src/app.css` (`@theme inline`): `bg-background`, `bg-card`/`bg-surface`, `bg-surface-raised`,
  `text-foreground`, `text-muted-foreground`, `border-border` (mapea a `--line`), `bg-primary`,
  `text-gold` (texto), `bg-gold-fill` + `text-on-gold` (superficie), `bg-accent`, `text-sale`/
  `bg-sale`, `text-success|warning|danger`, `bg-overlay` para chips sobre fotos.
- Tipografía: `font-display` (Cinzel) para títulos; `font-sans` (Plus Jakarta Sans Variable) para
  todo lo demás. Precios: `font-bold tabular-nums` y `formatMoney`; oferta con el normal tachado +
  `sr-only` "antes".
- Componentes compartidos: `ProductCard` (swatches + agregar rápido), `ProtectedImage`,
  `ColorSwatches`, `OrderSummary`, `Seo`, `StoreHeader/Footer`, `CatalogFilters`, `CategoryHero`,
  `CategorySubnav`, `EmptyState`, `StockBadge`, `ReviewList`, `SizeGuide`, `SizeBreakdownPicker`,
  `GarmentUnitPicker`, `Panel`, `ExternalLink`; panel: `ProductForm`, `CategoryFields`,
  `DesignFileInput`, `FormMessage`, `OrderStatusBadge`. `ui/` es shadcn generado (button/input/label)
  salvo `ui/date-picker/DatePicker.svelte` (propio, bits-ui).
- `cn()` viene del paquete `cn` (`src/lib/utils.ts`): no agregues `clsx`/`tailwind-merge`.
- Íconos `@lucide/svelte` (18–20 px, `stroke-width={1.75}`).
- Toda vista con datos necesita estados **cargando** (skeleton `bg-surface-raised animate-pulse`),
  **vacío** (`EmptyState`) y **error** (mensaje + reintentar).
- Mobile-first: probar 375 px y 1280 px, grid 2/3/4 columnas, áreas táctiles ≥44 px. La tab bar fija
  de la tienda reserva `pb-16` en el layout.

### 11.3 Imágenes

- En la tienda solo se usan URLs `/img/...`: `ProtectedImage` recibe la URL ya resuelta desde el
  servidor (`src/lib/domain/store-product.ts`), con `image-guard` (sin arrastre/menú contextual),
  `loading="lazy"`/`eager` + `fetchpriority`, placeholder y capa anti-clic.
- Anchos permitidos: **solo 400, 800 y 1000**; `?v=<versión>` obligatorio (si no, 308). No inventes
  parámetros de transformación ni URLs de ImageKit en la tienda.
- Ningún path de `designs/` u `orders/` puede aparecer en HTML, JSON de `load` ni atributos `data-*`.
- En el panel, las URLs firmadas se generan en el servidor (`signedImageUrl`, expiración fija por
  periodo); no las generes en el navegador.

### 11.4 A11y, SEO y copy

- `lang="es-MX"`, tuteo, copy cercano; si falta texto real, escribe uno plausible y márcalo
  `TODO(copy)`.
- Skip-link, `aria-label` en iconos/swatches, `aria-pressed` en swatches, `aria-current="page"` en
  navs, foco visible global, anuncios `role="status"`/`role="alert"`.
- `<Seo>` (`src/lib/components/store/Seo.svelte`) para title/description/canonical/OG/Twitter;
  páginas privadas con `noindex`. **Ruta pública nueva ⇒ regístrala en `src/routes/sitemap.xml/+server.ts`
  y valora `robots.txt`.**
- `data-sveltekit-preload-data="hover"` en el body: no lo desactives.

### 11.5 Estado del navegador

`src/lib/stores/` con runes y clases reactivas: `cart.svelte.ts` (claves `ouroboros:carrito`,
máximo 50 líneas, valida al leer, merge por `lineKey`), `favorites.svelte.ts`
(`ouroboros:favoritos`, máx. 200, tolerante a storage bloqueado) y `theme.svelte.ts`
(`ouroboros:tema` = `dia | noche`). Sincroniza el tema con `app.html` y `<meta name="theme-color">`.

## 12. Seguridad (lo que revisa `revisor-seguridad`)

- **Secretos:** solo en servidor; nada privado en componentes/`load` de tienda. No imprimas `.env`.
- **Precios:** cualquier total/precio/descuento que venga del cliente se ignora y se recalcula.
- **Validación:** Zod o parser de dominio en todo endpoint/action; valida contra BD tallas, colores,
  stock, slugs, tipos activos y cantidades.
- **Admin:** guard por `route.id` en `hooks.server.ts`; comprobación de sesión con `getClaims()`; el
  rol sale solo de `app_metadata`; `no-store` + `noindex`. Las acciones del panel comprueban sesión
  por el guard; si algún día agregas remote functions, deben llamar `locals.getAdmin()` por su cuenta.
- **RLS:** nunca la desactives ni agregues grants amplios; lectura pública solo por columnas
  concedidas. Revisa que una tabla nueva no exponga datos personales (ver riesgo `b2b_prospects` en
  §16).
- **Imágenes:** nunca expongas diseños, rutas privadas ni URLs sin firma; respeta anchos/versiones.
  Los `+server.ts` de imagen que viven bajo `/admin/...` no comprueban sesión por sí mismos: heredan
  el guard de `hooks.server.ts`. Si creas uno fuera de `/admin`, verifica `locals.getAdmin()` a mano.
- **Subidas:** pasan por form actions del servidor, que validan tipo/tamaño/píxeles y suben a la
  carpeta privada con nombre seguro. Límites actuales: referencias de encargo ≤3 y ~1.4 MB c/u (total
  ≤4 MB en el navegador), fotos de producto ≤8, diseño PNG 400 px mínimo, 15 MB / 40 MP máximo.
  **Vercel rechaza cuerpos > ~4.5 MB:** por eso la importación sube una fila por request.
- **Rate limits:** se mantienen el mapa en memoria (primera capa) y la tabla `rate_limits` durable
  (IP compartida + topes por folio/WhatsApp). No los quites ni los relajes.
- **Seguimiento:** respuestas idénticas para folio inexistente o dígitos incorrectos; comparación en
  tiempo constante; 4 dígitos nunca en la URL.
- **`/api/pedidos`:** exige `content-type: application/json` (defensa CSRF), tope de cuerpo 32 KB y
  límites de cantidad/partidas de `parseCheckout`.
- **Archivos del usuario:** `cleanText` elimina caracteres de control/bidi en textos libres; no lo
  saltes en formularios nuevos.

## 13. Pruebas

- Framework: **Vitest 4** con dos proyectos en `vite.config.ts`:
  - `server` (Node): `src/**/*.{test,spec}.ts` salvo `*.svelte.*`; incluye `src/lib/server`.
  - `client` (Playwright Chromium headless): solo `src/**/*.svelte.{test,spec}.ts`.
- Convención: `*.spec.ts` **junto** al módulo. Lógica pura en `src/lib/domain/*.spec.ts` es
  obligatoria para cualquier regla nueva (dinero, estados, validaciones, parsing).
- `expect.requireAssertions: true`: un test sin `expect` falla.
- Fixtures compartidos: `src/lib/domain/test-fixtures.ts` (`playera`, `row()`); no los importes desde
  la app.
- `vi.mock` solo en pruebas de servidor que necesitan simular BD/ImageKit (ver
  `src/lib/server/product-import.spec.ts`).
- Hay ~42 archivos `.spec.ts` (~250 casos); los ejemplos de `src/lib/vitest-examples/` son andamiaje.
- `npm run db:smoke` prueba RLS, folio concurrente, RPCs y límites **contra el remoto**: úsalo al
  tocar esquema/RPC/RLS y amplíalo cuando agregues una RPC. Hoy no cubre B2B ni desglose de tallas.
- No debilites una prueba para "hacerla pasar": si el comportamiento cambió a propósito, actualiza
  la prueba explicando por qué.

## 14. Flujo de trabajo y convenciones del repo

### 14.1 Ciclo de una tarea

1. Identifica el ítem (checklist spec §12, pedido del usuario o `odd/tasks`).
2. Lee spec §2 y la skill del área. Revisa `git status`/`git log`.
3. Si toca >3 archivos o es una feature: plan en `odd/tasks/<slug>.md` (§14.2).
4. Implementa: dominio puro + pruebas → servidor → rutas/UI. Pasos pequeños.
5. Verifica (§18). Si hay UI, revisa en navegador; si hay cierre de fase, lanza revisores.
6. Actualiza documentación/progreso (§14.6) y haz commit (§14.7).

### 14.2 Plan de trabajo `odd/tasks`

El repo usa `odd/tasks/<slug>.md` como contrato de tarea. Formato observable, en inglés:

```markdown
# Título de la feature

Objective: qué se construye y por qué. Status: **plan | in progress | done**.
Delivery: `ask-on-risk` (o `single-pr`). Test runner: `npm run test`, `npm run db:smoke`.

## Specs

- S1 — frase textual del usuario / ítem del roadmap.
- Assumptions: supuestos marcados que requieren confirmación.

## Architecture & Key Decisions (cuando aplica)

## Tasks

| ID  | Specs | Route  | Status | Evidence                   |
| --- | ----- | ------ | ------ | -------------------------- |
| T1  | S1    | inline | done   | commit / prueba / db:smoke |

Route evidence: … Risk: alto|medio|bajo (y por qué).

## Log

- L1 (AAAA-MM-DD, user): "frase textual del usuario".
```

- Mantén `Status`, `Evidence` y `Log` al día; el Log cita al usuario y las decisiones.
- Al cerrar, marca `Status: **done**` y deja evidencia verificable.

### 14.3 Verificación

- Gate mínimo: `npm run check` (0 errores/0 warnings), `npm run test` y lint de lo que tocaste
  (`npx prettier --check <archivos>` + `npx eslint .`). Ojo: `npm run lint` completo hoy falla por
  deuda de formato ajena (§5); no reformatees el repo entero.
- Toca esquema/RPC/RLS: regenera tipos y amplía/ejecuta `db:smoke` (con permiso).
- Toca UI: revisa en navegador a 375 px y 1280 px, tema día y noche, y estados cargando/vacío/error.
- Toca `vite.config.ts`, adapter, dependencias de servidor o `src/lib/server/assets`: corre
  `npm run build` (sharp y assets deben empaquetar).

### 14.4 Revisores (obligatorios al cerrar fase)

| Agente                                                                                               | Cuándo                                             | Qué busca                                                                        |
| ---------------------------------------------------------------------------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------- |
| `revisor-ui` ([`.claude/agents/revisor-ui.md`](./.claude/agents/revisor-ui.md))                      | Antes de cerrar cualquier tarea que cree/cambie UI | Tokens, tipografía, estados, responsive, a11y, Svelte 5, textos es-MX            |
| `revisor-seguridad` ([`.claude/agents/revisor-seguridad.md`](./.claude/agents/revisor-seguridad.md)) | Al cerrar cada fase y antes de deploy              | Secretos, precios, validación, RLS, admin, imágenes, subidas, seguimiento, abuso |

Son de solo lectura: reportan hallazgos con archivo/línea/riesgo y veredicto; **tú corriges** y
vuelves a pasar la revisión. No cierres una fase con hallazgos bloqueantes abiertos.

### 14.5 Dependencias y librerías

- No agregues dependencias sin necesidad clara y sin revisar la versión vigente (el paquete exacto de
  ImageKit es `@imagekit/nodejs`, el CSV se parsea propio en `src/lib/domain/csv.ts`, el ZIP con
  `fflate`).
- Prefiere lo que ya existe (`zod`, `bits-ui`, `@lucide/svelte`, `cn`, `sharp`).
- shadcn-svelte se genera con `npx shadcn-svelte@latest add <componente>`; los archivos de
  `src/lib/components/ui/` son generados: no los reescribas de cero.

### 14.6 Documentación y progreso

- **Decisiones de negocio nuevas** → spec §2 (tabla "Decisiones tomadas") y, si es feature, su
  `odd/tasks`.
- **Datos de negocio faltantes** → spec §13 ("Pendientes por definir").
- **Roadmap:** al terminar una casilla/fase, skill `progreso`: marca `- [x]`, actualiza el emoji de la
  fase y la cabecera del spec, y agrega **una fila por sesión** en §14 (fecha, fase, avance, notas).
  Actualiza también "Estado actual" de `CLAUDE.md` si cambió la fase.
- Si un cambio invalida una skill, actualízala en el mismo PR.

### 14.7 Git y entrega

- Ramas: `feat/<slug>` (o `fix/<slug>`); PR hacia `main`. El repo se trabaja en ramas de feature y se
  fusiona con PR.
- Commits: **Conventional Commits** (`feat(catalogo): …`, `fix(seguimiento): …`), en español por
  convención del proyecto (los commits recientes a veces están en inglés: no lo imites).
- Puedes hacer `git add`/`git commit` locales. **Pide aprobación explícita** antes de `git push`,
  `supabase db push`, `vercel`/deploy, `rm` destructivo o cualquier operación que toque el remoto o
  producción. Nunca `git reset --hard`, `git push --force` ni descartes cambios ajenos.
- No commitees `.env`, secretos, ni artefactos generados (`.svelte-kit/`, `node_modules/`).

### 14.8 Skills, agentes y MCP

**Skills de proyecto** (`.claude/skills/`; cualquier agente puede leer el `SKILL.md` como documento):

| Skill                                                                | Cuándo cargarla                                                          |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| [`ouroboros-ui`](./.claude/skills/ouroboros-ui/SKILL.md)             | Cualquier pantalla, componente o estilo                                  |
| [`ouroboros-pedidos`](./.claude/skills/ouroboros-pedidos/SKILL.md)   | Carrito, checkout, folio, estados, totales, pagos, WhatsApp, seguimiento |
| [`ouroboros-imagekit`](./.claude/skills/ouroboros-imagekit/SKILL.md) | Subidas, mockups, URLs firmadas, caché, protección de imágenes           |
| [`fase`](./.claude/skills/fase/SKILL.md)                             | Arrancar o continuar una fase del roadmap                                |
| [`progreso`](./.claude/skills/progreso/SKILL.md)                     | Marcar avance en el spec al terminar algo                                |

**MCP configurados** (`.mcp.json`):

- `svelte` (`https://mcp.svelte.dev/mcp`): consulta la documentación de Svelte 5/SvelteKit 3 y pasa
  los `.svelte` nuevos/modificados por su herramienta de autofix antes de cerrar.
- `supabase` (`https://mcp.supabase.com/mcp?project_ref=…`): **inspección de esquema y depuración de
  consultas**. Hoy el JSON dice `read_only=false`, pero la convención del proyecto es solo lectura:
  no ejecutes DDL ni escrituras por MCP; los cambios van como migración. Nunca lo apuntes a producción.

### 14.9 Feedback del sitio (Telegram → DSH)

`scripts/telegram-bot/` es el bot de feedback: recibe dudas y sugerencias de la tienda por Telegram
(texto o audio), las responde con `dsh --profile headless "<pregunta>"` (una ejecución por mensaje,
misma cuenta que la app, cwd = repo) y las registra en `docs/feedback/telegram.md` (append-only). No
modifica el sitio; los cambios se hacen después con aprobación. La allowlist es opcional: si
`TELEGRAM_ALLOWED_CHAT_IDS` está vacía atiende cualquier chat, con tope de 20 mensajes/hora por chat
(`TELEGRAM_MAX_MESSAGES_PER_HOUR`).

- Token y configuración: `~/.ouroboros/.env` (permisos 600, **nunca** en el repo).
- Instalación y operación: [`scripts/telegram-bot/README.md`](./scripts/telegram-bot/README.md)
  (LaunchAgent `com.ouroboros.telegram-bot`).
- Para atender pendientes: "lee `docs/feedback/telegram.md`, agrupa lo que siga en estado **nueva**,
  prioriza y propón cambios; si algo está claro, créalo como tarea en `odd/tasks`."
- Consumo: `/uso` en Telegram y `node scripts/telegram-bot/usage.mjs`; cada mensaje se registra en
  `~/.ouroboros/usage.jsonl` con los tokens de la proyección `tokenUsage` de DSH.
- El perfil `headless` del bot está especializado (sin herramientas, sin instrucciones de workspace,
  razonamiento bajo): solo responde desde el contexto del prompt. Para trabajo de código usa la app
  de DSH u otro perfil; `node scripts/telegram-bot/bot.mjs --selftest "pregunta"` mide sin Telegram.

## 15. Trampas conocidas

1. **`null` no es 0** en montos "por cotizar": `personalizacion`, `envio`, `anticipo_requerido`,
   `precio_final`.
2. **No calcules dinero en el cliente** ni aceptes precios del carrito; el servidor recalcula y la BD
   valida la fórmula.
3. **No hagas UPDATE directo de `orders.estado`/`total`/pagos**: usa las RPC de §10.2 o perderás la
   máquina de estados, el historial y los límites.
4. **`quote_order` puede fijar el `subtotal` de un pedido de catálogo** (parámetro `p_precio_final`,
   4.º; el 7.º es `p_desc_cupon`): no es el flujo normal; solo para cotizar encargos/manuales. No lo
   uses para "ajustar" totales.
5. **La oferta ya viene aplicada** en `ProductDetail.precioBase`; el recargo de talla se suma después
   y el mayoreo se modela como descuento. No dupliques descuentos.
6. **Fechas siempre en `America/Mexico_City`** para "hoy", mes y vencimientos de oferta; las fechas
   de pago se guardan a mediodía UTC para no cruzar de día.
7. **Folio solo por `next_folio`**: no lo generes en JS ni lo inventes en pruebas (usa folios
   temporales y bórralos).
8. **El stock no se descuenta solo**: se valida al pedir y se descuenta a mano al confirmar.
9. **No expongas rutas de ImageKit ni `design_id`**; la tienda solo recibe `/img/...` resueltas.
10. **Anchos de imagen 400/800/1000 y `?v=` obligatorio**; otro `w` da 400, `v` viejo da 308.
11. **`$env/*` está deprecado** (aún resuelve con warning): usa `$app/env/public` o `$app/env/private`
    y declara en `src/env.ts`.
12. **No hay `svelte.config.js`**: no lo crees ni muevas la config fuera de `vite.config.ts`.
13. **Importa con `#lib/...` y extensión `.js`** (TS) o `.svelte`; no uses `$lib`.
14. **Las migraciones aplicadas no se editan**; y las tablas nuevas nacen cerradas (RLS + grants).
15. **Cuerpos > ~4.5 MB los rechaza Vercel**: sube una fila/archivo por request (importación masiva,
    referencias de encargo).
16. **ImageKit tarda en indexar**: borrar justo después de subir puede fallar; existe el barrido de
    huérfanos (`orphans.ts`, gracia de 10 min) en el panel.
17. **El guard de `/admin` está en `hooks.server.ts`**, no en el layout (las actions no corren loads
    de layouts). Una pantalla de admin fuera de `/admin` no queda protegida automáticamente.
18. **La tienda usa cliente anónimo propio**: no metas `locals.supabase` (sesión) en `(store)`; una
    cookie se filtraría a respuestas cacheadas por CDN.
19. **El proyecto `client` de Vitest necesita Chromium de Playwright**; si `npm run test` falla por
    eso, instala el navegador (`npx playwright install chromium`) y vuelve a intentar.
20. **`db:smoke` escribe en el remoto** (llave secreta, filas/counters temporales): pide permiso y no
    lo corras en paralelo.
21. **Árbol de trabajo sucio**: hay features sin commitear; revisa `git status` antes de empezar y no
    descartes cambios del usuario.
22. **Docs desactualizados**: ver §16. Si algo del spec/skill choca, gana el código; corrígelo en el
    mismo PR.
23. **`npm run build` debe correr solo**: en paralelo con otra tarea pesada (lint/test) el module
    runner de Vite puede agotar sus 60 s y fallar sin que el código tenga un error.
24. **`npm run lint` recorre todo el repo (~3.5 min) y hoy falla por formato ajeno** (incluido un
    `.md` ya commiteado). No reformatees el repo entero: `npx prettier --write <tus archivos>` y
    `npx eslint .`.
25. **`npm run db:types` escribe con redirect de shell**: si `supabase gen types` falla, deja
    `src/lib/types/database.ts` truncado. Genera a un temporal (`> /tmp/db.ts`) y mueve el archivo.

## 16. Diferencias conocidas entre docs y código

Última revisión: 2026-11-10. Varias son deuda documental **preexistente**: corrígelas cuando toques
el área, no las propagues.

| #   | Documento dice                                                                                                             | Realidad en el código                                                                                                                     |
| --- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Spec cabecera: "Fase 3 en progreso / última actualización 22 oct 2026" (§12 llega a Fase 9)                                | El roadmap está en Fase 9 y hay features post-roadmap; el registro §14 se detuvo en 2026-10-22                                            |
| 2   | Spec §3: paleta oscura única y tipografía Inter (los radios sobrios son decisión de §2)                                    | Dos temas (día por defecto), Plus Jakarta Sans + Cinzel, tokens nuevos (`--line`, `--gold-fill`, `--overlay`, `--stage`) en `src/app.css` |
| 3   | Spec §7: escalas de mayoreo por volumen y cupones                                                                          | Descartados (spec §2 y F10); hoy: normal + mayoreo por tipo de prenda + oferta. `volume_pricing`/`coupons` son tablas muertas             |
| 4   | Spec §10: 25 tablas (el registro de Fase 1 dice 24), sin B2B ni pedidos manuales ni desglose de tallas                     | 30 tablas; B2B (`b2b_*`), `admin_create_order`, `custom_requests.tipo_producto/color/desglose_tallas`, `rate_limits`                      |
| 5   | Skill `ouroboros-pedidos` menciona `POST /api/encargos` y `POST /api/seguimiento`                                          | Son form actions: `/encargos ?/enviar`, `/seguimiento ?/buscar`/`?/resena`                                                                |
| 6   | Skill `ouroboros-imagekit` describe subida directa del navegador con `/api/admin/imagekit-auth`                            | No existe ese endpoint: las subidas pasan por form actions del servidor (`uploadImage` con la llave privada)                              |
| 7   | `revisor-seguridad` busca `$env/static/private`                                                                            | API real de SvelteKit 3: `$app/env/public` y `$app/env/private` + `defineEnvVars` en `src/env.ts`                                         |
| 8   | `CLAUDE.md` "Estructura de carpetas" lista `/api/encargos`, `/api/seguimiento`, "firmas de subida" y `folio.ts` en dominio | Solo existe `/api/pedidos`; el folio es SQL; faltan B2B, importación, etc. en el mapa                                                     |
| 9   | `CLAUDE.md` dice Supabase MCP "en solo lectura"                                                                            | `.mcp.json` tiene `read_only=false`; **trátalo como solo lectura igual** (regla de §14.8)                                                 |
| 10  | `odd/tasks` en inglés; docs/skills/UI en español                                                                           | Convención mixta no documentada: mantén el inglés solo dentro de `odd/tasks`                                                              |
| 11  | `.atl/skill-registry.md` apunta a otra ruta del checkout (`/Documents/ouroweb/ouroboros-web/…`)                            | Desactualizado; no lo uses como fuente                                                                                                    |
| 12  | `setup/app.css` describe el tema oscuro antiguo                                                                            | Obsoleto; la fuente es `src/app.css`                                                                                                      |
| 13  | `src/lib/index.ts` sugiere ser el barrel de `#lib`                                                                         | Está vacío; el alias viene de `package.json`                                                                                              |
| 14  | `README.md` como entrada del proyecto                                                                                      | 4 líneas sin instrucciones                                                                                                                |
| 15  | Commits recientes en inglés/sin scope                                                                                      | La convención documentada es Conventional Commits en español con scope                                                                    |

**Riesgos técnicos detectados (no son bugs confirmados en producción; verificar antes de tocar):**

- `anon` tiene `grant select` de tabla completa sobre `b2b_prospects` y la política solo filtra
  `activo`: podría exponer `empresa`, `contacto`, `whatsapp` y `logo_imagekit_path` de prospectos
  activos. Revisar/acotar por columnas al tocar B2B.
- `quote_order` permite sobrescribir `subtotal` de pedidos de catálogo (rompe "subtotal = suma de
  partidas", que solo garantiza `create_order`).
- `create_order` no revalida que precios y cantidades correspondan al catálogo; solo que el subtotal
  cuadre (las constraints de `order_items` impiden valores negativos/cero, no precios inventados). La
  barrera es `buildOrderLines`.
- `db:smoke` no cubre B2B, desglose de tallas ni varias RPC de admin nuevas.

## 17. Pendientes de negocio

Datos que **no existen** todavía y no se deben inventar. Usa `TODO(negocio):` y anótalos en spec §13:

- Logo original en PNG transparente/SVG y su versión simplificada.
- Datos bancarios para el anticipo; dirección y horarios del taller.
- Medidas reales de la guía de tallas.
- Precios de Sudadera, recargos por talla y piezas mínimas de mayoreo (`TODO(negocio)` en
  `supabase/seed.sql`; el mínimo de mayoreo también en `src/lib/domain/store-product.ts`).
- Tipos de encargo y su "desde $X" (`TODO(negocio)` en
  `src/routes/admin/(panel)/tipos-de-encargo/+page.svelte`).
- Fotos de prenda base de sudadera (las de playera ya están registradas).
- Dominio propio y copy del footer (`TODO(copy)` en `src/lib/components/store/StoreFooter.svelte`).
- Decidir si confirmar un pedido exige que el anticipo pagado cubra `anticipo_requerido`.

## 18. Checklist de cierre

Antes de dar una tarea por terminada:

- [ ] `npm run check` sin errores ni warnings.
- [ ] Lint de tus archivos limpio: `npx prettier --check <archivos>` + `npx eslint .`. (`npm run lint`
      completo puede seguir rojo por el `.md` ajeno preexistente; no reformatees archivos ajenos.)
- [ ] `npm run test` en verde; pruebas nuevas para la regla nueva.
- [ ] Si tocaste UI: navegador a 375 px y 1280 px, ambos temas, estados cargando/vacío/error, foco y
      áreas táctiles.
- [ ] Si tocaste endpoints/RLS/imágenes/uploads: `revisor-seguridad` aprobado (o hallazgos resueltos).
- [ ] Si tocaste UI: `revisor-ui` aprobado (o hallazgos resueltos).
- [ ] Si tocaste esquema/RPC: migración nueva, `npm run db:types`, `npm run db:smoke` (con permiso) y
      smoke ampliado si aplica.
- [ ] Si tocaste `vite.config.ts`, adapter, `sharp` o assets de servidor: `npm run build` OK.
- [ ] Docs al día: spec §2/§13/§14, `odd/tasks` con Status/Evidence/Log, skills y este archivo si
      cambiaste una convención.
- [ ] Commit(s) con Conventional Commits en español; sin secretos ni artefactos.
- [ ] Aprobación explícita para push/deploy/migración remota.

---

**Mantenimiento de este archivo:** es la guía de trabajo del repositorio; si algo aquí deja de ser
cierto, corrígelo en el mismo cambio que lo invalidó y actualiza la fecha de revisión. Para dudas de
Svelte 5/SvelteKit 3, consulta primero el MCP de Svelte; para el esquema, el MCP de Supabase (solo
lectura).
