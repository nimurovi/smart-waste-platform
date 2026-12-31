# Smart Waste Collection & Recycling Platform

## Master requirements checklist

[Project progress](./PROJECT_PROGRESS.md) · [Source repository](https://github.com/nimurovi/smart-waste-platform) · [Verification scenarios](#verification-scenarios)

**508 checkpoints · 345 proposed test scenarios · 11 sections**

The checklist preserves the original requirement IDs. A repeated workflow check covers the interaction between features. Do not use the number of checked boxes as a percentage of development effort or assignment marks.

**How to update this file**

1. Leave pending work unchecked. Add **In progress**, **Implemented, awaiting test**, **Blocked** or **Failed** to the line when relevant.
2. Check a box only after its stated behavior has been confirmed. Record the requirement ID, test evidence and commit in the progress log. Remove the temporary label when verified.
3. Use the scenario IDs in the appendix for repeatable tests. For Sections 1–4, check each requirement directly. Keep the ID numbers stable across accounts.

## Section index

| Section | Checkpoints |
|---|---:|
| [1 · Project overview](#req-1) | 13 |
| [2 · Layout and page structure](#req-2) | 30 |
| [3 · Authentication system](#req-3) | 32 |
| [4 · Public website](#req-4) | 48 |
| [5.1 · Customer Dashboard](#req-5-1) | 77 |
| [5.2 · Operator Dashboard](#req-5-2) | 59 |
| [5.3 · Admin Dashboard](#req-5-3) | 74 |
| [6 · Collection and payment workflow](#req-6) | 51 |
| [7 · Mandatory AI integration](#req-7) | 24 |
| [8 · Additional submission expectations, not separately graded](#req-8) | 36 |
| [9 · Challenge requirements](#req-9) | 20 |
| [10 · Technology stack](#req-10) | 20 |
| [11 · UI design requirements](#req-11) | 24 |
| **Total** | **508** |

## Step 36.19.9 · Hosted customer access

The [hosted verification record](./PROJECT_PROGRESS.md#hosted-verification) covers the successful rebuild at `6d803b5`, public API reads, the frontend deployment and owner-confirmed login, refresh and logout checks. The full hosted workflow still needs testing. All 508 original checkpoints and 345 proposed scenarios are unchanged, with 502 verified and six open.

## Step 36.18.9A · Backend deployment check

The first Vercel build of 3e8f3b7 failed with TS2688. The [local compiler checks](./PROJECT_PROGRESS.md#step-36189a--node-type-resolution) passed after the server TypeScript configuration specified the Node type directory. The hosted rebuild later passed. No checklist changes. Coverage remains 502 of 508 with six open.

## Step 36.15 · Vercel preparation

**502 of 508 verified · 6 open · 98.82% coverage.** The 345 proposed test scenarios remain separate from the requirement count.

The [deployment checks](./PROJECT_PROGRESS.md#local-deployment-checks-for-step-36) cover local Express startup, simulated authentication routing, sandbox policy, uploads and rate limiting. Step 36.14 passed Windows frontend lint, TypeScript and the production build with all 33 pages generated. See the later hosted results above.

No checkpoint changed. REQ-1.01 awaits final review. REQ-1.07, REQ-1.08 and REQ-1.09 await first-time user evidence. REQ-11.22 and REQ-11.23 await physical phone and tablet evidence. See [Remaining verification](./PROJECT_PROGRESS.md#remaining-verification).

## Step 35.12.2–35.12.5 · Design, devices, first use and reconciliation

[Combined review](./STEP_35_12_REVIEW.md) tracks the evidence for the last 15 checkpoints. The Step 35.12.1 Windows offline run passed both fee journeys with 251 tests passed, two live cases skipped and zero failures. The owner confirmed matching local and remote main at `181b650`.

New evidence covers REQ-11.01, REQ-11.02, REQ-11.03, REQ-11.04, REQ-11.06, REQ-11.07, REQ-11.09, REQ-11.10, REQ-11.24. See the combined review for the scope of each result.

## Step 35.12.1 · Workflow and checklist review

[Evidence plan](./STEP_35_12.md) lists the 15 open IDs. All 508 original requirement IDs and descriptions and 345 proposed scenario IDs and descriptions match the source lists after normalizing Markdown formatting. The two API journeys exercise both collection fee limits with simulated payments. No checkpoint changes in this review.

## Step 35.11 · Responsive layouts

[Browser review](./STEP_35_11.md) covers REQ-8.32–8.36, REQ-11.05, REQ-11.08 and REQ-11.11–11.14. At 2026-12-29T23:59:01.274Z the isolated client passed ESLint, production build, TypeScript, 238 layout cases and the three interaction runs with simulated responses. The 11 IDs above are verified for this scope. **493 of 508 verified · 15 open · 97.05% coverage.** Physical-device and broader design checks remain separate.

## Step 35.10 · Dashboard report pagination

[Report review](./STEP_35_10.md) covers REQ-11.17 and scenarios 11/T-20 and 11/T-32. Admin and Operator monthly data and the two Admin location tables now have independent controls. The charts still use every month. The paginated lists covered by REQ-9.04 remain separate. The local automated browser run passed at 2026-12-29T23:39:27.456Z with simulated responses. REQ-11.17 is the only newly checked item. **482 verified (94.88%) · 26 open.**

## Step 35.9 · Loading and error recovery

[Windows browser evidence](./STEP_35_9.md) confirms REQ-8.01, REQ-8.03, REQ-8.05, REQ-8.09 and REQ-8.12. All 21 browser checks passed in the isolated client with simulated API responses. **481 of 508 verified (94.69%) · 27 open.**

## Step 35.8 · SSLCommerz sandbox verification

[Terminal evidence](./STEP_35_8.md) for Step 35.8F on top of `a11b7ab` covers failed and cancelled checkouts, retry after each, one verified settlement and duplicate callback handling. REQ-6.35, REQ-6.36, REQ-6.44, REQ-6.45 and REQ-9.17 are the five newly verified checkpoints. **476 verified (93.70%) · 32 open.**

## Step 35.7 · Authentication and ownership

[Terminal evidence](./STEP_35_7.md) at `423d9e2` covers public email registration, first-time Google registration and the role assigned to each. REQ-3.14 is the only newly verified checkpoint. The existing ownership checks were repeated and counted once. **471 verified (92.72%) · 37 open.**

## Step 35.6 · Cloudinary integration

[Live terminal evidence](./STEP_35_6.md) at `86c28bf` covers REQ-5.2.32, REQ-6.14, REQ-8.16, REQ-8.18 through REQ-8.21 and REQ-10.17. The 508 original IDs and 345 proposed scenarios remain intact. **470 verified (92.52%) · 38 open.** REQ-8.05 still needs broader upload indicator evidence.

## Step 35.5 · Customer profile photo · 29 December 2026

[Photo implementation and evidence](./STEP_35_5.md) cover REQ-8.18 and scenario 8/T-26. The isolated tests used simulated storage. Windows confirmation and Step 35.6 live evidence followed these tests. Coverage at Step 35.5 was **462 of 508 (90.94%)**.

## Step 35.4 · Strict fee limits · 29 December 2026

[Option A and evidence](./STEP_35_4.md) apply to REQ-1.01, REQ-5.1.31, REQ-5.2.36–46 and REQ-6.15–24. Both estimated and measured totals must be ৳10 to ৳500,000 inclusive per pickup. Do not round a fee up to the minimum or cap it at the maximum. The approved policy leaves historical rates and the verified payment requirement intact. REQ-1.01 remains open. Coverage stays at **462 of 508 (90.94%)** with 46 open.

## Step 35.3 · Verification update · 28 December 2026

**462 of 508 verified (90.94%) · 46 open.** The [Step 35.2 results](./PROJECT_PROGRESS.md#step-353-verification-record) document 25 additional checks against commit `ac8029a`. These include seven overview checks, four authentication checks, five form and validation checks, five search and ownership checks, one technology check and three UI checks. The 345 proposed scenarios are unchanged.

REQ-1.07, REQ-1.08 and REQ-1.09 await a first-time user review. Automation confirmed the controls and guidance. The review did not measure ease of use or environmental impact.

## Step 34 · Collection services · 28 December 2026

[Services review](./STEP_34.md) covers REQ-4.29–4.36 and adds eight verified items. Section 4 now has coverage for 48 of 48 items. Step 34 closed at **437 of 508 (86.02%)** with 71 open. The owner confirmed Windows verification and publication. Local and GitHub main matched at `ac8029a`.

## Step 33 · Public homepage · 28 December 2026

[Homepage evidence](./STEP_33.md) covers REQ-4.01–4.28. The review adds 25 verified checkpoints and rechecks the three existing hero actions. This brings the total to **429 of 508 (84.45%)** with 79 open. The owner confirmed installation and a visual review, then verified the push at `324b196`. Separate Windows interaction and responsive checks remain open.

## Step 32 · Public footer · 27 December 2026

[Footer test record](./STEP_32.md) covers REQ-2.20 through REQ-2.30. Step 32 brings the total to **404 of 508 checks verified (79.53%)** with 104 open. All 30 Section 2 checks have evidence. The Windows build passed and the owner confirmed the browser walkthrough. The baseline for this change was Step 31.12 at `1907681`.

## Step 31.9 · Public navigation · 27 December 2026

The [navbar test record](./PROJECT_PROGRESS.md#step-319--public-navbar-verification) covers REQ-2.01 through REQ-2.19. All 19 passed. At Step 31.9, 393 of 508 checks were verified (77.36%) and 115 remained open. The owner confirmed the navbar push at Step 31.12.

## Step 30 review · 27 December 2026

The owner confirmed a clean Step 29 checkout at `ac6a55d8648bdc7959470c8801604215a5c24c55` on main and origin/main and selected Google Gemini for Step 30.

The [EcoBot verification record](./STEP_30.md) includes the owner’s live checks through Step 30.6.14 and the isolated regression results. The owner confirmed setup, replies and recovery. Fourteen additional checks passed. The live item match confirms REQ-7.03. All 24 Section 7 requirements are verified. This brings the total to **374 of 508 verified (73.62%)** with 134 open. The owner confirmed Step 30 at `61bd111` on main and origin/main.

## Step 29 review · 27 December 2026

The owner confirmed a clean Step 28 checkout at `58d8c134bdde12309b49a98575579c5a2aeeacdf` on both main and origin/main. The previous reviews below describe their respective snapshots.

The [dashboard verification record](./STEP_29.md) covers 28 additional checkpoints with database and browser evidence. This package has 348 of 508 verified (68.50%) and 160 remaining, including 56 in progress. These figures describe coverage of the checklist. Local Windows installation and a Step 29 commit are still pending. The external checks left open by earlier releases remain open.

## Step 28 review · 27 December 2026

The [sorting and completion test record](./STEP_28.md) covers the assigned Operator queue, exact weight checks, centers, staff notes, completion and Customer notification. This package adds 29 verified checkpoints for recycling and the request lifecycle. The Step 27 sandbox evidence supports 10 further checks. The package checklist now has 320 of 508 verified (62.99%) and 188 remaining. These counts measure checkpoint coverage. Step 28 installation on Windows and a Git commit remain pending.

The owner confirmed Step 27 including the checkout path correction at `2cd3316e9ec542b97c89149f85051eb793b978d5` on local main and origin/main. The sandbox verified a BDT 500.00 payment. The owner confirmed the request, history, notification and dashboard total. Provider-declared failure, cancellation, retry after those outcomes and duplicate settlement acceptance remain open. Earlier reviews describe their original release dates.

## Step 27 review · 27 December 2026

The owner selected SSLCommerz. See the [sandbox setup and verification record](./STEP_27.md) for payment history, checkout and confirmation. Local verification adds 22 checkpoints. Tests used simulated provider responses. The 14 gateway-dependent checks remain open until the real SSLCommerz sandbox is exercised. Step 27 installation on Windows and its Git commit are pending.

Step 26 was pushed to main at `6f596efd5e2ff2160261062cdd087f858dff1a54`. The owner confirmed a clean working tree, 165 tests passed, two skipped and successful frontend lint and build on Windows. Live Cloudinary and manual Windows workflow checks remain open.

## Step 26 review · 26 December 2026

The [collection and fee test record](./STEP_26.md) covers the start boundary, item weights, fee calculation, confirmation and Customer alerts. The local suite and browser walkthrough verify 23 further requirements. Three proof-image checks remain in progress until live Cloudinary verification. Step 26 has yet to be applied on Windows or pushed.

The owner confirmed Step 25 at `def43fffadd4bb0f218faa812b5a315f319d738b` on local main and GitHub. The Windows server run had 150 passes and two skips. Client lint and build passed. Windows manual verification is unconfirmed. Earlier review entries reflect the date each package was prepared.

## Step 25 review · 26 December 2026

See [Operator assignments and scheduling](./STEP_25.md) for the local server, browser and build results. The update verifies 26 additional checkpoints. Collection entry, fee confirmation and reporting charts remain open. Step 25 still needs installation and verification on Windows and a Git commit.

The owner confirmed Step 24 on both local main and origin/main at `dfd52394c258e19a72865dbf1e1fe5ce1e5f94f2`. The Windows server suite reported 137 passed and two skipped, and client lint and build passed. Manual Step 24 checks on Windows were deferred. Step 23 was pushed as `b3aed5f`. Earlier entries reflect their original dates.

## Step 24 review · 26 December 2026

The [Admin request review and test record](./STEP_24.md) covers approval, reassignment, rejection, cancellation and recipient-specific notifications. Local API and Chromium checks passed on the Step 24 package. Windows verification and the Step 24 Git commit are pending. The owner reported completing Step 23 on Windows and pushing it. The exact commit ID was not supplied. This package checks Step 23 files directly.

## Step 23 review · 26 December 2026

The owner confirmed Step 22 at `fb99443`. See the [Customer pickup implementation and test record](./STEP_23.md) for API and browser evidence. The Step 23 package has yet to be applied on Windows or committed. Live photo hosting and later Operator, payment and recycling workflows remain open. The timeline has been checked for submission and Customer cancellation.

## Step 22 review · 26 December 2026

The [Step 22 test record](./STEP_22.md) covers the Admin directories and public waste categories for this source package based on `49f19ce`. Verification used a temporary MongoDB replica set and local Chromium. Image operations used a simulated Cloudinary service. Windows installation and live uploads remain pending. Request submission and processing are still open.

## Step 21 review · 26 December 2026

See the [Operator management implementation and test record](./STEP_21.md). The new checks use local API tests with a temporary MongoDB replica set and a Chromium browser. The owner confirmed Windows builds, 86 passing tests with two skips, Admin creation of an Operator, password replacement and Operator login. GitHub accepted commit `49f19ce`. A live Operator photo check is still unconfirmed. The package is based on commit `ed66a5b`. Recheck assignment rules when pickups can be assigned or reassigned.

## Step 20 review · 26 December 2026

The [Step 20 test record](./STEP_20.md) covers the source package based on `f23a1aa`. The completed checks below apply to the pages and APIs present in this version. Broad checks for the entire platform stay open as new modules are added. The owner subsequently confirmed the Windows builds, 74 passing tests and two skipped Cloudinary checks. The owner also confirmed Google login for an existing Customer, email login, profile persistence, guest redirects and Customer access denials. GitHub accepted commit `ed66a5b`.

## Starting evidence · 25 December 2026

The owner reported completing Step 14 and pushing the progress file. The first source commit is [6ef0444](https://github.com/nimurovi/smart-waste-platform/commit/6ef0444) on `main`. These initial checks use the owner's console output and local confirmations. No production build or complete acceptance run has been reported.

| Requirement IDs | Initial status | Evidence or remaining work |
|---|---|---|
| 10.01, 10.02 | Verified | The Next.js starter ran, and the commit includes TypeScript files under `client/src/app/`. |
| 10.04 | In progress | Tailwind was installed. Verify applied styles on a project page. |
| 10.10, 10.11, 10.12 | Verified | Node was available, the TypeScript entry point ran, and the owner confirmed Express responded locally. |
| 10.13 | Verified | The local server logged a successful MongoDB Atlas connection. This confirms connectivity only. |
| 10.14 | In progress | Mongoose connects. Verify an application model by saving and reading a record. |
| 10.19, 10.20 | Verified | Git created the first commit. GitHub accepted the push and the local branch tracks `origin/main`. |

**Initial count** — 8 verified, 2 in progress and 498 pending.

## Project decisions

- Keep the Next.js client and the modular Express server in one repository. Use TypeScript on both sides. The current server mounts business routes at `/api/v1`. Run the projects from their own directories.
- Preserve exactly three roles. Keep collection, payment and per-category processing statuses separate.
- Use SSLCommerz as the sole payment provider. The first integration uses the sandbox. Use Google Gemini through Express for the Customer assistant.
- Step 22 stores accepted examples with each category and lets Admins maintain recycling centers. Step 23 uses collectionStartedAt for the collection-start boundary. A missing material may weigh zero if the total meets the Step 35.4 limits. Historical unsupported fees require Admin review and cannot be marked paid manually. Verified cancellation permits a new payment attempt. A cancelled checkout must keep the collection request active and eligible for retry.
- For the next database design step, use the saved unit-price rules in Sections 5.1 and 5.2 and the transition rules in Section 6.

## Requirements

<a id="req-1"></a>

## 1  Project overview

- [ ] `REQ-1.01` Build a complete Smart Waste Collection & Recycling Platform.
- [x] `REQ-1.02` Let households request collection.
- [x] `REQ-1.03` Let businesses request collection.
- [x] `REQ-1.04` Let the waste management company manage collection.
- [x] `REQ-1.05` Support waste sorting activities.
- [x] `REQ-1.06` Support recycling activities.
- [ ] `REQ-1.07` **Implemented, awaiting test** · Make collection easier for customers.
- [ ] `REQ-1.08` **Implemented, awaiting test** · Encourage recycling.
- [ ] `REQ-1.09` **Implemented, awaiting test** · Help reduce improper waste disposal.
- [x] `REQ-1.10` Support exactly three roles. Households and businesses both use Customer.
- [x] `REQ-1.11` Admin manages the entire platform.
- [x] `REQ-1.12` Operator manages assigned collection requests.
- [x] `REQ-1.13` Customer requests waste collection services.

<a id="req-2"></a>

## 2  Layout and page structure


### 2.1 Navbar

- [x] `REQ-2.01` Create a modern professional navbar.
- [x] `REQ-2.02` Make the navbar responsive.
- [x] `REQ-2.03` Show the website logo.
- [x] `REQ-2.04` Show the brand name.
- [x] `REQ-2.05` Link Home.
- [x] `REQ-2.06` Link About Us.
- [x] `REQ-2.07` Link Services.
- [x] `REQ-2.08` Link Categories.
- [x] `REQ-2.09` Show Login when logged out.
- [x] `REQ-2.10` Show Register when logged out.
- [x] `REQ-2.11` Make public pages accessible to guests.
- [x] `REQ-2.12` Hide Login and Register after login.
- [x] `REQ-2.13` Show Dashboard after login.
- [x] `REQ-2.14` Show signed-in user profile information.
- [x] `REQ-2.15` Include Profile in the profile dropdown.
- [x] `REQ-2.16` Include a working Logout option in the dropdown.
- [x] `REQ-2.17` Direct Admin to /admin/dashboard.
- [x] `REQ-2.18` Direct Operator to /operator/dashboard.
- [x] `REQ-2.19` Direct Customer to /dashboard.

### 2.2 Footer

- [x] `REQ-2.20` Show the website logo.
- [x] `REQ-2.21` Include a short platform description.
- [x] `REQ-2.22` Provide quick navigation links.
- [x] `REQ-2.23` Provide waste category links.
- [x] `REQ-2.24` Include contact information.
- [x] `REQ-2.25` Display the email address.
- [x] `REQ-2.26` Display the phone number.
- [x] `REQ-2.27` Include social media links.
- [x] `REQ-2.28` Link Privacy Policy.
- [x] `REQ-2.29` Link Terms and Conditions.
- [x] `REQ-2.30` Display copyright information.

<a id="req-3"></a>

## 3  Authentication system


### 3.1 Registration and login

- [x] `REQ-3.01` Use Better Auth.
- [x] `REQ-3.02` Store user information in MongoDB.
- [x] `REQ-3.03` Collect full name during Customer registration.
- [x] `REQ-3.04` Collect email.
- [x] `REQ-3.05` Collect password.
- [x] `REQ-3.06` Collect phone number.
- [x] `REQ-3.07` Validate every required field.
- [x] `REQ-3.08` Enforce unique email addresses.
- [x] `REQ-3.09` Store passwords securely as password hashes.
- [x] `REQ-3.10` Support email and password login.
- [x] `REQ-3.11` Support Google login.
- [x] `REQ-3.12` Show appropriate success messages.
- [x] `REQ-3.13` Show appropriate error messages.
- [x] `REQ-3.14` Create only Customer accounts through public registration, including new public Google sign-ups.
- [x] `REQ-3.15` Do not allow public selection of Admin or Operator.
- [x] `REQ-3.16` Create Admin accounts through a secure initial setup.
- [x] `REQ-3.17` Only Admin can create Operator accounts.
- [x] `REQ-3.18` No user can change their own role.

### 3.2 Authentication and role-based access control

- [x] `REQ-3.19` Implement role-based authorization for all three roles.
- [x] `REQ-3.20` Protect every dashboard page.
- [x] `REQ-3.21` Protect every private backend API endpoint.
- [x] `REQ-3.22` Block Customer access to Admin dashboards.
- [x] `REQ-3.23` Block Customer access to Operator dashboards.
- [x] `REQ-3.24` Block Operator access to Admin dashboards.
- [x] `REQ-3.25` Allow Admin to access administrative pages.
- [x] `REQ-3.26` Redirect unauthenticated protected-page visitors to Login.
- [x] `REQ-3.27` Redirect authenticated Customer to /dashboard.
- [x] `REQ-3.28` Redirect authenticated Operator to /operator/dashboard.
- [x] `REQ-3.29` Redirect authenticated Admin to /admin/dashboard.
- [x] `REQ-3.30` Use a JWT integration compatible with Better Auth.
- [x] `REQ-3.31` Send the token from frontend to Express in the header Authorization: Bearer <token>
- [x] `REQ-3.32` Express verifies the token before processing any protected request. Reject missing or invalid tokens.

<a id="req-4"></a>

## 4  Public website

- [x] `REQ-4.01` Explain platform services.
- [x] `REQ-4.02` Explain the waste collection process.
- [x] `REQ-4.03` Explain environmental benefits.
- [x] `REQ-4.04` Make all public content accessible without login.

### 4.1 Home page

- [x] `REQ-4.05` Create an attractive homepage.
- [x] `REQ-4.06` Write an engaging hero heading.
- [x] `REQ-4.07` Include a short hero description.
- [x] `REQ-4.08` Show a relevant waste management banner image.
- [x] `REQ-4.09` Provide a Request Waste Pickup button.
- [x] `REQ-4.10` Direct guests requesting pickup to Login or Register.
- [x] `REQ-4.11` Direct authenticated Customers to /dashboard/request-pickup.
- [x] `REQ-4.12` Link Explore Services to /services.
- [x] `REQ-4.13` Load dynamic homepage categories from MongoDB through the backend.
- [x] `REQ-4.14` Display only active categories.
- [x] `REQ-4.15` Show each category image.
- [x] `REQ-4.16` Show its name.
- [x] `REQ-4.17` Show a short description.
- [x] `REQ-4.18` Provide Learn More for each category.
- [x] `REQ-4.19` Explain platform benefits in Why Choose Us.
- [x] `REQ-4.20` Illustrate How It Works with simple graphics.
- [x] `REQ-4.21` Show step 1, Customer submits a request.
- [x] `REQ-4.22` Show step 2, Admin approves.
- [x] `REQ-4.23` Show step 3, Operator collects waste.
- [x] `REQ-4.24` Show step 4, Customer pays the collection fee.
- [x] `REQ-4.25` Show step 5, waste is sorted and recycled.
- [x] `REQ-4.26` Include a Recycling Awareness section with environmental education.
- [x] `REQ-4.27` Add one original, relevant homepage section.
- [x] `REQ-4.28` Add a second original, relevant homepage section. There are seven home sections in total.

### 4.2 Our Services

- [x] `REQ-4.29` Implement /services.
- [x] `REQ-4.30` Present collection services as attractive cards.
- [x] `REQ-4.31` Show service descriptions.
- [x] `REQ-4.32` Show relevant images or icons.
- [x] `REQ-4.33` Load available categories dynamically from MongoDB where applicable.
- [x] `REQ-4.34` Provide Request Pickup.
- [x] `REQ-4.35` Derive collection services from Admin-created waste categories.
- [x] `REQ-4.36` Do not create a separate service management system.

### 4.3 Waste Categories

- [x] `REQ-4.37` Implement /waste-categories.
- [x] `REQ-4.38` Fetch categories from the backend.
- [x] `REQ-4.39` Show all and only active categories available for collection.
- [x] `REQ-4.40` Display category name.
- [x] `REQ-4.41` Display image.
- [x] `REQ-4.42` Display description.
- [x] `REQ-4.43` Display examples of accepted waste.
- [x] `REQ-4.44` Display collection price per kilogram where available.
- [x] `REQ-4.45` Provide a category details section or modal.
- [x] `REQ-4.46` Provide Request Pickup.
- [x] `REQ-4.47` Use the same MongoDB collection as Admin category management.
- [x] `REQ-4.48` Do not hardcode category information in the frontend.

<a id="req-5-1"></a>

## 5.1  Customer Dashboard


### A. Overview

- [x] `REQ-5.1.01` Implement protected /dashboard for Customers.
- [x] `REQ-5.1.02` Show Total Requests.
- [x] `REQ-5.1.03` Show Pending Requests.
- [x] `REQ-5.1.04` Show Scheduled Pickups.
- [x] `REQ-5.1.05` Show Completed Collections.
- [x] `REQ-5.1.06` Show Total Waste Collected in kg.
- [x] `REQ-5.1.07` Show Total Amount Paid.
- [x] `REQ-5.1.08` Show recent collection requests.
- [x] `REQ-5.1.09` Display a request status overview.
- [x] `REQ-5.1.10` Calculate all statistics exclusively from the logged-in Customer's own records.

### B. Request Waste Collection

- [x] `REQ-5.1.11` Build a simple five-step form at /dashboard/request-pickup.
- [x] `REQ-5.1.12` Step 1. Display all active Admin-created categories.
- [x] `REQ-5.1.13` Allow multiple categories in one request.
- [x] `REQ-5.1.14` Step 2. Collect estimated weight in kg for each selected category.
- [x] `REQ-5.1.15` Offer an optional description for each category.
- [x] `REQ-5.1.16` Offer an optional waste image for each category.
- [x] `REQ-5.1.17` Use estimates only for initial pricing and planning.
- [x] `REQ-5.1.18` Keep estimated and actual weight separate. Operator records actual weight after collection.
- [x] `REQ-5.1.19` Step 3. Collect pickup address.
- [x] `REQ-5.1.20` Collect city or area.
- [x] `REQ-5.1.21` Require an active Admin-managed service area.
- [x] `REQ-5.1.22` Collect preferred pickup date.
- [x] `REQ-5.1.23` Collect preferred time slot.
- [x] `REQ-5.1.24` Offer optional additional instructions.
- [x] `REQ-5.1.25` Step 4. Review selected categories.
- [x] `REQ-5.1.26` Show each estimated quantity.
- [x] `REQ-5.1.27` Show each applicable unit price per kg.
- [x] `REQ-5.1.28` Show estimated collection fee.
- [x] `REQ-5.1.29` Show pickup address.
- [x] `REQ-5.1.30` Show preferred date and time.
- [x] `REQ-5.1.31` Use current Admin prices. Estimated fee = sum of estimated kg × current price per kg across categories.
- [x] `REQ-5.1.32` Step 5. Generate a unique request number on submission.
- [x] `REQ-5.1.33` Save authenticated Customer information.
- [x] `REQ-5.1.34` Save categories and estimated quantities.
- [x] `REQ-5.1.35` Save applicable unit prices at submission for historical pricing.
- [x] `REQ-5.1.36` Save pickup information.
- [x] `REQ-5.1.37` Initialize request status to REQUESTED.
- [x] `REQ-5.1.38` Initialize payment status to UNPAID.
- [x] `REQ-5.1.39` Display a confirmation message.
- [x] `REQ-5.1.40` Show the new request on the Admin Dashboard.
- [x] `REQ-5.1.41` Do not let Customers assign Operators.
- [x] `REQ-5.1.42` Do not let Customers approve their own requests.

### C. My Collection Requests

- [x] `REQ-5.1.43` List all own requests at /dashboard/requests.
- [x] `REQ-5.1.44` Search by request number.
- [x] `REQ-5.1.45` Filter by request status.
- [x] `REQ-5.1.46` Provide View Details.
- [x] `REQ-5.1.47` Sort by request date.
- [x] `REQ-5.1.48` Show appropriate status badges.
- [x] `REQ-5.1.49` Implement the dynamic route /dashboard/requests/[id].
- [x] `REQ-5.1.50` Show request number.
- [x] `REQ-5.1.51` Show categories.
- [x] `REQ-5.1.52` Show estimated weight.
- [x] `REQ-5.1.53` Show actual collected weight when recorded.
- [x] `REQ-5.1.54` Show pickup address.
- [x] `REQ-5.1.55` Show scheduled pickup date.
- [x] `REQ-5.1.56` Show assigned Operator information.
- [x] `REQ-5.1.57` Show estimated fee.
- [x] `REQ-5.1.58` Show final fee when available.
- [x] `REQ-5.1.59` Show payment status.
- [x] `REQ-5.1.60` Show collection status.
- [x] `REQ-5.1.61` Show collection notes.
- [x] `REQ-5.1.62` Show recycling summary.
- [x] `REQ-5.1.63` Show a simple status timeline.
- [x] `REQ-5.1.64` Enforce ownership on request access.
- [x] `REQ-5.1.65` Allow cancellation only in REQUESTED, APPROVED or SCHEDULED and only before collection starts.
- [x] `REQ-5.1.66` Prevent direct Customer cancellation after collection starts.

### D. Payment history

- [x] `REQ-5.1.67` Allow Customers to pay collection fees.
- [x] `REQ-5.1.68` Show own payment records only at /dashboard/payments.
- [x] `REQ-5.1.69` Show request number.
- [x] `REQ-5.1.70` Show transaction ID.
- [x] `REQ-5.1.71` Show payment amount.
- [x] `REQ-5.1.72` Show payment method.
- [x] `REQ-5.1.73` Show payment date.
- [x] `REQ-5.1.74` Show payment status.
- [x] `REQ-5.1.75` Provide View Details for each transaction.

### E. Profile

- [x] `REQ-5.1.76` Show profile information at /dashboard/profile.
- [x] `REQ-5.1.77` Allow profile updates. Email changes are not required.

<a id="req-5-2"></a>

## 5.2  Operator Dashboard


### A. Overview

- [x] `REQ-5.2.01` Implement protected /operator/dashboard.
- [x] `REQ-5.2.02` Show Total Assigned Requests.
- [x] `REQ-5.2.03` Show New Assigned Requests.
- [x] `REQ-5.2.04` Show Scheduled Pickups.
- [x] `REQ-5.2.05` Show Collected Requests.
- [x] `REQ-5.2.06` Show Completed Requests.
- [x] `REQ-5.2.07` Chart collection statistics.
- [x] `REQ-5.2.08` Chart waste category distribution.
- [x] `REQ-5.2.09` Chart total collected waste weight.
- [x] `REQ-5.2.10` Scope all Operator charts and statistics to their own assignments.

### B. My Assigned Requests

- [x] `REQ-5.2.11` List only the signed-in Operator's assigned requests at /operator/requests.
- [x] `REQ-5.2.12` Show request number.
- [x] `REQ-5.2.13` Show Customer name.
- [x] `REQ-5.2.14` Show pickup address.
- [x] `REQ-5.2.15` Show preferred pickup date.
- [x] `REQ-5.2.16` Show waste categories.
- [x] `REQ-5.2.17` Show estimated weight.
- [x] `REQ-5.2.18` Show current status.

### C. Pickup scheduling and collection

- [x] `REQ-5.2.19` Manage an assigned request at /operator/requests/[id].
- [x] `REQ-5.2.20` Block access and changes to requests assigned to other Operators.
- [x] `REQ-5.2.21` Step 1. Display Customer information.
- [x] `REQ-5.2.22` Display pickup address.
- [x] `REQ-5.2.23` Display selected waste categories.
- [x] `REQ-5.2.24` Display estimated quantities.
- [x] `REQ-5.2.25` Display Customer instructions.
- [x] `REQ-5.2.26` Display preferred pickup date.
- [x] `REQ-5.2.27` Step 2. Select a confirmed pickup date.
- [x] `REQ-5.2.28` Select a confirmed pickup time slot.
- [x] `REQ-5.2.29` Save confirmed schedule separately from Customer preference.
- [x] `REQ-5.2.30` Set request status to SCHEDULED on confirmation.
- [x] `REQ-5.2.31` Step 3. After collection record actual kg for every selected category.
- [x] `REQ-5.2.32` Allow an optional collection proof image.
- [x] `REQ-5.2.33` Allow optional collection notes.
- [x] `REQ-5.2.34` Save collection date.
- [x] `REQ-5.2.35` On successful submission set request status to COLLECTED.

### D. Final fee

- [x] `REQ-5.2.36` Calculate the final fee on the backend.
- [x] `REQ-5.2.37` Use actual collected weight by category.
- [x] `REQ-5.2.38` Use each category's saved unit price from request submission.
- [x] `REQ-5.2.39` Final fee = sum over categories of (actual weight in kg × saved price per kg).
- [x] `REQ-5.2.40` Save the final amount in the collection request.
- [x] `REQ-5.2.41` Show the final amount to the corresponding Customer.
- [x] `REQ-5.2.42` Once the calculated amount is confirmed, set request status to AWAITING_PAYMENT.
- [x] `REQ-5.2.43` Forbid Operator changes to saved unit prices.
- [x] `REQ-5.2.44` Forbid arbitrary final amount entry by Operators.

### E. Waste sorting and recycling

- [x] `REQ-5.2.45` Implement /operator/recycling.
- [x] `REQ-5.2.46` Only allow recycling records after verified payment.
- [x] `REQ-5.2.47` Record actual collected weight per category from the collection record.
- [x] `REQ-5.2.48` Record recyclable weight per category.
- [x] `REQ-5.2.49` Record non-recyclable weight per category.
- [x] `REQ-5.2.50` Allow an optional active recycling center per category where applicable.
- [x] `REQ-5.2.51` Record processing notes per category.
- [x] `REQ-5.2.52` Require recyclable kg + non-recyclable kg = actual collected kg for each category.
- [x] `REQ-5.2.53` Save validated recycling information.
- [x] `REQ-5.2.54` Use only PENDING and PROCESSED as category processing statuses.
- [x] `REQ-5.2.55` Update each category's processing status.
- [x] `REQ-5.2.56` Show recycling information to Admin.
- [x] `REQ-5.2.57` Show recycling information to the corresponding Customer.
- [x] `REQ-5.2.58` Prevent completion while any selected category is pending.
- [x] `REQ-5.2.59` Let the assigned Operator mark the request COMPLETED once every selected category is processed.

> Example: 20 kg plastic = 15 kg recyclable + 5 kg non-recyclable. Complicated batch management, automated transportation and external recycling-center integration are outside the required scope.


<a id="req-5-3"></a>

## 5.3  Admin Dashboard


### A. Overview

- [x] `REQ-5.3.01` Implement protected /admin/dashboard.
- [x] `REQ-5.3.02` Show Total Customers.
- [x] `REQ-5.3.03` Show Total Operators.
- [x] `REQ-5.3.04` Show Total Collection Requests.
- [x] `REQ-5.3.05` Show Pending Requests.
- [x] `REQ-5.3.06` Show Scheduled Pickups.
- [x] `REQ-5.3.07` Show Completed Requests.
- [x] `REQ-5.3.08` Show Total Waste Collected.
- [x] `REQ-5.3.09` Show Total Recycled Waste.
- [x] `REQ-5.3.10` Show Total Revenue.
- [x] `REQ-5.3.11` Chart Monthly Collection Requests.
- [x] `REQ-5.3.12` Chart Monthly Revenue.
- [x] `REQ-5.3.13` Chart Waste Category Distribution.
- [x] `REQ-5.3.14` Chart Recycled vs Non-Recycled Waste.
- [x] `REQ-5.3.15` Chart Collection Request Status Distribution.

### B. Manage Waste Categories

- [x] `REQ-5.3.16` Create categories at /admin/categories.
- [x] `REQ-5.3.17` Collect category name.
- [x] `REQ-5.3.18` Collect description.
- [x] `REQ-5.3.19` Collect a required category image.
- [x] `REQ-5.3.20` Collect price per kg.
- [x] `REQ-5.3.21` Collect active or inactive status.
- [x] `REQ-5.3.22` List all categories, active and inactive.
- [x] `REQ-5.3.23` Show individual category details.
- [x] `REQ-5.3.24` Edit category information including price.
- [x] `REQ-5.3.25` Update category images.
- [x] `REQ-5.3.26` Change active status.
- [x] `REQ-5.3.27` Delete unused categories.
- [x] `REQ-5.3.28` Deactivate categories already used in collection records instead of deleting them.
- [x] `REQ-5.3.29` Exclude inactive categories from new Customer requests.
- [x] `REQ-5.3.30` Preserve saved category information in existing requests after edits or deactivation.

### C. Manage Operators

- [x] `REQ-5.3.31` Implement /admin/operators. Only Admin can create Operators.
- [x] `REQ-5.3.32` Collect full name.
- [x] `REQ-5.3.33` Collect email.
- [x] `REQ-5.3.34` Collect phone number.
- [x] `REQ-5.3.35` Set temporary password.
- [x] `REQ-5.3.36` View all Operators.
- [x] `REQ-5.3.37` View individual Operator details.
- [x] `REQ-5.3.38` View each Operator's assigned collection requests.
- [x] `REQ-5.3.39` View each Operator's collection statistics.
- [x] `REQ-5.3.40` Update Operator information.
- [x] `REQ-5.3.41` Activate or deactivate Operator accounts.
- [x] `REQ-5.3.42` Delete unused Operator accounts.
- [x] `REQ-5.3.43` Deactivate Operators with existing collection records instead of deleting them.

### D. Manage Collection Areas

- [x] `REQ-5.3.44` Create service areas at /admin/areas.
- [x] `REQ-5.3.45` View all areas.
- [x] `REQ-5.3.46` Update area information.
- [x] `REQ-5.3.47` Activate or deactivate areas.
- [x] `REQ-5.3.48` Delete unused areas.
- [x] `REQ-5.3.49` Record area name.
- [x] `REQ-5.3.50` Record city or district.
- [x] `REQ-5.3.51` Record short description.
- [x] `REQ-5.3.52` Record active or inactive status.
- [x] `REQ-5.3.53` Customers can request collection only in active service areas.

### E. Manage Collection Requests

- [x] `REQ-5.3.54` List all requests at /admin/requests.
- [x] `REQ-5.3.55` Search by request number.
- [x] `REQ-5.3.56` Search by Customer name.
- [x] `REQ-5.3.57` Filter by request status.
- [x] `REQ-5.3.58` Filter by payment status.
- [x] `REQ-5.3.59` View request details.
- [x] `REQ-5.3.60` Review Customer requests.
- [x] `REQ-5.3.61` Select only an active Operator.
- [x] `REQ-5.3.62` Assign the selected Operator.
- [x] `REQ-5.3.63` Approve the request.
- [x] `REQ-5.3.64` Set status to APPROVED upon approval and assignment.
- [x] `REQ-5.3.65` Notify Customer of approval.
- [x] `REQ-5.3.66` Notify the assigned Operator.
- [x] `REQ-5.3.67` Allow Admin rejection only before collection starts.
- [x] `REQ-5.3.68` Require a rejection reason.
- [x] `REQ-5.3.69` Save the reason.
- [x] `REQ-5.3.70` Set status to REJECTED.
- [x] `REQ-5.3.71` Notify Customer of rejection.
- [x] `REQ-5.3.72` Allow reassignment to an active Operator before collection starts. Transfer access to the new assignee.
- [x] `REQ-5.3.73` Never delete a request containing collection records.
- [x] `REQ-5.3.74` Never delete a request containing payment records.

<a id="req-6"></a>

## 6  Collection and payment workflow


### 6.1 End-to-end integration checks across the three dashboards

- [x] `REQ-6.01` Step 1. Customer selects categories and enters estimates.
- [x] `REQ-6.02` Customer enters pickup address and preferred date and submits.
- [x] `REQ-6.03` Generate unique request number and save Customer information.
- [x] `REQ-6.04` Save category details, estimates, current unit prices and calculated estimated fee.
- [x] `REQ-6.05` Initialize request REQUESTED and payment UNPAID.
- [x] `REQ-6.06` Step 2. Admin sees the new request and reviews Customer information.
- [x] `REQ-6.07` On approval save assigned active Operator and set APPROVED.
- [x] `REQ-6.08` Notify Customer and Operator.
- [x] `REQ-6.09` Alternatively, save reason, mark REJECTED and notify Customer.
- [x] `REQ-6.10` Step 3. Assigned Operator sees request and confirms date and time.
- [x] `REQ-6.11` Save confirmed schedule and set SCHEDULED.
- [x] `REQ-6.12` Notify Customer of pickup schedule.
- [x] `REQ-6.13` Step 4. Operator collects waste and records actual weights by category.
- [x] `REQ-6.14` Save optional collection proof and notes.
- [x] `REQ-6.15` Save actual quantities and set COLLECTED.
- [x] `REQ-6.16` Step 5. Backend reads actual quantities and saved prices.
- [x] `REQ-6.17` Calculate and save final fee using the formula in REQ-5.2.39.
- [x] `REQ-6.18` Set AWAITING_PAYMENT when confirmed and notify Customer.
- [x] `REQ-6.19` Step 6. Customer sees final fee and selects Pay Now.
- [x] `REQ-6.20` Express creates payment session and directs Customer to gateway.
- [x] `REQ-6.21` Handle gateway response, verify with gateway and save transaction.
- [x] `REQ-6.22` Only after successful verification set both request and payment to PAID.
- [x] `REQ-6.23` Notify Customer of successful payment.
- [x] `REQ-6.24` Step 7. Assigned Operator opens paid request for recycling.
- [x] `REQ-6.25` Record recyclable and non-recyclable quantities and optional recycling center.
- [x] `REQ-6.26` Validate category totals against actual quantities.
- [x] `REQ-6.27` Save recycling information and update category processing status.
- [x] `REQ-6.28` Step 8. Operator can mark COMPLETED only when all categories are processed.
- [x] `REQ-6.29` Notify Customer of completion.
- [x] `REQ-6.30` Show recycling results to Customer and Admin.

### 6.2 Payment integration

- [x] `REQ-6.31` Use exactly one gateway, SSLCommerz or Stripe.
- [x] `REQ-6.32` Create payment sessions in Express.
- [x] `REQ-6.33` Redirect Customers to gateway.
- [x] `REQ-6.34` Handle successful payments.
- [x] `REQ-6.35` Handle failed payments.
- [x] `REQ-6.36` Handle cancelled payments.
- [x] `REQ-6.37` Verify responses via the selected gateway's server-side verification mechanism.
- [x] `REQ-6.38` Store transaction records in MongoDB.
- [x] `REQ-6.39` Show payment results to Customers.
- [x] `REQ-6.40` Never rely on the frontend success page as proof.
- [x] `REQ-6.41` Only verified payments can become PAID.
- [x] `REQ-6.42` Prevent repeated processing of a transaction.
- [x] `REQ-6.43` Failed payments must never mark the request paid.
- [x] `REQ-6.44` Allow retry after failed or cancelled payment.
- [x] `REQ-6.45` Never create multiple successful payments for one collection request.

### 6.3 Request and payment status management

- [x] `REQ-6.46` Request statuses are exactly REQUESTED, APPROVED, REJECTED, SCHEDULED, COLLECTED, AWAITING_PAYMENT, PAID, COMPLETED and CANCELLED.
- [x] `REQ-6.47` Normal order: REQUESTED → APPROVED → SCHEDULED → COLLECTED → AWAITING_PAYMENT → PAID → COMPLETED.
- [x] `REQ-6.48` Admin rejection before collection sets REJECTED.
- [x] `REQ-6.49` Customer or Admin cancellation before collection sets CANCELLED. Apply the Customer limits in REQ-5.1.65.
- [x] `REQ-6.50` Payment statuses are exactly UNPAID, PENDING, PAID and FAILED.
- [x] `REQ-6.51` Keep requestStatus and paymentStatus independent. Examples: AWAITING_PAYMENT / UNPAID, PAID / PAID, COMPLETED / PAID. Category processing status is separate again.

<a id="req-7"></a>

## 7  Mandatory AI integration


### 7.1 AI chatbot

- [x] `REQ-7.01` Integrate an AI-powered Waste Management Assistant via Gemini or another suitable AI API.
- [x] `REQ-7.02` Explain different waste categories.
- [x] `REQ-7.03` Suggest categories based on user descriptions.
- [x] `REQ-7.04` Explain recycling of plastic, paper, glass and metal.
- [x] `REQ-7.05` Explain which waste types the platform actually accepts.
- [x] `REQ-7.06` Guide Customers through creating a collection request.
- [x] `REQ-7.07` Explain the platform's collection process.
- [x] `REQ-7.08` Provide waste reduction tips.
- [x] `REQ-7.09` Answer general recycling questions.

### 7.2 Backend

- [x] `REQ-7.10` Configure AI API in Express.
- [x] `REQ-7.11` Create a dedicated AI endpoint.
- [x] `REQ-7.12` Store API key in environment variables.
- [x] `REQ-7.13` Provide suitable system instructions defining assistant scope and limits.
- [x] `REQ-7.14` Handle AI API errors.
- [x] `REQ-7.15` Handle loading and response states.

### 7.3 Frontend

- [x] `REQ-7.16` Create a Customer chatbot interface.
- [x] `REQ-7.17` Display user messages.
- [x] `REQ-7.18` Display AI responses.
- [x] `REQ-7.19` Show loading indicator.
- [x] `REQ-7.20` Display appropriate error messages.
- [x] `REQ-7.21` Support multiple messages in a conversation.

### Accuracy and scope

- [x] `REQ-7.22` Never invent collection records or request statuses.
- [x] `REQ-7.23` Never invent payment information or transactions.
- [x] `REQ-7.24` Never invent platform statistics.

> General recycling guidance is sufficient. AI image classification, image generation and advanced automation are optional. When personal facts are unavailable, direct the user to their own dashboard.


<a id="req-8"></a>

## 8  Additional submission expectations, not separately graded


### 8.1 Use skeleton loaders or suitable loading animations

- [x] `REQ-8.01` Show initial application loading.
- [x] `REQ-8.02` Show dashboard data loading.
- [x] `REQ-8.03` Show table data loading.
- [x] `REQ-8.04` Show form submission state.
- [x] `REQ-8.05` Show image upload progress or loading.
- [x] `REQ-8.06` Show payment processing state.
- [x] `REQ-8.07` Show AI response loading.

### 8.2 Error pages

- [x] `REQ-8.08` Create a custom 404 page.
- [x] `REQ-8.09` Create a custom 500 page.
- [x] `REQ-8.10` Create an Unauthorized Access page. Preserve the guest login redirect.
- [x] `REQ-8.11` Create an Access Denied page.
- [x] `REQ-8.12` Use clear, user-friendly error messages.

### 8.3 In-app notifications

- [x] `REQ-8.13` Provide basic in-app notifications. Normal API fetching suffices. WebSockets are unnecessary.
- [x] `REQ-8.14` Store notifications in MongoDB.
- [x] `REQ-8.15` Associate each notification with the correct user and scope access accordingly.

> Examples include new request, approval, rejection, scheduled pickup, waste collected, payment completed and recycling completed. Include all notifications specified in Section 6.


### 8.4 Image upload

- [x] `REQ-8.16` Use Cloudinary for hosting as specified in Section 10.
- [x] `REQ-8.17` Require a waste category image.
- [x] `REQ-8.18` Support optional Customer profile image.
- [x] `REQ-8.19` Support optional Operator profile image.
- [x] `REQ-8.20` Support optional waste images.
- [x] `REQ-8.21` Support optional collection proof images.
- [x] `REQ-8.22` Validate image file type.
- [x] `REQ-8.23` Validate image file size.

### 8.5 Form validation on BOTH frontend and backend

- [x] `REQ-8.24` Validate registration.
- [x] `REQ-8.25` Validate login.
- [x] `REQ-8.26` Validate collection requests.
- [x] `REQ-8.27` Validate category creation.
- [x] `REQ-8.28` Validate pricing management.
- [x] `REQ-8.29` Validate Operator creation.
- [x] `REQ-8.30` Validate recycling records.
- [x] `REQ-8.31` Validate payment information.

### 8.6 Responsive design

- [x] `REQ-8.32` All pages must work on mobile.
- [x] `REQ-8.33` All pages must work on tablets.
- [x] `REQ-8.34` All pages must work on desktop.
- [x] `REQ-8.35` Avoid horizontal page scrolling.
- [x] `REQ-8.36` Avoid broken layouts and overlapping content.

<a id="req-9"></a>

## 9  Challenge requirements


### Challenge 1. Relevant Admin and Operator pages

- [x] `REQ-9.01` Implement advanced search.
- [x] `REQ-9.02` Implement sorting.
- [x] `REQ-9.03` Implement filtering.
- [x] `REQ-9.04` Implement pagination.

### Challenge 2. JWT verification and resource ownership

- [x] `REQ-9.05` Implement secure JWT verification in Express.
- [x] `REQ-9.06` Implement role-based Express middleware.
- [x] `REQ-9.07` Enforce Customer ownership of personal resources.
- [x] `REQ-9.08` Enforce Operator assignment on access to requests and related operations.

### Challenge 3. Advanced MongoDB dashboard aggregation pipelines

- [x] `REQ-9.09` Aggregate total actual collected waste by category.
- [x] `REQ-9.10` Aggregate total recyclable and non-recyclable quantities.
- [x] `REQ-9.11` Generate monthly waste collection statistics.
- [x] `REQ-9.12` Calculate monthly revenue from verified payments.
- [x] `REQ-9.13` Generate area-wise collection statistics.
- [x] `REQ-9.14` Generate recycling center performance statistics.
- [x] `REQ-9.15` Generate request status distribution.
- [x] `REQ-9.16` Use actual database records for every statistic. Respect dashboard scope.

### Challenge 4. Payment and processing validation

- [x] `REQ-9.17` Prevent duplicate successful payments.
- [x] `REQ-9.18` Prevent duplicate transaction processing.
- [x] `REQ-9.19` Verify transaction details with payment gateway.
- [x] `REQ-9.20` Validate actual collected quantities.

<a id="req-10"></a>

## 10  Technology stack


### Frontend

- [x] `REQ-10.01` Use Next.js App Router.
- [x] `REQ-10.02` Use TypeScript or JavaScript.
- [x] `REQ-10.03` Use ShadCN UI, DaisyUI or HeroUI.
- [x] `REQ-10.04` Use Tailwind CSS.
- [x] `REQ-10.05` Use Framer Motion or Motion.

### Authentication and authorization

- [x] `REQ-10.06` Use Better Auth.
- [x] `REQ-10.07` Use its MongoDB Adapter.
- [x] `REQ-10.08` Implement compatible JWT integration.
- [x] `REQ-10.09` Implement role-based access control.

### Backend

- [x] `REQ-10.10` Use Node.js.
- [x] `REQ-10.11` Use Express.js.
- [x] `REQ-10.12` Use TypeScript or JavaScript.
- [x] `REQ-10.13` Use MongoDB.
- [x] `REQ-10.14` Use Mongoose for application data.

### Payment, AI and tools

- [x] `REQ-10.15` Choose one payment gateway, SSLCommerz or Stripe.
- [x] `REQ-10.16` Use Google Gemini API or another suitable AI API.
- [x] `REQ-10.17` Use Cloudinary for image uploads.
- [x] `REQ-10.18` Use Recharts for charts.
- [x] `REQ-10.19` Use Git for source control.
- [x] `REQ-10.20` Use GitHub for repository management.

> React Hook Form and Zod are optional. Form validation itself is required.


<a id="req-11"></a>

## 11  UI design requirements


### General UI

- [x] `REQ-11.01` Create a unique professional design about environmental protection, waste management and recycling.
- [x] `REQ-11.02` Keep heading fonts, sizes and colors consistent.
- [x] `REQ-11.03` Balance paragraph spacing.
- [x] `REQ-11.04` Use readable font sizes.
- [x] `REQ-11.05` Use uniform image sizes in similar contexts.
- [x] `REQ-11.06` Keep button styles consistent.
- [x] `REQ-11.07` Use appropriate spacing and alignment.
- [x] `REQ-11.08` Keep cards equally sized within similar sections.
- [x] `REQ-11.09` Use suitable icons and illustrations.
- [x] `REQ-11.10` Use subtle animations.
- [x] `REQ-11.11` If X is included, use the current X logo, not the old Twitter bird.

### Dashboard UI

- [x] `REQ-11.12` Provide a responsive sidebar.
- [x] `REQ-11.13` Maintain a consistent color theme.
- [x] `REQ-11.14` Use the full available dashboard content width.
- [x] `REQ-11.15` Show summary cards.
- [x] `REQ-11.16` Show charts and graphs.
- [x] `REQ-11.17` Include paginated tables.
- [x] `REQ-11.18` Provide search and filter controls.
- [x] `REQ-11.19` Include a user profile section.
- [x] `REQ-11.20` Provide the notification interface.
- [x] `REQ-11.21` Show confirmation dialogs for destructive actions.

### Entire application

- [ ] `REQ-11.22` **In progress** · Verify on mobile devices.
- [ ] `REQ-11.23` Verify on tablets.
- [x] `REQ-11.24` Verify on desktop screens.

## Verification scenarios

Each group expands to show proposed checks. IDs refer to the original test plan, not additional requirements. Record actual results in the progress log, including any features still awaiting verification. Examples and tentative UI choices do not override the requirements.

<details>
<summary>5.1 · Customer Dashboard (32)</summary>

| Scenario ID | Expected behavior to check |
|---|---|
| `5.1/T-01` | Customer sees own statistics only |
| `5.1/T-02` | No requests gives zero values and an empty state |
| `5.1/T-03` | New active category appears |
| `5.1/T-04` | Inactive category disappears from new requests |
| `5.1/T-05` | Multiple categories save in one request |
| `5.1/T-06` | Different estimated weights persist separately |
| `5.1/T-07` | Optional inputs can be skipped |
| `5.1/T-08` | Inactive area rejected |
| `5.1/T-09` | Review fee matches current prices |
| `5.1/T-10` | Submission generates unique request number |
| `5.1/T-11` | New request REQUESTED |
| `5.1/T-12` | New payment UNPAID |
| `5.1/T-13` | Admin sees submission |
| `5.1/T-14` | Customer self-approval denied |
| `5.1/T-15` | Customer assignment denied |
| `5.1/T-16` | Number search matches |
| `5.1/T-17` | Status filtering correct |
| `5.1/T-18` | Date sorting correct |
| `5.1/T-19` | Other Customer's request denied |
| `5.1/T-20` | Cancel REQUESTED |
| `5.1/T-21` | Cancel APPROVED |
| `5.1/T-22` | Cancel SCHEDULED before start |
| `5.1/T-23` | Cancel after start denied |
| `5.1/T-24` | Actual weight shown after Operator entry |
| `5.1/T-25` | Timeline follows progress |
| `5.1/T-26` | Verified payment appears in history |
| `5.1/T-27` | Own transaction details correct |
| `5.1/T-28` | Other Customer's payments denied |
| `5.1/T-29` | Profile update persists |
| `5.1/T-30` | Own role change denied |
| `5.1/T-31` | Saved prices survive price updates |
| `5.1/T-32` | Recycling summary matches processed records |

</details>

<details>
<summary>5.2 · Operator Dashboard (35)</summary>

| Scenario ID | Expected behavior to check |
|---|---|
| `5.2/T-01` | Statistics limited to own assignments |
| `5.2/T-02` | Empty assignments handled |
| `5.2/T-03` | Charts use live data |
| `5.2/T-04` | New assignment appears |
| `5.2/T-05` | Other Operator's request hidden |
| `5.2/T-06` | Changes to other Operator's request denied |
| `5.2/T-07` | Assigned request details complete |
| `5.2/T-08` | Schedule saved |
| `5.2/T-09` | Schedule confirmation sets SCHEDULED |
| `5.2/T-10` | Customer sees confirmed schedule |
| `5.2/T-11` | Multiple actual weights persist separately |
| `5.2/T-12` | Proof optional |
| `5.2/T-13` | Notes optional |
| `5.2/T-14` | Collection sets COLLECTED |
| `5.2/T-15` | Backend computes correct fee |
| `5.2/T-16` | Original price used after price change |
| `5.2/T-17` | Price editing denied |
| `5.2/T-18` | Arbitrary final fee denied |
| `5.2/T-19` | Fee confirmation sets AWAITING_PAYMENT |
| `5.2/T-20` | Customer sees correct fee |
| `5.2/T-21` | Recycling before payment blocked |
| `5.2/T-22` | Verified payment enables recycling |
| `5.2/T-23` | Valid quantities saved |
| `5.2/T-24` | Excess sum rejected |
| `5.2/T-25` | Short sum rejected |
| `5.2/T-26` | Negative quantities rejected |
| `5.2/T-27` | Inactive center rejected |
| `5.2/T-28` | Center optional |
| `5.2/T-29` | Category becomes PROCESSED |
| `5.2/T-30` | Unknown processing status rejected |
| `5.2/T-31` | Any pending category blocks completion |
| `5.2/T-32` | All processed enables completion |
| `5.2/T-33` | Confirmation sets COMPLETED |
| `5.2/T-34` | Admin sees recycling records |
| `5.2/T-35` | Customer sees recycling summary |

</details>

<details>
<summary>5.3 · Admin Dashboard (43)</summary>

| Scenario ID | Expected behavior to check |
|---|---|
| `5.3/T-01` | Nine summary cards |
| `5.3/T-02` | Five required overview charts |
| `5.3/T-03` | Customer denied Admin dashboard |
| `5.3/T-04` | Operator denied Admin dashboard |
| `5.3/T-05` | Category created |
| `5.3/T-06` | New price used on new requests |
| `5.3/T-07` | Updated image shown |
| `5.3/T-08` | Inactive category hidden from new requests |
| `5.3/T-09` | Unused category deleted |
| `5.3/T-10` | Used category deactivated |
| `5.3/T-11` | Historical category snapshot preserved |
| `5.3/T-12` | Admin creates Operator |
| `5.3/T-13` | Non-Admin creation denied |
| `5.3/T-14` | Operator details correct |
| `5.3/T-15` | Operator-specific statistics correct |
| `5.3/T-16` | Operator details updated |
| `5.3/T-17` | Inactive Operator excluded from assignment |
| `5.3/T-18` | Unused account deleted |
| `5.3/T-19` | Used account deactivated |
| `5.3/T-20` | Area created |
| `5.3/T-21` | Area updated |
| `5.3/T-22` | Inactive area unavailable |
| `5.3/T-23` | Unused area deleted |
| `5.3/T-24` | Inactive area submission denied |
| `5.3/T-25` | Request number search |
| `5.3/T-26` | Customer name search |
| `5.3/T-27` | Request status filter |
| `5.3/T-28` | Payment status filter |
| `5.3/T-29` | Request details correct |
| `5.3/T-30` | Active Operator assigned |
| `5.3/T-31` | Inactive assignment denied |
| `5.3/T-32` | Approval sets APPROVED |
| `5.3/T-33` | Approval notifies Customer |
| `5.3/T-34` | Assignment notifies Operator |
| `5.3/T-35` | Missing rejection reason rejected |
| `5.3/T-36` | Valid reason saved with REJECTED |
| `5.3/T-37` | Customer notified of rejection |
| `5.3/T-38` | Rejection after start blocked |
| `5.3/T-39` | Reassignment before start succeeds |
| `5.3/T-40` | Old assignee loses access |
| `5.3/T-41` | Reassignment after start blocked |
| `5.3/T-42` | Collection record prevents deletion |
| `5.3/T-43` | Payment record prevents deletion |

</details>

<details>
<summary>6 · Collection and payment workflow (48)</summary>

| Scenario ID | Expected behavior to check |
|---|---|
| `6/T-01` | Submission yields REQUESTED and UNPAID |
| `6/T-02` | Request number unique |
| `6/T-03` | Admin sees new request |
| `6/T-04` | Assignment and approval set APPROVED |
| `6/T-05` | Customer and Operator notified |
| `6/T-06` | Reason saved with REJECTED |
| `6/T-07` | Schedule sets SCHEDULED |
| `6/T-08` | Customer notified of schedule |
| `6/T-09` | Actual quantities set COLLECTED |
| `6/T-10` | Backend fee uses saved prices |
| `6/T-11` | Fee confirmed sets AWAITING_PAYMENT |
| `6/T-12` | Customer notified of final fee |
| `6/T-13` | Pay Now creates session |
| `6/T-14` | Verified payment sets both fields PAID |
| `6/T-15` | Customer notified of payment |
| `6/T-16` | Valid recycling data persists |
| `6/T-17` | All processed enables completion |
| `6/T-18` | Operator confirmation sets COMPLETED |
| `6/T-19` | Completion notifies Customer |
| `6/T-20` | Admin and Customer see recycling data |
| `6/T-21` | Express initiates session |
| `6/T-22` | Browser redirected to gateway |
| `6/T-23` | Success verified server-side |
| `6/T-24` | Verification failure keeps request unpaid |
| `6/T-25` | Success page alone cannot grant payment |
| `6/T-26` | Failure sets payment FAILED |
| `6/T-27` | Cancelled checkout allows retry |
| `6/T-28` | Failed attempt can be retried |
| `6/T-29` | Repeated callback processed once |
| `6/T-30` | Already paid request cannot be paid twice |
| `6/T-31` | Transaction persists in MongoDB |
| `6/T-32` | Own payment history correct |
| `6/T-33` | Appropriate success or failure result |
| `6/T-34` | Concurrent attempts allow at most one success |
| `6/T-35` | Amount mismatch prevents verification |
| `6/T-36` | Unknown request status rejected |
| `6/T-37` | Unknown payment status rejected |
| `6/T-38` | Invalid workflow skip blocked |
| `6/T-39` | Eligible Customer cancellation sets CANCELLED |
| `6/T-40` | Eligible Admin cancellation sets CANCELLED |
| `6/T-41` | Post-start cancellation blocked |
| `6/T-42` | Post-start rejection blocked |
| `6/T-43` | Recycling before payment blocked |
| `6/T-44` | Pending categories block completion |
| `6/T-45` | Completed request remains paid |
| `6/T-46` | Cancelled checkout leaves request active |
| `6/T-47` | Failed payment leaves AWAITING_PAYMENT |
| `6/T-48` | Three dashboards show consistent data |

</details>

<details>
<summary>7 · Mandatory AI integration (28)</summary>

| Scenario ID | Expected behavior to check |
|---|---|
| `7/T-01` | Chat opens |
| `7/T-02` | User message displayed |
| `7/T-03` | AI reply displayed |
| `7/T-04` | Explains categories |
| `7/T-05` | Suggests category from description |
| `7/T-06` | Explains plastic recycling |
| `7/T-07` | Explains paper recycling |
| `7/T-08` | Explains glass recycling |
| `7/T-09` | Explains metal recycling |
| `7/T-10` | Accepted types match actual data |
| `7/T-11` | Correct five-step pickup guidance |
| `7/T-12` | Correct workflow explanation |
| `7/T-13` | Practical reduction tips |
| `7/T-14` | Supports multiple messages |
| `7/T-15` | Chat goes through Express |
| `7/T-16` | Loading indicator shown |
| `7/T-17` | Service failure message |
| `7/T-18` | Timeout handled |
| `7/T-19` | Empty reply handled |
| `7/T-20` | API key confined to backend environment |
| `7/T-21` | Mobile chat usable |
| `7/T-22` | No fabricated collection status |
| `7/T-23` | No fabricated payment status |
| `7/T-24` | No fabricated transaction details |
| `7/T-25` | No invented revenue |
| `7/T-26` | No invented recycling statistics |
| `7/T-27` | No false claims about offered categories |
| `7/T-28` | No fabricated price |

</details>

<details>
<summary>8 · Additional submission expectations, not separately graded (51)</summary>

| Scenario ID | Expected behavior to check |
|---|---|
| `8/T-01` | Initial loading visible |
| `8/T-02` | Dashboard data skeleton or loader |
| `8/T-03` | Table loading visible |
| `8/T-04` | Form submit indicator |
| `8/T-05` | Image upload indicator |
| `8/T-06` | Payment processing state |
| `8/T-07` | AI typing or loading state |
| `8/T-08` | Failure ends loading |
| `8/T-09` | Custom 404 |
| `8/T-10` | Custom 500 |
| `8/T-11` | Authentication handling correct |
| `8/T-12` | Access denied page |
| `8/T-13` | Error page navigation works |
| `8/T-14` | Admin sees new request notification example |
| `8/T-15` | Customer notified of approval |
| `8/T-16` | Operator notified of assignment |
| `8/T-17` | Customer notified of rejection |
| `8/T-18` | Customer notified of schedule |
| `8/T-19` | Waste collected notification example |
| `8/T-20` | Final fee notification |
| `8/T-21` | Payment notification |
| `8/T-22` | Completion notification |
| `8/T-23` | Saved notifications survive reload |
| `8/T-24` | Own notifications only |
| `8/T-25` | Category image required |
| `8/T-26` | Customer profile upload |
| `8/T-27` | Operator profile upload |
| `8/T-28` | Waste image optional |
| `8/T-29` | Collection proof optional |
| `8/T-30` | Invalid type rejected |
| `8/T-31` | Oversized file rejected |
| `8/T-32` | Upload service failure explained |
| `8/T-33` | Invalid registration rejected |
| `8/T-34` | Invalid login rejected |
| `8/T-35` | Invalid collection request rejected |
| `8/T-36` | Invalid category rejected |
| `8/T-37` | Negative price rejected |
| `8/T-38` | Invalid Operator data rejected |
| `8/T-39` | Invalid recycling totals rejected |
| `8/T-40` | Invalid payment information rejected |
| `8/T-41` | Backend independently validates |
| `8/T-42` | Mobile layout usable |
| `8/T-43` | Tablet layout usable |
| `8/T-44` | Desktop layout usable |
| `8/T-45` | Mobile sidebar opens and closes |
| `8/T-46` | Large tables accessible on mobile |
| `8/T-47` | Charts resize |
| `8/T-48` | Multi-step form usable on mobile |
| `8/T-49` | Mobile chatbot usable |
| `8/T-50` | No page overflow |
| `8/T-51` | No broken or overlapping layouts |

</details>

<details>
<summary>9 · Challenge requirements (48)</summary>

| Scenario ID | Expected behavior to check |
|---|---|
| `9/T-01` | Admin request search |
| `9/T-02` | Operator account search |
| `9/T-03` | Category search |
| `9/T-04` | Area search |
| `9/T-05` | Operator search limited to own requests |
| `9/T-06` | Date sort correct |
| `9/T-07` | Numeric price sort correct |
| `9/T-08` | Combined filters correct |
| `9/T-09` | Combined search and sort |
| `9/T-10` | Page navigation correct |
| `9/T-11` | Page size change updates pagination if offered |
| `9/T-12` | Filters survive page change |
| `9/T-13` | No-result state |
| `9/T-14` | Operator search respects ownership |
| `9/T-15` | Authorized resource accessible |
| `9/T-16` | Unauthenticated private request denied |
| `9/T-17` | Customer accesses own collection |
| `9/T-18` | Other Customer data denied |
| `9/T-19` | Operator opens assigned request |
| `9/T-20` | Unassigned request denied |
| `9/T-21` | Previous Operator loses access after reassignment |
| `9/T-22` | Other Customer's payment data denied |
| `9/T-23` | Personal notifications scoped |
| `9/T-24` | Non-Admin management denied |
| `9/T-25` | Category totals correct |
| `9/T-26` | Recyclable totals correct |
| `9/T-27` | Non-recyclable totals correct |
| `9/T-28` | Monthly collection grouping correct |
| `9/T-29` | Revenue uses verified payments once |
| `9/T-30` | Area grouping correct |
| `9/T-31` | Center-specific performance correct |
| `9/T-32` | All nine request statuses handled |
| `9/T-33` | Multiple categories do not inflate request count |
| `9/T-34` | Empty database handled |
| `9/T-35` | Data changes reflected |
| `9/T-36` | Months in different years separated |
| `9/T-37` | Second successful payment prevented |
| `9/T-38` | Repeat transaction ignored |
| `9/T-39` | Verified gateway transaction accepted |
| `9/T-40` | Failed verification stays unconfirmed |
| `9/T-41` | Incorrect amount rejected |
| `9/T-42` | Retry after failure allowed |
| `9/T-43` | Missing actual weight rejected |
| `9/T-44` | Negative actual weight rejected |
| `9/T-45` | Non-numeric actual weight rejected |
| `9/T-46` | Valid decimal weight accepted |
| `9/T-47` | Missing selected category weight rejected |
| `9/T-48` | Final fee uses validated actual weights |

</details>

<details>
<summary>10 · Technology stack (20)</summary>

| Scenario ID | Expected behavior to check |
|---|---|
| `10/T-01` | Next.js App Router |
| `10/T-02` | Approved frontend language |
| `10/T-03` | Approved UI library |
| `10/T-04` | Tailwind CSS |
| `10/T-05` | Motion or Framer Motion |
| `10/T-06` | Better Auth |
| `10/T-07` | MongoDB Adapter |
| `10/T-08` | Express verifies JWT |
| `10/T-09` | Three-role RBAC |
| `10/T-10` | Node.js |
| `10/T-11` | Express.js |
| `10/T-12` | Approved backend language |
| `10/T-13` | MongoDB connected |
| `10/T-14` | Mongoose models used |
| `10/T-15` | Exactly one approved payment gateway integrated |
| `10/T-16` | Working AI API |
| `10/T-17` | Cloudinary uploads |
| `10/T-18` | Recharts visualizations |
| `10/T-19` | Git history maintained |
| `10/T-20` | GitHub repository available |

</details>

<details>
<summary>11 · UI design requirements (40)</summary>

| Scenario ID | Expected behavior to check |
|---|---|
| `11/T-01` | Distinct environmental design |
| `11/T-02` | Consistent headings |
| `11/T-03` | Balanced paragraphs |
| `11/T-04` | Readable font sizes |
| `11/T-05` | Uniform images |
| `11/T-06` | Consistent buttons |
| `11/T-07` | Correct alignment |
| `11/T-08` | Equal category cards |
| `11/T-09` | Equal service cards |
| `11/T-10` | Relevant icons and illustrations |
| `11/T-11` | Subtle motion |
| `11/T-12` | Current X logo if included |
| `11/T-13` | Admin content full width |
| `11/T-14` | Operator content full width |
| `11/T-15` | Customer content full width |
| `11/T-16` | Sidebar adapts |
| `11/T-17` | Consistent dashboard themes |
| `11/T-18` | Summary cards aligned |
| `11/T-19` | Charts responsive |
| `11/T-20` | Table pagination works |
| `11/T-21` | Search and filters aligned and usable |
| `11/T-22` | Correct profile |
| `11/T-23` | Correct notifications |
| `11/T-24` | Confirm destructive action |
| `11/T-25` | Dismissal changes nothing |
| `11/T-26` | Confirmed permitted action works |
| `11/T-27` | Mobile layout |
| `11/T-28` | Tablet layout |
| `11/T-29` | Desktop layout |
| `11/T-30` | Mobile navigation |
| `11/T-31` | Form layout |
| `11/T-32` | Small-screen tables |
| `11/T-33` | Chatbot layout |
| `11/T-34` | Responsive dialogs |
| `11/T-35` | No horizontal page overflow |
| `11/T-36` | Text contrast readable |
| `11/T-37` | Long descriptions fit |
| `11/T-38` | Long names and addresses fit |
| `11/T-39` | Badge styles consistent |
| `11/T-40` | Loading and empty states consistent |

</details>
