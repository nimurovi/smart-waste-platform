# Step 35.9A · Loading and error recovery

The starting commit is [38a84b0](https://github.com/nimurovi/smart-waste-platform/commit/38a84b07ff27139c853a9d781a53e89733cab2e5). This step changes the Next.js client and documentation. The Express API, authorization rules, payment verification and storage configuration are unchanged.

## Review in the isolated Linux build

The production build, TypeScript check and ESLint passed. Browser checks used Chromium, a local test API, fictional users and simulated delays and failures. The server, temporary route and test data were separate from the project. No real accounts, files in Cloudinary or transactions were used.

| Requirement | Scenarios | Review result |
|---|---|---|
| REQ-8.01 | 8/T-01 | A delayed server page in the temporary client showed the application loader, then the page content. Existing fast routes can render immediately. |
| REQ-8.03 | 8/T-02, 03, 08 | Nine directory or history views showed loading states before results. The dashboard loader yielded to two report tables. A failed Customer search ended loading and a retry succeeded. |
| REQ-8.05 | 8/T-05, 08 | A sample file exercised category image, Operator photo, Customer photo, pickup photo and collection proof. Each showed a pending status, disabled the tested control and allowed recovery after a simulated upload failure. |
| REQ-8.09 | 8/T-10, 13 | An API error during server rendering triggered the custom 500 screen. Retry restored the directory. Return home worked on a second failure. |
| REQ-8.12 | 8/T-08 through 13 | Error messages hid the test service detail. Checks covered a missing page, unauthorized page, guest login redirect, expired session, access denial, upload recovery and search retry. |

These checks cover the rendered UI. A streamed page may already have sent its initial HTTP headers. The independent root layout fallback was built but no root layout failure was injected. The tests do not establish site-wide responsive coverage or live upload delivery.

## Windows browser verification

The owner ran the Step 35.9A installer with `--browser` on Windows using the uncommitted changes on top of `38a84b0`. Next.js 16.5.3 compiled the isolated production client, finished TypeScript and generated 34 pages, including the temporary `/qa-slow` route. The test harness reported 21 passing checks and ended with `BROWSER PASS. Simulated responses only. No checkboxes changed.`

| Checkpoint | Passing observations | Count |
|---|---|---:|
| REQ-8.01 | The application loader appeared on a temporary delayed route and gave way to the page. | 1 |
| REQ-8.03 | Dashboard report tables, five Admin lists, two Operator lists and two Customer histories loaded. | 10 |
| REQ-8.05 | Operator photo, category image, Customer photo, collection proof and pickup photo each showed a pending indicator and recovered after a simulated failure. | 5 |
| REQ-8.09 | The custom 500 screen supported retry at mobile width and home navigation at desktop width. | 2 |
| REQ-8.12 | Search failure and retry, expired-session redirect, and a combined check of access denial, guest login, unauthorized access, 404 and home navigation passed. | 3 |

The nine lists were `/admin/categories`, `/admin/areas`, `/admin/centers`, `/admin/requests`, `/admin/operators`, `/operator/requests`, `/operator/recycling`, `/dashboard/payments` and `/dashboard/requests`.

The Windows run used simulated responses and a temporary client. The separate Windows `--verify` command was deferred, including its standalone TypeScript and ESLint checks. The Linux check results above remain separate. No claim is made about a live storage upload, a root layout failure, or all pages at every screen size.

Step 35.9B records only these five checkpoints. All 508 requirement IDs and 345 proposed scenario IDs remain in place. The checklist now has 481 verified and 27 open.
