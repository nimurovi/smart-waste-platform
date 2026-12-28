# Step 34 · Collection services

28 December 2026 · Based on [Step 33](https://github.com/nimurovi/smart-waste-platform/commit/324b19666eac2419d4d6851680da1a2a0e6128cd)

The owner supplied matching GitHub and Windows main hashes for Step 33 and a clean working tree. The review copy combines the pinned Step 32 source with the ten Step 33 files. The installer checks the exact Step 33 commit and the original contents of every updated file.

## Changes

The public Services page has four sections. The introduction explains combined pickups. The catalog shows active collection options, current rates and accepted-example links. The fee guide explains estimates, rates saved at submission and actual weights. The final section offers the same pickup action as the introduction.

The new service cards reuse the public catalog read and the existing homepage image fallback. The category guide retains its selected-item behavior. Service descriptions on a multi-card grid show up to four lines. The accepted-examples link opens the full description. The illustration is a local SVG. No new dependency, server change, environment variable or database migration is needed.

## Review evidence

| ID | Check on the isolated copy |
|---|---|
| REQ-4.29 | A guest opened /services with HTTP 200 and saw the page title and all four sections. |
| REQ-4.30 | Desktop and mobile layouts were visually reviewed. Cards shared the same height within each row. A single result filled the row on desktop. |
| REQ-4.31 | Compared card descriptions with the temporary catalog. Checked that long text fits the viewport. |
| REQ-4.32 | The header illustration and all three sample images loaded. A broken category image displayed a recycling icon. |
| REQ-4.33 | The Next.js production server read the existing Express public catalog route backed by temporary MongoDB. Changing the active records changed the cards on a new request. The initial page and footer shared a single catalog request. |
| REQ-4.34 | Both guest links pointed to /login and the lower button opened the login page. Both Customer links targeted /dashboard/request-pickup. Staff links targeted /operator/dashboard and /admin/dashboard respectively. Account responses were simulated. |
| REQ-4.35 | The Admin and public routes use the same catalog model and wasteCategories collection. The public route filters by active status. An inactive sample was excluded. The second card opened the selected category first with its examples expanded. |
| REQ-4.36 | Reviewed the changed files and data flow. There is no new service collection, management screen or API. |

## Review limits

- Client lint, TypeScript with no emit and the production build passed. Next.js generated 33 of 33 pages.
- Chromium checked horizontal fit and row alignment at 320, 375, 430, 520, 620, 621, 760, 761, 768, 800, 801, 821, 960, 1024, 1060, 1061, 1280 and 1440 CSS pixels.
- Additional checks covered keyboard navigation to pricing, an unavailable category link, zero rates, empty results, delayed loading, timeout, an HTTP error, retry and navigation from the seven-section homepage.
- Temporary records used the existing Express router with MongoDB 7.0.24 on local TCP. Images, account responses and API failures were test fixtures. Real user accounts, live uploads, physical devices, payment processing and the full backend suite were outside this review.
- The eight new checks bring Section 4 to 48 of 48. At the end of Step 34 the project had 437 of 508 verified checkpoints and 71 open. The 345 proposed scenarios remain a separate test plan.

## Windows checks

The owner reported completing Step 34 on Windows, including verification, commit and push. The evidence below separates that report from the results obtained on the isolated copy.

| Check | Evidence |
|---|---|
| Installation and frontend verification | The owner confirmed completion. The detailed lint, TypeScript and build results above belong to the isolated review. Separate Windows logs were not supplied. |
| Services walkthrough | The owner reported checking the responsive Services page and pickup destinations for guests, Customers, Operators and Admins. No Windows screenshots or per-device measurements were supplied. |
| Git publication | The owner’s PowerShell output showed a clean `main` tracking `origin/main`. Both `git rev-parse HEAD` and `git ls-remote origin refs/heads/main` returned [ac8029a5e6d096610f56c6f9bb515880c5ae882d](https://github.com/nimurovi/smart-waste-platform/commit/ac8029a5e6d096610f56c6f9bb515880c5ae882d). |

Step 34 closed with 437 verified requirements. The later [Step 35.3 evidence](./PROJECT_PROGRESS.md#step-353-verification-record) adds 25. Separate homepage keyboard and role checks for Step 33 and the wider responsive review remain open.
