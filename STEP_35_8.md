# Step 35.8 · SSLCommerz sandbox verification

The Step 35.8F payment changes were tested on top of [a11b7ab](https://github.com/nimurovi/smart-waste-platform/commit/a11b7abb35a5fa2c5fa66fbf3418ad4902c538c1).

| Check | Recorded result |
|---|---|
| Automated checks at 2026-12-29T22:29:04.383Z | The 41 payment and recycling tests passed without skips. |
| Simulation at 2026-12-29T22:29:08.379Z | The revised three-attempt sequence passed on a separate temporary database. |
| Sandbox verification at 2026-12-29T22:35:41.927Z | A fictional Customer retried the same confirmed BDT 500.00 pickup using three different checkout references. |
| REQ-6.35 | The gateway query confirmed FAILED. The pickup stayed AWAITING_PAYMENT, with a failed attempt and no payment notification. |
| REQ-6.36 | Server verification confirmed CANCELLED on the next attempt. The checkout closed as UNPAID with reason cancelled. No paid timestamp or transaction was recorded. |
| REQ-6.44 | Both retries opened new sessions. Earlier attempts retained their original states. The third checkout passed server verification and settled. |
| REQ-6.45 and REQ-9.17 | Replayed callbacks left one paid attempt, one settlement history entry and one owner notification. The receipt identifiers and payment timestamp were unchanged. A further checkout returned 409. |

## Cancellation handling

A previous isolated cancellation yielded FAILED from the session lookup and CANCELLED from the transaction ID lookup. The adapter now cross-checks a failed session against exactly one matching transaction. A matching cancellation returns UNPAID with reason cancelled. A confirmed failure remains FAILED. Conflicting, missing and ambiguous responses leave the attempt pending for a later check. This lookup cannot mark a payment as paid.

The simulation exercises both lookup methods. A success still requires the existing validation API and risk checks.

## Evidence boundaries

The application performed sandbox session queries and successful payment validation. Callback replays originated from the test harness. This test does not assert that the merchant dashboard delivered an IPN. It does not attempt a second bank charge. Concurrent initial settlement checks use the simulated provider. No real funds, production integration or visual UI checks are included.

The runner starts a temporary replica set and the application on loopback. It inserts a confirmed pickup fixture and uses the Customer API. Only the sandbox mode starts a temporary Microsoft Dev Tunnel to a separate relay restricted to payment callbacks for this run. Two random challenges verify an empty HTTPS POST and a dummy form POST before checkout. The probe is then disabled and checked for closure. The relay forwards only the checkout reference and allowed route. One private local page serves all three attempts. Each single-use form opens the sandbox in a separate tab. Refreshing the local page preserves the current attempt. A new button is enabled only after the previous result is verified. Keep the local URL private. No environment files or merchant settings are edited.

## Repeat from the server directory

Run each command separately using the existing Node 24 environment. For the last command, sign in to the Microsoft Dev Tunnels CLI in the same terminal. The last command is optional and contacts the configured SSLCommerz sandbox. Use only the sandbox controls, in the order requested by the terminal.

```powershell
node --import tsx --import ./tests/offline.mjs --test tests/payments.test.ts tests/payment-reconciliation.test.ts
node --import tsx tests/payment-flow.mjs --fixture
node --import tsx tests/payment-flow.mjs --sandbox
```
