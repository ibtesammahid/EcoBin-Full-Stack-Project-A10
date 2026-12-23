# ECOBIN frontend redesign

Use one module per coding session. Paste the global rules with the selected prompt, or save the rules once in Cursor. If your agent can read this file, a short instruction works too.

```text
Read design.md. Follow the global rules and implement Module 01 only. Verify the result and summarize the changes.
```

Replace 01 with the module number. Run the homepage ordering prompt after 11. Run 17 once per role.

| Phase | Modules | Focus |
|---|---|---|
| 1 | 01–02 | Design system and navigation |
| 2 | 03–05 | Hero, impact and categories |
| 3 | 06–11 | Homepage sections and footer |
| 4 | 12–14 | About, services and catalog |
| 5 | 15 | Login and registration |
| 6 | 16–17 | Dashboard layout and role-specific pages |
| 7 | 18 | Final polish and verification |

## Global rules

```text
ECOBIN — Apply these rules to every module.

Implement only the requested presentation changes in frontend/. Inspect the existing components first. Reuse TypeScript, Tailwind, shadcn/ui, Lucide React, Motion/Framer Motion and Recharts where applicable. Keep Server Components where possible.

Preserve all existing functionality, API contracts, endpoints, fetch logic, Better Auth, JWT, sessions, roles, permissions, routes, redirects, form fields, validation, state, payments, chatbot, database integration and business logic. Keep loading, error and empty states distinct.

Leave backend/, environment variables and database schemas untouched. Avoid unrelated edits, duplicate components, unnecessary dependencies, mock data and hardcoded dynamic content. Do not introduce Mongoose, Zod, TanStack, Multer or Sonner. Never bypass access controls to obtain data.

Use consistent responsive spacing, typography, colors and accessible controls. Use Next/Image with correct sizing, meaningful alt text or empty alt for decoration. If a supplied image is missing, keep the existing visual or use a simple CSS background and report the missing filename. Prevent hydration errors, layout shifts and horizontal overflow. Respect reduced motion.

Implement directly. Verify affected pages and run available typecheck, lint and build checks. Briefly report changed files, checks, failures and anything unverified. Do not commit or push.
```

## Image checklist

Place these 11 user-supplied photos in `frontend/public/images/`. Use natural green tones, consistent lighting and no embedded text, branding or watermarks. Aim for WebP under 300 KB where practical. Keep the subject clear of overlaid text.

| Module | Filename | Suggested pixels | Subject |
|---|---|---|---|
| 03 | hero.webp | 1600 × 1200 | Green collection truck on a leafy residential street |
| 06 | why-ecobin.webp | 1000 × 1200 | Recycling workers in green uniforms |
| 08 | recycling.webp | 1200 × 900 | People sorting materials into colored bins |
| 09 | service-area.webp | 1200 × 900 | Clean urban neighborhood with greenery |
| 10 | cta.webp | 1920 × 700 | Wide landscape or green city with space for text |
| 12 | about-hero.webp | 1600 × 900 | Waste management team working together |
| 12 | about-mission.webp | 1000 × 1000 | Hands holding a seedling in sunlight |
| 13 | services-hero.webp | 1600 × 900 | Waste collection and transport in progress |
| 14 | categories-hero.webp | 1600 × 900 | Organized recycling bins for different materials |
| 15 | login.webp | 1200 × 1600 | Modern recycling facility in green tones |
| 15 | register.webp | 1200 × 1600 | Volunteers planting trees or recycling |

Modules 05 and 14 use existing database images for individual materials. No additional dashboard photos are needed. Missing production categories and service areas require separate investigation. Preserve accurate empty states.

## Module 01 — Global design system

```text
ECOBIN 01 — Audit shared styles and centralize semantic CSS variables and Tailwind tokens. Preserve existing themes.

Use primary #15803D, forest #064E3B, accent #A3E635, background #F8FAF8, mint #ECFDF5, heading #102A21, body #475569 and border #DDE8E1. Pair lime with dark text. Check contrast.

Use Plus Jakarta Sans for headings and Inter for body via next/font. Scale desktop hero headings to 60–72px, section titles to 36–48px, card titles to 20–24px, body to 16–18px and buttons to 14–16px. Adapt to smaller screens.

Standardize containers, section spacing, reusable headings, 16–24px card corners, soft shadows, borders, buttons, inputs, badges and visible focus states. Keep gradients subtle and verify shared styles across existing pages.
```

## Module 02 — Navbar

```text
ECOBIN 02 — Refine the existing sticky navbar with a white background, subtle blur, scroll shadow, clear logo spacing, active link indicator and hover states. Use an outlined Login and prominent Register action.

Style the signed-in avatar, dropdown, dashboard links, notifications and logout. Make the mobile menu keyboard accessible with correct focus and stacking. Preserve links, session checks, role visibility, menu behavior and redirects.
```

## Module 03 — Homepage hero

```text
ECOBIN 03 — Build a spacious asymmetric two-column hero on a mint-to-white background.

Left column: environmental badge, “Cleaner Cities. Greener Tomorrow.” with green emphasis, concise service description, primary Request Pickup and secondary Explore Services with icons. Preserve both destinations and auth behavior.

Right column: feature /images/hero.webp with organic rounded corners, a soft glow and restrained floating cards explaining pickup and recycling. Avoid simulated live activity and invented numbers. Add subtle entrance motion and stack text first on mobile.
```

## Module 04 — Environmental impact

```text
ECOBIN 04 — Below the hero, show Total Waste Collected, Total Waste Recycled, Successful Pickups and Active Service Areas only where existing public data supports accurate totals.

Use forest green, lime icons, large numbers, subtle dividers and a responsive layout. Animate available values once on entry. Handle loading, errors and genuine zero values separately.

Never use private dashboard data, infer totals from incomplete pages or add endpoints. Omit unsupported metrics. If none are available, omit the section and report the missing data.
```

## Module 05 — Homepage waste categories

```text
ECOBIN 05 — Build a reusable responsive category grid with a section label, heading, short introduction and View All Categories link. Use four, two or one column as space allows.

Show each database image at a consistent ratio, name, existing price/kg if available, description and aligned Learn More action. Add rounded corners, soft shadows, gentle image zoom and green accents.

Keep current fetching, active filtering, navigation and dynamic values. Improve skeletons, errors and empty states. Share cards with the catalog.
```

## Module 06 — Why ECOBIN

```text
ECOBIN 06 — Use an asymmetric Bento grid with /images/why-ecobin.webp as the featured image. Present Simple Requests, Tracked Progress, Reliable Collection and Transparent Pricing with Lucide icons and varied card sizes.

Combine white, mint and dark green surfaces, generous spacing, subtle hover effects and staggered reveals. Preserve content meaning and reading order on mobile. Avoid unsupported claims.
```

## Module 07 — How it works

```text
ECOBIN 07 — Present Request → Approval → Pickup → Payment → Recycling as a connected timeline. Use numbered circular icons, thin connecting lines, concise descriptions and alternating green accents.

Arrange horizontally on desktop and vertically on mobile. Reveal steps progressively while keeping them readable without motion. Preserve links, workflow and status logic.
```

## Module 08 — Recycling awareness

```text
ECOBIN 08 — Create a mint split layout with rounded /images/recycling.webp on one side and a section label, heading, introduction and existing educational tips on the other.

Use green icons and thin dividers for Sort at the Source, Know Your Categories and Prepare Your Items. Keep content and navigation intact. Stack on mobile and add a gentle scroll reveal.
```

## Module 09 — Service areas

```text
ECOBIN 09 — Pair /images/service-area.webp with active location cards or chips showing map pins, area names and city or district. Add local search only when the loaded data supports it. Keep the scope of any partial search clear.

Preserve API calls, pagination, active filtering and availability rules. Use a map only with existing integration and valid coordinates. Distinguish loading, errors, no matches and no active areas. Never invent coverage.
```

## Module 10 — FAQ and final pickup banner

```text
ECOBIN 10 — Style the existing FAQ as an accessible accordion with plus/minus icons, thin borders, generous spacing and smooth expansion. Keep all answers and keyboard behavior.

Use /images/cta.webp in a rounded banner with responsive cropping, forest overlay, white headline, brief supporting copy and lime Request Pickup button with dark text and arrow. Preserve destinations and auth checks.
```

## Module 11 — Footer

```text
ECOBIN 11 — Use a responsive four-column forest-green footer with white typography, lime accents, subtle dividers and accessible hover and focus states.

Keep branding, description, quick links, dynamic category links, contact details, social icons, Privacy Policy, Terms and Conditions and copyright. Add a back-to-top control respecting reduced motion. Preserve real contact information and destinations.
```

### Homepage ordering prompt after Module 11

```text
Arrange existing homepage components in this order — Navbar → Hero → Environmental Impact if supported → Waste Categories → How It Works → Why ECOBIN → Recycling Awareness → Service Areas → FAQ → Final CTA → Footer. Keep the floating AI chatbot. Preserve data fetching and component behavior. Avoid duplicating shared layout elements.
```

## Module 12 — About Us

```text
ECOBIN 12 — Use /images/about-hero.webp as a wide hero with green overlay, title and existing introduction. Pair /images/about-mission.webp with the mission in a split layout.

Present existing vision, values, sustainability and platform information through alternating layouts, icon cards, whitespace and restrained motion. Reuse shared sections and preserve navigation. Never invent team members, achievements, testimonials or statistics.
```

## Module 13 — Services

```text
ECOBIN 13 — Build an image hero with /images/services-hero.webp, dark green overlay, heading and breadcrumb where appropriate. Refine service cards with consistent icons, available imagery, concise descriptions, hover states and Request Pickup actions.

Reuse category, workflow and CTA components where appropriate. Alternate backgrounds for hierarchy. Preserve service content, backend categories, requests, links, authentication and pickup behavior.
```

## Module 14 — Waste categories page

```text
ECOBIN 14 — Redesign /waste-categories with /images/categories-hero.webp and the shared responsive category cards. Style existing search, filters, sorting, pagination, price/kg badges, accepted examples and pickup actions.

Refine the details modal or section with a large database image, clear pricing, description, examples and accessible controls. Keep API queries, active-only filtering, types, routes and actions. Polish loading, error and empty states.
```

## Module 15 — Login and registration

```text
ECOBIN 15 — Redesign both authentication pages with a reusable AuthLayout and an even desktop split.

Login places full-height /images/login.webp on the left with a dark green gradient, environmental tagline and brand message. Center ECOBIN branding, “Welcome Back” and the existing form on the right.

Registration places the branded “Create Your Account” form on the left and /images/register.webp with matching overlay and tagline on the right.

Limit forms to 440px. Use clear labels, rounded inputs, leading Lucide icons, accessible password visibility toggles, focus rings, inline errors, full-width green submit button, pending spinner, divider, Google action and account-switch links. Use white surfaces and subtle transitions. Prioritize forms on mobile, compact or hide imagery and allow scrolling on short screens.

Keep every field, handler, validation rule, Better Auth session, Google OAuth callback, customer-only registration, role redirect, error and loading behavior intact. Add no new authentication methods.
```

## Module 16 — Shared dashboard layout

```text
ECOBIN 16 — Refine the shared Customer, Operator and Admin shell. Use a collapsible branded sidebar with grouped links, Lucide icons, active indicators and smooth transitions. Add a responsive mobile drawer.

Improve page title, existing notifications, profile dropdown and menu controls. Use neutral backgrounds, white surfaces, thin borders and consistent spacing. Preserve role menus, permissions, protected routes, auth, notification logic, logout and page rendering. Reuse one shared layout where compatible.
```

## Module 17 — Dashboard content and charts

Append one scope line per run. Repeat for all three roles.

- `Scope: Customer dashboard pages only.`
- `Scope: Operator dashboard pages only.`
- `Scope: Admin dashboard pages only.`

```text
ECOBIN 17 — Redesign the selected role’s existing pages only. Reuse KPI cards, responsive Recharts visualizations, accessible tooltips, tables, filters, search, pagination, status badges, tabs and dialogs. Use semantic colors with text labels, refined typography, skeletons and helpful empty states.

Customer — Improve pickup stepper, category selection, review summary, aligned controls, request timeline, payments and profile.
Operator — Improve assignments, schedule controls, collection forms, proof uploads and recycling summaries.
Admin — Improve existing analytics, request management and category, operator and service area management.

Preserve sources, calculations, statuses, transitions, CRUD, validation, permissions, uploads, payments, recycling rules and handlers. Never invent chart data or metrics.
```

## Module 18 — Final polish and verification

```text
ECOBIN 18 — Audit public pages, authentication and accessible dashboards. Align typography, colors, spacing, containers, buttons, forms, cards, borders, shadows and icons.

Reuse subtle fade-ups, staggered reveals, gentle image zoom, hover lifts, accordion transitions and skeleton shimmer. Keep most transitions within 200–500ms and respect reduced motion.

Polish the existing chatbot, notifications, toasts, modals, loading and empty states, 404, 500, unauthorized and access-denied views.

Check widths 320, 375, 768, 1024, 1280 and 1440px where possible. Fix clipping, overflow, distortion, stacking, keyboard focus, contrast, hydration and layout shifts. Verify navigation, auth presentation, forms and role-specific controls without altering production records or initiating payments.

Run available lint, typecheck and production build. Report remaining issues, unavailable roles and unverified flows. Preserve all backend, API, security and business behavior.
```

