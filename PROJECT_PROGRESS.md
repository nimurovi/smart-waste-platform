# Smart Waste Collection & Recycling Platform

**Step 36.19.9 · Both applications deployed and customer sign-in checks completed**

[Repository](https://github.com/nimurovi/smart-waste-platform) · [Master checklist](./REQUIREMENTS.md) · [Database design](./DATABASE_DESIGN.md) · [EcoBot evidence](./STEP_30.md)

## Where to resume

The latest confirmed application commit is [6d803b5](https://github.com/nimurovi/smart-waste-platform/commit/6d803b51088a4fb4819318c8bd5618093e23ad3d). The [project guide](./README.md) covers local setup and hosting. Continue with the hosted workflow checks below. Keep the remaining manual checks open until evidence is available.

**502 of 508 verified · 6 open · 98.82% coverage.** The 345 proposed scenarios are separate from the checkpoint count.

## Progress by section

| Section | Verified | Open | Total |
|---|---:|---:|---:|
| 1 · Project overview | 9 | 4 | 13 |
| 2 · Layout and page structure | 30 | 0 | 30 |
| 3 · Authentication system | 32 | 0 | 32 |
| 4 · Public website | 48 | 0 | 48 |
| 5.1 · Customer Dashboard | 77 | 0 | 77 |
| 5.2 · Operator Dashboard | 59 | 0 | 59 |
| 5.3 · Admin Dashboard | 74 | 0 | 74 |
| 6 · Collection and payment workflow | 51 | 0 | 51 |
| 7 · Mandatory AI integration | 24 | 0 | 24 |
| 8 · Additional submission expectations | 36 | 0 | 36 |
| 9 · Challenge requirements | 20 | 0 | 20 |
| 10 · Technology stack | 20 | 0 | 20 |
| 11 · UI design requirements | 22 | 2 | 24 |
| **Total** | **502** | **6** | **508** |

## Local deployment checks for Step 36

The Windows checks below cover changes made after `c6c85b8`. The first five rows summarize the Step 36 handoff. The final row records the owner's PowerShell output.

| Step | Local evidence | Still to test on Vercel |
|---|---|---|
| 36.4B | Three isolated startup tests passed with disposable MongoDB data. Checks covered health, CORS, public categories, guest restrictions, signup, login, sessions, JWT, Customer profile, Admin denial and five indexes. Server type checking and build passed. | Express startup, database access and protected routes on the deployed backend. |
| 36.7 | Simulated browser and server checks passed for authentication routing, token requests and cache rules. The temporary client passed TypeScript checks. | Frontend auth rewrite, cookies, Google redirect, session persistence and logout. |
| 36.9 | All 16 focused tests passed with a simulated payment gateway. Server type checking and build passed. | Hosted sandbox callbacks, failed and cancelled attempts, retry, settlement and duplicate prevention. |
| 36.12 | The 36.11 package passed browser simulations for compression, invalid images, ten-photo ordering, retry and JSON requests. The temporary client passed TypeScript checks. | Multipart delivery, image quality, protected access and retries. |
| 36.13 | Two simulated client addresses each received 200, 200 and 429 on guest session lookup. Only the temporary copy used the two-request limit. Cache checks and five index checks passed. | Forwarded addresses and rate limiting across deployed instances. |
| 36.14 | ESLint and the Next.js 16.5.3 production build passed, including TypeScript and generation of 33 of 33 pages. `git diff --check` passed for tracked changes. Git showed the same six modified and four untracked paths before and after. | Hosted build, routing, page rendering and service connections. |

### Step 36.18.9A · Node type resolution

The build log for commit 3e8f3b7 shows Vercel CLI 69.11.1 reaching the TypeScript 7.1.2 transpilation step after the server build command. The compiler reported TS2688 while resolving Node types. The npm warnings were separate.

A local test using the available server snapshot and the Step 36 handoff files reproduced the error when a temporary configuration outside the server directory extended the server configuration. Adding an explicit typeRoots entry for the server's own node_modules/@types directory fixed that test. The Node types declaration and strict checking remain enabled.

The isolated Linux run passed type checking, production compilation and external configuration compilation. The offline suite passed 259 tests with two live checks skipped and zero failures. The hosted rebuild and health check subsequently passed. This evidence leaves the six [open checkpoints](#remaining-verification) unchanged.

### Hosted verification

| Check | Evidence |
| --- | --- |
| Backend build | The owner confirmed Windows type checks, production and external configuration builds, then matching local and remote Git hashes. The Vercel production screenshot shows the Express project Ready at `6d803b5`. |
| Backend reads | The [health endpoint](https://smart-waste-server-sigma.vercel.app/api/v1/health) returned success. The [category endpoint](https://smart-waste-server-sigma.vercel.app/api/v1/catalog/categories) returned two records at the time of the check. |
| Frontend and configuration | Vercel listed the [Next.js site](https://smart-waste-client-three.vercel.app) as the production domain. The owner updated the two backend origin settings and confirmed a Ready redeployment. |
| Customer access | The owner reported successful email and Google sign-in checks, session persistence on refresh, logout and guest redirection from the Customer Dashboard. These are user-reported browser results. |

The initial login error was no longer reported after the origin update. These results cover the tested customer access paths only. No new checkpoint was closed.

### Deployment and submission

1. Confirm the database user's permissions and review data isolation before sharing access. The current setup shares data with development. Use disposable records for testing.
2. Verify hosted staff access, uploads, pickup, approval, assignment, collection, sandbox payment, recycling, notifications, reports and EcoBot. Review the callback origin and demo data before enabling sandbox checkout. Check hosted rate limits and forwarded addresses separately.
3. Finish the six outstanding checks when manual verification resumes. Provide the live URLs and repository link with the submission. Send the three demo logins privately to authorized reviewers.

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

[Verification record](./STEP_35_8.md) for the Step 35.8F changes on top of `a11b7ab`. All 41 payment and recycling tests passed at 2026-12-29T22:29:04.383Z. The revised simulated retry sequence passed at 2026-12-29T22:29:08.379Z. Sandbox verification passed at 2026-12-29T22:35:41.927Z. One pickup retained a failed attempt, a cancelled attempt and one verified payment. Replayed callbacks left one payment notification. REQ-6.35, REQ-6.36, REQ-6.44, REQ-6.45 and REQ-9.17 are newly checked.

## Step 35.7 · Authentication and ownership

[Verification record](./STEP_35_7.md) at `423d9e2`. The eight selected test files passed with 157 tests, zero failures and no skips. The isolated provider test passed at 2026-12-29T18:59:28.344Z. A separate first-time Google signup passed at 2026-12-29T19:02:20.175Z using a fresh temporary database. The new active Customer could open the Customer dashboard API. Staff dashboard requests were denied. Logout invalidated API access. REQ-3.14 is the only newly checked requirement. Ownership checks add regression evidence.

## Step 35.6 · Cloudinary verification

[Terminal evidence](./STEP_35_6.md) at `86c28bf` covers REQ-5.2.32, REQ-6.14, REQ-8.16, REQ-8.18, REQ-8.19, REQ-8.20, REQ-8.21 and REQ-10.17. All five image purposes passed in the isolated application with live storage. Nine disposable uploads were removed. Live run completed at 2026-12-29T18:48:34.543Z.

## Step 35.5 · Customer profile photo

[Implementation and test evidence](./STEP_35_5.md) cover optional uploads, preview, replacement, removal and private thumbnails. The isolated server suite passed 238 of 240 tests with two live checks skipped. The client passed lint and production build. Browser checks used simulated storage. The owner confirmed Windows Customer photo checks and pushed `86c28bf`. The Step 35.6 record adds live storage evidence. REQ-8.05 remains open for broader loading checks.

## Step 35.4 · Collection fee limits

Windows push confirmed at `1640d30`. The owner reported completion of the server and client commands and confirmed zero and negative rate rejection, positive rate creation and rejection below the minimum. Step 35.12.1 supplies the Windows offline server results. The later browser checks cover Customer and Operator fee boundaries using test responses and verify the Admin review filter. No live balances were changed.

The owner selected Option A. New estimates and measured totals must fall between ৳10 and ৳500,000 inclusive. The Operator checks weights before locking the pickup. Older unpaid collections outside that range stay available for Admin review. The [fee verification record](./STEP_35_4.md) covers the isolated browser and server checks, the updated start request and remaining limits. No original checkpoint was closed by this policy change. REQ-1.01 remains open for final reconciliation.

## Step 35.3 verification record

The owner supplied a clean Windows working tree on `main`. Local HEAD, origin/main and the GitHub main reference matched [ac8029a](https://github.com/nimurovi/smart-waste-platform/commit/ac8029a5e6d096610f56c6f9bb515880c5ae882d). That commit is the tested source for every row below. Step 35.3 changes documentation only.

The Step 35.2 review used a production Next.js build in Chromium, the Express API, temporary MongoDB 7.0.24 data and test accounts. The directory and workflow suites passed 121 tests, the identity and access group passed 61, and the upload middleware passed 12. These were focused runs. Browser checks and test counts do not each correspond to a separate requirement. The 201 compared application files were unchanged after the review.

### Directory controls

The owner reported that Recycling Centers, Admin Requests, Operator Assigned Requests and Operator Recycling worked on Windows. The isolated browser checks used those four pages with 11 matching records per list. Run the catalog tests together. A single filtered search test failed without the service area set up by an earlier test. The complete catalog file passed all 16 tests.

| Original ID | Observed result |
|---|---|
| REQ-9.01 | Searches matched a district, customer name, material and area, including mixed case. The API treated search text literally. |
| REQ-9.02 | Switching sort direction changed the displayed order. The API also sorted prices numerically. |
| REQ-9.03 | Combined search and status filters returned matching rows. Additional filters and no-match states worked. |
| REQ-9.04 | Next and Previous showed eight then three matches and returned to the first page with the search and filters intact. |
| REQ-11.18 | The search, filter and reset controls worked on all four pages. This does not settle table layout under REQ-11.17. |

### Authentication and ownership

| Original ID | Observed result |
|---|---|
| REQ-3.12 | Email signup and successful sign-in showed the Customer welcome state. |
| REQ-3.13 | Duplicate email and incorrect password produced feedback. Simulated unavailable, blocked and rate-limited responses allowed recovery. |
| REQ-3.20 | All 90 browser checks passed across 18 dashboard routes. Guests and expired sessions reached login. Each role reached its allowed pages and received access denied elsewhere. |
| REQ-3.21 | All 57 tested private API method and path combinations rejected anonymous and signed-out requests. The tests also checked 103 wrong-role denials. |
| REQ-8.24 | The form and API rejected malformed registration data. Valid signup created a Customer. Duplicate signup was rejected. |
| REQ-8.25 | Malformed email, missing or blank passwords and incorrect credentials were rejected. Valid email sign-in and logout worked. |
| REQ-9.07 | Two Customers had separate requests, cancellations, payment actions, receipts, notices and profile data. Direct links did not expose the other account’s records. |

### Forms, images and account controls

| Original ID | Observed result |
|---|---|
| REQ-8.04 | Login, registration, profile and workflow actions showed a pending state and disabled submission. Simulated failures restored the controls. |
| REQ-8.22 | Upload tests accepted JPEG, PNG and WebP signatures and refused unsupported, empty and mismatched images. Browser checks rejected invalid Operator photos and proofs. |
| REQ-8.23 | The middleware accepted exactly 5 MiB and rejected one byte more. The Operator photo and collection proof forms blocked oversized files. |
| REQ-10.05 | The Motion button on login and registration scaled to 0.985 on press and returned to 1. With reduced motion it stayed at 1. No Google login was needed. |
| REQ-11.19 | Admin and Operator profile dialogs showed the correct name, email and role. A Customer edited name and phone, retained the read-only email and saw changes after reload. The other account was unchanged. |
| REQ-11.21 | Dismissing confirmations left records unchanged. Confirmation applied the intended action once for pickup cancellation, rejection, unused center and Operator deletion, photo removal and sorting. Referenced records were protected. |

### Project overview

The household used a 390 CSS pixel viewport and the business used 1366 CSS pixels. Both used the Customer form to submit. The review continued through the API with separate Admin and Operator sessions. The payment provider returned simulated responses. The application checked each payment and stored the result.

| Original ID | Observed result |
|---|---|
| REQ-1.02 | A household submitted dry newspapers with a home address. The estimate used 2 kg. The final 2.25 kg cost BDT 67.50. |
| REQ-1.03 | A business submitted office paper with a business address. The estimate used 6 kg. The final 5.75 kg cost BDT 172.50. |
| REQ-1.04 | Both pickups went through review, assignment, scheduling, collection, fee confirmation, payment and completion. All three roles saw matching histories. |
| REQ-1.05 | Incorrect weight splits failed. The two accepted records totalled 7 kg recyclable and 1 kg non-recyclable at the selected center. |
| REQ-1.10 | The declared and stored roles were exactly CUSTOMER, OPERATOR and ADMIN. Both customer types used CUSTOMER and reached the same dashboard. |
| REQ-1.11 | Admin checks covered Operators, categories, service areas, recycling centers, request decisions and reporting. The dashboard reconciled two completed pickups, 8 kg and BDT 240.00. |
| REQ-1.12 | The assigned Operator scheduled, collected and sorted both pickups. A second Operator could neither open nor schedule them and saw zero assigned completions. |

### Evidence still needed

- REQ-1.07, REQ-1.08 and REQ-1.09 remain open. The public category examples, reuse and sorting guidance, six checklist items and reset worked. A first-time user still needs to identify an accepted item, select its category and submit a test pickup without coaching. Record where help was needed and what the user understood about recycling and disposal. No environmental impact was measured.
- Step 35.8 records the separate sandbox and callback replay evidence. This review used simulated provider responses where applicable. File header checks do not fully decode images.
- Browser checks cover the tested views. Physical devices and a broader design review remain open. Step 35.9 covers loading and error recovery. Step 35.10 covers pagination in the three report tables.

### Step 35 sequence

| Step | Status |
|---|---|
| 35.4 | Option A pushed at `1640d30`. Remaining manual fee checks are listed above. |
| 35.5 | Customer photo UI confirmed on Windows and pushed at `86c28bf`. |
| 35.6 | Cloudinary verification pushed at `423d9e2`. |
| 35.7 | First Google signup and ownership checks pushed at `a11b7ab`. |
| 35.8 | Sandbox retries and duplicate checks passed. Windows main and GitHub matched at `38a84b0`. |
| 35.9 | Pushed at `7ba41a2`. The isolated Windows build and all 21 browser checks passed. The separate Windows build, type check and lint command was deferred. |
| 35.10 | Report pagination and 14 browser checks pushed at `6d93b78`. |
| 35.11 | Layout and interaction checks passed in Chromium. Pushed at `6fbdce0`. Physical device checks remain open. |
| 35.12.1 | The Windows workflow checks passed and were pushed at `181b650`. |
| 35.12.2–5 | Nine design and desktop checks brought the verified total to 502. Physical device and first-use evidence remains pending. |

## Step 34 · Public collection services

[Services evidence](./STEP_34.md) covers REQ-4.29–4.36. Guests can see current collection options, rates and accepted examples. Both pickup links respect the current role. The page uses the same active catalog as the category guide. The review used the existing public Express route with temporary MongoDB data and simulated accounts. The owner confirmed the Windows review and pushed the change at `ac8029a`. Section 4 has evidence for all 48 items. Wider responsive checks remain open.

## Step 33 · Seven-section homepage

The homepage retains the shared navigation, hero actions and footer. It adds active category cards, six benefits, five illustrated stages, recycling guidance, a local preparation checklist and eight common questions. [Step 33 evidence](./STEP_33.md) covers REQ-4.01–4.28, including regression checks for the three previously verified hero actions. The catalog test used the existing Express route and a temporary MongoDB database. Role checks used simulated sessions. The owner confirmed installation and a visual check, then pushed the ten files. Separate Windows interaction and responsive checks remain open.

## Step 32 · Shared public footer

The [footer test record](./STEP_32.md) covers REQ-2.20 through REQ-2.30. All 11 passed on the review copy. The production build generated 33 pages. Chromium checks covered six public routes, ten viewport widths and simulated catalog and account responses. The owner supplied the public email, phone number and two profile links. Link targets were checked locally. External accounts, phone service and email delivery were outside the test.

The current policy pages describe the test platform. Review the wording before public launch. On Windows, ESLint and TypeScript passed and Next.js generated all 33 pages. The owner confirmed the footer links, category selection, contact actions, policy pages, back-to-top control and mobile layout in Step 32.5.

## Step 31.9 · Public navbar verification

All 19 navbar checks passed. The owner reported completing installation and each Windows walkthrough for guests, Customers, Operators and Admins. The production build, ESLint and TypeScript checks passed on the review copy. Automated Chromium checks used simulated accounts and sample catalog data. No screenshot from the owner's Windows browser was supplied.

| Requirement | Verified behavior |
|---|---|
| REQ-2.01 | The shared header keeps the brand, active page and account actions visible on desktop. |
| REQ-2.02 | The compact menu opens on narrow screens. Escape, outside clicks and link selection close it. Guest checks covered 320 to 1440 CSS pixels, including both sides of the 960-pixel breakpoint. |
| REQ-2.03 | The leaf logo links home. |
| REQ-2.04 | The header displays SmartWaste. |
| REQ-2.05 | Home opens `/`. |
| REQ-2.06 | About Us opens `/about`. |
| REQ-2.07 | Services opens `/services`. |
| REQ-2.08 | Categories opens `/waste-categories`. |
| REQ-2.09 | Guests can open `/login`. |
| REQ-2.10 | Guests can open `/register`. |
| REQ-2.11 | Guests can visit all four current public destinations without signing in. Repeat this check for future public pages. |
| REQ-2.12 | Login and Register disappear after sign-in. |
| REQ-2.13 | A signed-in user can open Dashboard from the desktop or mobile menu. |
| REQ-2.14 | The avatar opens a menu with the signed-in user's name and email. |
| REQ-2.15 | Profile opens the Customer editor at `/dashboard/profile` or the Admin or Operator read-only profile dialog. |
| REQ-2.16 | Log out ends the session and guest actions return on the home page. |
| REQ-2.17 | Admin Dashboard opens `/admin/dashboard`. |
| REQ-2.18 | Operator Dashboard opens `/operator/dashboard`. |
| REQ-2.19 | Customer Dashboard opens `/dashboard`. |

The navigation source is in `client/src/lib/public-navigation.ts` and `client/src/components/public/`. The initial About Us and Services pages provide working destinations. Services and Categories share the catalog endpoint. This review covers navigation only. It does not close the separate homepage, service content, upload or site-wide responsive checks.

## Step 30 test record

- EcoBot uses Google Gemini through the Customer endpoint `POST /api/v1/assistant/chat`. Keep the API key on the server. The browser showed a kitchen waste answer, a follow-up on plastic packaging, and general recycling advice.
- The live tests confirmed category explanations and the active catalog, recycling processes for four materials, pickup creation and tracking, practical waste reduction tips and general guidance. Questions about personal records and platform totals led to dashboard pages without fabricated data. See STEP_30.md for the exact checks and their limits.
- After stopping Express, the Customer saw a clear connection error. The Customer received cardboard recycling guidance after restart. The owner confirmed that the loading animation appeared, the send button was disabled while waiting and the input became usable again.
- **REQ-7.03 passed** — The Customer entered “lip” without naming its category. EcoBot suggested “tree” at ৳100.00/kg, displayed the matching example and linked to Waste categories. This matched the active test record. All 24 Section 7 requirements have now passed.
- In the isolated review environment, server typechecking and the build passed. The updated full suite ran 227 tests with 225 passing, zero failures and two optional live Cloudinary checks skipped (category and collection proof images). All 21 EcoBot tests passed with simulated Gemini responses. The separate live browser evidence came from the owner.

## Implementation since Step 18

| Steps | Work in the source |
|---|---|
| 19–21 | Better Auth, MongoDB adapter, email and Google login, initial Admin setup, JWT middleware, access control and Admin management of Operators. Preserve the existing Admin. |
| 22–24 | Admin categories, service areas and recycling centers. Customer pickup form, saved prices, request details, review, assignment, cancellation and notifications. |
| 25–26 | Operator scheduling, collection, actual weights and backend fee calculation. |
| 27–29 | SSLCommerz sandbox, transaction history, recycling, completion and dashboard reports. Keep request, payment and processing statuses separate. |
| 30 | EcoBot chat and server integration. Fixes cover recycling steps, booking versus tracking, and counted household tips. The Customer page is `/dashboard/assistant`. |
| 31 | Public navigation, role-based account menus, About Us and Services. |
| 32 | Shared footer, linked category cards, public contact links and two policy pages. |
| 33 | Seven-section homepage, pushed at `324b196`. |
| 34 | Services, pricing guide and role-aware pickup links. Windows verification reported and push confirmed at `ac8029a`. |
| 35.1–35.3 | Remaining requirements audit, targeted verification and evidence update. No application changes. |
| 35.4 | Positive category rates, pickup fee limits, measured-weight checks before collection starts, and historical fee review. |
| 35.5 | Customer profile photo, private delivery, update and removal, menu avatars and automated access tests. |
| 35.6–35.9 | Cloudinary, authentication, SSLCommerz retries and loading states. |
| 35.10 | Independent six-row pages for monthly, service area and recycling center reports. |
| 35.11 | Compact dashboard menu, catalog cards, profile width and responsive browser suite. |

## Remaining verification

The owner deferred the following six checks. See the [combined review](./STEP_35_12_REVIEW.md) for prior design and device evidence.

| Original ID | Evidence still needed |
|---|---|
| REQ-1.01 | Complete the final review, including unresolved exceptions and any historical fees outside the supported range. Preserve gateway verification. |
| REQ-1.07 | Observe a first-time Customer completing a test booking independently. |
| REQ-1.08 | Ask the participant to explain the recycling guidance in their own words. |
| REQ-1.09 | Ask how the participant would dispose of an unsupported item appropriately. |
| REQ-11.22 | Confirm and save the results from a physical phone. |
| REQ-11.23 | Confirm and save the results from a physical tablet. |

## Continuing from another account

Start with the current progress log, checklist and Git status. Compare the local commit with GitHub before resuming. Preserve pending files and avoid reapplying installers. Use simple English and wait for confirmation between steps. Keep the modular Express and Next.js structure. Supply complete files in ZIP packages with `--check` and `--apply`. Keep secrets, environment files and personal data private. Do not repeat Admin setup.

## Windows development

The project root is `E:\projects\smart-waste-platform`. Start `npm run dev` in separate terminals under `server` and `client`. The app uses localhost ports 5000 and 3000 respectively. Use the existing local environment files privately. The Step 30 notes contain the focused test instructions.

## Historical record through Step 18

The following entries record the early foundation work. Use the checkpoint above for current status.


## Completed work

| Steps | Work | Evidence from the owner's Windows computer |
|---|---|---|
| 1–2 | Development environment and project root | Node 24.11.0, npm and npx 11.6.1, Git 2.51.1.windows.1 |
| 3–4 | Next.js App Router starter | Installation completed after a network retry. Owner confirmed the default page opened. |
| 5–8 | Express, TypeScript and Mongoose setup | Backend packages installed. TypeScript configured for NodeNext. |
| 9–10 | Modular structure and configuration | Configuration loaded. An early type check passed. |
| 11 | Express startup and routing | Owner reported the root and health check working before database integration. |
| 12 | MongoDB Atlas | Terminal reported MongoDB connected and Express listening on port 5000. |
| 13 | Git and GitHub | Git reported 27 files in the first commit and main tracking origin/main after the push. |
| 14 | Progress tracking | Owner confirmed adding the initial progress file. |
| 15 | Master checklist | Owner confirmed adding 508 requirement IDs and 345 proposed scenarios for Sections 5–11. |
| 16 | Database design | Owner confirmed the design document and ER diagrams. Application models still need implementation. |
| 17.1–17.8 | Error handling | Added shared interfaces, a custom error class, four error formatters, and global and not-found middleware. |
| 17.9 | Integration tests | Owner's terminal reported 9 passed, 0 failed, 0 skipped and 0 cancelled. |
| 17.10 | Git checkpoint | Owner reported completing the step. Check Git for the commit. |
| 18.1 | Express 5.3.0 | Confirmed in terminal. Use Express 5 promise error forwarding for async handlers. No separate catchAsync wrapper added. |
| 18.2–18.3 | Responses and validation | Added typed response metadata, a common success response and Zod request validation. |
| 18.4 | QueryBuilder | Implemented search, filtering, sorting and pagination. Terminal output showed 12 tests passed. |
| 18.5 | Image uploads | Installed Cloudinary and Multer. Owner reported completing configuration, upload, deletion and live testing. |
| 18.6 | Utility tests | Owner reported completing image validation and request/response tests. |
| 18.7 | Backend verification | Owner reported finishing typecheck, build, audit, combined tests, server startup and health check. Final terminal output was not supplied. |
| 18.8 | Project handoff | Progress file updated. Check the Windows repository and GitHub for the commit and push. |

## Step 17 implementation

| File or folder | Purpose |
|---|---|
| [AppError.ts](./server/src/app/errors/AppError.ts) | Custom HTTP status and message |
| [error.interface.ts](./server/src/app/interfaces/error.interface.ts) | Common error response and field details |
| [Error formatters](./server/src/app/errors/) | Mongoose validation, MongoDB duplicate keys, cast errors and Zod issues |
| [notFound.ts](./server/src/app/middlewares/notFound.ts) | Forward an unknown route as a 404 |
| [globalErrorHandler.ts](./server/src/app/middlewares/globalErrorHandler.ts) | Return consistent JSON errors and hide unexpected exception details |
| [app.ts](./server/src/app.ts) | Register routes first, then the not-found and global error handlers |
| [errorHandling.test.ts](./server/tests/errorHandling.test.ts) | Nine checks using Node's test runner and tsx |

### Step 17 test results

Run from the **server** folder. The earlier empty test file has been corrected. A single file-level pass does not establish that the nine checks ran.

```powershell
Set-Location E:\projects\smart-waste-platform\server
node --import tsx --test tests/errorHandling.test.ts
```

| # | Check | Expected HTTP status | Result |
|---:|---|---:|---|
| 1 | GET / | 200 | Passed |
| 2 | GET /api/v1/health | 200 | Passed |
| 3 | Unknown route returns the custom message | 404 | Passed |
| 4 | Malformed JSON | 400 | Passed |
| 5 | Mongoose validation includes the field | 400 | Passed |
| 6 | MongoDB duplicate key | 409 | Passed |
| 7 | Invalid ObjectId | 400 | Passed |
| 8 | Zod reports a nested field path | 400 | Passed |
| 9 | Unexpected exception hides internal details | 500 | Passed |

The final check deliberately triggered the “Unexpected server error” log. The first four checks used the Express application. The last five used sample errors in an isolated Express app with the real middleware. This run did not write to MongoDB Atlas or exercise a real duplicate database insert.

## Step 18 implementation

Paths in this table are relative to `server/src/app/`.

| File | What the next developer needs to know |
|---|---|
| `interfaces/response.interface.ts` and `utils/sendResponse.ts` | Success responses use an HTTP status, message, data and optional page metadata. |
| `middlewares/validateRequest.ts` | Parses body, params and query with Zod. Read the parsed values from `res.locals.validated`. |
| `validations/query.validation.ts` | Strict query schema. Defaults to page 1, limit 10 and newest first. Maximum limit is 100. |
| `utils/QueryBuilder.ts` | Takes a model, parsed options and a server-supplied scope. Search escapes special characters. Exact filters, inclusive ranges and stable sorting apply before pagination. Counts use the same conditions. |
| `config/cloudinary.ts` | Uses the configured Cloudinary Node SDK. Keep all three Cloudinary credentials on the server. |
| `middlewares/uploadImage.ts` | Accepts one file in the form field `image`. Checks declared type, signature and a 5 MiB limit for JPEG, PNG or WebP. Required only for category creation. |
| `utils/uploadToCloudinary.ts` | Uploads a validated buffer with a generated ID. Saves public ID and delivery type. Public categories have a URL. Protected images return a null URL. |
| `utils/deleteFromCloudinary.ts` | Validates the project folder, UUID and delivery type. Returns `deleted` or `not_found`. The calling service must verify ownership first. |

### Integration decisions to preserve

- Derive query restrictions from the authenticated user. A query helper cannot establish identity or authorization.
- Categories use public delivery. Customer profiles, operator profiles, waste photos and collection proofs use authenticated delivery. Implement authorized viewing before displaying protected images.
- The 5 MiB limit and accepted formats are implementation choices. Header checks do not fully decode images. The pickup form still needs a way to associate each optional photo with the correct selected category.
- For replacements, save the new database reference before deleting the old asset. Clean up a new upload if saving fails. Preserve historical records and any associated images still in use.
- Confirmed packages include Express 5.3.0, Cloudinary 2.12.1, Multer 2.5.0 and @types/multer 2.3.0. The test dependency mongodb-memory-server-core was upgraded from 10 to 12.1.0 after a driver advisory. The owner supplied a clean npm audit after that upgrade. Use the committed lockfile for exact versions.

## Test evidence and commands

| File under server/tests | Cases | Evidence |
|---|---:|---|
| `errorHandling.test.ts` | 9 | Terminal output showed 9 passed |
| `queryBuilder.test.ts` | 12 | Terminal output showed 12 passed using temporary MongoDB |
| `cloudinary.test.ts` | 2 | Owner reported completion. Requires explicit live mode |
| `uploadImage.test.ts` | 12 | Owner reported completion |
| `requestResponse.test.ts` | 10 | Owner reported completion |
| **Total** | **45** | **Expected full run. Combined pass, fail and skip counts were not posted.** |

Run from the server directory. The standard test command below is expected to run 43 checks and skip the two live Cloudinary checks. The temporary MongoDB executable may need an initial download.

```powershell
Set-Location E:\projects\smart-waste-platform\server
npm run typecheck
npm run build
npm audit
node --import tsx --test tests/errorHandling.test.ts tests/queryBuilder.test.ts tests/cloudinary.test.ts tests/uploadImage.test.ts tests/requestResponse.test.ts
```

For the two live tests, use a configured development Cloudinary account. They upload two temporary images and attempt to remove both. If cleanup fails, inspect the printed temporary IDs. Run these tests separately when needed.

```powershell
$env:RUN_CLOUDINARY_TESTS = "1"
try {
    node --import tsx --test tests/cloudinary.test.ts
}
finally {
    Remove-Item Env:RUN_CLOUDINARY_TESTS -ErrorAction SilentlyContinue
}
```
