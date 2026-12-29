import { NoticePage } from "@/components/public/notice-page";

export const metadata = { title: "Privacy Policy" };

export default function Page() {
  return (
    <NoticePage
      title={metadata.title}
      intro="This page describes how the current SmartWaste test platform uses information when you sign in, request a pickup or ask EcoBot a question."
      sections={[
        [
          "Your account",
          "SmartWaste uses your name, email and phone number to identify your account and coordinate pickups. Signing in uses a session cookie. You can add an optional profile photo hosted by Cloudinary. Only your signed-in account can view it through SmartWaste. You can replace or remove it in Profile. If you choose Google sign-in, Google also handles your sign-in request.",
        ],
        [
          "Pickup and recycling records",
          "The platform stores the address, schedule, materials, weights and instructions you submit. Administrators and the assigned operator use pickup details to arrange the collection and record sorting results. Optional photos are hosted through Cloudinary. Avoid including people or private documents in photos.",
        ],
        [
          "Payment information",
          "SSLCommerz handles test checkout. SmartWaste keeps the amount, status and transaction references to verify the payment and show your receipt. Use only test payment details in the sandbox.",
        ],
        [
          "EcoBot",
          "Your question, recent chat and examples from the public catalog may be sent to Google Gemini for a reply. Keep personal details, credentials and payment information out of the chat.",
        ],
        [
          "Managing your information",
          "Use Profile to review your contact details, My requests for pickup records and Payments for receipts. Log out when you finish on a shared device.",
        ],
      ]}
    />
  );
}
