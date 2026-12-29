# Step 35.6 · Cloudinary terminal verification

This record applies to the [Step 35.5 source](https://github.com/nimurovi/smart-waste-platform/commit/86c28bf5eefd239825eeee54f40a19f5c0489465). The installer inserts the successful live run time here only after checking the evidence.

Live completion time in UTC — **2026-12-29T18:48:34.543Z**

The test starts the project's Express API on a temporary loopback port and creates isolated MongoDB accounts for two Customers, two Operators and one Admin. It exercises the existing app routes with real sessions and nine generated 32 × 32 PNGs. The application database and running servers are outside the test. No payment or AI calls are necessary.

| Checkpoints | Passing evidence |
|---|---|
| REQ-8.18 | The owner sees the private JPEG and a changed thumbnail after replacement. A second Customer cannot use that version. Staff and guest access are denied. Removal unlinks the image. |
| REQ-8.19 | The Operator starts without a photo. The Admin can upload, fetch a signed image, replace and remove it. The Customer has no access to this directory. |
| REQ-8.20 | The Customer submits pickups with and without a waste image. The saved image is attached to the selected category. |
| REQ-5.2.32, REQ-6.14, REQ-8.21 | The assigned Operator collects one pickup without proof or notes and another with both. The Customer, assigned Operator and Admin receive the saved note and working temporary links. A different Customer and an unrelated Operator cannot view the request. |
| REQ-8.16, REQ-10.17 | The five purposes use real Cloudinary storage. Public categories support unsigned delivery. The four protected purposes reject unsigned delivery. The test checks positive asset lookups and verifies deletion through Cloudinary's inventory. |

The app removes six superseded or unused assets during its normal operations. It retains a referenced category and both request photos. The test removes those three fixture assets separately at teardown. The verifier checks that all nine are absent from the active inventory. These checks do not measure global CDN invalidation time, backup retention, or link expiry after waiting five minutes. A valid signed link must be treated as sensitive.

The owner separately confirmed the Step 35.5 Customer UI checks on Windows, including avatar synchronization, cancellation and a 375-pixel layout. The broad loading and device requirements remain open.

## Repeat the test

From the server directory, on a development machine with the existing configuration and dependencies, run `node --import tsx tests/cloudinary.live.mjs --live`. This opt-in test is separate from `npm test`. It uses the configured Cloudinary account for temporary uploads, image delivery, inventory reads and deletion. Keep the process running through cleanup. If interrupted, preserve the local test journal for troubleshooting. Never bulk delete a Cloudinary folder.
