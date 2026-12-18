# Smart Waste Collection & Recycling Platform

**Development roadmap** · 12 phases · 28 modules · 40 working days including a buffer

Change `- [ ]` to `- [x]` as you work. Follow a module link to its tasks. After its checkpoint passes, return here and tick the module manually. The two lists are independent.

**Current module** ____  ·  **Started** ____  ·  **Target date** ____

**Next action** ___________________________________________

[Module tracker](#module-tracker) · [Technical reference](#technical-reference) · [Workflow rules](#workflow-rules) · [Release notes](#release-notes)

## Module tracker

The schedule assumes 6–8 focused hours per day. Modules 09 and 11 share Day 11. Complete the center directory alongside areas, then spend Days 12–13 on Operators. Days 39–40 cover release and fixes.

**Milestones** — By Module 16 a Customer can request a pickup and Admin can assign it. By Module 20 the team can complete a paid pickup and record the recycling split.

### Phase 1 — Project foundation

- [ ] [01 · Project setup](#module-01) · Day 1
- [ ] [02 · Design system and reusable components](#module-02) · Day 2
- [ ] [03 · Database and backend architecture](#module-03) · Day 3

### Phase 2 — Authentication and authorization

- [ ] [04 · Better Auth and account creation](#module-04) · Days 4–5
- [ ] [05 · JWT verification and role protection](#module-05) · Days 6–7

### Phase 3 — Shared application features

- [ ] [06 · Navigation and dashboard layouts](#module-06) · Day 8
- [ ] [07 · Image uploads and profiles](#module-07) · Day 9

### Phase 4 — Admin management

- [ ] [08 · Waste category management](#module-08) · Day 10
- [ ] [09 · Service areas](#module-09) · Day 11
- [ ] [10 · Operator accounts](#module-10) · Days 12–13
- [ ] [11 · Recycling center directory](#module-11) · Day 11

### Phase 5 — Public website

- [ ] [12 · Public website](#module-12) · Days 14–15

### Phase 6 — Collection workflow

- [ ] [13 · Request architecture and notifications](#module-13) · Day 16
- [ ] [14 · Customer pickup form](#module-14) · Days 17–18
- [ ] [15 · Customer request tracking](#module-15) · Day 19
- [ ] [16 · Admin request review and assignment](#module-16) · Days 20–21
- [ ] [17 · Operator scheduling and collection](#module-17) · Day 22
- [ ] [18 · Final fee calculation](#module-18) · Day 23

### Phase 7 — Payments

- [ ] [19 · Gateway integration and payment history](#module-19) · Days 24–26

### Phase 8 — Waste processing

- [ ] [20 · Sorting and recycling](#module-20) · Days 27–28

### Phase 9 — Dashboard analytics

- [ ] [21 · Customer overview](#module-21) · Day 29
- [ ] [22 · Operator overview](#module-22) · Day 30
- [ ] [23 · Admin overview and MongoDB aggregation](#module-23) · Days 31–32

### Phase 10 — Mandatory AI assistant

- [ ] [24 · Waste management chatbot](#module-24) · Day 33

### Phase 11 — Advanced list controls

- [ ] [25 · Search, sorting, filtering and pagination](#module-25) · Day 34

### Phase 12 — Testing and release

- [ ] [26 · Loading states, errors and responsive design](#module-26) · Days 35–36
- [ ] [27 · End-to-end and permission testing](#module-27) · Days 37–38
- [ ] [28 · Deployment and documentation](#module-28) · Day 39

## How to build each feature

Start with the TypeScript types, collection structure and validation rules. Implement the service, controller and routes, then test the API directly. Connect it to a frontend service and hook, build the page, add error and loading states, and test on a phone. Commit working changes as you go. Dashboard summaries come later so they can use real records.

## Phase 1 — Project foundation

### Module 01

**Project setup** · Day 1

Suggested commit — `chore: initialize the frontend and Express API`

- [ ] Create a Next.js App Router project with TypeScript, Tailwind CSS and shadcn/ui.
- [ ] Install Lucide React, Motion and React Hook Form. Use built-in fetch for API calls, React state for loading and inline messages for feedback.
- [ ] Initialize Node.js, Express, TypeScript and the official MongoDB Node.js driver (`mongodb`). Configure JSON parsing, CORS and environment variables.
- [ ] Create GitHub repositories, ignore local secrets and add .env.example files.
- [ ] Add GET `/api/health` and local development, build and lint scripts.
- [ ] **Checkpoint** — Start both apps and fetch the health response from the frontend.

[Back to tracker](#module-tracker)

### Module 02

**Design system and reusable components** · Day 2

Suggested commit — `feat: establish shared UI components and styles`

- [ ] Choose a logo and brand. EcoCollect is a working name.
- [ ] Set heading and body fonts, spacing, readable sizes, colors, focus styles and image ratios.
- [ ] Set up Button, Card, Badge, Avatar, Input, Label, Textarea, Select, Checkbox and Calendar.
- [ ] Add Dialog, Alert Dialog, Dropdown Menu, Sheet, Sidebar, Accordion, Tabs, Table, Pagination, Skeleton and Progress.
- [ ] Create Container, SectionHeading, PageHeading, StatCard, StatusBadge and PaymentBadge.
- [ ] Create EmptyState, ErrorMessage, LoadingButton, ConfirmDialog, SearchInput and DataTable as needed.
- [ ] **Checkpoint** — Check one sample page at phone and desktop sizes for equal card heights, readable contrast and keyboard navigation.

[Back to tracker](#module-tracker)

### Module 03

**Database and backend architecture** · Day 3

Suggested commit — `feat: configure MongoDB and typed collections`

- [ ] Connect MongoDB Atlas. Keep development data separate from production.
- [ ] Let Better Auth own users, credentials, sessions, verification and signing keys. Reuse a MongoClient for business data and access typed collections with db.collection<T>().
- [ ] Agree on one user ID representation across both systems. Define role and status enums.
- [ ] Plan document types and indexes using the data dictionary below. Add collection queries alongside each feature.
- [ ] Use React Hook Form rules in the browser and explicit TypeScript validators in Express. Add shared request validation, error middleware and consistent API responses.
- [ ] **Checkpoint** — Start the API with a valid database connection and confirm invalid inputs return useful errors.

[Back to tracker](#module-tracker)

## Phase 2 — Authentication and authorization

### Module 04

**Better Auth and account creation** · Days 4–5

Suggested commit — `feat: implement registration, OAuth and secure admin setup`

- [ ] Configure the MongoDB adapter, auth handler, auth client and session management.
- [ ] Add phone, role and isActive fields. Set CUSTOMER on the server for every public sign-up.
- [ ] Build `/register` with full name, unique email, phone, password and confirmation. Use Better Auth for credential storage.
- [ ] Build `/login` with email and password, password visibility, loading states and inline success or error messages.
- [ ] Support Google sign-in and registration. Collect missing phone information on first use.
- [ ] Create the initial ADMIN with a private setup script and environment credentials. Prevent public role assignment.
- [ ] **Checkpoint** — Implement logout and session restoration. Confirm a new account remains a Customer after refresh.

[Back to tracker](#module-tracker)

### Module 05

**JWT verification and role protection** · Days 6–7

Suggested commit — `feat: enforce JWT verification, roles and ownership`

- [ ] Keep Better Auth for sign-in and JWT issuance. Use only a JWT to authenticate users on protected Express routes. Send `Authorization: Bearer <token>` with fetch.
- [ ] Use `jose` to verify the JWT signature against trusted JWKS and check expiration, issuer and audience. Reject cookie-only requests to private Express routes.
- [ ] Create requireAuth and authorizeRoles middleware. Check current account status and role in MongoDB.
- [ ] Scope each private record query to the verified owner or assigned Operator. Reject unauthorized reads and writes.
- [ ] Protect dashboard layouts. Redirect guests to `/login` and signed-in users to the role routes below.
- [ ] Handle expired tokens, 401 and 403 responses. Avoid redirecting valid users while sessions load.
- [ ] Deploy a preview and test CORS, Google redirects, JWT verification and direct page refresh.
- [ ] **Checkpoint** — Test all three roles using private test fixtures until Operator creation is ready. Confirm deactivated users lose access.

[Back to tracker](#module-tracker)

## Phase 3 — Shared application features

### Module 06

**Navigation and dashboard layouts** · Day 8

Suggested commit — `feat: build responsive public and dashboard layouts`

- [ ] Build the logo, brand, Home, About Us, Services, Categories and mobile menu.
- [ ] Show Login and Register to guests. Show Dashboard, profile information, Profile and Logout to signed-in users.
- [ ] Build the footer with logo, description, quick links, dynamic category links, contact details, phone, email, social links, policies and copyright.
- [ ] Build a shared responsive sidebar, mobile drawer, header, active menu state, notification bell and full-width content area.
- [ ] Create the page shells listed in the route map. Connect category links in Module 12 and notifications in Module 13.
- [ ] **Checkpoint** — Sign in with each role and confirm the Dashboard link opens the correct overview.

[Back to tracker](#module-tracker)

### Module 07

**Image uploads and profiles** · Day 9

Suggested commit — `feat: integrate Cloudinary and editable profiles`

- [ ] Protect POST `/api/uploads/image` with JWT. Send the selected file as the raw request body with its image content type. Use `express.raw()` with a size limit and validate the image bytes and type.
- [ ] Build ImageUploader with client-side type and size checks, preview, loading state and error handling. Forward the image from Express to Cloudinary using fetch and FormData. Keep `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` server-side and store the returned image URL in MongoDB.
- [ ] Require category images. Allow optional Customer and Operator avatars, waste images and collection proof.
- [ ] Use GET and PATCH `/api/users/me` to view and edit name, phone and image. Keep email and role read-only.
- [ ] Allowlist editable fields on the backend and refresh the navbar after edits.
- [ ] **Checkpoint** — Upload a valid image, reject an invalid one and confirm profile changes survive refresh.

[Back to tracker](#module-tracker)

## Phase 4 — Admin management

### Module 08

**Waste category management** · Day 10

Suggested commit — `feat: add category CRUD and historical price protection`

- [ ] Build `/admin/categories` with a searchable paginated table and details, create, edit and delete dialogs.
- [ ] Collect name, description, required image, accepted examples, price per kg and active status. Validate prices on both sides.
- [ ] Support image replacement, activation and deactivation. Confirm destructive actions.
- [ ] Expose GET `/api/categories` and GET `/api/categories/:id` for active categories only.
- [ ] Implement GET and POST `/api/admin/categories` plus GET, PATCH and DELETE `/api/admin/categories/:id`.
- [ ] Delete unused categories only. Deactivate referenced categories and preserve saved request information.
- [ ] **Checkpoint** — Seed plastic, paper, glass, metal, organic and electronic waste through Admin or a test script. Confirm inactive items disappear publicly.

[Back to tracker](#module-tracker)

### Module 09

**Service areas** · Day 11

Suggested commit — `feat: manage active collection areas`

- [ ] Build `/admin/areas` with creation, list, details, editing and activation controls.
- [ ] Capture area name, city or district, short description and active status.
- [ ] Implement GET `/api/areas` for active areas. Add GET and POST `/api/admin/areas` plus PATCH and DELETE `/api/admin/areas/:id`.
- [ ] Allow deletion only for unused areas. Preserve saved locations for past requests.
- [ ] **Checkpoint** — Deactivate a test area and confirm it disappears from the active list.

[Back to tracker](#module-tracker)

### Module 10

**Operator accounts** · Days 12–13

Suggested commit — `feat: add Admin-controlled Operator management`

- [ ] Build `/admin/operators` with list, details, edit and account activation controls.
- [ ] Collect full name, unique email, phone, temporary password and optional avatar.
- [ ] Create accounts through trusted server-side Better Auth logic. Restrict creation to Admin.
- [ ] Implement GET and POST `/api/admin/operators` plus GET, PATCH and DELETE `/api/admin/operators/:id`.
- [ ] Delete unused Operators only. Preserve historical records, resolve outstanding work before deactivation and block new assignments.
- [ ] Prepare assigned requests and statistics panels. Connect them in Modules 16 and 23.
- [ ] **Checkpoint** — Verify the new Operator can log in while a Customer cannot create an Operator.

[Back to tracker](#module-tracker)

### Module 11

**Recycling center directory** · Day 11

Suggested commit — `feat: add active recycling centers`

- [ ] Create a small directory with name, address and active status. A dedicated `/admin/recycling-centers` page is optional.
- [ ] Add GET and POST `/api/admin/recycling-centers` and PATCH `/api/admin/recycling-centers/:id`.
- [ ] Provide GET `/api/recycling-centers` for active choices. No external integration is needed.
- [ ] **Checkpoint** — Confirm inactive centers disappear from new selections while historical references remain.

[Back to tracker](#module-tracker)

## Phase 5 — Public website

### Module 12

**Public website** · Days 14–15

Suggested commit — `feat: build the homepage, services and public information pages`

- [ ] Build the hero with heading, description, banner, Request Waste Pickup and Explore Services.
- [ ] Route guests to authentication and Customers to `/dashboard/request-pickup`. Keep other roles out of Customer forms.
- [ ] Show active category cards with image, name, description and Learn More. Connect the footer category links.
- [ ] Add Why Choose Us, illustrated How It Works and Recycling Awareness. Explain submission, approval, collection, payment and recycling.
- [ ] Add two extra sections, active service areas and FAQs.
- [ ] Build `/about` with mission, environmental goals, process and call to action.
- [ ] Build `/services` with images or icons, descriptions, prices and Request Pickup using the same categories.
- [ ] Build `/waste-categories` with accepted examples, prices, details modal and Request Pickup. Avoid hardcoded categories.
- [ ] **Checkpoint** — Add `/privacy-policy` and `/terms`. Test every public link while logged out.

[Back to tracker](#module-tracker)

## Phase 6 — Collection workflow

### Module 13

**Request architecture and notifications** · Day 16

Suggested commit — `feat: model request transitions and notifications`

- [ ] Create the collection request and notification collections using the data dictionary.
- [ ] Separate request, payment and per-item processing statuses. Implement the transition rules below.
- [ ] Store category and price snapshots, Customer details, area information and a timestamped status history.
- [ ] Guard updates with the expected current status and actor so competing actions cannot both succeed.
- [ ] Create a notification service and connect the bell, unread count, list and read actions.
- [ ] Implement GET `/api/notifications` and `/api/notifications/unread-count` plus PATCH `/api/notifications/:id/read` and `/api/notifications/read-all`.
- [ ] **Checkpoint** — Verify one user cannot read or mark another user's notifications. Use normal API refreshes.

[Back to tracker](#module-tracker)

### Module 14

**Customer pickup form** · Days 17–18

Suggested commit — `feat: create multi-category pickup requests with saved prices`

- [ ] Build `/dashboard/request-pickup` with PickupForm, StepIndicator and separate step components. Preserve values when going back.
- [ ] Step 1 — Fetch active categories and require at least one selection. Prevent duplicate category entries.
- [ ] Step 2 — Collect estimated kg, optional description and optional image for each item. Show unit prices and subtotals.
- [ ] Step 3 — Collect address, active area, preferred date, time slot and optional instructions. Reject past dates.
- [ ] Step 4 — Review items, quantities, prices, estimated total, address and schedule.
- [ ] Step 5 — Submit POST `/api/requests` once. Derive Customer identity from authentication and recheck active categories and area.
- [ ] Read prices from MongoDB, calculate the estimate, save snapshots and generate a unique indexed request number.
- [ ] Set REQUESTED, UNPAID and PENDING per item. Record history, notify Admin and display confirmation.
- [ ] **Checkpoint** — Submit two categories and verify the saved estimate. Change a price and confirm the original request retains its price.

[Back to tracker](#module-tracker)

### Module 15

**Customer request tracking** · Day 19

Suggested commit — `feat: add request history, timeline and cancellation`

- [ ] Build `/dashboard/requests` using GET `/api/requests/my`. Search by number, filter by status, sort by date and paginate.
- [ ] Display number, categories, date, estimated and final fees, collection and payment badges.
- [ ] Build `/dashboard/requests/[id]` with GET `/api/requests/my/:id`. Show Customer, address, preferences, confirmed schedule and assigned Operator.
- [ ] Show item weights, fees, status timeline, notes, rejection reason and recycling summary as data becomes available.
- [ ] Implement PATCH `/api/requests/my/:id/cancel` with confirmation, history and notifications.
- [ ] **Checkpoint** — Verify cancellation is limited to REQUESTED, APPROVED and SCHEDULED. Confirm another Customer cannot access the record.

[Back to tracker](#module-tracker)

### Module 16

**Admin request review and assignment** · Days 20–21

Suggested commit — `feat: add approval, rejection and Operator reassignment`

- [ ] Build `/admin/requests`. Use GET `/api/admin/requests` and GET `/api/admin/requests/:id` for list and details.
- [ ] Search by request number or Customer name, filter by both status fields, sort and paginate.
- [ ] Review Customer, categories and pickup details. Approve and assign one active Operator together.
- [ ] Support PATCH `/api/admin/requests/:id/approve`, /reject, /reassign and /cancel under the same request ID.
- [ ] Require a saved rejection reason. Limit rejection, reassignment and cancellation to eligible pre-collection states.
- [ ] Record history and notify affected users. Preserve requests with collection or payment records.
- [ ] **Checkpoint** — Connect assigned requests to Operator profiles. Confirm a reassigned request disappears from the previous Operator's queue.

[Back to tracker](#module-tracker)

### Module 17

**Operator scheduling and collection** · Day 22

Suggested commit — `feat: record pickup schedules and actual weights`

- [ ] Build `/operator/requests` and `/operator/requests/[id]` with GET `/api/operator/requests` and GET `/api/operator/requests/:id`.
- [ ] Display number, Customer, address, preferences, instructions, categories, estimates and status.
- [ ] Confirm a valid date and time via PATCH `/api/operator/requests/:id/schedule`. Set SCHEDULED and notify Customer.
- [ ] Record actual kg for every selected category. Validate quantities and reject missing, duplicate or unknown items.
- [ ] Save collection date, optional proof and notes via PATCH `/api/operator/requests/:id/collect`. Set COLLECTED and notify Customer.
- [ ] **Checkpoint** — Verify another Operator cannot read or update the request. Confirm collection blocks cancellation.

[Back to tracker](#module-tracker)

### Module 18

**Final fee calculation** · Day 23

Suggested commit — `feat: calculate and confirm final collection fees`

- [ ] Compute the final amount in Express from actual quantities and saved prices. Store the result with consistent rounding.
- [ ] Show a read-only breakdown. Reject changes to prices or totals from the Operator.
- [ ] Confirm via PATCH `/api/operator/requests/:id/confirm-fee`. Move COLLECTED to AWAITING_PAYMENT.
- [ ] Notify the Customer and show the final fee with Pay Now. Keep payment UNPAID until checkout.
- [ ] **Checkpoint** — Run the pricing example below and confirm the final total is ৳365.

[Back to tracker](#module-tracker)

## Phase 7 — Payments

### Module 19

**Gateway integration and payment history** · Days 24–26

Suggested commit — `feat: verify payments and prevent duplicate transactions`

- [ ] Set up one gateway. This plan assumes SSLCommerz sandbox and BDT. Stripe is an allowed alternative.
- [ ] Create the payments collection and unique transaction IDs. Enforce at most one successful payment per request in MongoDB.
- [ ] Implement POST `/api/payments/initiate`. Check owner, AWAITING_PAYMENT status and stored final amount.
- [ ] Prevent concurrent checkout sessions. Save a PENDING attempt, create the session in Express and redirect the Customer.
- [ ] Handle POST `/api/payments/success`, /fail, /cancel and /ipn under the payments prefix.
- [ ] Verify the transaction with the gateway on the server. Match identity, amount, currency and successful outcome.
- [ ] Update request and payment consistently. Make repeated callbacks safe and prevent later failures from overwriting PAID.
- [ ] Notify Customer and assigned Operator after verification. Only then unlock recycling.
- [ ] Handle failures and cancellations, reconcile pending attempts and allow retry. Show processing, success, failure and cancellation screens.
- [ ] Build `/dashboard/payments` with GET `/api/payments/my` and GET `/api/payments/my/:id`. Show number, transaction ID, amount, method, date, status and details.
- [ ] **Checkpoint** — Test a failed attempt, cancellation, retry, repeated callback and direct success-page visit. Verify exactly one successful payment.

[Back to tracker](#module-tracker)

## Phase 8 — Waste processing

### Module 20

**Sorting and recycling** · Days 27–28

Suggested commit — `feat: validate recycling quantities and complete paid requests`

- [ ] Build `/operator/recycling` with GET `/api/operator/recycling`. List assigned paid requests with item progress.
- [ ] Show each category and actual kg. Enter recyclable and non-recyclable weights, optional active center and processing notes.
- [ ] Validate both quantities are non-negative and sum to the actual collected weight at the chosen precision.
- [ ] Save via PATCH `/api/operator/requests/:id/recycling/:itemId` and set that item to PROCESSED.
- [ ] Display the recycling summary to Admin and the owning Customer. Prevent duplicate totals when saving again.
- [ ] Allow PATCH `/api/operator/requests/:id/complete` only for the assigned Operator after verified payment and all items PROCESSED.
- [ ] Set COMPLETED, retain PAID, append history and notify Customer. Reject partial completion.
- [ ] **Checkpoint** — Test 20 kg collected with 15 kg recyclable and 5 kg non-recyclable. Reject a split of 15 kg and 6 kg.

[Back to tracker](#module-tracker)

## Phase 9 — Dashboard analytics

### Module 21

**Customer overview** · Day 29

Suggested commit — `feat: show Customer totals and recent requests`

- [ ] Connect `/dashboard` to GET `/api/dashboard/customer` using only the logged-in Customer's records.
- [ ] Count total requests, pending REQUESTED, scheduled SCHEDULED and completed COMPLETED.
- [ ] Sum actual collected kg and verified payments, including completed requests.
- [ ] Add recent requests, status overview, quick pickup link, payment reminders and empty states.
- [ ] **Checkpoint** — Compare two Customer dashboards and confirm each total matches only that person's records.

[Back to tracker](#module-tracker)

### Module 22

**Operator overview** · Day 30

Suggested commit — `feat: show assigned workload and collection charts`

- [ ] Connect `/operator/dashboard` to GET `/api/dashboard/operator` using only the current Operator's assignments.
- [ ] Count total assigned, new APPROVED, scheduled, collected and completed requests. Label whether collected includes later stages.
- [ ] Use Recharts for collection statistics, category distribution and total collected weight over time.
- [ ] Show upcoming pickups, recently assigned work and pending recycling tasks.
- [ ] **Checkpoint** — Compare two Operators and verify assignments and totals after a reassignment.

[Back to tracker](#module-tracker)

### Module 23

**Admin overview and MongoDB aggregation** · Days 31–32

Suggested commit — `feat: aggregate platform activity and revenue`

- [ ] Connect `/admin/dashboard` to GET `/api/dashboard/admin` and GET `/api/dashboard/admin/analytics`.
- [ ] Count Customers, Operators, all requests, pending requests, scheduled pickups and completed requests.
- [ ] Calculate total collected weight, recycled weight and verified revenue.
- [ ] Chart monthly requests, monthly revenue, waste category distribution, recycled versus non-recycled weight and request status distribution.
- [ ] Calculate monthly collected kg, area-wise collections, recycling center performance and category totals.
- [ ] Connect per-Operator statistics to `/admin/operators`. Use actual records for every chart.
- [ ] Use $match, $group, $sum, $unwind, $lookup, $project, $sort, $facet and $dateToString as needed.
- [ ] **Checkpoint** — Compare monthly results with source records. Aggregate payments separately so multiple categories never multiply revenue.

[Back to tracker](#module-tracker)

## Phase 10 — Mandatory AI assistant

### Module 24

**Waste management chatbot** · Day 33

Suggested commit — `feat: build a category-aware recycling assistant`

- [ ] Configure Gemini or another suitable service in Express. Keep the API key server-side.
- [ ] Build POST `/api/ai/chat` with message validation, reasonable usage limits and API error handling.
- [ ] Give the assistant active category data and instructions to explain accepted waste, suggest categories and guide pickup requests.
- [ ] Cover plastic, paper, glass and metal recycling, waste reduction, general recycling questions and the collection process.
- [ ] Build ChatButton, ChatWindow, ChatMessage, ChatInput and TypingIndicator with responsive layout and suggested questions.
- [ ] Show both sides of a multi-message conversation, maintain context and display loading and error states.
- [ ] **Checkpoint** — Ask about an inactive category and a private payment. Verify the assistant never invents accepted items, records, assignments, statistics or payments.

[Back to tracker](#module-tracker)

## Phase 11 — Advanced list controls

### Module 25

**Search, sorting, filtering and pagination** · Day 34

Suggested commit — `feat: standardize server-side list controls`

- [ ] Apply controls to Admin categories, Operators, areas and requests, Operator requests and recycling, Customer requests and payments.
- [ ] Validate allowed query fields and sort directions. Bound page size and keep ownership filters in every query.
- [ ] Implement server-side search, filters, stable sorting and pagination. Index common lookups.
- [ ] Debounce search, preserve URL parameters, reset to page one when filters change and add Reset filters.
- [ ] Return page, limit, total and totalPages with results. Show empty results and loading states.
- [ ] **Checkpoint** — Combine a status filter with a search and sort. Refresh, navigate between pages and verify no duplicate rows.

[Back to tracker](#module-tracker)

## Phase 12 — Testing and release

### Module 26

**Loading states, errors and responsive design** · Days 35–36

Suggested commit — `style: polish responsive layouts and error recovery`

- [ ] Cover initial load, session checks, dashboard cards, tables, forms, uploads, checkout and AI responses with appropriate loading indicators.
- [ ] Disable duplicate submissions. Add empty states, retry actions and clear success and error messages.
- [ ] Create custom 404, 500, unauthorized and access denied views. Test direct navigation and recovery.
- [ ] Check 320, 375, 425, 768, 1024, 1440 and 1920 px widths. Fix page overflow, drawers, tables, charts and mobile forms.
- [ ] Review fonts, paragraph spacing, colors, buttons, equal cards, consistent images, icons and subtle motion. Use the current X logo if included.
- [ ] **Checkpoint** — Replace placeholder content and confirm destructive actions use dialogs. Complete a pickup on mobile and desktop.

[Back to tracker](#module-tracker)

### Module 27

**End-to-end and permission testing** · Days 37–38

Suggested commit — `test: test the complete workflow and failure cases`

- [ ] Prepare Admin, Customer A, Customer B, Operator A and Operator B accounts with separate browser sessions.
- [ ] Create an active category, area, center and Operator. Submit a multi-category request as Customer A.
- [ ] Approve as Admin, assign Operator A, schedule, collect and confirm the fee. Verify the Customer's timeline after each action.
- [ ] Complete sandbox checkout, process every item and mark the request completed. Compare all dashboards and notifications.
- [ ] Check guest redirects, private route refresh, role editing restrictions and inactive accounts.
- [ ] Verify Customer B cannot access A's requests, payments or notifications. Verify Operator B cannot manage A's work.
- [ ] Test inactive categories, areas and Operators, changed prices, missing rejection reasons and reassignment.
- [ ] Test cancellation before and after collection, simultaneous cancellation and collection, invalid weights and incorrect recycling splits.
- [ ] Test rejected, cancelled, failed and retried checkouts where applicable. Ensure repeated payment callbacks never duplicate revenue.
- [ ] **Checkpoint** — Block unpaid processing and partial completion. Record and fix failures, then rerun the affected scenarios.

[Back to tracker](#module-tracker)

### Module 28

**Deployment and documentation** · Day 39

Suggested commit — `docs: publish both applications and document setup`

- [ ] Build and lint both projects. Resolve TypeScript errors and remove debug logs.
- [ ] Deploy Next.js to Vercel and Express to Render or Vercel. Configure MongoDB Atlas, Cloudinary, Gemini and sandbox payment credentials.
- [ ] Set production environment variables, trusted origins, CORS, Google redirects, JWKS, issuer, audience and public gateway callback URLs.
- [ ] Verify database access, login, logout, refresh, uploads, checkout, AI and every dashboard on the deployed URLs.
- [ ] Document the project, live URL, both repositories, features, stack, roles, workflow, installation, example variables, screenshots and tests.
- [ ] Check Git history and README for accidental secrets. Keep private credentials out of the repository.
- [ ] **Checkpoint** — Run the deployed workflow once more and use Day 40 to fix remaining issues.

[Back to tracker](#module-tracker)

## Technical reference

### Suggested stack and folders

| Layer | Tools and organization |
|---|---|
| Frontend | Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Lucide React, Motion, inline feedback |
| Forms and data | React Hook Form rules, custom validators, fetch, React state, Recharts |
| Identity | Better Auth with MongoDB adapter and JWT plugin. Express authenticates users only via Bearer JWTs verified with `jose`. |
| Backend | Node.js, Express, TypeScript, MongoDB Atlas, native `mongodb` driver |
| Integrations | Cloudinary uploads and hosting, SSLCommerz sandbox, Gemini |
| Frontend folders | `src/app` with `(public)`, `(auth)`, `dashboard`, `operator`, `admin`, `api/auth`. Use `components`, `hooks`, `lib`, `providers`, `services`, `validation`, `types` and `constants` alongside it. |
| Backend folders | `src/config`, `middleware`, `modules`, `utils`, `types`, `app.ts`, `server.ts`. Group collection queries, validation, service, controller and routes by feature. |

Suggested palette — forest `#166534`, emerald `#10B981`, lime `#A3E635`, background `#F5F9F6`, cards `#FFFFFF`, headings `#102A22`, body `#64748B`, error `#DC2626`, warning `#F59E0B`.

### Route map

| Audience | Entry and permitted pages |
|---|---|
| Public | `/`, `/about`, `/services`, `/waste-categories`, `/login`, `/register`, `/privacy-policy`, `/terms` |
| Customer | `/dashboard`, `/dashboard/request-pickup`, `/dashboard/requests`, `/dashboard/requests/[id]`, `/dashboard/payments`, `/dashboard/profile` |
| Operator | `/operator/dashboard`, `/operator/requests`, `/operator/requests/[id]`, `/operator/recycling`, `/operator/profile` |
| Admin | `/admin/dashboard`, `/admin/categories`, `/admin/areas`, `/admin/operators`, `/admin/requests`, `/admin/recycling-centers`, `/admin/profile` |

All three roles can view public content and edit their own profile. Only Customers request and pay for their own pickups. Only assigned Operators schedule, collect and process. Admin manages the catalog, service areas, staff, approvals, assignments and platform analytics.

### Data dictionary

Use timestamps on business records. Authentication collection names follow the adapter configuration.

| Collection or embedded record | Fields to plan |
|---|---|
| Auth | user, session, account, verification, jwks. User includes id, name, unique email, phone, image, role and isActive. |
| categories | name, description, image, examples[], pricePerKg, isActive |
| areas | name, city or district, description, isActive |
| recyclingCenters | name, address, isActive |
| collectionRequests | unique requestNumber, customerId, customerName, customerPhone, operatorId, items[], pickup, schedule, collection, estimatedFee, finalFee, status, paymentStatus, rejectionReason, statusHistory[] |
| items[] | categoryId, categoryName, pricePerKg, estimatedWeight, actualWeight, description, image, processingStatus, recycling |
| pickup | address, areaId, areaName, preferredDate, preferredTimeSlot, instructions |
| schedule and collection | confirmedDate, timeSlot, proofImage, notes, collectedAt |
| recycling | recyclableWeight, nonRecyclableWeight, recyclingCenterId, notes, processedAt |
| statusHistory[] | status, changedBy, changedAt |
| payments | requestId, customerId, transactionId, gatewayTransactionId, amount, currency, paymentMethod, status, gatewayOutcome, paidAt |
| notifications | userId, title, message, requestId, isRead, createdAt |

## Workflow rules

| Action | From | Result | Notify |
|---|---|---|---|
| Customer submits | New | REQUESTED + UNPAID | Admin |
| Admin approves and assigns | REQUESTED | APPROVED | Customer and Operator |
| Operator confirms schedule | APPROVED | SCHEDULED | Customer |
| Operator records weights | SCHEDULED | COLLECTED | Customer |
| Operator confirms calculated fee | COLLECTED | AWAITING_PAYMENT + UNPAID | Customer |
| Customer opens checkout | AWAITING_PAYMENT | AWAITING_PAYMENT + PENDING | Show processing |
| Verified payment | AWAITING_PAYMENT | PAID + PAID | Customer and Operator |
| Operator processes one item | PAID | Item PENDING → PROCESSED | Update summary |
| All items processed, Operator finishes | PAID | COMPLETED + PAID | Customer |
| Admin rejects with reason | REQUESTED, APPROVED or SCHEDULED | REJECTED | Customer and any assigned Operator |
| Customer or Admin cancels | REQUESTED, APPROVED or SCHEDULED | CANCELLED | Affected users |
| Admin reassigns | APPROVED or SCHEDULED | Suggested APPROVED with fresh schedule confirmation | Customer and both Operators |

Keep request status, payment status and item processing status separate. Failed checkout leaves the request AWAITING_PAYMENT with payment FAILED. For cancellation, the suggested mapping is UNPAID plus a cancelled gateway outcome. Never reverse an already verified payment because a delayed failure arrives.

### Pricing test

Multiply each weight by its saved unit price and add the line totals. Use estimated kg at submission and actual kg at collection.

| Waste | Estimated kg | Actual kg | Saved BDT/kg | Estimate | Final |
|---|---:|---:|---:|---:|---:|
| Plastic | 10 | 12 | 20 | 200 | 240 |
| Paper | 5 | 8 | 10 | 50 | 80 |
| Glass | 4 | 3 | 15 | 60 | 45 |
| **Total** | **19** | **23** | | **310** | **365** |

### Challenge coverage

| Challenge | Modules |
|---|---|
| Search, sort, filter and paginate | 08–10, 15–17, 20, 25 |
| JWT, role checks and ownership | 05, 15–20, 27 |
| MongoDB aggregations | 21–23 |
| Payment and processing validation | 17–20, 27 |

Example list query — `GET /api/admin/requests?search=REQ-1001&status=APPROVED&paymentStatus=UNPAID&page=1&limit=10&sort=-createdAt`

Example response shape — `{"success":true,"data":[],"meta":{"page":1,"limit":10,"total":0,"totalPages":0}}`

## Release notes

### Configuration checklist

Use these suggested names in example files. Store actual secrets only in the relevant environment.

- [ ] Next.js public values — `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_URL`
- [ ] Next.js server values — `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `MONGODB_URI`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- [ ] Express — `PORT`, `MONGODB_URI`, `CLIENT_URL`, `SERVER_URL`, `BETTER_AUTH_JWKS_URL`, `JWT_ISSUER`, `JWT_AUDIENCE`
- [ ] Integrations — `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` (Express only), `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `GEMINI_API_KEY`

### Git and handoff

The earlier estimate of 35–50 frontend and 25–40 backend commits is optional. Choose meaningful changes and use `feat`, `fix`, `style`, `refactor`, `chore`, `docs` or `test` as appropriate.

| Item | Link or notes |
|---|---|
| Frontend repository | |
| Backend repository | |
| Live application | |
| API health check | |
| Remaining bugs | |
| Last successful end-to-end test | |

[Back to tracker](#module-tracker)

