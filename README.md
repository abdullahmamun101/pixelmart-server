# PixelMart Server

PixelMart is a digital-product marketplace. This repository contains the Express API, Better Auth integration, MongoDB persistence, Stripe checkout/webhooks, Cloudinary downloads, image uploads, dashboards, reviews, and AI recommendations.

## Live URL

`https://YOUR-API-DOMAIN.example.com`

## Server features

- Buyers: authenticated cart and checkout, paid-order downloads, buyer overview/orders/profile/reviews.
- Sellers: seller applications, product upload and approval workflow, sales/earnings dashboards, seller reviews/profile.
- Admins: user, product, order, payment, category, review, and dashboard administration.
- Public: approved product browsing, product details, reviews, home data, and AI product recommendations.
- Platform rules: Stripe payments, 10% commission, signed Cloudinary downloads, blocked-user enforcement, and role/ownership checks.

## Technology and packages

- Node.js, TypeScript, Express 5, MongoDB Node driver, Better Auth, CORS, dotenv.
- Runtime packages: `better-auth`, `cors`, `dotenv`, `express`, `mongodb`.
- Development packages: `@types/cors`, `@types/express`, `@types/node`, `tsx`, `typescript`.

## Environment variables

Set these in the deployment environment. `.env.example` contains names only:

`NODE_ENV`, `PORT`, `CLIENT_URL`, `MONGODB_URI`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `IMGBB_API_KEY`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `AI_API_KEY`, `AI_MODEL`, `AI_ENDPOINT`, `AI_TIMEOUT_MS`, `AI_RATE_LIMIT`, `AI_RATE_WINDOW_MS`, `AI_CACHE_TTL_MS`.

`AI_API_KEY` may be omitted when AI recommendations should return their normal-search fallback. The other server variables are required at startup.

## Local development

```bash
npm install
copy .env.example .env
npm run dev
```

The local API listens on `PORT` (normally `5000`). Production-style checks are available with `npm run build` and `npm start`. Utility scripts are `npm run promote-admin`, `npm run seed:categories`, and `npm run seed:products`.

## Authentication and authorization

Better Auth stores the session in MongoDB and sends the session cookie with client requests. Express `verifyToken` reads that session from the request, checks the user status, and attaches the authenticated user/session to `req.authSession`. `verifyAdmin`, `verifySeller`, and `verifyBuyer` enforce role access after `verifyToken`. Blocked users receive 403 immediately, including with an existing session. Controllers derive identity from the session only and apply ownership checks for products, orders, reviews, profiles, and seller data.

## MongoDB indexes and aggregation

Each module owns its indexes and calls its `ensure...Indexes` function during startup. Indexes cover product status/category/seller searches, order buyer/status/date queries, review product/buyer uniqueness, seller and admin filters, and payment/order searches. Buyer, seller, and admin overview endpoints use MongoDB aggregation pipelines; paid-order filters are applied in the database and empty monthly buckets are zero-filled before returning the result.

## Four major implementation challenges

1. Role-aware authentication, blocked-account enforcement, and ownership-safe dashboards.
2. Stripe checkout/webhook verification, saved commission values, and signed Cloudinary downloads.
3. MongoDB aggregation dashboards plus review eligibility, moderation, and rating recalculation.
4. Safe AI recommendations using approved-product shortlists, rate limiting, caching, fallback search, and redacted provider logging.

## Admin setup

Use the promotion script with an administrator email placeholder:

`ADMIN_EMAIL=YOUR_ADMIN_EMAIL npm run promote-admin`

Never place real credentials or secrets in this README or source control.
