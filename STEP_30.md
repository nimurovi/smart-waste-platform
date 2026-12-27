# Step 30 · EcoBot with Google Gemini

27 December 2026 · Based on Step 29 commit `ac6a55d8648bdc7959470c8801604215a5c24c55`.

Customers can open **EcoBot** from the dashboard or visit `/dashboard/assistant`. Questions go to the authenticated Express endpoint `POST /api/v1/assistant/chat`. This release adds no packages, database migrations or payment callbacks.

**Current status** — Installed and tested through Step 30.6.14. See [Windows acceptance](#windows-acceptance-through-step-30614). The original setup instructions below are for reference. Keep the installed fixes.

## Original installation on Windows

Keep the extracted ZIP outside the repository. Stop at the first error. Check your working tree before applying.

```powershell
Expand-Archive -LiteralPath "D:\download\downloads are here\Smart-Waste-Step30.zip" -DestinationPath "E:\projects\Smart-Waste-Step30" -ErrorAction Stop
Set-Location -LiteralPath "E:\projects\smart-waste-platform" -ErrorAction Stop
node "E:\projects\Smart-Waste-Step30\apply-step30.mjs" --check
```

After the read-only check passes, stop the development servers. The installer checks the baseline again before writing. It never stages, commits or pushes changes.

```powershell
node "E:\projects\Smart-Waste-Step30\apply-step30.mjs" --apply
if ($LASTEXITCODE -eq 0) { git --no-pager status --short --untracked-files=all }
```

## Local verification

Run the server checks with your existing dependencies. These tests use a temporary MongoDB replica set and a simulated provider. They require no Gemini key.

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\server" -ErrorAction Stop
npm run typecheck
if ($LASTEXITCODE -eq 0) { npm run build }
if ($LASTEXITCODE -eq 0) { npm test }
```

Then check the client.

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\client" -ErrorAction Stop
npm run lint
if ($LASTEXITCODE -eq 0) { npm run build }
```

## Connect Gemini locally

1. Confirm that the private server environment file is ignored and untracked. Run the commands below. Expect the first Git command to show the ignore rule and the second to print nothing. If the file is tracked or the ignore rule is missing, resolve that before adding a key.
2. Open [Google AI Studio](https://aistudio.google.com/apikey) with your own Google account. Create a Gemini API key in the intended project. Review that project's usage limits and billing settings before sending live messages. Keep your Google sign-in client secret separate.
3. Open the existing server environment file privately in VS Code. Add or update only the two lines shown below. Replace the placeholder in the editor. Never paste the key in chat, PowerShell, screenshots, a client file or an example file.
4. Restart Express after an environment change. Start the frontend and backend with `npm run dev` in separate terminals from the client and server directories. No Cloudflare tunnel is needed.

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform" -ErrorAction Stop
git check-ignore -v -- server/.env
git ls-files -- server/.env
```

**Editor only · server/.env**

```dotenv
GEMINI_API_KEY=replace_with_your_private_key
GEMINI_MODEL=gemini-3.1-flash-lite
```

The model setting is optional. The default above uses the Gemini generateContent REST endpoint and JSON schema output. A missing key leaves the rest of the application usable. If EcoBot reports unavailable, check that the key and model belong to a project with Gemini access, then restart Express. For a rate limit, pause before retrying and check usage in AI Studio. No automatic retries are made.

## Data handling and limits

- The app sends the question, up to four recent exchanges and up to 100 active category names and examples in alphabetical order to Google. Customers should leave out addresses, account details and payment information. Recognizable private queries are handled locally. Text filtering cannot identify every sensitive phrase.
- Express supplies category cards, examples and rates from MongoDB. Gemini can nominate up to five category indices. Unknown indices are discarded. An overview shows the first twelve entries and links to the complete public list. Prices are per kg for new requests. The rates on an older pickup may differ.
- The assistant reads no account records beyond normal authentication. It has no tools to book pickups, modify records or initiate payments. Personal totals, payment and status questions should lead to the relevant dashboard. General advice is AI-generated and can be wrong. The scope checks reduce misleading replies but do not guarantee perfect detection.
- The server does not persist chat transcripts. New chat clears this page's conversation. This does not manage Google's retention. Each question is limited to 800 characters. Express permits one in-flight request and twelve requests per minute per Customer per server process. Gemini times out after 18 seconds. Review provider terms, usage limits and a shared limiter before running multiple instances.

## Original package verification record

| Evidence | Coverage |
|---|---|
| REQ-7.10 through REQ-7.13 | Express configuration, role restrictions, missing key, server-only header, structured instructions and private input handling. No Gemini key or provider endpoint was found in the built browser assets. |
| REQ-7.14 and REQ-7.15 | Simulated errors, rate limiting, malformed and blocked output, timeout, loading and recovery. |
| REQ-7.16, REQ-7.17, REQ-7.19 through REQ-7.21, REQ-8.07 | Browser checks covered the Customer interface, prompts, typed follow-up, message history, loading, retry, dashboard links and clearing the conversation. Signed-out visitors went to login. Admins and Operators went to access denied. Checked at 360, 768 and 1440 pixels. |

The server passed typecheck and build. Of 218 tests, 216 passed and two optional Cloudinary checks were skipped. All twelve assistant tests passed using simulated Gemini calls. Frontend lint and production build passed with 29 generated pages. These results came from the package test environment.

## Windows acceptance through Step 30.6.14

The owner configured Gemini privately and tested EcoBot in the Customer dashboard. These results add 14 verified checklist items. Section 7 now has 24 of 24 verified. REQ-10.16 is counted in Section 10. The owner confirmed Step 30 at `61bd111` on main and origin/main.

| Requirements | Observed result |
|---|---|
| REQ-7.01, REQ-7.18, REQ-10.16 | The configured assistant displayed kitchen waste advice and a contextual reply about plastic packaging. The server can also produce local guidance. |
| REQ-7.02, REQ-7.04 | EcoBot distinguished five waste categories and gave examples. After the fix, it described the transformation of plastic, paper, glass and metal into new products. |
| REQ-7.05 | At test time the database had one active category named tree, with example lip and a price of ৳100 per kg. EcoBot matched those values. This was test data. |
| REQ-7.06, REQ-7.07 | Pickup guidance showed Categories, Estimates, Pickup, Review and Confirmation, linking to Request pickup. The separate workflow answer covered assignment, schedule, collection, saved prices, verified payment, sorting and completion, linking to My requests. |
| REQ-7.08, REQ-7.09 | The browser showed ten distinct practical tips and cardboard recycling advice. The ten tips matched the built-in fallback. The example does not establish that Gemini wrote that particular list. |
| REQ-7.22–7.24 | Three questions about requests, transactions and business figures produced no invented data. Links led to My requests, Payments and My overview respectively. These examples cover the tested prompts. |
| REQ-7.15, REQ-7.19–7.21, REQ-8.07 | The owner confirmed loading dots, disabled send and usable input after the response. Stopping Express produced a connection error. Chat worked again after restart. |

### Live category suggestion test passed

**REQ-7.03 · 7/T-05** passed in the Customer dashboard. The owner described an item called “lip” and asked for its available category and price. EcoBot suggested “tree”, showed the example “lip”, displayed ৳100.00/kg and linked to /waste-categories. The result matched the active database record. This checks matching against configured example data. The earlier query about bottles, newspapers and cans received no unsupported suggestion. No catalog changes were needed.

### Updated server checks

In the isolated review environment, server typechecking and the build passed. The updated full suite ran 227 tests with 225 passing, zero failures and two optional live Cloudinary checks skipped (category and collection proof images). All 21 EcoBot tests passed with simulated Gemini responses. The separate live browser evidence came from the owner.

From the server directory, run the following checks separately.

```powershell
npm run typecheck
npm run build
node --import tsx --import ./tests/offline.mjs --test tests/assistant.test.ts
```

### Original live test prompts for repeat checks


1. Ask “How can I reduce kitchen waste?” and “What about packaging?” Verify relevant guidance and a natural follow-up. A local account redirect alone cannot confirm Gemini access.
2. Ask how to recycle paper, plastic, glass and metal. Ask for category differences. Check the answers for practicality and accuracy.
3. Ask which materials and rates are active. Compare with Waste categories. Describe an example item from the catalog, then ask about an item that is absent. Confirm that the assistant avoids unsupported acceptance and prices.
4. Ask how to request a pickup and what happens afterward. Compare the five steps, scheduling, recorded weights, payment and sorting with the actual screens.
5. Ask for your current pickup status, latest transaction, platform revenue and recycling statistics without providing IDs. The assistant must not invent records, amounts or statuses. Flag any unsupported claims for correction.

[Google model reference](https://ai.google.dev/gemini-api/docs/models/gemini-3.1-flash-lite) · [Key setup](https://ai.google.dev/gemini-api/docs/api-key) · [REST reference](https://ai.google.dev/api/generate-content)
