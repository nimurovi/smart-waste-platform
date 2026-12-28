# Step 35.4 · Strict collection fee limits

29 December 2026 · [Step 35.3 source](https://github.com/nimurovi/smart-waste-platform/commit/afbaa1c7455febd4bf3547ae8736f5af25c8b800)

The owner selected Option A. The platform accepts pickup totals from ৳10.00 through ৳500,000.00 inclusive. These match the BDT range for total_amount in the [SSLCommerz integration guide](https://developer.sslcommerz.com/docs). This rule applies per pickup, after rounding each line to the nearest poisha. There is no automatic minimum charge, cap, waiver or additional payment method.

## What changes

- **Admin.** Enter a positive price per kg. Existing zero rates remain in the Admin catalog with a warning. Until corrected, these categories cannot be activated or offered in the public catalog, pickup options or EcoBot. Changing a rate affects new requests only.
- **Customer.** Review the estimated total while entering weights. If the estimate is too small, combine more material. If it is too high, arrange separate pickups. Express recalculates the estimate before accepting a submission. The confirmed charge still uses the saved rates and actual measurements.
- **Operator.** Weigh each material before taking the waste. Enter the measured weights before selecting Start collection. If the fee is unsupported, leave the pickup unstarted and contact the Admin team to arrange a suitable pickup. Do not invent weights. An individual missing material may weigh zero. Existing cancellation and reassignment rules remain in force.
- **Recording.** Start checks but does not store provisional weights. The browser normally keeps them for review. Reloading before recording can require re-entry. Check the weights again before saving. The server rechecks the actual fee before a proof upload and inside the recording transaction. It also checks the fee before confirmation. If a started pickup cannot proceed, contact an Admin. The start lock cannot be reversed through this update.
- **Historical cases.** Open Admin → Requests → Review unsupported fees. The filter finds unpaid or unresolved COLLECTED and AWAITING_PAYMENT pickups with an out-of-range recorded amount. The Customer and Operator also see a notice. Check payment status before taking action. An unsupported pending payment cannot resume checkout. Admin review does not settle a balance. Older blocked cases require a separate resolution. No records are rewritten, paid manually or released for recycling.

## Deployment and compatibility

Deploy client and server together. The start command on PATCH /api/v1/operator/requests/:id/collection now needs an items array with categoryId and actualKg for every requested category, alongside action and version. Older tabs must reload. The record action still accepts optional notes and a proof image. No new dependency, database migration, status, credential or configuration setting is required.

The ZIP contains 28 complete project files and a Node installer. Keep the extracted folder outside the repository. The installer checks the exact commit, clean main branch, original files, new paths and packaged content. It accepts normal Windows line endings. Only --apply creates a backup and writes project files. It never stages, commits or pushes.

## Isolated verification

| Check | Result |
|---|---|
| Server typecheck and build | Passed |
| Full server suite | 233 tests, 231 passed, 0 failed, 2 live Cloudinary tests skipped |
| Client lint and production build | Passed with TypeScript and 33 generated pages |
| Customer in Chromium at 375 CSS pixels | Estimates of ৳9.99 and ৳500,000.01 blocked. Both endpoints accepted. Zero-priced category omitted. Old unsupported fee displayed. Pending payment kept Check status and hid Resume checkout. |
| Operator at 390 CSS pixels | Low fee blocked before start. Valid weights carried over. Excessive fee blocked before saving. Corrected test measurement of 1.005 kg at ৳10/kg produced ৳10.05 through confirmation. |
| Admin at 1366 CSS pixels | Filter isolated the unsupported pickup. Both its detail notice and the historical zero-rate category warning appeared. |

Server coverage includes changed rates between review and submission, direct API calls, rounding, unchanged records after rejected updates, avoiding proof uploads on rejected fees, old zero and out-of-range totals, role restrictions, checkout and resume. The earlier valid payment and sorting workflow also passed with simulated provider responses. No live gateway transaction or production data was used. REQ-1.01 stays open. All 508 checkpoint rows and 345 scenario rows are preserved.

## Windows verification

Work one step at a time. Stop before the next step if a check fails.

1. Check the current Git branch, status and HEAD. Run the installer with --check from the repository root. Expect 28 files and no changes.
2. Stop both development servers before --apply. Keep the printed backup directory. Review Git status and the diff including new files. No environment files should be included.
3. In server, run npm run typecheck, npm run build and npm test. In client, run npm run lint and npm run build. Record your Windows results separately.
4. Restart both servers and reload browser tabs. Use disposable development data. With a ৳10/kg test category try 0.999, 1, 50000 and 50000.001 kg. Check the two limits and both rejections. Do not change a real pickup or use live payments.
5. Check that a rejected start keeps cancellation available. Check a valid collection through fee confirmation. Verify the Admin filter with existing test records if available. Never edit payment records to simulate verification.
6. Review the staged diff and whitespace before committing. After pushing, compare HEAD with remote main and check the working tree. Wait for confirmation before Step 35.5.
