# Database design · Smart Waste Collection & Recycling Platform

**Step 16 • Design proposal • 25 December 2026**  
[Requirements](./REQUIREMENTS.md) · [Project progress](./PROJECT_PROGRESS.md)

This document describes the first database design for the modular Express server. It creates no collections or indexes. The project owner confirmed a working MongoDB Atlas connection. Schema implementation, data validation and database tests are still ahead.

## 1. Start with one pickup

A Customer requests plastic and paper collection at the same address. Create **one request with two items**. Each item remembers the category and price at submission. A later price change affects future requests only.

| Material | Estimated kg | Actual kg | Saved price per kg | Estimate | Final | Recyclable kg | Other kg |
|---|---:|---:|---:|---:|---:|---:|---:|
| Plastic | 5 | 6 | ৳10 | ৳50 | ৳60 | 5 | 1 |
| Paper | 3 | 2 | ৳8 | ৳24 | ৳16 | 2 | 0 |
| **Total** | **8** | **8** | | **৳74** | **৳76** | **7** | **1** |

The weight total stays at 8 kg, but the mix changes. The Customer owes ৳76. If the first payment fails and the second succeeds, the database has one request, two items, two attempts and one successful payment. Reports count one pickup, 8 kg collected and ৳76 revenue. These numbers are examples only.

## 2. Entity relationship diagrams

Read each line from left to right. A double bar means exactly one. A circle means optional. The fork means many. CUSTOMER and OPERATOR are roles on the same USER record. REQUEST_ITEM lives inside a collection request.

### Ownership, assignment and payment

```mermaid
erDiagram
    USER ||--o{ COLLECTION_REQUEST : submits
    USER o|--o{ COLLECTION_REQUEST : handles
    SERVICE_AREA ||--o{ COLLECTION_REQUEST : covers
    COLLECTION_REQUEST ||--o{ PAYMENT_ATTEMPT : receives
    USER ||--o{ NOTIFICATION : receives
    COLLECTION_REQUEST o|--o{ NOTIFICATION : concerns
```

Only a Customer submits requests. At most one current Operator handles a request. Admin actions are recorded in its history. Reassignment changes the current Operator without erasing previous events.

### Category prices and recycling

```mermaid
erDiagram
    COLLECTION_REQUEST ||--|{ REQUEST_ITEM : contains
    WASTE_CATEGORY ||--o{ REQUEST_ITEM : identifies
    REQUEST_ITEM ||--o| PROCESSING_RESULT : records
    RECYCLING_CENTER o|--o{ PROCESSING_RESULT : receives
```

Each selected category appears once per request. Its optional processing result is embedded in the item. The center reference is optional even after processing. A center is data, never a fourth login role.

## 3. Who owns each record?

### Better Auth

Better Auth and its MongoDB adapter own authentication data. Use the configured adapter's actual names and ID conventions. Keep one identity per person. Use the public Better Auth user ID consistently as a string for application references. Confirm the mapping to MongoDB IDs during integration.

| Logical record | Responsibility |
|---|---|
| `user` | Identity, name, unique email, image and application fields for phone, role and active status |
| `account` | Email/password credentials and Google provider connections |
| `session` | Authenticated sessions |
| `verification` | Verification records maintained by the auth service |
| `jwks` | Signing key records if using the Better Auth JWT plugin's default storage |

Public registration, including a new Google sign-in, creates a Customer. Require a phone for the registration form. Decide how to collect missing Google profile fields before the first pickup. Bootstrap Admin securely. Only Admin creates Operators. Use the authentication service for temporary passwords. Do not store a second copy of credentials in the application database.

### Six proposed Mongoose collections

| Collection | Main fields | Key rule |
|---|---|---|
| `wasteCategories` | name, description, image, acceptedExamples[], pricePerKgMinor, active | One data source for public cards, services and pickup choices. Require image. |
| `serviceAreas` | name, cityOrDistrict, description, active | Validate active status again on submission. |
| `recyclingCenters` | name, active | Use an active center if selected. No external integration is required. |
| `collectionRequests` | requestNumber, customerId, operatorId, pickup, items[], totals, statuses, history[] | One pickup per document. See section 4. |
| `payments` | requestId, customerId, attemptId, amountMinor, currency, gateway, sessionKey, hostedUrl, transactionId, validationId, method, status, reason, paidAt, closedAt | One attempt per document. At most one verified success per pickup. |
| `notifications` | userId, requestId, eventKey, title, message, readAt | Fetch by recipient. Use a stable event key to suppress duplicate delivery. |

Use MongoDB ObjectIds for application document references. Add createdAt and updatedAt to each application collection. Save Cloudinary image references such as secure URL and public ID. Category images are required. Profile, waste and collection proof images are optional.

**Why embed processing?** A request already has one item per category and only one processing result per item. Storing them together lets the server validate both weights and completion in the same document. A separate recycling records collection was an earlier suggestion. Revisit it if repeated batches become necessary. The assignment does not require them.

## 4. Anatomy of a collection request

| Group | Proposed fields and invariants |
|---|---|
| Identity | Unique requestNumber, customerId from the authenticated session, customerSnapshot containing name, phone and email at submission |
| Pickup | areaId, areaName, cityOrDistrict, address, preferredDate, preferredSlot, optional instructions. Store confirmed date and time slot separately. |
| Assignment | operatorId initially empty, approvedBy, approvedAt, assignedAt, scheduledAt. Save previous assignments in history. |
| Items | categoryId, saved category name, description, image reference, examples, savedUnitPriceMinor, estimatedGrams, optional customer note and image, actualGrams and finalLineMinor initially unset |
| Collection | collectionStartedAt, collectionStartedBy, collectedAt, collectedBy, optional collectionProof (authenticated publicId and format) and collectionNotes. Each change increments decisionVersion. |
| Amounts | Currency, estimatedFeeMinor, finalFeeMinor initially unset, feeConfirmedAt and feeConfirmedBy on confirmation. paymentAttemptId identifies the current or latest attempt. paidAt records a verified settlement. |
| Separate states | requestStatus, paymentStatus and a processingStatus on each item |
| Processing | Each item may contain recyclableGrams, nonRecyclableGrams, centerId, processing notes, processedBy and processedAt. |
| Audit trail | History entries store event, actorId, time, old and new status where applicable. Preserve rejection reason, cancellation and completion details. |

**Units.** Display kg, accept up to three decimal places and store integer grams. Store BDT in poisha. Calculate each line in integer arithmetic, round to the nearest poisha with ties rounded up, then sum the lines. Use the same rounding policy at review, submission and settlement.

- Estimate per line = round(estimatedGrams × savedUnitPriceMinor / 1000).
- Final per line = round(actualGrams × savedUnitPriceMinor / 1000).
- After verified payment, require recyclableGrams + nonRecyclableGrams = actualGrams for every item. Both quantities must be non-negative.
- Reject missing, non-numeric, negative or duplicate category quantities. Preserve the distinction between a missing measurement and a measured zero. A zero measurement is valid for a missing material when the total charge remains payable.
- Step 35.4 requires a positive integer price per kg in poisha for new category writes. Historical zero rates stay stored. Public pickup choices and EcoBot omit those categories until an Admin sets a positive rate.
- Enforce 1,000 to 50,000,000 poisha inclusive on the sum of rounded lines. Validate estimates at review and submission. Validate measured weights at start and record using the saved prices. Only the record action persists measurements. Reject an unsupported saved total at fee confirmation.
- The Admin directory derives the fee review flag for unpaid or unresolved COLLECTED and AWAITING_PAYMENT records with unsupported totals. No status, collection, index, migration or synthetic receipt is added.

At submission, load current category prices on the server. If an estimate has changed since review, show the new amount before accepting the request. Never accept a Customer-supplied price or Operator-entered final amount.

## 5. State changes and ownership

| Event | Who can perform it | Request after event | Payment after event |
|---|---|---|---|
| Submit | Customer | REQUESTED | UNPAID |
| Approve and assign an active Operator | Admin | APPROVED | UNPAID |
| Confirm date and slot | Assigned Operator | SCHEDULED | UNPAID |
| Start collection | Assigned Operator | SCHEDULED | UNPAID |
| Save actual quantities | Assigned Operator | COLLECTED | UNPAID |
| Confirm the backend-calculated fee | Assigned Operator and backend | AWAITING_PAYMENT | UNPAID |
| Open checkout | Owning Customer | AWAITING_PAYMENT | PENDING |
| Confirm failure | Backend | AWAITING_PAYMENT | FAILED |
| Confirm success with the gateway | Backend | PAID | PAID |
| Record recycling | Assigned Operator | PAID | PAID |
| Confirm every item processed | Assigned Operator | COMPLETED | PAID |

- Allow rejection with a reason by Admin, or cancellation by Admin or the owning Customer, only before collection begins. Use REJECTED or CANCELLED respectively. Limit Customer cancellations to REQUESTED, APPROVED or SCHEDULED.
- The assigned Operator records collectionStartedAt before work begins. Reject late cancellation, rejection or reassignment once it is set. This adds no new request status.
- Check the current operatorId on every read and update. Reassignment removes the former Operator's access. Use conditional updates that include the expected status and ownership so stale actions cannot overwrite a newer change.
- Category processing uses only PENDING and PROCESSED. A request cannot become COMPLETED until all items are PROCESSED and payment is PAID.
- A provider-confirmed cancelled checkout keeps the pickup active, closes the attempt with a cancellation reason, returns the payment field to UNPAID and allows retry. Do not infer cancellation from a browser redirect alone.
- Notify Customer and Operator of approval and assignment. Notify Customer of rejection, schedule, final fee, verified payment and completion. New requests for Admin and waste collected for Customer are additional examples. Use ordinary authenticated API reads for notifications.

## 6. Duplicate payments and history

Step 27 uses only the SSLCommerz sandbox. Its simulated payments must stay in a separate test database. The server disables sandbox checkout in production. Keep retry attempts separate from the request's current payment status. Create checkout sessions in Express using the saved final amount. Check request ownership and state. Reuse a still-valid session and prevent concurrent open checkouts for one pickup.

| Collection | Proposed index | Purpose |
|---|---|---|
| collectionRequests | unique requestNumber | Stable lookup and duplicate protection |
| collectionRequests | customerId + createdAt, operatorId + requestStatus + createdAt | Own history and assigned work |
| collectionRequests | requestStatus + paymentStatus + createdAt | Admin filters and ordering |
| payments | unique attemptId | Identify one initiation |
| payments | unique gateway + transactionId where transactionId is a string | Avoid replaying the same gateway transaction. Leave the field absent until known. |
| payments | unique gateway + validationId where validationId is a string | Link each verification result to only one settlement |
| payments | customerId + createdAt + _id | Customer history and pagination |
| payments | unique requestId where status = PAID | Allow failed attempts but only one recorded success |
| payments | unique requestId where status = PENDING | Allow at most one open checkout at a time |
| notifications | unique userId + eventKey, plus userId + createdAt | Per-user delivery and recent notification lookup |

Verify the provider response server-side, including reference, amount, currency and outcome. Use the gateway's idempotency facility where supported. A local unique index alone cannot prevent duplicate external charges. Save a confirmed payment, update the request and enqueue its notification together in a MongoDB transaction. A repeat callback should return the existing result without a second credit. Never let a late failed callback reverse an earlier success.

Deactivate used categories and Operators to preserve history. Only delete unused categories, Operators and areas. Block deletion of any pickup with collection or payment records. No deletion permission is implied for other requests.

### Checkout state and data retention

The backend generates a new attemptId for each checkout and sends it as tran_id. It reserves the pickup in a transaction before contacting the provider. While the checkout is open, the backend keeps its hosted URL and session key private from history responses. The initiation lease only covers the interval before a usable URL is saved. It cannot expire a stored provider session. On verified success, store the bank transaction ID, validation reference, method and server verification timestamp. Remove hosted URLs and session keys on close. The application does not store callback bodies, billing postcodes or card numbers.

A callback only requests a reconciliation. Express queries the stored session, validates successful payments with the provider and compares both responses with the saved attempt. The pickup must still point to this attempt and have the same fee, currency, owner and payable state at settlement. Unresolved responses and high-risk results stay pending. Do not release those attempts for a new charge without checking the provider.

### Step 28 · Sorting and completion

An assigned Operator can process a paid pickup only when its receipt has a verification time, a transaction ID and a validation ID. The receipt must match the attempt, pickup, request number, Customer, BDT currency and final fee. A checkout failure, pending attempt or zero fee cannot substitute for verified payment.

Each item starts PENDING. A single confirmed save sets PROCESSED and embeds the two non-negative integer gram values, processedAt, processedBy, optional centerId and centerName snapshot, and optional notes. The original actualGrams never changes during sorting. A zero-weight line explicitly records two zeros. The assigned Operator and Admin see staff notes in their own detail routes. Shared views omit notes and actor identifiers.

The same transaction increments processingUses on any selected active center so concurrent edits or removals cause a retry. Catalog removal deactivates referenced centers. Historical summaries retain the recorded name. Use processed items for analytics.

Completion rechecks all saved weights, processing markers and payment. A transaction records completedAt, completedBy, a history entry and one Customer notification. The request becomes COMPLETED and payment remains PAID. Each write checks the assignment and decisionVersion, then advances the version. No migration or additional collection is needed.

## 7. Reporting without double counting

The dashboard service filters requests by the authenticated role before aggregation. Customers see their own requests and payments. Operators see their current assignments, including completed pickups. New assignments are approved pickups awaiting a schedule. Admins see the entire platform, including inactive accounts in role counts. No materialized totals or new collections are required.

Cards and distributions cover all time. The year selector affects only monthly charts and figures. Group events by calendar year and month in Asia/Dhaka. Use the latest year with activity initially. Months without events display zero. Keep weight in grams and money in BDT minor units until display. Group by stable IDs so renamed categories and areas retain their history.

| Required report | Counting rule |
|---|---|
| Collected waste by category | Expand collected items and sum actual grams by categoryId. |
| Recyclable vs non-recyclable | Sum the two weight fields only on processed items. |
| Monthly collections | Count requests once by collectedAt. Sum actual weight across their items. Chart submissions separately by createdAt. |
| Monthly revenue | Use the paidAt date on a verified BDT receipt with transaction and validation IDs. Match the paid or completed pickup, owner, current attempt, currency and final fee. Exclude failed attempts. |
| Area totals | Group by pickup areaId. Count distinct requests and sum actual weights. |
| Center performance | Count each pickup once per centerId. Sum the two processed weights only when they balance with actual weight. Group items without a selected center separately. A pickup can contribute to several centers. |
| Request status distribution | Group whole requests by requestStatus before expanding items. |

## 8. Questions for the relevant implementation steps

- Any old unsupported balance needs separate case review. Do not change saved rates or bypass gateway verification.
- Admins maintain recycling centers at /admin/centers. Operators can omit the center for a material.
- A reassigned scheduled pickup retains its time slot. Reports follow the current Operator.
- How will live merchant approval and reconciliation be handled before production? The test environment uses BDT, Dhaka time and SSLCommerz.

## 9. Acceptance checks to keep

| Related checklist entries | Evidence to collect later |
|---|---|
| REQ-5.1.35, REQ-5.2.38, REQ-5.3.30 | Change the price after submission and reproduce the saved-price example. |
| REQ-5.2.20, REQ-5.3.72 | Reassign a pickup. The previous Operator loses read and update access. |
| REQ-6.40 to REQ-6.45 | Test failed checkout, retry, repeated callback and concurrent checkout with the selected gateway's test environment. |
| REQ-5.2.52 to REQ-5.2.59 | Inconsistent quantities fail. One pending category blocks completion. |
| REQ-9.09 to REQ-9.16 | The example produces one pickup, 8 kg collected, 7 kg recyclable and exactly ৳76 in verified revenue. |

### Technical references

- [Better Auth database schema](https://better-auth.com/docs/concepts/database)
- [Better Auth MongoDB adapter](https://better-auth.com/docs/adapters/mongo)
- [Better Auth JWT plugin](https://better-auth.com/docs/plugins/jwt)
- [MongoDB partial unique indexes](https://www.mongodb.com/docs/manual/core/index-partial/)


## Step 35.5 · Optional Customer profile photo

An active Customer may have one `user.customerPhoto` subdocument. It contains the authenticated Cloudinary `publicId` under `smart-waste/customer-profiles/` and a separate random UUID `version`. Its absence means the account uses an initial. No migration or new index is required. Google identity data, Operator photos and pickup records stay separate.

The API reads and writes by authenticated user ID, Customer role, active status and current photo version. The first write requires the field to be absent. Replacement assigns a fresh version. Removal unsets the field. Both update `updatedAt`. Only the version travels in the account response. The [photo record](./STEP_35_5.md) describes delivery and cleanup outside MongoDB.
