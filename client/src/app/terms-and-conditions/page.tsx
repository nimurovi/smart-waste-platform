import { NoticePage } from "@/components/public/notice-page";

export const metadata = { title: "Terms and Conditions" };

export default function Page() {
  return (
    <NoticePage
      title={metadata.title}
      intro="These terms describe how to use SmartWaste during testing. The platform supports household and business pickups in active service areas."
      sections={[
        [
          "Accounts and requests",
          "Use your own account and keep your sign-in details private. Choose active categories that match your materials. Check your address, estimated weights and pickup preferences before submitting.",
        ],
        [
          "Scheduling and cancellation",
          "An administrator reviews your request. After approval, an assigned operator confirms the schedule. Your preferred time may differ from the confirmed time. You can cancel a requested, approved or scheduled pickup before collection starts.",
        ],
        [
          "Fees and checkout",
          "The estimate uses the weights you enter. The final fee uses the measured weights and the rates saved when you submitted the request. The current SSLCommerz checkout is a sandbox. Use test payment details only and check Payments before retrying.",
        ],
        [
          "Sorting and completion",
          "After payment verification, the operator records the recyclable and non-recyclable weight for each material. Open the completed request to review the results.",
        ],
        [
          "Using EcoBot",
          "EcoBot can suggest materials and explain the process. Check the current catalog for accepted items and prices. Use your dashboard to confirm pickup and payment status.",
        ],
      ]}
    />
  );
}
