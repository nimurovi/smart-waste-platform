# Smart Waste Collection & Recycling Platform

[Live website](https://smart-waste-client-three.vercel.app) · [Sign in](https://smart-waste-client-three.vercel.app/login) · [Backend API](https://smart-waste-server-sigma.vercel.app) · [Health check](https://smart-waste-server-sigma.vercel.app/api/v1/health) · [GitHub](https://github.com/nimurovi/smart-waste-platform)

SmartWaste tracks a pickup from the customer's first estimate to the operator's final recycling record. Customers can see which materials the service accepts, how much collection may cost and what happened to each material. Staff use the same request number to coordinate pickup, confirm the fee and record the sorting results.

**Payments use the SSLCommerz sandbox.** Use test data for demonstrations. The deployed app still needs a full pickup-to-recycling test.

[Features](#features) · [Pickup workflow](#pickup-workflow) · [Architecture](#architecture) · [Local setup](#local-setup) · [Testing](#testing) · [Vercel deployment](#vercel-deployment) · [Verification](#verification)

## Features

| Who | What they can do |
| --- | --- |
| Visitor | Browse [services](https://smart-waste-client-three.vercel.app/services), check [waste categories](https://smart-waste-client-three.vercel.app/waste-categories), review accepted examples and try the pickup checklist. |
| [Customer](https://smart-waste-client-three.vercel.app/dashboard) | Register by email or Google, update a profile and photo, request a pickup, track changes, cancel eligible requests, view payments and ask EcoBot for help. |
| [Operator](https://smart-waste-client-three.vercel.app/operator/dashboard) | Schedule assigned pickups, record measured weights, attach collection proof, confirm fees and sort paid pickups by material. |
| [Admin](https://smart-waste-client-three.vercel.app/admin/dashboard) | Manage operators, service areas, categories, prices and recycling centers. Review requests, assign or reassign work and monitor collection, revenue and recycling reports. |

Each dashboard shows the records and actions available to that role. Notifications and request history help users follow a pickup without searching across dashboards. Public registration creates a Customer account. Staff accounts are provisioned separately.

### EcoBot

[EcoBot](https://smart-waste-client-three.vercel.app/dashboard/assistant) uses Google Gemini to answer waste and recycling questions. Try asking “How should I prepare cardboard for collection?” or “Which category should I choose for a plastic bottle?” The server looks up matching materials and prices in the active catalog. For personal pickup details or payment receipts, EcoBot directs customers to their dashboard.

## Pickup workflow

| Request status | What happens |
| --- | --- |
| `REQUESTED` | The customer chooses materials, estimated weights, service area, address and preferred pickup slot. Submission saves the rates and generates a request number. |
| `APPROVED` | An admin approves the request and assigns an active operator. A rejection records a reason and ends the request as `REJECTED`. |
| `SCHEDULED` | The assigned operator confirms a date and time slot. Scheduling uses Bangladesh time (`Asia/Dhaka`). |
| `COLLECTED` | The operator records the actual weight of each material. The server calculates the final fee using the saved rates. |
| `AWAITING_PAYMENT` | The operator confirms the fee. The customer can start sandbox checkout when the gateway is configured. |
| `PAID` | The server verifies the transaction with SSLCommerz. The assigned operator can now process each material and optionally select an active recycling center. |
| `COMPLETED` | The operator finishes the request after every material has a valid sorting record. |

Customers can cancel their own eligible requests before collection starts. A cancelled pickup becomes `CANCELLED`. Cancelling a payment attempt is a separate action. The customer can retry an eligible unpaid checkout without creating another pickup.

### How the numbers work

The server stores weights in grams and money in poisha. It rounds each material's charge to the nearest poisha before adding the charges. Both the estimate and final fee must be between **৳10 and ৳500,000**, inclusive.

For example, suppose a customer estimates 5 kg of paper at ৳12 per kg. The estimate is ৳60. If the operator collects 4.5 kg, the final fee is **৳54**, even if the catalog price has changed. Recording 4 kg as recyclable and 0.5 kg as non-recyclable balances that material. Recording 4 kg and 0.4 kg would leave 0.1 kg unaccounted for, so the server rejects the entry.

## Architecture

The repository contains two TypeScript applications with separate dependency lockfiles. The Next.js client renders the public pages and dashboards. The Express API checks identity, role, ownership and request state before applying changes.

| Layer | Technologies and responsibilities |
| --- | --- |
| Frontend | Next.js 16 App Router, React 19, Tailwind CSS, daisyUI, Motion, Lucide and Recharts |
| Backend | Node.js, Express 5, TypeScript, Zod validation and Multer uploads |
| Data | MongoDB and Mongoose, with transactions for related writes |
| Authentication | Better Auth, Google OAuth, session cookies and short-lived JWTs for protected API requests |
| Integrations | Cloudinary for images, Gemini for EcoBot and SSLCommerz for sandbox checkout |
| Hosting | Two Vercel projects, one for each application |

### Where to find the code

| Path | Contents |
| --- | --- |
| [client/src/app](./client/src/app) | Public pages, authentication and role-specific routes |
| [client/src/components](./client/src/components) | Forms, navigation, reports, charts and other UI components |
| [client/src/lib](./client/src/lib) | API access, upload preparation, fee rules and public site configuration |
| [client/next.config.ts](./client/next.config.ts) | Hosted authentication proxy and build configuration |
| [server/src/app.ts](./server/src/app.ts) and [server/src/server.ts](./server/src/server.ts) | Express application and local server entry point |
| [server/src/app/modules](./server/src/app/modules) | Access, authentication, administration, operators, catalog, requests, payments, notifications, reports and assistant |
| [server/src/scripts](./server/src/scripts) | First-admin setup |
| [server/tests](./server/tests) | Automated tests and separate integration checks |

### API overview

Business routes use `/api/v1`. Better Auth uses `/api/auth`. The following examples show selected routes, with the full business path included.

| Method | Path | Access |
| --- | --- | --- |
| GET | [`/api/v1/health`](https://smart-waste-server-sigma.vercel.app/api/v1/health) | Public server check |
| GET | [`/api/v1/catalog/categories`](https://smart-waste-server-sigma.vercel.app/api/v1/catalog/categories) | Public list of active categories |
| GET | `/api/v1/catalog/areas` | Public list of active service areas |
| GET | `/api/v1/me` | Signed-in user |
| POST | `/api/v1/requests/estimate` and `/api/v1/requests` | Customer review and submission |
| PATCH | `/api/v1/admin/requests/:id/decision` | Admin review and assignment |
| PATCH | `/api/v1/operator/requests/:id/schedule` and `/api/v1/operator/requests/:id/collection` | Assigned operator |
| POST | `/api/v1/payments/checkout/:requestId` | Customer who owns the pickup |
| PATCH | `/api/v1/operator/recycling/:id` | Assigned operator for an eligible paid pickup |
| POST | `/api/v1/assistant/chat` | Customer |

## Local setup

Use Git, Node.js 24, npm and a MongoDB Atlas database or a local MongoDB replica set that supports transactions. The commands below use PowerShell. For a fresh setup, use a separate development database so test bookings cannot affect deployed accounts.

### 1. Install both applications

For a new checkout, run the following commands. If you already have the repository, open its root folder and skip the clone.

```powershell
git clone https://github.com/nimurovi/smart-waste-platform.git
Set-Location smart-waste-platform
npm --prefix .\server ci
npm --prefix .\client ci
```

### 2. Configure local environment variables

Create `client/.env.local` with the public API origin.

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:5000
```

Create `server/.env` with your own settings. Replace every angle-bracket placeholder before starting the server. Keep existing private values if your local installation already works.

```dotenv
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:3000
BETTER_AUTH_URL=http://localhost:5000
DATABASE_URL=<MongoDB connection string with a database name>
BETTER_AUTH_SECRET=<private random value of at least 32 characters>
CLOUDINARY_CLOUD_NAME=<cloud name>
CLOUDINARY_API_KEY=<API key>
CLOUDINARY_API_SECRET=<API secret>
GOOGLE_CLIENT_ID=<web client ID ending in .apps.googleusercontent.com>
GOOGLE_CLIENT_SECRET=<web client secret>
```

The server validates Cloudinary and, outside test mode, Google settings during startup. For local Google sign-in, register `http://localhost:5000/api/auth/callback/google` as an authorized redirect URI on the web client.

| Optional server setting | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Enables Gemini requests for EcoBot. |
| `GEMINI_MODEL` | Overrides the default model in [gemini.ts](./server/src/app/modules/assistant/gemini.ts). |
| `SSLCOMMERZ_SANDBOX_STORE_ID` and `SSLCOMMERZ_SANDBOX_STORE_PASSWORD` | Authenticate sandbox checkout with a test store. |
| `SSLCOMMERZ_CALLBACK_ORIGIN` | Public HTTPS origin that can receive the gateway callbacks. Localhost alone cannot receive external callbacks. |

Optional client settings for public contact details and social links are listed in [public-contact.ts](./client/src/lib/public-contact.ts). Keep secrets in the backend environment. Never commit environment files or include passwords in this README.

### 3. Start the services

Open two terminals in the repository root. Keep both running.

**Terminal 1 — Express API**

```powershell
npm --prefix .\server run dev
```

**Terminal 2 — Next.js**

```powershell
npm --prefix .\client run dev
```

Visit [http://localhost:3000](http://localhost:3000). In another terminal, check the API and a database-backed route.

```powershell
Invoke-RestMethod -Uri "http://localhost:5000/api/v1/health"
Invoke-RestMethod -Uri "http://localhost:5000/api/v1/catalog/categories"
```

Look for `success: true` in both responses. An empty category list is expected on a new database.

### 4. Prepare a new database

Skip first-admin setup if the database already has an admin. The [setup script](./server/src/scripts/seedAdmin.ts) reads JSON from standard input and refuses to create a second initial admin. Run this block from the repository root only after checking the database selected in `server/.env`.

<details>
<summary>One-time PowerShell prompt for the first admin</summary>

Use a new email address, a phone number with 7–15 digits and a password with 15–128 characters. The password prompt hides your input.

```powershell
& {
    Push-Location -LiteralPath .\server -ErrorAction Stop
    $previousEncoding = $OutputEncoding
    try {
        $OutputEncoding = [System.Text.UTF8Encoding]::new($false)
        $name = Read-Host "Admin name"
        $email = Read-Host "Admin email"
        $phone = Read-Host "Admin phone"
        $secret = Read-Host "Admin password" -AsSecureString
        $credential = [System.Management.Automation.PSCredential]::new($email, $secret)
        @{
            name = $name
            email = $email
            phone = $phone
            password = $credential.GetNetworkCredential().Password
        } | ConvertTo-Json -Compress | node --import tsx src/scripts/seedAdmin.ts
        if ($LASTEXITCODE -ne 0) { throw "Admin setup failed." }
    } finally {
        $OutputEncoding = $previousEncoding
        if ($secret) { $secret.Dispose() }
        Pop-Location
    }
}
```

</details>

Sign in as the admin and add a service area, a priced waste category with an image and an operator. Add a recycling center if you want to track destinations. The operator must replace the temporary password on first sign-in. Register a customer and add a contact number before requesting a pickup.

## Testing

Run these commands from the repository root. Stop the local Next.js development server before building in the same directory.

```powershell
npm --prefix .\server run typecheck
npm --prefix .\server run build
npm --prefix .\server test
npm --prefix .\client run lint
npm --prefix .\client run build
```

The standard server suite uses temporary MongoDB instances and simulated integrations. The first run may download a MongoDB binary. Live provider tests are separate. Check the skipped count before reporting results.

For a browser walkthrough, use separate browser profiles for Customer, Admin and Operator. Follow one request number through the [pickup workflow](#pickup-workflow). After a sandbox payment, check that there is one paid record, the sorting weights balance and each dashboard shows the expected totals. Log out and reopen a protected page to check that it requires sign-in.

## Vercel deployment

Import this repository as two projects from `main`. Use the Next.js preset for `client` and Express for `server`. Set the backend's private variables in the server project only.

| Variable | Local development | Current Vercel production |
| --- | --- | --- |
| Client · `NEXT_PUBLIC_API_URL` | `http://localhost:5000` | `https://smart-waste-server-sigma.vercel.app` |
| Server · `CLIENT_URL` | `http://localhost:3000` | `https://smart-waste-client-three.vercel.app` |
| Server · `BETTER_AUTH_URL` | `http://localhost:5000` | `https://smart-waste-client-three.vercel.app` |

On Vercel, the browser sends authentication requests to the frontend. Next.js forwards `/api/auth/*` to Express so the session cookie belongs to the frontend host. Use the stable production domains without a trailing slash. For another deployment, substitute its own domains.

1. Set the frontend's public API origin to the deployed backend.
2. Set both backend authentication-related URLs to the frontend origin and use `NODE_ENV=production` for the hosted server.
3. Add the frontend origin to the Google web client's authorized JavaScript origins. Add `https://smart-waste-client-three.vercel.app/api/auth/callback/google` to its authorized redirect URIs. Keep the local redirect for development.
4. Redeploy each project whose environment changed. Verify email login, Google login, refresh and logout on the production domain.

### Sandbox payments

Hosted checkout is disabled by default. For an isolated demo with sandbox credentials, the backend checks `SW_PAYMENT_MODE=vercel-sandbox-demo`, the Vercel production environment and an HTTPS `SSLCOMMERZ_CALLBACK_ORIGIN` matching the backend's `VERCEL_PROJECT_PRODUCTION_URL`. Preview deployments do not qualify. The notification path is `/api/v1/payments/ipn`. The server verifies the transaction with the provider before settling the request.

### Troubleshooting

| Symptom | First check |
| --- | --- |
| Login shows “Account access is unavailable” | Check that the account is active and both hosted backend URL settings match the frontend origin. Redeploy after changes. |
| Google reports `redirect_uri_mismatch` | Compare the registered callback with the exact scheme, hostname and path for the current environment. |
| No pickup options | Check the customer's contact number and confirm that the admin enabled a service area and at least one category. |
| Sorting cannot be saved | Check payment status, then balance both weights against each material's collected weight. |
| Checkout is unavailable | Check the sandbox policy, gateway configuration and confirmed fee. Do not use real payment details. |

## Verification

At the Step 36.19 review, **502 of 508 original checkpoints were verified (98.82%)**. The 345 proposed test scenarios are tracked separately. The hosted checks covered the health endpoint, category retrieval, email and Google login, session persistence, logout and guest redirection from the customer dashboard.

Six checkpoints remain open. Final project review (`REQ-1.01`), first-time user outcomes (`REQ-1.07`, `REQ-1.08`, `REQ-1.09`) and physical phone and tablet checks (`REQ-11.22`, `REQ-11.23`) still need evidence.

- [Requirements and test scenarios](./REQUIREMENTS.md)
- [Project progress and verification evidence](./PROJECT_PROGRESS.md)
- [Database design](./DATABASE_DESIGN.md)

For demonstrations, share role-specific test credentials privately with authorized reviewers.
