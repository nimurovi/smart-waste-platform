# Step 32 · Public website footer

27 December 2026 · Based on `1907681746b98f108879a1736298ed1ec61db76d`

The shared public page layout places the same footer on Home, About Us, Services, Categories, Privacy Policy and Terms and Conditions. The existing sign-in and dashboard layouts stay separate. No backend, database, dependency or environment-file changes are required.

## Review results

ESLint, TypeScript and the Next.js production build passed on the review copy. All 33 pages were generated. Chromium ran against that build using simulated Express catalog and account responses. The checks below cover the public footer. On Windows, ESLint and TypeScript passed. Next.js 16.5.3 generated 33 of 33 pages including both policy routes. In Steps 32.4 and 32.5 the owner confirmed the footer layout, logo, navigation, category links, contact actions, social profiles, both policy links, Back to top and the mobile layout. These browser results are owner-reported.

| Check | Evidence |
|---|---|
| REQ-2.20 | The existing leaf logo and SmartWaste wordmark link to Home. |
| REQ-2.21 | The description covers booking, tracking and recycling results. |
| REQ-2.22 | Home, About Us, Services and Categories opened from Quick links. |
| REQ-2.23 | Four active items appeared with a link to all categories. Selecting Paper moved its card to the top and expanded its examples. An inactive item was absent. |
| REQ-2.24 | The contact section is visible on all six public pages. |
| REQ-2.25 | The visible email and mail link use the address supplied by the owner. |
| REQ-2.26 | The displayed local number links to its international Bangladesh dialing format. |
| REQ-2.27 | The Facebook and LinkedIn links match the supplied HTTPS profiles and open in a new tab. Invalid profile hosts and protocols were excluded. |
| REQ-2.28 | Privacy Policy opens `/privacy-policy` without a login. |
| REQ-2.29 | Terms and Conditions opens `/terms-and-conditions` without a login. |
| REQ-2.30 | The footer shows the current year in Dhaka and the SmartWaste copyright notice. |

The six pages had no horizontal overflow at widths of 320, 360, 540, 541, 768, 960, 961, 1024, 1280 and 1440 CSS pixels. Back to top worked. Simulated Customer, Operator and Admin sessions kept the intended dashboard and pickup destinations.

The footer and catalog cards share one public catalog request per render. Tests covered a long label, an obsolete category link, an empty list and an unavailable API. The link to the full catalog remains available. A separate run with the public contact fields cleared showed the fallback without broken contact links.

## Public information

The four owner-approved defaults are in `client/src/lib/public-contact.ts`. These values are visible to visitors and will also be visible in the source repository after a push. No private credentials belong here. To override the defaults, set `SW_CONTACT_EMAIL`, `SW_CONTACT_PHONE`, `SW_FACEBOOK_URL` or `SW_LINKEDIN_URL` in `client/.env.local` and restart the client. An empty override hides that field. Optional additional profiles use `SW_INSTAGRAM_URL`, `SW_YOUTUBE_URL` and `SW_X_URL`.

The link checks did not contact social networks, send email or place calls. The privacy and terms pages describe the current test platform, including sandbox checkout. Review their wording and the contact details before public launch.

## Windows checks

1. Run the package's `--check` command from the repository root. It should leave the working tree clean. Keep the extracted package outside the project.
2. After the read-only check passes, stop the client development server before applying the package. Review Git status after applying. No commit or push happens automatically.
3. Run the following in PowerShell after applying the package.

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\client" -ErrorAction Stop
npm run lint
if ($LASTEXITCODE -eq 0) {
    npm run build
}
```

4. Start the existing Express and Next.js development servers from their respective directories. Open [Home](http://localhost:3000/) as a guest. Confirm the logo, description, quick links and copyright. Compare the contact links with the approved details.
5. Open a category from the footer. Confirm it appears first with its examples expanded. Use All categories to return to the full list. When the catalog is empty, check the empty state instead.
6. Follow both policy links. Check Back to top, keyboard focus and the narrow phone layout. Sign in with existing accounts to check that dashboard links still match each role.
7. Record local results and the verified commit in the progress log once available. Keep environment files out of Git.
