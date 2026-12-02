# Encargos: Productos Populares & Selección Individual por Prenda

Objective: Modernize the customer custom requests flow (`/encargos`) so the most popular products (Playera, Sudadera, Taza, Pulseras) have dedicated top-level selection cards, and clothing orders allow configuring color and size individually for every single unit. Status: **done**. Delivery: `ask-on-risk`. Test runner: Vitest (`npx vitest run --project server`), `npm run check`.

## Specs

- **S1 — Top-Selling Product Cards**:
  - Replace abstract archetypes with dedicated, visual selection cards for the 4 top-selling products:
    1. **Playera** (100% algodón, corte clásico)
    2. **Sudadera** (Hoodie con gorro o cuello redondo)
    3. **Taza** (Cerámica blanca, mágica o peltre)
    4. **Pulseras** (Bordadas, tela o tejidas)
    5. **Otro producto** (Termos, gorras, stickers o idea libre)
  - Clear icon, title, description, and selected state with gold brand styling.

- **S2 — Individual Color & Size Selection per Unit (Clothing)**:
  - For clothing (`Playera` and `Sudadera`), customers configure each garment unit individually:
    - Prenda #N card:
      - Size pills (`CH`, `M`, `G`, `XG`, `XXG`).
      - Color swatches with circular indicator and color label.
      - Quick "Duplicar" action to duplicate that exact garment configuration.
      - "Eliminar" action when more than 1 unit exists.
    - "+ Agregar otra prenda" button to add more units.
    - Live piece tally and total count.

- **S3 — Non-Clothing Product Streamlined Configuration**:
  - For `Taza` and `Pulseras`:
    - Quantity selector with quick increment/decrement.
    - Optional color/finish field with quick suggestion chips (e.g. "Blanca clásica", "Mágica", "Negro mate" for tazas; "Negro con dorado", "Bordada multicolor" for pulseras).
  - For `Otro producto`:
    - Product title input + quantity + optional finish/details + optional custom request type link.

- **S4 — Domain Layer & WhatsApp/Admin Fidelity**:
  - Extend `SizeBreakdownItem` in `src/lib/domain/custom-request.ts` to support optional `color`.
  - Add pure helper `aggregateGarmentUnits` to aggregate unit items into `desglose_tallas`, unique `color` string, and total `cantidad`.
  - Enrich WhatsApp notification in `src/lib/server/custom-orders.ts` and admin panel display in `/admin/pedidos/[id]` to show per-size colors.
  - Preserve `localStorage` draft saving and backward compatibility for legacy drafts.

## Tasks

| ID  | Specs      | Route  | Status | Description                                                                                                                                                   |
| --- | ---------- | ------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T1  | S4         | inline | done   | Extend `custom-request.ts`: add `color` to `SizeBreakdownItem` & schema, implement `aggregateGarmentUnits()`, and add unit tests in `custom-request.spec.ts`. |
| T2  | S2         | inline | done   | Build `src/lib/components/store/GarmentUnitPicker.svelte` with unit cards, size buttons, color swatches, duplicate and delete actions.                        |
| T3  | S1, S2, S3 | inline | done   | Redesign `/encargos` with top product selection cards, unit picker for clothing, simplified controls for non-clothing, live summary, and draft sync.          |
| T4  | S4         | inline | done   | Enrich WhatsApp message formatting in `custom-orders.ts` and admin visualization in `/admin/pedidos/[id]`.                                                    |
| T5  | S1–S4      | inline | done   | Verification: Vitest suite green, `svelte-check` 0 errors / 0 warnings, formatting clean.                                                                     |

## Log

- L1 (2026-11-06, user): "en el flujo de hacer un encargo quiero que los productos mas vendidos tengan su propio cuadrito de selcción en el tipo de producto (playera, taza, sudadera,pulseras) y para cada unidad (si es ropa) se pueda escoger individualmente el color y la talla"
- L2 (2026-11-06): Implemented T1-T5 cleanly and verified across Vitest, svelte-check, and ESLint/Prettier.
