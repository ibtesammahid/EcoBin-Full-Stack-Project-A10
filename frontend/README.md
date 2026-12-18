This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

### Authentication

Copy `.env.example` to `.env.local` inside `frontend/`. Use the same Atlas replica set and development/production database names as the backend. Set `BETTER_AUTH_URL` to the frontend origin and generate a persistent random `BETTER_AUTH_SECRET` (for example, `openssl rand -base64 32`). Set `JWT_AUDIENCE` to the intended Express API audience.

Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` for a Google web OAuth client. Register `http://localhost:3000/api/auth/callback/google` for development and `https://<frontend-host>/api/auth/callback/google` for production. For previews, use the exact preview host in `BETTER_AUTH_URL` and register its `/api/auth/callback/google` URI with Google; add approved preview origins to backend `CLIENT_URLS` (comma-separated, no wildcard). Email/password registration is available at `/register`. Google users complete their phone number after returning to `/login`.

The Express backend verifies Better Auth JWTs against `${BETTER_AUTH_URL}/api/auth/jwks`; configure the same `BETTER_AUTH_URL` and `JWT_AUDIENCE` in `backend/.env`. The frontend obtains a fresh short-lived JWT for each `apiFetch` call and sends it only as a Bearer token; API 401s are not retried automatically.

Set `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_CONTACT_PHONE`, and the optional `NEXT_PUBLIC_FACEBOOK_URL`, `NEXT_PUBLIC_INSTAGRAM_URL`, and `NEXT_PUBLIC_LINKEDIN_URL` values to publish footer contact and social links. Until configured, the footer explicitly flags missing contact details and shows no invented contact data. Active categories load from the backend’s public `/api/categories` endpoint when available.

Configure `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` privately in `backend/.env` to enable image uploads. Category, avatar and proof forms accept only HTTPS image URLs returned by the configured Cloudinary cloud; the API secret remains server-side.

From `frontend/` on Node 24+, supply `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE` and `ADMIN_PASSWORD` privately and run `npm run bootstrap:admin`. Use the intended environment's `NODE_ENV` and database settings. Repeat runs preserve the existing active administrator and its password. Setup refuses to promote an existing customer. Remove the bootstrap credentials after use.

Active administrators can create `OPERATOR` accounts from `/admin/operators`. The server verifies the active admin session, validates the fields, and assigns the role server-side; public registration cannot set roles.

Run `npm run test:auth` with `AUTH_TEST_MONGODB_URI` pointing to a disposable replica set. The test creates and removes its own randomly named database.

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
