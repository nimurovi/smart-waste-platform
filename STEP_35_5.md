# Step 35.5 · Customer profile photo

29 December 2026 · Based on [1640d30](https://github.com/nimurovi/smart-waste-platform/commit/1640d3009ae7bc6c806458784eba183aae371d5d)

## Customer experience

Open **Dashboard → Profile**. The photo is optional. Choose a JPEG, PNG or WebP up to 5 MiB, review its circular preview and choose **Save photo**. Cancel discards the preview. Use **Change photo** to replace an image or **Remove photo** and **Confirm removal** to return to the initial. Save contact details separately. Unsaved contact edits remain in place when a photo is saved.

The photo appears in the profile card, dashboard menu and the signed-in customer's public navigation menu. The initial remains available when thumbnail delivery fails. No other account can request that photo through the app. The Google account image, sign-in process, read-only email and staff photo workflow remain separate.

## How the API works

The access module handles GET, PUT and DELETE on `/api/v1/me/photo?version=...`. All require a current Customer bearer session. The first upload sends the account ID displayed by the profile as a precondition. Later changes use the current opaque photo version from `/me`. The authenticated principal always selects the account. A stale version returns 409. Reload before retrying.

- PUT accepts one multipart file named `image`. The shared middleware checks size, MIME type and file signature. The browser decodes the preview. The server header check alone cannot fully decode an image. Cloudinary handles provider-side image processing.
- A successful upload uses authenticated delivery in `smart-waste/customer-profiles`. A conditional update on the active Customer record prevents a stale upload from overwriting the newer photo. The service attempts to remove a losing upload.
- GET signs a 256 × 256 JPEG transformation on the server, fetches it from the standard Cloudinary delivery host, and returns an uncached image. The client receives no storage URL or public ID. A custom delivery host would need a separate review.
- DELETE removes the saved reference. After replacement or removal, the service asks Cloudinary to invalidate the old asset. If storage cleanup fails, the app flags this for support. There is no automatic retry queue. Review uncertain writes and unused assets against the database before any manual cleanup.

## Isolated verification

The review copy used the previous source and all 28 Step 35.4 package files. The installer separately checks the real Windows commit and the original contents of each file it will replace.

| Check | Result |
|---|---|
| Server typecheck and build | Passed |
| Server suite with temporary MongoDB | 240 tests, 238 passed, zero failures, two optional live Cloudinary tests skipped |
| Seven additional access tests | Passed with simulated storage. Covered role and session checks, invalid files, account isolation, thumbnail delivery, replacement, stale changes, provider failures, account deactivation during upload and concurrent saves. |
| Client lint and production build | Passed. Generated 33 of 33 pages. |
| Chromium | Production client, Express, test accounts and simulated Cloudinary. Profile fit at 320, 375, 390, 690, 720, 851, 960, 1024, 1366 and 1440 CSS pixels. |
| Browser actions | Invalid and oversized file feedback, portrait and landscape previews, cancel, failed upload recovery, pending state, save, replacement, removal confirmation, reload, fallback, contact editing and both menu avatars passed. |

The failure simulations deliberately generate server error and cleanup warnings. Check the test summary and any failing test names. No live account, upload or deletion was used. REQ-8.18 and scenario 8/T-26 still need Windows and live evidence. Keep the shared loading, Cloudinary and full responsive requirements open.

## Windows verification

1. Stop both development servers before applying. Extract the package outside the repository. From the repository root run the installer first with `--check`. It requires a clean main at the base commit. Stop on any mismatch.
2. Apply with `--apply` after reviewing the check. Keep the backup. Review all 19 changed paths and run `git --no-pager diff --check`. There are no dependency or environment file changes.
3. In server, run `npm run typecheck`, `npm run build` and `npm test`, stopping at the first failure. In client, run `npm run lint` and `npm run build`.
4. Start both development servers. Use a test Customer with no existing photo. Check the initial, preview, invalid file feedback, cancellation, read-only email and contact form. Verify narrow and wide layouts.
5. For the live Cloudinary checks use disposable test images and accounts. Check upload, both menus, reload, replacement, removal and provider cleanup. Check a second account separately. Record observations without session tokens, secrets, personal images or signed links. Keep any failed or untested item open.
6. Review the staged diff, commit and push separately after confirmation. Verify local and remote main match. Record the resulting commit with the evidence during the next approved documentation update.
