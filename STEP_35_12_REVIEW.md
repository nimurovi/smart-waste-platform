# Step 35.12 · Combined verification

Baseline `181b650fedfe1b26941883e5fed21a37cc8aa300`. The [Windows server record](./STEP_35_12.md) covers both fee boundaries, replay, sorting and dashboard reconciliation. The code changes in this package are CSS only. All sessions use temporary fixtures. No real account, payment, image upload or pickup is required.

## 35.12.2 · Design

A Linux Chromium review used a production build, synthetic responses and 34 views at 320, 768 and 1440 CSS pixels. The visual review covered representative public, sign-in, Customer, Operator and Admin pages at narrow and wide sizes. Category test images are placeholders. The review also checked the actual collection truck, recycling bins and reuse illustrations.

| Original IDs | Evidence assessed |
|---|---|
| REQ-11.01 and REQ-11.09 | The leaf mark, truck scene, bin and reuse artwork, action icons and waste guidance communicate the service. Visual judgment is limited to the reviewed screens. |
| REQ-11.02 and REQ-11.03 | Heading hierarchy, Plus Jakarta Sans, palette, paragraph line height and paragraph overlap. |
| REQ-11.04 | Small labels and guidance were enlarged. Check field values on narrow screens, selected filter text, and ten views with a 125% root font size. |
| REQ-11.06 and REQ-11.07 | Check button shape, primary colors, keyboard focus, disabled paging, card alignment, sidebar, dialogs and form layouts. The payment filter needed more room at 320 pixels. |
| REQ-11.10 | Check short card transitions, hover transforms, reduced motion and the shared transition override. |

## 35.12.3 · Device evidence

A separate visible desktop session uses normal browser dimensions and checks nine views. Phone and tablet tests require a real device and consent to the temporary private Wi-Fi preview. Its three touch tasks cover the public FAQ, accepted examples and a practice pickup choice. Record the tested browser family and actual frame sizes. Do not generalize to every device, orientation or browser.

## 35.12.4 · First use

Use a consenting first-time participant. The observer confirms whether they located an accepted example and submitted 2 kg of newspapers without coaching. Two separate questions cover preparation for recycling and handling an unsuitable item. These are comprehension checks. They cannot establish a reduction in actual dumping. Do not save participant identifiers or raw responses.

## 35.12.5 · Reconciliation

Compare all 508 original checkpoint IDs and descriptions and all 345 proposed scenarios. The scenario list is not an execution log. Customer and Operator browser tests check the inclusive BDT 10 and 500,000 limits and values just outside them. Historic unsupported unpaid balances must retain the original fee and remain in Admin review with no new payment attempt. Review the Admin filter and the Customer warning with simulated records. The existing server evidence covers settlement and blocked retries. No production balances are inspected or altered. Keep REQ-1.01 open for the final decision after reviewing all remaining evidence.

## Local evidence

502 of 508 verified · 6 open · 98.82% coverage.

- REQ-11.01, REQ-11.02, REQ-11.03, REQ-11.04, REQ-11.06, REQ-11.07, REQ-11.09, REQ-11.10 · At 2026-12-30T18:53:12.121Z the local production build, ESLint, TypeScript and 102 view checks passed. Three interaction runs, normal and reduced motion, ten enlarged-text samples, keyboard focus, disabled controls, fee boundaries and the historical fee review passed with simulated responses. The design judgment also uses the visual review above.
- REQ-11.24 · At 2026-12-30T18:56:24.345Z the owner confirmed a real desktop screen. Nine visible Chromium checks passed at native window size 1536 × 730 on a 1536 × 864 display in CSS pixels.

Open after reconciliation · REQ-1.01, REQ-1.07, REQ-1.08, REQ-1.09, REQ-11.22, REQ-11.23.

REQ-1.01 awaits final review of the complete evidence and any unresolved fee exceptions. Step 36 requires separate permission.


## Supplemental Chromium simulations

The Windows test used the Step 35.12 working tree on top of `181b650`, a temporary production build and a simulated API. Each screen size used a separate browser context with touch emulation.

| Emulated screen | CSS pixels | Outcome | Evidence |
|---|---|---|---|
| Phone portrait | 380 × 637 | Passed | First Windows terminal output only |
| Phone landscape | 844 × 390 | Passed on retry | Retry B profile and summary |
| Tablet portrait | 768 × 1024 | Passed | Retry B profile and summary |
| Tablet landscape | 1024 × 768 | Passed | Retry B profile and summary |

The first run stopped when the landscape phone test could not tap the pickup link. It ended before the runner wrote a combined report. Retry B targeted the visible link on the category page and ran only the three remaining profiles. The retry summary was saved locally as `retry-2026-12-30T20-03-47-373Z-summary.json`.

The script opened an FAQ, located paper preparation guidance and confirmed Newspapers under Paper. It selected 2 kg of Paper, reviewed a BDT 20.00 estimate, submitted one practice request per profile and checked the `TEST-ONLY-001` receipt. It checked page width at the tested stages. No live collection or payment was requested.

**No additional checkpoints were awarded.** Physical phone and tablet checks (REQ-11.22 and REQ-11.23), unaided first use and comprehension (REQ-1.07 through REQ-1.09), and final sign-off (REQ-1.01) remain open.
