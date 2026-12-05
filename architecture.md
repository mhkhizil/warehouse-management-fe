# Frontend Architecture — NZ Auto WMS

> **This file is the single source of truth for how code is structured in this repo.**
> Read it before adding or completing a feature. `src/core/architecture.md` and
> `src/core/README.md` are early drafts kept for history — where they disagree with
> this document, **this document wins**.

---

## 1. Scope

This document describes **how a domain section is built end-to-end** in the
frontend (`warehouse-management-fe`), how it maps onto the NestJS backend
(`../warehouse-management`), and the conventions every new prompt/PR must follow.

A section is "complete" only when **all five layers + the UI + i18n + backend
contract** are done (see §7 checklist).

---

## 2. Stack

| Concern | Choice |
| --- | --- |
| UI | React 19 + TypeScript, Vite 8 |
| Styling | Tailwind CSS v4, shadcn-style primitives in `src/components/ui` |
| Animation | framer-motion |
| Routing | react-router-dom `createBrowserRouter` (`src/lib/routes.tsx`) |
| HTTP | axios wrapped by `HttpClient` (CSRF + auth aware) |
| i18n | i18next + react-i18next (`en`, `my`) |
| Forms | controlled React state + `PasswordInput` / validation helpers (`src/lib/validations`) |
| Toasts | `useToast()` (`src/hooks/use-toast.ts`) |
| Realtime | pusher-js (`src/core/infrastructure/services/PusherService.ts`) |

---

## 3. Layer map (Onion / Clean Architecture)

```
src/
├── core/                                  ← the domain section machinery
│   ├── domain/                            ← L1: pure business model, no framework, no axios
│   │   ├── entities/                      Customer, Supplier, User, Item, CustomerDebt, SupplierDebt
│   │   ├── repositories/                  I<Section>Repository   (data contracts)
│   │   ├── services/                      I<Section>Service      (business contracts)
│   │   └── types/                         shared domain types
│   ├── application/                       ← L2: orchestration + DTOs
│   │   ├── dtos/                          <Section>DTO.ts (+ <Section>DTOMapper)
│   │   └── services/                      <Section>ManagementService / <Section>Service
│   ├── infrastructure/                    ← L3: I/O implementations
│   │   ├── api/HttpClient.ts              axios instance: baseURL, JWT, CSRF, 401 handling
│   │   ├── api/constants.ts               API_ENDPOINTS (single place for every URL)
│   │   ├── repositories/Api<Section>Repository.ts
│   │   ├── services/                      PusherService, DebtAlertService, TokenManagementService
│   │   └── di/container.ts                the DI container (singleton)
│   └── presentation/                      ← L4: React bindings
│       └── hooks/use<Section>Management.tsx
├── components/
│   ├── ui/                                dumb design-system primitives
│   ├── reassembledComps/                  app-wide composites (DataTable, Modal, FormModal,
│   │                                      Header, StatsGrid, SearchSorts, PasswordInput, …)
│   ├── <section>/                         section widgets (columns, actions, modals)
│   └── layout / dashboard / theme / debt-alerts
├── pages/                                 ← L5: route-level screens (thin orchestration)
├── hooks/                                 useDataLoader, useExport, use-toast, use-mobile
├── lib/                                   routes, guards, i18n, cookies, utils, validations
└── config/                                runtime config (pusher)
```

### Dependency rule (never violate)

```
presentation (pages, hooks, components)
        ↓
application (services, DTOs)
        ↓
domain (entities, interfaces)
        ↑
infrastructure (Api*Repository, HttpClient)  ← implements domain interfaces
```

* `domain` holds the entities + contracts. Practical exception used across this repo:
  domain interfaces reference the request/response **DTO types** from
  `application/dtos` (e.g. `IUserRepository.createUser(dto: CreateUserDTO)`), so
  `domain → application/dtos` type-only imports are accepted. Domain never imports
  implementations, axios, React or services.
* `application` imports `domain` (+ its own DTOs).
* `infrastructure` implements `domain` interfaces and may import `domain` + DTOs.
* `presentation`/`pages` must **never** call `HttpClient`/axios/`API_ENDPOINTS` directly —
  always go through a hook → service → repository.
* Rule of thumb: if a page needs data, it gets it from a `use*Management` hook.

### DI container

`src/core/infrastructure/di/container.ts` instantiates everything once:

```ts
const container = new Container();               // creates HttpClient first
container.resolve<IUserService>("userService");  // → UserManagementService(ApiUserRepository)
```

Registered keys: `httpClient`, `userRepository`, `authRepository`, `customerRepository`,
`supplierRepository`, `supplierDebtRepository`, `customerDebtRepository`, `authService`,
`userService`, `customerService`, `supplierService`, `supplierDebtService`, `customerDebtService`.

**A new section is not "wired" until its repository + service are registered here.**

---

## 4. Canonical section anatomy

Every completed section (Customers, Suppliers, Customer Debts, Supplier Debts, Users)
has exactly this shape. Use it as a template.

| # | File | Purpose |
| --- | --- | --- |
| 1 | `core/domain/entities/<X>.ts` | class entity, normalises API → domain, `isValid()`, tiny behaviour (`isAdmin()`) |
| 2 | `core/domain/repositories/I<X>Repository.ts` | one method per backend endpoint |
| 3 | `core/domain/services/I<X>Service.ts` | business operations incl. composed ones (`search…`, `get…WithOverdueDebts`) |
| 4 | `core/application/dtos/<X>DTO.ts` | request/response DTOs + `<X>DTOMapper` (`toDomainListResponseDTO`, `fromCreateDTO`, …) |
| 5 | `core/application/services/<X>Service.ts` | validation + orchestration; throws `Error(msg, { cause })` |
| 6 | `core/infrastructure/repositories/Api<X>Repository.ts` | endpoint calls, response normalisation, error propagation |
| 7 | `core/presentation/hooks/use<X>Management.tsx` | state (`items`, `total`, `isLoading`, `error`) + `useCallback` actions; returns an explicit `Use<X>ManagementReturn` interface |
| 8 | `components/<section>/*` | `columns`, `actions`, `modal` (+ `index.ts` barrel) |
| 9 | `pages/<X>.tsx` | screen: `Header`, `SearchSorts`, `DataTable`, modals, toasts, export |
| 10 | `hooks/useDataLoader.ts` + `hooks/useExport.ts` | add a `use<X>DataLoader` / `use<X>Export` branch |
| 11 | `lib/routes.tsx` + `lib/lazy-pages.tsx` | route (+ `AdminGuard` when admin-only) |
| 12 | `lib/i18n/locales/{en,my}.json` | **both** locale files, same key set |

Reference implementations to copy from: **Items** (list + CRUD + detail modal with
sub-resources: BOM, availability and serialized units), **Users**, **Suppliers**
(smaller surface), **CustomerDebts** (richest: by-type tabs).

---

## 5. Backend contract (what the FE may call)

Backend base URL: `VITE_API_URL` (default `http://localhost:3000`).
Auth: `Authorization: Bearer <jwt>` (set by `HttpClient`); the CSRF token is attached
automatically for `POST/PUT/PATCH/DELETE`.

**Two response envelopes are in use:**

| Modules | Envelope | Unwrap |
| --- | --- | --- |
| most modules (`customers`, `suppliers`, `debts`, `User`, `auth`) | `{ message, code, data }` (`CoreApiResonseSchema`) | check `code === 200`, read `data` |
| `items` (and anything in `application/dtos/common/api-response.dto.ts`) | `{ success, message, data, error?, timestamp }` (**no `code`**) | check `success !== false`, read `data` |

`ApiItemRepository.unwrap()` accepts both, so a backend change cannot silently break the
page. When adding a module, **check the controller's return type first.**

| Backend module | Routes | FE status |
| --- | --- | --- |
| `auth` | `POST /auth/login`, `POST /auth/register` (JWT + AdminGuard) | ✅ login + **user registration** (`useAuth().register`) |
| `User` | `GET /User`, `GET /User/getUserById?id=`, `GET /User/getUserList` (**admin only**), `PUT /User/update?id=`, `PUT /User/profile`, `DELETE /User/:id`, `POST /User/upload-profile-image` | ✅ complete (no create endpoint — users are registered) |
| `customers` | 11 routes (CRUD + soft delete + restore + with-debts + email/phone lookup) | ✅ complete |
| `suppliers` | 11 routes (same shape) | ✅ complete |
| `debts` | 16 routes (CRUD, settle, mark-alert-sent, 4 × by-type, summary) | ✅ complete |
| `supplier-debts` | 11 routes (CRUD, settle, alert-sent) | ✅ complete |
| `items` | **18 routes across two controllers** — `items.controller.ts` (12): CRUD (`POST /items`, `GET /items`, `GET /items/all`, `GET /items/:id`, `GET /items/name/:name`, `PUT/DELETE /items/:id`), sub-items + BOM (`GET /items/:id/sub-items`, `GET/POST /items/:id/components`, `DELETE /items/:id/components/:componentItemId`), `GET /items/:id/availability`; **`item-units.controller.ts` (6)**: `POST/GET items/:id/units`, `GET item-units/:id`, `POST item-units/:id/install\|detach\|scrap` | ✅ complete (`Inventory` page) |
| `stocks` | 9 | ⛔ constants only (no page; stock is read/written through the item payload) |
| `transactions` | 10 (+3 refunds under `/transactions/:id/…`) | ⛔ constants only — `Orders` page is mock data |
| `refunds`, `payment-accounts`, `financial-reports` | 7 / 8 / 3 | ⛔ not started (`Dashboard` is mock) |
| `debt-alerts` | `POST /trigger`, `POST /reset-flags`, `GET /status` | ⚠️ FE `DEBT_ALERTS` constants point at non-existent routes; live alerts arrive via Pusher |

### Hard rules discovered from the backend

1. **Users are registered, not created.** `POST /User` is intentionally *not exposed*
   (commented out in `users.controller.ts`); the only way to add a user is
   **`POST /auth/register`** (`JwtGuard` + `AdminGuard`, argon2 hashing,
   `name` → Prisma `username`). The Users page therefore calls
   `useAuth().register({ name, email, phone, role, password })`.
   `API_ENDPOINTS.USERS.CREATE` (`"/User"`) and `ApiUserRepository.createUser` are
   legacy leftovers — **do not wire new UI to them**.
2. `GET /User/getUserList` returns `{ users, totalCounts }` and throws **403 for non-admins** —
   therefore the `/users` route is wrapped in `AdminGuard`.
3. `DELETE /User/:id` rejects deleting your own account (`DeleteUserUseCase`).
4. The backend requires `name`, `email`, `phone` (unique), `role`, `password` to register a user.
5. Pagination params are **`skip` + `take`** everywhere (not `page`/`limit`).
6. The global `ValidationPipe` runs with `whitelist: true` (no `forbidNonWhitelisted`), so an
   unknown query param is silently dropped — a typo in a query name fails *silently*.
   Verify param names against the controller before shipping.
7. `UserEntity.toEntity()` maps Prisma `username → name`, `createdAt → createdDate`,
   `updatedAt → updatedDate`. FE DTOs use those mapped names.
8. **`items` / `item-units` guards are `JwtGuard` only** (no `AdminGuard`) — every
   authenticated user can create/update/delete items and manage units, so the Inventory
   page has no admin gating and its CSV export is not admin-only.
9. `GET /items` filters: `skip`, `take`, `name`, `brand`, `type`, `isSellable`,
   `parentItemId`, `topLevelOnly` (name/brand/type are case-insensitive `contains`).
   **No `sortBy`/`sortOrder`** — the repository orders by `createdAt: 'desc'`, so the page
   keeps that order until the user clicks a column (then it sorts the current page only).
10. Paginated payload: `{ data, total, page, limit, totalPages, hasNextPage, hasPrevPage }`
    with `page = floor(skip / take)` (**0-based**).
11. `POST /items` requires `name` + `price`; optional `brand`, `type`, `isSellable`,
    `remarks`, `parentItemId`, `initialQuantity`, `refillAlert`, `trackingMode`
    (`QUANTITY | SERIAL`). Name is unique (case-insensitive) and `parentItemId` must exist.
12. **`initialQuantity` and `refillAlert` are create-only.** They create the `Stock` row
    (`quantity`, `refillAlert`, `lastRefilled = now()`); `PUT /items/:id` does not have
    those columns, so sending them would reach Prisma as unknown item fields.
13. `PUT /items/:id` additionally accepts `stockQuantity` (creates or updates the stock row)
    and `trackingMode`; both are validated with `IsPositive()` / enum, and
    `trackingMode` transitions are guarded → SERIAL only when stock is 0, QUANTITY only when
    no `IN_STOCK`/`INSTALLED` units remain. Parent changes go through a cycle guard.
14. `DELETE /items/:id` is a **soft delete** (`isDeleted = true`) and is **refused while the
    item has sub-items** — the UI disables the delete action for such rows.
15. `ItemResponseDto` nests `stock: [{ id, itemId, quantity, lastRefilled, refillAlert }]` and
    `subItems: ItemResponseDto[]`. The `Item` entity flattens them into `stockQuantity`,
    `refillAlert`, `lastRefilled`, `getStockStatus()`, `isSerial()`.
16. `GET /items/:id/availability` — SERIAL items count by physical units: `onHand = inStockUnits`,
    `drift = stock - inStockUnits`; QUANTITY items use the stock row. `buildableFromParts` is the
    min of `floor(onHand / requiredPerUnit)` over **required** (non-optional) BOM lines and
    `effectiveAvailable = onHand + buildableFromParts`.
17. **Serialized units** (`ItemUnitStatus`: `IN_STOCK | INSTALLED | SOLD | RETURNED | SCRAPPED`):
    - `POST items/:id/units` `{ serials: string[] }` → only for `trackingMode = SERIAL`,
      rejects duplicates, and **increments the stock row** (units and stock stay in sync).
    - `POST item-units/:id/install` `{ parentUnitId }` → unit and parent must be `IN_STOCK`,
      parent item must be SERIAL, and the unit's item must be in the parent's BOM; it
      **decrements the component's stock**.
    - `POST item-units/:id/detach` → only `INSTALLED` units; `POST item-units/:id/scrap`
      `{ reason? }` → only `IN_STOCK` units.
18. BOM lines arrive as
    `{ id, parentItemId, componentItemId, quantity, isOptional, sortOrder, onHand, componentItem: { id, name, brand, type } }`
    — the mapper flattens `componentItem.name → componentName`. Adding a component rejects
    self-reference, duplicates (`@@unique(parentItemId, componentItemId)`) and cycles.

---

## 6. Conventions

### Errors
* Repository: call the API and **propagate** failures. Never return an empty list on error.
* Extract the API message with axios, exactly like `ApiAuthRepository.login`:
  ```ts
  const apiMessage = axios.isAxiosError<{ message?: string }>(error)
    ? error.response?.data?.message
    : undefined;
  throw new Error(apiMessage ?? "Fallback message", { cause: error });
  ```
* Service: validate **before** the call, then `throw new Error("…", { cause: error })`.
* Hook: `catch` → `setError(message)` → re-`throw` when the caller needs to react.
* Page: `try/catch` → `toast({ title: t("common.error"), description: message, variant: "destructive" })`.
* **Never** use `alert()` / `confirm()` — use `toast` + `ConfirmModal`.

### Validation & passwords
* Policy: **≥ 6 characters** and **≥ 80 % strength** — `calculatePasswordStrength()` /
  `checkPasswordStrength()` in `src/lib/utils/password.ts` (4 of 5 rules).
  The numeric constants currently live in `src/lib/validations/auth.ts`
  (`PASSWORD_MIN_LENGTH = 6`, `MIN_PASSWORD_STRENGTH = 80`) and are duplicated inside
  `AuthService.register` / `UserManagementService.updateProfile`.
* Visualise the policy with `<PasswordInput />` (strength bar + requirement checklist);
  the service is still the source of truth and the backend re-validates.
* Required-field checks belong in the service/DTO; a modal may also disable its submit
  button while the form is obviously incomplete.

### i18n
* Keys live in `src/lib/i18n/locales/en.json` **and** `my.json` — same key set, always.
  Namespaces: `common`, `navigation`, `customers`, `suppliers`, `users`, `profile`,
  `password`, `language`.
* Never hardcode user-visible English in JSX; add the key to both files.
* Dates/numbers: `useDateFormatter()` (`formatDate`, `formatDateLong`).

### Admin gating (defence in depth)
1. Route level: `AdminGuard` (`src/lib/guards.tsx`) around admin-only pages.
2. Component level: `DataTable` `currentUser` + `Action.adminOnly` / `Action.disabled(item)`.
3. Handler level: explicit `if (!currentUser?.isAdmin()) { toast(...); return; }`.
4. The backend is the real gate — the FE never assumes its own checks are enough.

### Tables, search, sort, pagination
* `DataTable` + `SearchSorts` + `useFilterIndicators` are the standard trio.
* **Pagination lives in `DataTable`**: pass `currentPage`, `totalPages`, `totalItems`,
  `pageSize`, `onPageChange` and (optionally) `onPageSizeChange` + `pageSizeOptions`.
  The footer renders "Showing X–Y of Z", a rows-per-page selector, first/prev/next/last and
  a **windowed** page list (`1 … 4 5 6 … 20`) — never one button per page.
  Window/range maths lives in `src/lib/utils/pagination.ts`
  (`buildPageItems`, `getVisibleRange`, `DEFAULT_PAGE_SIZE_OPTIONS`); reuse it for any custom
  list screen instead of re-implementing paging.
* Page state is 1-based in pages (`currentPage`), while `buildPageItems`/`getVisibleRange`
  clamp out-of-range values — filters that shrink results must reset to page 1
  (`setCurrentPage(1)`), which the pages do on search/filter/sort and on page-size change.
* **The data-loading `useEffect` must list `pageSize` in its dependency array** (together with
  `currentPage`, filters and sort). Without it, picking a new rows-per-page value only updates
  the label/total-pages maths and the table keeps the previously fetched rows until the user
  changes page.
* Data loading goes through `hooks/useDataLoader.ts` (`use<X>DataLoader`), which handles
  `viewMode`, search-type dispatch, sorting and `skip = (page - 1) * pageSize`.
* Search types must map 1:1 to backend capabilities (users: `name` / `email` / `phone`).
* CSV export: `hooks/useExport.ts` (`use<X>Export`) + `SearchSorts.onExport`.

### Modals
* `Modal` (view/confirm) and `FormModal` (create/edit) from
  `src/components/reassembledComps/modal`.
* One component handles all variants: `variant: "create" | "edit" | "view"`
  (see `components/users/user-modal.tsx`, `components/customers/customer-modal.tsx`).
* Reset form state in a `useEffect` keyed on `[entity, variant]`.

### Inventory-specific conventions (items module)

* **Stock status is derived on the client**: `IN_STOCK` / `LOW_STOCK` (quantity ≤
  `LOW_STOCK_THRESHOLD = 10` **or** the stock row's `refillAlert` flag) / `OUT_OF_STOCK` (0) /
  `UNTRACKED` (no stock row). The backend has no stock-status field — `GET /stocks/low` is the
  server-side equivalent (stocks module, not wired yet).
* The stat cards count `low` / `out of stock` **on the current page**; only `Total Items`
  comes from the API total. This is called out in the UI.
* Sorting is **client-side per page** (the API has no sort params); the default view keeps the
  API order (`createdAt desc`).

### Security
* Never `console.log` domain objects containing user data.
* Nothing secret may be prefixed `VITE_` (it is inlined into the bundle at build time).
* Tokens/user JSON live in `src/lib/cookies.ts`; logout clears both.

### Branding & theming (vendor swap)

The app is white-labelled from **two files**. Nothing else may hard-code the product
name, a logo path or a brand colour.

| What | Where |
| --- | --- |
| Name, tagline, document title, loading text | `src/config/branding.ts` |
| Logo files (full / mark / favicon) | `src/config/branding.ts` → `logo`, files in `public/` |
| Theme storage key + default mode + mobile browser colour | `src/config/branding.ts` → `theme` |
| **Brand colours** (light + dark) | `src/index.css` → `:root` / `.dark` **“BRAND PALETTE”** blocks |
| Semantic status colours (`success` / `warning` / `info`) | same palette blocks → `--brand-success|warning|info` |
| Tailwind colour → CSS-var mapping | `tailwind.config.js` |

Steps for a new vendor:

1. `src/config/branding.ts` — set `companyName`, `appName`, `tagline`, `documentTitle`,
   `logo.*` (point at files you drop into `public/` or at a CDN URL).
2. `src/index.css` — change `--brand-primary`, `--brand-primary-foreground`,
   `--brand-ring`, `--brand-radius` (light **and** dark). Everything follows: buttons,
   links, active navigation, focus rings, charts, loaders.
3. Run `npm run build`; `applyBranding()` (called from `main.tsx`) handles
   `document.title`, the favicon, the Apple touch icon and `<meta name="theme-color">`,
   so `index.html` never needs editing.

Rules:
* Render the logo only through `<BrandLogo />` / `<BrandLockup />`
  (`src/components/brand`) — never `<img src="/…logo…">` in a page.
* Use semantic tokens (`bg-success`, `text-warning`, `border-info`,
  `text-destructive`) instead of raw palette classes (`text-green-600`, `bg-amber-50`),
  so status colours stay consistent in both themes.
* Brand copy belongs in `branding.ts`; translatable UI copy belongs in the i18n locales.


**The backend is the only real gate.** The FE adds layers of UX + defence in depth, and
must never be trusted as the gate itself.

| Backend endpoint | Guard |
| --- | --- |
| `GET /User/getUserList`, `GET /User/getUserById`, `DELETE /User/:id` | admin only (role read from the DB) |
| `POST /auth/register` (create user) | `JwtGuard` + `AdminGuard` |
| `PUT /User/update?id=` | admin can update anyone (incl. role); a STAFF user may update **only their own** record and **cannot change their role** |
| `PUT /User/profile`, `POST /User/upload-profile-image` | self service |
| customers / suppliers / debts / items / stocks | any authenticated user (`JwtGuard` only) |

Frontend layers:
1. **Route**: `AdminGuard` (`src/lib/guards.tsx`) wraps `/users`. It waits for
   `isLoading` (an admin refreshing the page used to be bounced to `/dashboard`),
   sends unauthenticated users to `/login` and non-admins to `/dashboard`.
2. **Table**: `DataTable` gating is **fail-closed** — an `Action.adminOnly` entry is
   disabled unless `currentUser.isAdmin()`; `bypassAdminChecks` is the only opt-out and
   must be justified by the backend allowing everyone.
3. **Handler**: pages re-check `currentUser?.isAdmin()` before mutating (`Users` create /
   update / delete) and before self-destructive actions (`cannotDeleteOwnAccount`).
4. **Role source**: `wms_user` is a normal cookie and therefore **client-writable**.
   `AuthProvider` re-reads the user from `GET /User` on bootstrap
   (`IUserService.refreshCurrentUser`) and only then flips `isLoading` — so the role used
   for gating is the server's, not whatever the cookie claims (falls back to the cached
   value when offline). `AdminGuard` never renders before that check completes.

When adding an admin-only feature: add the BE guard first, then route guard, table flag and
handler check. Never rely on hiding a button.

---

## 7. Checklist — "complete section" definition of done

A section is complete only when **every** box is ticked:

- [ ] Every backend route for the module has a repository method + `API_ENDPOINTS` entry.
- [ ] `API_ENDPOINTS` contains **no** URL that the backend does not expose
      (known exception: the legacy `USERS.CREATE` → `/User`, see §5).
- [ ] Repository + service registered in `container.ts`.
- [ ] Hook exposes state + actions through a typed `Use<X>ManagementReturn`.
- [ ] Page: list, pagination, sort, search, filter, create, edit, view, delete (and
      restore / settle where the backend supports it).
- [ ] Admin-only actions gated (route + table + handler) and mirrored from backend rules.
- [ ] Errors surface to the user (toast) — no silent `catch {}` returning empty data.
- [ ] `en.json` + `my.json` keys added in parity.
- [ ] `use<X>DataLoader` and `use<X>Export` wired (when the page is a list screen).
- [ ] `npm run build` and `npm run lint` clean.
- [ ] §5 (backend contract) updated if the backend capability changed.

---

## 8. How to add a new section (step-by-step)

1. **Read the backend controller** for the module; list routes, query params, DTOs, guards.
2. Add/normalise `API_ENDPOINTS.<MODULE>` entries — exact paths and param names.
3. `domain/entities` → `domain/repositories/I<X>Repository` → `domain/services/I<X>Service`.
4. `application/dtos/<X>DTO.ts` (+ mapper) and `application/services/<X>Service.ts`.
5. `infrastructure/repositories/Api<X>Repository.ts` (+ register in `container.ts`).
6. `presentation/hooks/use<X>Management.tsx` (+ register the service in `container.ts`).
7. Add `use<X>DataLoader` (+ `use<X>Export`) branches.
8. Build `components/<section>/{<x>-columns,<x>-actions,<x>-modal,index}.ts(x)`.
9. Build `pages/<X>.tsx` following an existing page (Customers / Users) for layout, toasts,
   filter indicators and modals.
10. Register the route in `lib/routes.tsx` + `lib/lazy-pages.tsx`.
11. Add i18n keys to **both** locales.
12. Run `npm run build` (type-checks) and `npm run lint`.

---

## 9. Backlog (known incompleteness)

| Area | Gap |
| --- | --- |
| `stocks` | `stocks` module untouched (9 routes, incl. `GET /stocks/low`); stock quantity is read/written through the item payload (`initialQuantity`, `stockQuantity`) and the serialized-unit endpoints |
| `transactions` | `Orders.tsx` renders `mockOrders`; needs create/update/delete + report endpoints |
| `refunds` | no FE presence (eligibility, process, status) |
| `payment-accounts` | no FE presence |
| `financial-reports` | `Dashboard.tsx` is mock; 3 report endpoints unused |
| `debt-alerts` | FE constants reference non-existent routes; alerts only arrive via Pusher |
| users | `API_ENDPOINTS.USERS.CREATE` + `ApiUserRepository.createUser` are legacy (`POST /User` is not exposed); self-delete is not disabled in the UI, the backend rejects it with 400 |
| users stats | `admins` / `staff` counters are computed from the current page, not global counts |

---

## 10. Working agreement for prompts / AI agents

When asked to implement or complete a section:

1. **Follow §3 / §4 / §6** — do not invent a new layering, do not call axios from a page.
2. **Never** add an `API_ENDPOINTS` entry the backend does not implement.
3. Keep `en.json` and `my.json` in sync in the same change.
4. Reuse `DataTable`, `SearchSorts`, `Modal`/`FormModal`, `PasswordInput` — do not fork them.
5. Validate with `npm run build` (and `npm run lint`) before declaring done, and report
   anything that could not be verified (e.g. runtime/backend not available locally).
6. Update §5 and §9 when a section's status changes.
