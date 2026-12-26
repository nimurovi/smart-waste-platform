# Step 22 · Waste categories, service areas and recycling centers

26 December 2026 · Based on the Step 21 source for commit `49f19cebc660c3d684a9a77cf5060eca22857ac5`.

## What changed

| Page | Who can use it | Actions |
|---|---|---|
| `/admin/categories` | Admin | Manage names, descriptions, accepted examples, category images, prices per kg and availability. |
| `/admin/areas` | Admin | Manage service areas, their city or district, descriptions and availability. |
| `/admin/centers` | Admin | Manage recycling centers, optional locations, optional descriptions and availability. |
| `/waste-categories` | Everyone | Browse active categories, prices and examples from the same database. Follow the link on the home page. |

Each directory has search, sorting, status filters, counts and pagination. Open a row to see details and actions. The server checks the role on every management endpoint. A revision number protects against overwriting edits from another tab. Refresh after a conflict.

## Installation on Windows

Use VS Code PowerShell. Keep the package outside your project. Leave your existing dependencies and environment files in place. No new dependencies or credentials are needed. Stop at any error and keep private configuration out of terminal messages.

### 1. Extract into a new folder

```powershell
Expand-Archive -LiteralPath "D:\download\downloads are here\Smart-Waste-Step22.zip" -DestinationPath "E:\projects\Smart-Waste-Step22" -ErrorAction Stop
```

### 2. Check your current project

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform"
node "E:\projects\Smart-Waste-Step22\apply-step22.mjs" --check
```

The helper checks the Git root, commit, clean working tree and file hashes. This check does not write any project files.

### 3. Apply after a successful check

Stop both development servers with Ctrl+C in their respective terminals. Run the following in a PowerShell terminal at the project root.

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform"
node "E:\projects\Smart-Waste-Step22\apply-step22.mjs" --apply
if ($LASTEXITCODE -eq 0) {
    git --no-pager status --short --untracked-files=all
}
```

The helper copies complete changed files only. It leaves Git history and ignored environment files alone. It does not stage, commit or push.

### 4. Check the server

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\server"
npm run typecheck
if ($LASTEXITCODE -eq 0) { npm run build }
if ($LASTEXITCODE -eq 0) { npm test }
```

### 5. Check the client

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\client"
npm run lint
if ($LASTEXITCODE -eq 0) { npm run build }
```

### 6. Test locally

Start the server and client with `npm run dev` from their respective folders in separate terminals. Use test data and an image you own. A real image upload uses the configured Cloudinary account.

1. Log in as Admin. Create a category with a description, two examples, a photo and a price such as 12.05. Open the public view in a private browser window. Check the name, photo, price and expanded examples.
2. Change the price and replace the photo. Refresh the public view. Check that the new photo appears. Deactivate the category and refresh again. It should disappear. Reactivate it and confirm it returns.
3. Create an area and a center. Check search, editing, inactive filtering and reactivation. Try cancelling a deletion. Only delete unused test data.
4. In a Customer session, try the three Admin URLs. Each should show access denied. Sign out and try again. The login page should open.
5. Check phone and desktop widths. Record remaining problems before committing.

## Evidence for the checklist

Server typecheck and build passed. The full Node test run reported 104 tests, 102 passed, none failed and two skipped. All 16 new tests in `server/tests/catalog.test.ts` passed. They used HTTP requests, Better Auth and a temporary MongoDB replica set. The Cloudinary uploader and destroy functions were simulated. The two skipped live tests cover the category and collection proof images.

Client lint and the Next.js production build passed. Local Chromium checks ran against the production build with a temporary API and test accounts. Directory layouts were checked at 360, 870 and 1430 pixels. The public page was checked at 360 and 1430 pixels. No horizontal page overflow or uncaught browser exceptions were observed in those checks.

| Requirement IDs | Evidence |
|---|---|
| REQ-4.37 through REQ-4.45, REQ-4.47 and REQ-4.48 | Opened the public link from home, checked the empty state and verified a newly created category, image, edited price, description and expanded examples. Deactivation hid it. The feed omits inactive entries. |
| REQ-5.3.16 through REQ-5.3.24, REQ-5.3.26 and REQ-5.3.27 | Created, opened, edited, filtered, deactivated, reactivated and deleted a test category. The API also checked required fields, unique names and conflicting edits. |
| REQ-5.3.25 | Replaced the image through the browser. The API test verified a changed image URL and removal of the unused previous image with a simulated provider. Live hosting remains open under REQ-8.16 and REQ-10.17. |
| REQ-5.3.28 and REQ-5.3.30 | Database fixtures confirmed that a referenced category survives deletion as inactive and that stored pickup details and the old image survive a category edit. |
| REQ-5.3.44 through REQ-5.3.52 | Tested area form fields, validation, creation, search, editing, status changes, removal and retention of referenced areas. |
| REQ-8.17, REQ-8.27 and REQ-8.28 | Rejected missing, oversized and mismatched images, blank fields, duplicate examples, negative prices, excess decimals and invalid statuses. Checked exact minor units and zero price. |
| REQ-10.14 | Saved and read application records with the three Mongoose models. |

The center directory passed the same browser lifecycle checks. API tests also covered active-only center options, role checks, referenced center retention and conflicting edits. The Operator processing form is pending.

## API and implementation choices

- The Admin routes start at `/api/v1/admin/{categories,areas,centers}`. GET lists entries and POST creates one. GET, PATCH and DELETE use `/:id`. PATCH `/:id/status` changes availability. Updates and deletions require the current revision.
- Category forms send multipart data with a required image on creation and an optional replacement on edit. JPEG, PNG and WebP are supported up to 5 MiB. Enter 1 to 20 distinct accepted examples with up to 80 characters each, separated by commas or line breaks.
- The pricing examples use taka, so the UI uses BDT. Enter a non-negative decimal price with up to eight whole digits and two decimal places. The server stores integer poisha. The policy for settling a zero-fee pickup is still open.
- Area and center names are unique within a city or district. Category names are unique across the catalog. Names are normalized before duplicate checks.
- GET `/api/v1/catalog/categories` and `/api/v1/catalog/areas` list active options publicly. GET `/api/v1/catalog/centers` requires an Operator or Admin. Admins maintain centers locally. No external center integration is required.
- Deletion uses a MongoDB transaction. Existing request references cause deactivation. An earlier image is retained if a pickup might need it. A cleanup failure is logged for review.

## Work still open

REQ-4.46, REQ-5.3.29 and REQ-5.3.53 need the Customer pickup form and submission API. REQ-5.2.50 needs Operator processing. Future writes must recheck active records and prices on the server, coordinate concurrent changes in the same transaction and save snapshots with the request. Test those workflows again when they exist. Windows verification of this package and live Cloudinary checks are pending.
