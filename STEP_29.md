# Step 29 · Dashboard reports

27 December 2026 · Built for Step 28 at `58d8c134bdde12309b49a98575579c5a2aeeacdf`.

The existing Customer, Operator and Admin overview pages now include charts and totals. The server uses the signed-in account to determine which records to include. Reports use existing data. No migration, new secrets, payment, tunnel or external API setup is required.

## Install on Windows

Extract the archive outside the Git repository. Use the following PowerShell commands in order. Stop at any error. The first check is read-only.

```powershell
Expand-Archive -LiteralPath "D:\download\downloads are here\Smart-Waste-Step29.zip" -DestinationPath "E:\projects\Smart-Waste-Step29" -ErrorAction Stop
Set-Location -LiteralPath "E:\projects\smart-waste-platform" -ErrorAction Stop
node "E:\projects\Smart-Waste-Step29\apply-step29.mjs" --check
```

After the check passes, stop the two development servers with Ctrl+C. The installer verifies the baseline again, then copies the files. It does not stage, commit or push.

```powershell
node "E:\projects\Smart-Waste-Step29\apply-step29.mjs" --apply
if ($LASTEXITCODE -eq 0) { git --no-pager status --short --untracked-files=all }
```

After successful application, check the server with its existing dependencies.

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\server" -ErrorAction Stop
npm run typecheck
if ($LASTEXITCODE -eq 0) { npm run build }
if ($LASTEXITCODE -eq 0) { npm test }
```

The client now uses Recharts 3.11.3 and react-is 19.3.1. Install the locked dependencies before running the client. The clean install replaces the generated client node_modules directory.

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\client" -ErrorAction Stop
npm ci
if ($LASTEXITCODE -eq 0) { npm run lint }
if ($LASTEXITCODE -eq 0) { npm run build }
```

## Check the reports locally

Start the server and client with `npm run dev` in separate terminals from their respective directories. Use separate browser profiles or sign out between roles.

1. As the Customer, open `/dashboard`. Compare the cards, status chart and recent requests with your history. The 5 kg pickup with a verified ৳500 sandbox receipt should contribute once. Failed checkout attempts should add nothing.
2. As the assigned Operator, open `/operator/dashboard`. Check the collected weight and material distribution. Expand the monthly figures. The pickup should contribute once to the collection month. An approved pickup waiting for scheduling counts as a new assignment.
3. As Admin, open `/admin/dashboard`. Select 2026. Compare submissions with the creation date, collections with the collection date, and revenue with the verification date in Dhaka. A 5 kg pickup sorted into 4 kg recyclable and 1 kg non-recyclable contributes those amounts to the respective totals. Compare against the actual split saved for your pickup.
4. Check service areas and centers. A center receives one pickup count even when it handles two materials from that pickup. A pickup split between centers can appear in each. Items without a center have their own row.
5. The year control changes monthly graphs and the 12-row table. Cards and distributions retain all-time totals. Empty accounts show zeros and an empty state. The current year is shown only if it is the latest year with data or is explicitly selected.

## Package verification

The package was tested separately from the owner's Windows repository. Local installation, owner review and the Step 29 commit are pending.

| Checkpoints | Evidence |
|---|---|
| REQ-5.1.06, REQ-5.1.09–10 | Customer browser checks covered 5 kg, ৳500 and one completed request, plus a separate empty account. Two-owner fixtures verified isolation. |
| REQ-5.2.07–10 | Operator charts showed monthly count and weight, category weight and status. Database tests covered another Operator and reassignment. |
| REQ-5.3.02, REQ-5.3.08–15 | Admin checks covered account totals, actual weight, recyclable weight, revenue and all five charts. The browser switched between 2025 and 2026. |
| REQ-9.09–16 | MongoDB fixtures covered two years, the Dhaka month boundary, areas, multiple centers, unassigned materials, nine statuses and mismatched receipts. The worked example in DATABASE_DESIGN.md counted one 8 kg pickup, 7 kg recyclable, 1 kg other and ৳76 after a retry. |
| REQ-8.02, REQ-10.18, REQ-11.15–16 | Chromium checks with delayed dashboard responses confirmed loading messages, cards, Recharts graphs and exact monthly values. Checked layouts at 360, 820 and 1440 pixels, including the narrow center list. |

Server typecheck, build and tests ran against a temporary MongoDB replica set. The full suite had 206 tests, 204 passed, two optional live Cloudinary checks skipped and zero failures. The client passed a clean dependency install, lint and production build with 28 generated pages. The clean install reported peer dependency warnings. Earlier live payment and upload checks remain separate.
