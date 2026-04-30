# Phone Shop MS — Progress

Last updated: 2026-04-11

## Completed

### Core commerce + inventory
- Implemented real 15-minute reservation/price-lock flow for checkout:
  - Creates a reservation per product for 15 minutes during order creation.
  - Cleans expired reservations and blocks checkout if another user is holding the item.
  - Finalizes on payment success by marking `Order=PAID`, `Product=SOLD`, and removing reservations.
  - Updated to support `Product.quantity` by reserving per customer and decrementing quantity on payment (marks SOLD only when quantity reaches 0).
- Implemented Batch system in DB and UI:
  - Batch create/list with real DB persistence.
  - Manual batch creation flow (no auto-create on add).
  - Batch search and selection in Inflow.
  - Batch is editable (name/origin/expected devices) and deletable (safe unlinking products first).
- Inventory Inflow is DB-backed:
  - Adds inventory items to a selected batch.
  - Optional unit identifier (serial/IMEI). Identifier is not used for device lookup anymore.
  - Uploads real device photos (saved locally) and stores cover image path on product.

### Mobile device catalog integration (non-IMEI)
- Integrated local GSMArena scraper service (`mobile-specs-api`) via server-side proxy routes:
  - Search + details are fetched from the local service.
  - Service base URL is auto-detected across ports `4000..4010` and can optionally auto-start.
- Inflow catalog lookup UX improvements:
  - Debounced AJAX search while typing.
  - Dropdown closes on outside click.
  - After selection: clears search box and hides dropdown.
  - Added Change/Remove controls for the selected device.
- Storage + RAM selection:
  - Uses fixed preset lists (common storage and RAM types) instead of relying on API-provided variants.
  - Stores selected `storage` + `ram` on the product and includes them in `specs`.

### Currency + pricing
- Added FX-rate integration using the free exchange API (no keys):
  - Server route fetches rates (cached) from the exchange API.
  - Inflow auto-loads CNY→GHS rate and allows refresh.
- Pricing now reflects quantity:
  - Estimated cost totals and retail totals multiply by quantity in UI summary.

### Quantity handling
- Added `Product.quantity` (default 1) and stores it per product record.
- Inflow supports adding quantity in one action.
- Identifier rule enforced:
  - If `quantity > 1`, identifier must be empty (identifier is unique per unit).
- Batch “items” counters now represent the sum of product quantities (not number of rows).

### Auth + navigation polish
- Added top-bar logout and session-based profile menu.
- Fixed role-based redirect so customers don’t get bounced to staff dashboard.
- Middleware now blocks staff routes for customer sessions (redirects to storefront).

### Build + correctness fixes
- Fixed Next.js prerender errors for routes that use `useSearchParams` by moving the logic into client subcomponents wrapped in `Suspense`:
  - `/auth/login`
  - `/products/compare`
- Fixed build/type issues:
  - Removed unsupported Prisma search filter options for MySQL.
  - Fixed Zod v4 error handling (`issues`).
  - Removed incompatible PrismaAdapter typing (credentials + JWT flow doesn’t require an adapter).
- Dev troubleshooting:
  - If pages render without styling, clear the `.next` directory and restart the dev server (stale build artifacts can break `/_next/static/*` assets).

### “Demo → Real” conversions already done
- Batches list page (`/batches`) now lists real batches from DB, supports create/edit/delete, and links into batch details.
- Batch details page (`/batches/[id]`) now reads real batch + products and shows real stats.
- Batch details enhancements:
  - Manifest export (CSV) from the real batch inventory list.
  - Batch update modal supports editing `name/origin/eta/expectedCount` and bulk status transitions (China → In Transit → Ghana Hub).
- Notifications page now reads a real feed derived from DB tables (batches/orders/products) instead of static demo arrays.
- Order tracking page (`/orders/track/[id]`) now reads timeline events from DB and uses real delivery address + products list (no hardcoded timeline).
- Product compare page (`/products/compare`) now loads real products from DB (defaults to latest, or accepts `?ids=`).
- Agent fulfillment page (`/agent/fulfillment`) now uses real DB pickup queue, lookup, and delivery completion (writes order events).
- Dashboard page (`/dashboard`) now uses real DB aggregates (inventory quantities/values, paid revenue, last-7-day inventory activity) instead of hardcoded profit placeholders.
- Inventory Inflow now only shows editable batches (hides in-transit/processed batches from the batch picker).
- Search page (`/search`) now loads real products by default, supports searching by IMEI/identifier + batch code/name, and provides actions (view, copy ID, export CSV).
- Search page now uses a table layout and supports View/Edit/Delete actions for products.
- Product detail page (`/products/[id]`) now loads real product data and supports “Buy Now” using the real checkout flow.
- Staff admin page (`/admin/staff`) now loads real staff from DB and supports creating staff accounts.
- Profile page (`/profile`) now uses real session + DB-backed customer overview (orders, spend, active reservations) and removes demo data.
- Profile now supports saving customer phone (WhatsApp number) and WhatsApp opt-in for notifications.
- Ghana Hub admin page (`/admin/ghana`) now reads real DB incoming batches (in transit) and can mark a batch as received (moves items to `GHANA_HUB`).
  - On “Mark Received”, queues a WhatsApp summary message to `WHATSAPP_SUPPORT_NUMBER` (if configured).
  - Ghana hub/store location defaults updated to Kumasi (not Accra) across admin + batch flows.
- AI Support page (`/admin/ai-support`) now reads real WhatsApp logs from DB and can queue outbound messages (still no ticket/sentiment model).
- RMA Management page (`/logistics/rma`) now shows a DB-backed list of RMA items and supports updating status/location (e.g. move back to `GHANA_HUB`).
- Delivery prices (`/logistics/delivery`) now provides DB-backed CRUD for delivery options (Pickup/Delivery, fee, timeframe, active toggle).
- Settings (`/settings`) now allows managing warehouses (locations) and inventory uses a select instead of free-text.
- Checkout (`/checkout`) now loads delivery options from DB, requires a customer phone for WhatsApp updates, and creates Paystack checkout with delivery fee included.
- Receipt (`/orders/receipt/[id]`) and tracking (`/orders/track/[id]`) now display the stored delivery method/fee/address (no hardcoded delivery labels).
- Orders list (`/orders`) now avoids dynamic Tailwind class names and uses session-backed order loading for security.

- Storefront enhancements:
  - Cart icon + modal (local cart), product view icon, and back-to-top button.

## Database / Schema changes made

### Product
- Identifier:
  - Replaced “IMEI required” with `identifier` optional (unique).
  - Field is mapped to the existing DB column name `imei` for compatibility.
- Added:
  - `quantity: Int @default(1)`
  - `storage: String?`
  - `ram: String?`

### Batch
- Added:
  - `expectedCount: Int?` (optional expected devices)
  - `name: String?` (optional label)

### User
- Added:
  - `phone: String? @unique` (WhatsApp-sendable number in international format, e.g. +233…)
  - `whatsAppOptIn: Boolean @default(true)`

### Delivery / Orders
- Added:
  - `DeliveryOption` table and `DeliveryType` enum
  - Order snapshots for delivery (`deliveryFee`, `deliveryName`, `deliveryTimeframe`, `deliveryType`) and optional `deliveryAddress`

### Reservation / Orders / Payments
- Reservation model added and wired into:
  - order create
  - payment verify
  - paystack webhook
- Added `OrderEvent` model and wired into:
  - order create (order processed event)
  - payment verify + paystack webhook (payment confirmed event)
  - rider status updates (dispatched/delivered events)
 - Added `Reservation.quantity` and changed uniqueness to allow per-customer reservations for quantity-based products.

## Current behavior decisions (intentional)
- IMEI/identifier is not used to lookup device specs.
  - Device specs come from the catalog service.
  - Identifier is optional and used only for internal tracking.
- Quantity is stored as a single product row with `quantity`, not multiple rows.

## Remaining work (“integrations yet to finish”)

### Replace remaining demo UI sections with real data
- WhatsApp sender/provider
  - Admin UI is DB-backed (logs + queue) and includes a manual “Process Queue” action that marks queued messages as sent (simulated sender).
  - Still needs a real provider integration to deliver WhatsApp messages externally (Baileys/Cloud API/etc.).

### Missing domain data models / features to support the above
- Notification model (optional):
  - Current Notifications page derives a feed from other tables.
  - If you want archiving, read/unread, channels, etc., add a first-class `Notification` table.
- Fulfillment assignments:
  - Add fields to track which staff/agent handled the delivery, scan events, and audit history.
- Media storage (optional enhancement):
  - Current uploads are local to `/public/uploads/...`.
  - If you want cloud storage (S3/R2/etc.) and multi-image products, add a `ProductImage` table and storage adapter.

### Operational / setup items
- Ensure `mobile-specs-api` service is running for catalog search (or enable auto-start config).

## Notes / Next recommended order
1. Implement WhatsApp sender/provider to process queued outbound messages.
