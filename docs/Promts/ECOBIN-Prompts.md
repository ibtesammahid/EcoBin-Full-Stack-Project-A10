# ECOBIN · AI agent prompts

Open the project root containing frontend/ and backend/. Send only the current module’s block to your coding agent. Review its checks before ticking the box and moving on. Each prompt assumes earlier modules are in place.

## Checklist

- [ ] [01 · Project setup](#module-01)
- [ ] [02 · Design system and reusable components](#module-02)
- [ ] [03 · Database and backend architecture](#module-03)
- [ ] [04 · Better Auth and account creation](#module-04)
- [ ] [05 · JWT verification and role protection](#module-05)
- [ ] [06 · Navigation and dashboard layouts](#module-06)
- [ ] [07 · Image uploads and profiles](#module-07)
- [ ] [08 · Waste category management](#module-08)
- [ ] [09 · Service areas](#module-09)
- [ ] [10 · Operator accounts](#module-10)
- [ ] [11 · Recycling center directory](#module-11)
- [ ] [12 · Public website](#module-12)
- [ ] [13 · Request architecture and notifications](#module-13)
- [ ] [14 · Customer pickup form](#module-14)
- [ ] [15 · Customer request tracking](#module-15)
- [ ] [16 · Admin request review and assignment](#module-16)
- [ ] [17 · Operator scheduling and collection](#module-17)
- [ ] [18 · Final fee calculation](#module-18)
- [ ] [19 · Gateway integration and payment history](#module-19)
- [ ] [20 · Sorting and recycling](#module-20)
- [ ] [21 · Customer overview](#module-21)
- [ ] [22 · Operator overview](#module-22)
- [ ] [23 · Admin overview and MongoDB aggregation](#module-23)
- [ ] [24 · Waste management chatbot](#module-24)
- [ ] [25 · Search, sorting, filtering and pagination](#module-25)
- [ ] [26 · Loading states, errors and responsive design](#module-26)
- [ ] [27 · End-to-end and permission testing](#module-27)
- [ ] [28 · Deployment and documentation](#module-28)

## Module 01

```text
ECOBIN · 01 — Project setup

Set up only this module in ECOBIN/. Preserve existing work. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Create missing parts of two independent npm/Git projects. frontend/ on 3000 uses Next.js App Router, src/, TypeScript, Tailwind, shadcn/ui, Lucide, Motion, React Hook Form and fetch. backend/ on 5000 uses Express, TypeScript, tsx, cors, dotenv and native mongodb. Separate app.ts and server.ts. Enable JSON and CLIENT_URL CORS with Authorization.
- Add dev, lint, typecheck, build and start scripts, gitignores and .env.example files for PORT, CLIENT_URL and NEXT_PUBLIC_API_URL. Prepare separate GitHub remotes if supplied.
- Fetch GET /api/health in the browser. Verify success and offline feedback. Build both apps.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 02

```text
ECOBIN · 02 — Design system and reusable components

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- In frontend/, define responsive Tailwind/shadcn tokens for typography, spacing, focus, image ratios and equal cards. Use #166534 primary, #10B981 secondary, #A3E635 accent, #F5F9F6 background, #102A22 headings and #64748B body. Create an accessible ECOBIN logo.
- Set up shadcn form controls, calendar, cards, badges, avatar, dialogs, dropdown, sheet, sidebar, accordion, tabs, table, pagination, skeleton and progress. Build shared Container, SectionHeading, PageHeading, StatCard, StatusBadge, PaymentBadge, EmptyState, ErrorMessage, LoadingButton, ConfirmDialog, SearchInput and DataTable.
- Verify keyboard navigation, contrast and a mobile/desktop sample. Leave page layouts for 06.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 03

```text
ECOBIN · 03 — Database and backend architecture

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Connect backend/ to Atlas via MONGODB_URI before listening. Reuse one native MongoClient per process. Use separate dev/production databases and consistent Better Auth user IDs. Define typed collections and indexes for categories, areas, recyclingCenters, collectionRequests, payments and notifications. Leave identity collections to Better Auth.
- Roles CUSTOMER/OPERATOR/ADMIN. Requests REQUESTED/APPROVED/SCHEDULED/COLLECTED/AWAITING_PAYMENT/PAID/COMPLETED/REJECTED/CANCELLED. Payments UNPAID/PENDING/PAID/FAILED. Processing PENDING/PROCESSED.
- Add explicit Express validators, consistent JSON errors, global error handling and example env names. Test invalid input and DB startup failure without exposing secrets.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 04

```text
ECOBIN · 04 — Better Auth and account creation

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- In frontend/, configure Better Auth with MongoDB adapter, API handler, client, sessions, Google OAuth and JWT issuance. Build responsive /register and /login with React Hook Form, server validation, password toggle, loading and inline errors.
- Register full name, unique email, phone, password and confirmation. Collect missing Google phone on first use. Default every public signup to active CUSTOMER server-side. Block public role/isActive edits and inactive sign-ins. Let Better Auth manage credentials.
- Bootstrap ADMIN via private, repeat-safe env script. Reserve Operator creation for Admin. Document env names and Google redirect URI. Test duplicate email, refresh, logout and role injection. Defer Express JWT checks to 05.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 05

```text
ECOBIN · 05 — JWT verification and role protection

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Use Better Auth JWTs as the sole user credential for private Express APIs. Build a shared fetch client sending Authorization: Bearer <token>. Handle expiry without retry loops. Verify signature, trusted JWKS, issuer, audience and expiry with jose. Resolve active user and current role from MongoDB. Enforce ownership or assignment in DB filters.
- Protect Next.js dashboard layouts server-side. Guests go to /login. Route CUSTOMER to /dashboard, OPERATOR to /operator/dashboard and ADMIN to /admin/dashboard. Preserve sessions on refresh.
- Test missing, invalid, expired and cookie-only credentials (401), wrong role, inactive account and cross-user access (403 or concealed 404). Check preview CORS and OAuth redirects if configured.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 06

```text
ECOBIN · 06 — Navigation and dashboard layouts

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Build responsive public and dashboard layouts. Navbar includes ECOBIN logo, Home, About Us, Services, Categories and mobile menu. Guests see Login/Register. Signed-in users see role-aware Dashboard, avatar, Profile and Logout.
- Footer includes brand, description, quick links, active categories when available, contact, email, phone, socials, privacy, terms and copyright. Flag missing contact data.
- Create guarded full-width shells with active sidebar, drawer, profile and notification bell. Under /dashboard add request-pickup, requests, payments, profile. Under /operator add dashboard, requests, recycling, profile. Under /admin add dashboard, categories, operators, areas, requests, recycling-centers, profile.
- Test all roles, mobile navigation and refresh. Leave statistics empty.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 07

```text
ECOBIN · 07 — Image uploads and profiles

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Enforce JWT roles on private Express routes. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Implement JWT-protected POST /api/uploads/image. Send raw file bytes to Express, limit size and validate image signatures and MIME. Forward valid files to ImgBB using fetch and FormData with server-only IMGBB_API_KEY. Store returned image URLs. Reject failed uploads.
- Build ImageUploader with preview, validation, loading and retry. Require category images only. Support optional avatars, waste images and collection proof.
- Connect role profile pages to GET/PATCH /api/users/me. Allow only name, phone and avatar changes. Refresh navbar and session data. Test invalid files, role/email tampering and persistence after reload.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 08

```text
ECOBIN · 08 — Waste category management

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Enforce JWT roles on private Express routes. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Build Admin-only /admin/categories and /api/admin/categories CRUD with /:id details. Validate name, description, required ImgBB image, accepted examples, nonnegative price/kg and active flag on both sides.
- Add paginated search, details, create/edit dialogs, image replacement, activation and deletion confirmation. Delete unused categories only. Deactivate referenced ones and preserve historical snapshots.
- Expose active-only GET /api/categories and /api/categories/:id. Test inactive detail access, invalid pricing, non-Admin writes and referenced deletion.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 09

```text
ECOBIN · 09 — Service areas

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Enforce JWT roles on private Express routes. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Build JWT Admin-only /admin/areas and /api/admin/areas CRUD with /:id. Validate area name, city/district, short description and active flag. Support list, details, editing, activation and confirmed deletion of unused areas only.
- Expose active-only GET /api/areas. Preserve referenced areas and historical pickup addresses. Test that deactivation removes a choice and Customer writes fail.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 10

```text
ECOBIN · 10 — Operator accounts

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Enforce JWT roles on private Express routes. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Implement JWT Admin-only /admin/operators and /api/admin/operators CRUD with /:id. Create OPERATOR through trusted Better Auth server logic using full name, unique email, phone, temporary password and optional avatar. Never log passwords or replace the Admin session.
- List, inspect, edit and toggle accounts. Include assignment and statistics panels backed by real data when available. Block deactivation with unresolved work. Disable access and new assignments when inactive. Delete only unused accounts through auth-aware cleanup.
- Test Operator login, denied Customer creation, duplicate email and preserved history.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 11

```text
ECOBIN · 11 — Recycling center directory

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Enforce JWT roles on private Express routes. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Add JWT Admin-only /admin/recycling-centers. Implement GET/POST /api/admin/recycling-centers and PATCH /api/admin/recycling-centers/:id. Validate name, address and active flag. Support list, create, edit and activation.
- Expose active choices to Operators via GET /api/recycling-centers. Preserve historical references. Test that inactive centers disappear and Operators cannot edit centers. Skip external integration.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 12

```text
ECOBIN · 12 — Public website

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Build responsive public /, /about, /services, /waste-categories, /privacy-policy and /terms. Use existing layout, accessible images and subtle Motion. Home needs banner, two CTAs, dynamic category cards with Learn More, benefits, illustrated process, recycling education, active areas and FAQ.
- Explain request, approval, pickup, payment and recycling. About covers mission and impact. Use one active category API for footer, services and categories. Show images, descriptions, accepted examples, prices/kg, details modal and pickup links. No separate service data.
- Explore opens /services. Pickup sends guests to login, Customers to /dashboard/request-pickup and staff to their dashboard. Test guest links, inactive data and empty/error states.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 13

```text
ECOBIN · 13 — Request architecture and notifications

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Enforce JWT roles on private Express routes. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Define typed MongoDB request items, saved category/price and Customer/area snapshots, preferred/confirmed schedules, assignment, actual weights, proof, fees, history with actor/time and per-item recycling. Index request number uniquely.
- Guard transitions atomically by role, owner/assignment and expected state. REQUESTED → APPROVED → SCHEDULED → COLLECTED → AWAITING_PAYMENT → PAID → COMPLETED. Allow Admin rejection and Customer-owner/Admin cancellation only in first three states. Keep payment and processing separate.
- Persist recipient notifications after successful actions. Wire bell to JWT GET /api/notifications and /unread-count, PATCH /:id/read and /read-all under that prefix. Test isolation and conflicting updates. No sockets.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 14

```text
ECOBIN · 14 — Customer pickup form

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Enforce JWT roles on private Express routes. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Build Customer-only /dashboard/request-pickup with persistent step values. Select distinct active categories, enter positive estimated kg per item with optional notes/ImgBB image, then address, active area, future date, slot and optional instructions. Review quantities, unit prices, subtotals, total and pickup details before submission.
- POST /api/requests derives Customer from JWT. Revalidate fields, reload active prices/area, compute estimate, save snapshots, unique number and history. Initialize REQUESTED, UNPAID and PENDING per item. Notify Admin and show confirmation.
- Prevent double submits. Test two categories, stale choices, forged prices and later price edits.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 15

```text
ECOBIN · 15 — Customer request tracking

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Enforce JWT roles on private Express routes. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Build Customer /dashboard/requests and /dashboard/requests/[id] with JWT owner-scoped GET /api/requests/my and /:id. Search by number, filter status, sort date and paginate. Show status/payment badges.
- Details include number, categories, estimated/actual kg, address, preferred/confirmed schedule, Operator, both fees, notes, rejection reason, timeline and recycling summary.
- Confirm PATCH /api/requests/my/:id/cancel. Atomically allow only owner in REQUESTED, APPROVED or SCHEDULED. Set CANCELLED, record history and notify Admin/assigned Operator. Test foreign IDs and cancellation during collection.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 16

```text
ECOBIN · 16 — Admin request review and assignment

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Enforce JWT roles on private Express routes. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Build Admin-only /admin/requests with JWT GET /api/admin/requests and /:id. Search number or Customer name, filter request/payment states, sort, paginate and review details.
- Under /api/admin/requests/:id implement PATCH actions. approve atomically assigns active Operator and moves REQUESTED to APPROVED. reject requires saved reason. cancel and reject only before collection in REQUESTED/APPROVED/SCHEDULED. reassign only APPROVED/SCHEDULED to active staff, clear schedule and return to APPROVED.
- Record history, notify Customer and affected Operators, update Operator detail panels. Preserve collection/payment records. Test inactive assignment and immediate loss of previous Operator access.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 17

```text
ECOBIN · 17 — Operator scheduling and collection

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Enforce JWT roles on private Express routes. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Build /operator/requests and /operator/requests/[id]. Scope GET /api/operator/requests and /:id plus all changes to the active JWT-assigned Operator. Show number, Customer, address, preference, instructions, categories, estimates and status.
- PATCH /api/operator/requests/:id/schedule confirms valid future date/slot, APPROVED → SCHEDULED. PATCH sibling /collect saves actual kg per item, optional ImgBB proof and notes, server collection time, SCHEDULED → COLLECTED.
- Reject unknown, repeated, missing or invalid quantities. Guard status atomically. Log and notify Customer. Test reassignment, duplicate collection and cancellation races.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 18

```text
ECOBIN · 18 — Final fee calculation

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Enforce JWT roles on private Express routes. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- On collection, calculate and save finalFee in Express as sum(actual kg × saved price/kg). Use precise units and consistent BDT rounding. Preserve estimate. Display read-only Operator breakdown and Customer total.
- JWT assigned Operator PATCH /api/operator/requests/:id/confirm-fee must use stored data only. Reject price/total overrides and repeat confirmation. Move COLLECTED → AWAITING_PAYMENT, retain UNPAID, log and notify Customer. Show Pay Now when checkout is available.
- Verify 12×20 + 8×10 + 3×15 = ৳365 even after catalog prices change.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 19

```text
ECOBIN · 19 — Gateway integration and payment history

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Enforce JWT roles on private Express routes. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Integrate SSLCommerz sandbox in Express. JWT Customer POST /api/payments/initiate checks ownership and AWAITING_PAYMENT. Use stored BDT fee, unique attempt ID, one active session, PENDING and gateway redirect.
- Handle gateway POST success, fail, cancel and ipn under /api/payments. Verify server-side against gateway, matching order, transaction, amount and currency. Never trust browser redirects. Atomically persist transaction and set both statuses PAID once. Enforce unique transaction IDs and one success per request. Ignore stale callbacks. Notify Customer and Operator.
- Keep request AWAITING_PAYMENT on failure (FAILED) or cancellation (UNPAID with outcome). Reconcile pending attempts before retry.
- Build result screens and /dashboard/payments using owner GET /api/payments/my and /:id. Show request, transaction, method, amount, date and status. Test mismatches, replay, simultaneous checkout and retries.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 20

```text
ECOBIN · 20 — Sorting and recycling

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Enforce JWT roles on private Express routes. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Build /operator/recycling with GET /api/operator/recycling for JWT-assigned, verified PAID work. Show items and progress. PATCH /api/operator/requests/:id/recycling/:itemId accepts recyclable kg, non-recyclable kg, optional active center and notes.
- Validate nonnegative weights in integer grams summing exactly to stored actual weight. Mark each item PENDING → PROCESSED once. Show summaries to Admin and owning Customer.
- PATCH /api/operator/requests/:id/complete requires both PAID states and every item processed. Set COMPLETED, retain payment PAID, log and notify Customer. Test 15+5 of 20, reject 15+6, duplicate saves, unpaid and partial completion.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 21

```text
ECOBIN · 21 — Customer overview

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Enforce JWT roles on private Express routes. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Connect /dashboard to JWT Customer GET /api/dashboard/customer. Scope every MongoDB query to the verified Customer. Count total, REQUESTED, SCHEDULED and COMPLETED. Sum actual collected kg across collected and later stages and verified successful payments once.
- Show six cards, recent requests, status overview, pickup link, payment reminders and loading/error/empty states. Use Recharts for status distribution. Verify two Customers see independent totals including completed payments.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 22

```text
ECOBIN · 22 — Operator overview

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Enforce JWT roles on private Express routes. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Build /operator/dashboard and JWT GET /api/dashboard/operator. Restrict all aggregations to the current Operator. Count assigned total, new APPROVED, SCHEDULED, collected including later stages, and COMPLETED. Label overlapping metrics.
- Use Recharts for collection counts over time, category share by actual kg and collected weight trend. Include upcoming pickups, new assignments and pending recycling. Test empty data and reassignment between two Operators.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 23

```text
ECOBIN · 23 — Admin overview and MongoDB aggregation

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Enforce JWT roles on private Express routes. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Build Admin-only /admin/dashboard and JWT GET /api/dashboard/admin plus /api/dashboard/admin/analytics. Aggregate real MongoDB records. Show Customers, Operators, total requests, REQUESTED, SCHEDULED, COMPLETED, actual kg, recycled kg and verified revenue.
- Use Recharts for monthly requests, collected kg, revenue, category kg, recycled vs non-recycled kg and request status. Include area totals, recycling center performance and per-Operator stats on /admin/operators.
- Group by relevant event date in Asia/Dhaka. Aggregate verified payments separately from unwound items. Test a multi-item order, failed retry, empty month and denied non-Admin access.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 24

```text
ECOBIN · 24 — Waste management chatbot

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Enforce JWT roles on private Express routes. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Create a responsive Customer chatbot and JWT POST /api/ai/chat in Express. Use server-only GEMINI_API_KEY, bounded history, input validation, usage limits and graceful provider errors.
- Ground accepted items in active categories. Explain recycling for plastic, paper, metal and glass, suggest categories, guide pickup and collection steps, answer general questions and offer reduction tips. Treat user messages as untrusted. Never invent platform facts or access private records.
- Add toggle, suggestions, conversation, typing state, retry and inline errors. Test follow-ups, inactive waste, payment questions and API failure.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 25

```text
ECOBIN · 25 — Search, sorting, filtering and pagination

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Use native MongoDB and manual validation. Enforce JWT roles on private Express routes. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Standardize Admin categories, areas, Operators and requests, Operator requests/recycling, Customer requests/payments. Use existing fetch and shared table controls. Keep JWT ownership filters in data and count queries.
- Implement server-side search, relevant status/payment filters, allowlisted stable sorting with ID tie-breaker, bounded page/limit and indexes. Return data and meta {page,limit,total,totalPages}. Preserve existing consumers.
- Debounce search, sync URL, reset page on filter change, support clear filters, loading, empty and errors. Test combined filters, refresh, page boundaries and cross-user totals.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 26

```text
ECOBIN · 26 — Loading states, errors and responsive design

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work. Avoid Mongoose, Zod, TanStack, Multer, Cloudinary and Sonner.

- Audit all ECOBIN public, auth and dashboard pages. Add loading feedback for startup, sessions, data, forms, uploads, checkout and AI. Prevent repeat submits. Add retry, empty and inline feedback, destructive confirmations and custom 404, 500, unauthorized and access-denied views.
- Check sidebar, forms, tables, dialogs and charts at 320, 375, 425, 768, 1024, 1440 and 1920 px. Fix overflow, contrast, keyboard focus, spacing, typography, equal cards, image ratios and reduced motion. Remove placeholders and use the current X logo if applicable.
- Verify mobile and desktop pickup flows and error recovery.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 27

```text
ECOBIN · 27 — End-to-end and permission testing

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work.

- Use isolated fixtures, sandbox payments and separate sessions for Admin, two Customers and two Operators. Add repeatable tests for catalog → multi-item request → approval → schedule → collection → fee → payment → recycling → completion. Check notifications, dashboards, history and totals.
- Cover refresh, missing JWT, role tampering, cross-user access, inactive accounts/catalog, rejection reasons, reassignment, frozen prices, cancellation races, invalid weights, duplicate callbacks, failed/cancelled retries, unpaid processing and partial completion.
- Use no production data. Fix confirmed defects, rerun affected tests and both builds. Report passed, failed and skipped checks with reasons.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)

## Module 28

```text
ECOBIN · 28 — Deployment and documentation

Implement only this module in frontend/ and/or backend/. Reuse existing TypeScript and preserve unrelated work.

- Prepare ECOBIN frontend/ for Vercel and backend/ for Render or configured Vercel. Run lint, typecheck and builds. Remove debug logs. Check ignored secrets and .env.example coverage for URLs, Atlas, Better Auth, Google, JWKS/issuer/audience, ImgBB, SSLCommerz sandbox and Gemini.
- Configure production CORS, trusted origins, OAuth redirects and public gateway callbacks. Deploy only to authorized targets. Without access, document exact remaining steps.
- Write README with live/repo links when known, roles, features, stack, setup, workflow, tests and available screenshots. Verify deployed health, auth refresh/logout, all dashboards, uploads, sandbox checkout, AI and complete pickup where available. Report verified URLs and blockers.

Run relevant checks. Report changes, results and blockers briefly. Skip code dumps.
```

[Back to checklist](#checklist)
