# Step 25 · Operator assignments and pickup scheduling

26 December 2026 · Based on the Step 24 package, which the project owner pushed to main at `dfd52394c258e19a72865dbf1e1fe5ce1e5f94f2`. No new dependencies or environment variables are needed. Keep using the existing MongoDB replica set or compatible Atlas cluster for transactions.

## Windows installation

### 25.1 · Check

Use VS Code PowerShell. Keep the extracted folder outside the repository. Change the download path if needed. Use a fresh destination. Stop at the first error.

```powershell
Expand-Archive -LiteralPath "D:\download\downloads are here\Smart-Waste-Step25.zip" -DestinationPath "E:\projects\Smart-Waste-Step25" -ErrorAction Stop
Set-Location -LiteralPath "E:\projects\smart-waste-platform" -ErrorAction Stop
node "E:\projects\Smart-Waste-Step25\apply-step25.mjs" --check
```

This check is read-only. It checks the Git root and clean working tree, compares the 18 tracked Step 24 files with the previous release, and verifies the source and destination for each planned change. LF and CRLF are accepted. The installer checks file contents instead of requiring a particular Git history. If it reports STOP, preserve your changes and inspect the named file. Keep the ZIP separate from your project.

### 25.2 · Apply after a successful check

Stop the two development servers with Ctrl+C. Run these commands from the project root.

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform" -ErrorAction Stop
node "E:\projects\Smart-Waste-Step25\apply-step25.mjs" --apply
if ($LASTEXITCODE -eq 0) { git --no-pager status --short --untracked-files=all }
```

The installer copies complete new and changed files. It leaves dependencies, ignored environment files and Git history alone. It does not stage, commit or push.

### 25.3 · Server checks

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\server" -ErrorAction Stop
npm run typecheck
if ($LASTEXITCODE -eq 0) { npm run build }
if ($LASTEXITCODE -eq 0) { npm test }
```

### 25.4 · Client checks

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\client" -ErrorAction Stop
npm run lint
if ($LASTEXITCODE -eq 0) { npm run build }
```

The build should include both `/operator/requests` and `/operator/requests/[id]`.

### 25.5 · Browser checks on Windows

Run `npm run dev` in the server and client folders in separate terminals. Use separate browser profiles for a Customer, an Admin and two active Operators who have completed password setup. Use test accounts and data.

1. Check that an active service area and a priced category are available. As the Customer, submit a pickup with instructions and a future preferred time. Save its number. You can also use an approved, unscheduled test pickup from Step 24.
2. As Admin, approve and assign the new request to the first Operator. Record the estimated fee.
3. As that Operator, open Assigned requests. Search for the number, filter by Approved and open it. Check the contact, pickup address, materials, weights, instructions and preferred time. Copy the detail URL.
4. Open that URL as the second Operator. Expect a missing page without the Customer's details. The Customer and Admin should be denied access to the Operator directory.
5. As the first Operator, choose a future date and slot different from the Customer's preference. Review the schedule, go back once, then review and confirm. Verify that the status changes to Scheduled, the preference is preserved and the form disappears. Check the Scheduled count and the timeline.
6. Refresh the Customer dashboard. Open the notification bell, then View pickup. The booked date and slot should match the confirmation. Verify that the original preferred time and estimated fee are unchanged, payment remains Unpaid and the final fee is pending.
7. Refresh Admin requests and reassign the scheduled pickup to the second Operator. Reload the copied URL in both Operator sessions. Only the second Operator should see the pickup, with its confirmed time intact. Keep this scheduled test pickup for the next collection step.

## Scheduling rules

- New assignments count requests assigned to the signed-in Operator with status `APPROVED` awaiting scheduling. Collected counts the current `COLLECTED` state. Each dashboard count and directory search uses that Operator's assignments.
- The list supports request number, name, area, address and category search, status filtering, request date sorting and eight results per page. Phone numbers are available on authorized details.
- A future preferred slot is preselected. If the preference has expired, the Operator must choose a new time. All slots use Asia/Dhaka. Morning runs from 8 am to noon, afternoon from noon to 4 pm and evening from 4 pm to 7 pm. Slots close at their start time.
- The assigned Operator can confirm once while the pickup is approved, unpaid and collection has not started. The server preserves the original preference. A later reassignment retains the confirmed time. This release has no rescheduling control.
- The server records the confirmed date and slot, actor, time, history and new decision version. It saves a Customer notification in the same transaction. An outdated form, second submission or unauthorized caller cannot replace the booking.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/operator/requests` | List the current Operator's assignments |
| GET | `/api/v1/operator/requests/:id` | Read an assigned pickup and any available scheduling options |
| PATCH | `/api/v1/operator/requests/:id/schedule` | Confirm using the current integer `version`, `confirmedDate` in YYYY-MM-DD format and `confirmedSlot` of `morning`, `afternoon` or `evening` |

## Local verification

| Checklist | Evidence |
|---|---|
| REQ-5.2.03 and REQ-5.2.05 | Dashboard counts checked before and after scheduling. The Collected count used a seeded record. |
| REQ-5.2.11 through REQ-5.2.20 | API and Chromium checks covered the assigned directory, search, status, sorting, pagination, empty results, detail links and loss of access after reassignment. |
| REQ-5.2.21 through REQ-5.2.26 | Checked saved Customer details, address, materials, quantities, instructions and preferences on an assigned pickup. |
| REQ-5.2.27 through REQ-5.2.30 and REQ-6.10 through REQ-6.11 | Confirmed a different slot, preserved the preference and checked the transition to Scheduled. Tests also cover time boundaries, invalid input, simultaneous submissions, cancellation, stale versions and notification failure rollback. |
| REQ-5.1.55 and REQ-6.12 | Opened the Customer notification and checked both dates and slots, payment state and timeline. |

Server typecheck and build passed. The server suite ran 152 tests with 150 passed, zero failed and two skipped. The skipped tests require live Cloudinary category and collection proof uploads and deletions. Client lint and production build passed. A Chromium walkthrough used a temporary MongoDB replica set and separate role sessions. It checked horizontal overflow at 360, 870 and 1430 pixels on the Operator overview, list, detail, confirmation and scheduled views.

The [checklist](./REQUIREMENTS.md) retains 508 requirement IDs and 345 scenario IDs. This step adds 26 verified checkpoints for a total of 236. Of the 272 remaining, 62 are marked in progress. These counts measure checkpoint coverage. Windows verification, commit and push for this step are pending.

Collection start, actual weights, proof, notes, final fees, payment and reporting charts remain future work.
