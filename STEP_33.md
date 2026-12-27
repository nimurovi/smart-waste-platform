# Step 33 · Public homepage

28 December 2026 · [Step 32 baseline](https://github.com/nimurovi/smart-waste-platform/commit/ac3444cede486abcd21fede5e39ae12228408852)

The owner reported a clean main branch with identical local and GitHub hashes at Step 32. The Step 33 review used an isolated copy of that archive. The owner installed the package, reported completing the client checks and confirmed a visual review. Local HEAD and GitHub main matched [324b196](https://github.com/nimurovi/smart-waste-platform/commit/324b19666eac2419d4d6851680da1a2a0e6128cd). The tree was clean.

## What changed

The existing public page layout now contains a single main area with seven sections. The new homepage components live in `client/src/components/home/`. The recycling illustration is local. The catalog and footer share the existing request-scoped read. The checklist updates in the browser and resets on reload. No new packages, database changes, server changes or credentials are required.

## Review evidence

| Requirements | What passed on the review copy |
|---|---|
| REQ-4.01–4.04 | A guest opened Home, About Us, Services, Waste categories, Privacy Policy and Terms and Conditions. The hero and benefits explain household and business collection. The process and awareness sections cover collection, sorting, reuse and environmental benefits. |
| REQ-4.05–4.08 | Reviewed desktop and mobile renders of the heading, description, truck image, consistent colors, section spacing and layout. Counted seven sections under one main heading. |
| REQ-4.09–4.12 | Guest pickup opened /login. The simulated Customer link targeted /dashboard/request-pickup. Operator and Admin links targeted their own dashboards. Explore Services opened /services. The first three checkpoints were already verified in earlier steps. |
| REQ-4.13–4.14 | Loaded test data through the project’s Express public catalog route, Mongoose and temporary MongoDB. Three active records appeared and one inactive record stayed hidden. Changing the database to a single active record updated the homepage on a fresh load. One request served the cards and footer on the initial render. |
| REQ-4.15–4.18 | All three cards displayed a test image, name, short description and Learn More. Selecting the second card opened that category first with its accepted examples expanded. A stale category reference produced the existing notice. |
| REQ-4.19 | Reviewed six benefits covering time preferences, multiple materials, saved rates, tracking, verified payment and sorting results. |
| REQ-4.20–4.25 | Reviewed the five numbered icons in order. The Customer requests, an Admin approves and assigns, an Operator collects and weighs, the Customer pays, and the Operator sorts and records recycling results after payment verification. |
| REQ-4.26 | Reviewed the reuse illustration, practical waste reduction advice, and the explanation of how keeping paper clean helps conserve resources. |
| REQ-4.27 | The six pickup preparation tasks supported keyboard use. Completing them filled the progress indicator and Reset cleared it. |
| REQ-4.28 | Opened all eight FAQ answers with Enter and checked that each selected answer was visible. |

The original 508 checkpoint IDs and 345 proposed scenarios are unchanged. The homepage adds 25 verified checks to the prior 404. Section 4 now has 40 of 48 verified. Keep REQ-4.29–4.36 and the broader site-wide checks open.

## Test conditions and limits

- Client ESLint, TypeScript with no emit and Next.js production build passed. The build generated 33 of 33 pages.
- The existing server catalog suite passed 16 of 16 tests. The default database binary failed to start in the review environment. The successful runs used a temporary MongoDB 7.0.24 instance over local TCP with Unix sockets disabled. The production database was never contacted.
- Chromium checked horizontal fit at 320, 375, 430, 620, 621, 760, 761, 768, 820, 821, 920, 921, 960, 961, 1024, 1071, 1366 and 1440 CSS pixels. Checks also covered the compact menu, Escape, Back to top, long labels, a failed image, loading, no data, timeout, HTTP failure and successful retry.
- Account responses, sample images and service interruptions were simulated. The browser used the existing public catalog router mounted in a test server. Live logins, hosted images, the full server suite, payments and physical devices were outside this review.
- The installer requires a clean main branch and the exact Step 32 commit. It checks package contents and existing files with line-ending normalization. It saves originals outside the repository before applying. It performs no commits or pushes.

## Windows checks

The owner reported completing the client command sequence without supplying the full output. Detailed Windows browser checks below remain open unless specifically confirmed.

- [x] Extract the ZIP outside the repository and run the read-only installer check from the project root. Confirm the ten listed files.
- [x] After confirmation, apply the package. Review Git status, the changed paths and whitespace checks. Keep the backup path.
- [ ] Run client lint, TypeScript and a production build. Record the actual results.
- [ ] Open the homepage signed out. Check all seven sections, navigation, footer, guest pickup and Explore Services. Compare category names and images with the current active catalog. Open Learn More and check the selected examples.
- [ ] Test the preparation checklist, Reset and FAQ controls by keyboard. Check phone, tablet and desktop widths for wrapping and overflow.
- [ ] Confirm the Customer pickup link and the separate Operator and Admin dashboard links with existing test accounts.
- [x] Record the Windows results in the project notes. Review the staged file list and whitespace before committing. After pushing, confirm a clean working tree and matching local and remote main hashes.

The owner approved Step 34. See [Services](./STEP_34.md).
