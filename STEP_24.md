# Step 24 · Admin request management

26 December 2026 · Based on the Step 23 package. This update needs no new dependencies or environment variables. MongoDB transactions require a replica set or a compatible Atlas cluster, as in Step 23.

## Windows installation

### 24.1 · Check

Use VS Code PowerShell. Keep the extracted folder outside the repository. Change the download path if needed. Use a fresh destination. Stop at the first error.

```powershell
Expand-Archive -LiteralPath "D:\download\downloads are here\Smart-Waste-Step24.zip" -DestinationPath "E:\projects\Smart-Waste-Step24" -ErrorAction Stop
Set-Location -LiteralPath "E:\projects\smart-waste-platform" -ErrorAction Stop
node "E:\projects\Smart-Waste-Step24\apply-step24.mjs" --check
```

This check is read-only. It validates the Git root, clean working tree, 26 tracked Step 23 files and the Step 24 changes. It checks the contents of the Step 23 files because the exact commit hash was unavailable. It accepts LF and CRLF. If it reports STOP, keep your edits and inspect the named file. Avoid copying the full archive over the repository.

### 24.2 · Apply after a successful check

Stop the two development servers with Ctrl+C. Run these commands from the project root.

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform" -ErrorAction Stop
node "E:\projects\Smart-Waste-Step24\apply-step24.mjs" --apply
if ($LASTEXITCODE -eq 0) { git --no-pager status --short --untracked-files=all }
```

The installer copies complete new and changed files. It leaves dependencies, ignored environment files and Git history alone. It does not stage, commit or push.

### 24.3 · Server checks

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\server" -ErrorAction Stop
npm run typecheck
if ($LASTEXITCODE -eq 0) { npm run build }
if ($LASTEXITCODE -eq 0) { npm test }
```

### 24.4 · Client checks

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\client" -ErrorAction Stop
npm run lint
if ($LASTEXITCODE -eq 0) { npm run build }
```

Confirm that the client build includes `/admin/requests`.

### 24.5 · Manual verification with test accounts

Use test data. Run `npm run dev` in the server and client folders in separate terminals. Use distinct browser profiles for each role.

1. Have two active Operators who have completed password setup. Keep an inactive test Operator available to check exclusion. At least one active service area and category are needed.
2. Create three new Customer pickups. The cancelled Step 23 pickup is closed. Open the Admin bell to verify the new pickup notifications. Earlier requests do not receive retroactive notifications.
3. In Admin → Requests, search by Customer name, then by request number. Combine Requested and Unpaid. Reset the filters and try the date sort. Open the first request. Check the saved contact, pickup, weight, price and timeline.
4. Choose an active Operator. Confirm the inactive account is absent. Open the confirmation, use Go back and verify the request is unchanged. Then confirm approval. The request should show Approved and Unpaid.
5. Refresh the Customer and assigned Operator dashboards. Open the bell in each session. Check their respective messages. Mark one as read and reload. The Customer should see the Operator's name and phone in the pickup details.
6. Reassign the first pickup to the second Operator. Refresh both dashboards. Only the second Operator should now have the request. The history should show Reassigned. A previous notification may remain in the first Operator's own inbox.
7. On the second pickup, try a blank rejection reason. Then enter a reason suitable for the Customer and confirm rejection. Check Rejected, the saved reason in Customer details, and the Customer notification.
8. Cancel the third pickup through Admin. Check that it remains in history as Cancelled. Rejected and cancelled pickups should have no decision controls.
9. Open the Admin URL as a Customer and as an Operator. Both should see access denied. Keep the first approved pickup for the next scheduling step.

## Business rules and choices

| Decision | Eligibility | Result |
|---|---|---|
| Approve and assign | REQUESTED with no Operator | APPROVED with one active Operator |
| Reassign | APPROVED or SCHEDULED with an Operator | A different active Operator takes over. The current status and any confirmed slot are preserved. |
| Reject | REQUESTED, APPROVED or SCHEDULED | REJECTED with a trimmed reason of 1 to 600 characters |
| Cancel | REQUESTED, APPROVED or SCHEDULED | CANCELLED with a timestamp |

Admin decisions require UNPAID and no collection start or collection timestamp. The server checks these conditions and a decision version on each write. Step 23 records begin at version zero. Competing changes cause a conflict. Refresh before trying again. Active Operator selection uses the account's active flag. A first-login password change still applies.

Rejection and cancellation end the live assignment. The previous Operator ID remains in the audit history. Current assignment totals therefore exclude those closed requests. The API has no pickup deletion operation. Payment and collection statuses remain separate.

Notifications are stored with the request change in one MongoDB transaction. New submissions notify active Admins. Approval and reassignment notify the Customer and new Operator. Reassignment also tells the previous Operator that access ended. Admin rejection or cancellation notifies the Customer and any displaced Operator. Customer cancellation alerts active Admins and any displaced Operator. The bell refreshes when opened. It uses ordinary authenticated HTTP requests. Future schedule, collection, payment and recycling events remain open.

## API and evidence

The Admin directory uses GET `/api/v1/admin/requests` with search, status, payment, sortOrder, page and limit. GET `/operators` and GET `/:id` under that base return active options and review details. PATCH `/:id/decision` accepts an action and version. Approval and reassignment require operatorId. Rejection requires reason. GET `/api/v1/notifications` and PATCH `/api/v1/notifications/:id/read` use the signed-in recipient. No client-supplied recipient is accepted.

The local server typecheck, server build, client lint and Next.js production build passed. The full server run had 139 tests, 137 passed, zero failed and two live Cloudinary tests skipped. All 35 pickup tests passed, including 16 Step 24 tests. Tests use Better Auth and an isolated MongoDB replica set. The complete 345-scenario acceptance review is separate.

| Requirement IDs | Verification |
|---|---|
| REQ-5.3.54–60 | Admin list, literal name and number search, both filters, date order, pagination, details and role restrictions. Tested through HTTP and the production client. |
| REQ-5.1.56, REQ-5.3.61–66, REQ-6.07–08 | Approved a new pickup. Verified the Customer saw Operator contact information, the Operator received the assignment and both users received notifications. Invalid accounts were refused. |
| REQ-5.3.67–71, REQ-6.09, REQ-6.48 | Verified rejection validation, saved reason, Customer display, notification and post-start blocking. |
| REQ-5.3.72, REQ-6.49 | Two logged-in Operators verified transfer of visibility. HTTP tests also covered scheduled reassignment, no-op or stale changes, cancellation by either role, and post-start guards. |
| REQ-5.3.73–74 | DELETE against the regular and Admin APIs returned 404. Seeded collected and paid records remained in MongoDB. Recheck when live payment records exist. |
| REQ-8.13–15, REQ-11.20 | Recipient isolation, read state after reload, duplicate submission suppression, conflicting decisions and rollback on notification failure. Verified the bell in three roles. |

Chromium checks used separate sessions, test accounts and a temporary API. The directory, review, approval dialog and inbox were checked at 360, 870 and 1430 pixels with no horizontal page overflow or uncaught browser errors. Scheduled or started work and payment states used seeded data. Real Operator scheduling, collection and payment entry are future steps.

The updated checklist contains 210 verified, 63 in progress and 235 pending checkpoints. Windows verification and a Step 24 commit are still pending. The next milestone is Operator request management and scheduling.
