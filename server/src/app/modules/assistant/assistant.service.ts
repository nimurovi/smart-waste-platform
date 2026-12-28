import { z } from "zod";
import { catalogs } from "../catalog/catalog.model.js";
import { askGemini, type Plan } from "./gemini.js";

const question = z.string().trim().min(1).max(800);
export const chatInput = z.strictObject({
  question,
  history: z
    .array(z.strictObject({ question, answer: z.string().trim().min(1).max(1200) }))
    .max(4)
    .default([]),
});
type Input = z.infer<typeof chatInput>;
type Category = { name: string; acceptedExamples?: string[]; pricePerKgMinor?: number };
type Destination = "requests" | "payments" | "overview" | "categories" | "pickup";
type Reply = {
  answer: string;
  destination?: Destination;
  materials?: { name: string; priceMinor: number | null; examples: string[] }[];
};

const records: Reply = {
  answer:
    "I can’t see personal records or platform statistics. Open your overview for your own totals, My requests for pickup updates, or Payments for verified receipts.",
  destination: "overview",
};
const booking: Reply = {
  answer: [
    "Open Request pickup in your Customer dashboard.",
    "1. Categories — select one or more materials for collection.",
    "2. Estimates — enter the estimated weight in kilograms for each material. You can add a description and photo.",
    "3. Pickup — choose your service area, enter your address and select a preferred date and time slot. You can add instructions.",
    "4. Review — choose Review pickup, check the weights, rates, estimated fee and pickup details, then select Submit request.",
    "5. Confirmation — save your request number and track progress in My requests.",
  ].join("\n"),
  destination: "pickup",
};
const workflow: Reply = {
  answer:
    "An admin reviews your request and, if approved, assigns an operator. The operator confirms the pickup date and time, collects the materials and weighs each one.\n\n" +
    "The system calculates the final fee using the actual weights and the rates saved when you submitted the request. Once the fee is confirmed, open My requests to pay.\n\n" +
    "After payment is verified, the operator records the sorting results for each material, including recyclable and non-recyclable weights. The operator completes the pickup once all materials are processed.",
  destination: "requests",
};
const outside: Reply = {
  answer:
    "I can help with waste sorting, recycling, reducing waste and using SmartWaste. What material are you working with?",
};

// Handle obvious private queries locally. Never attach a session, customer ID or account record to model input.
const privateQuery =
  /\b(?:my|our|your|his|her|their|someone else's)\s+(?:(?:last|current|latest|previous|pending|total|recent)\s+)?(?:requests?|pickups?|collections?|payments?|transactions?|balance|receipts?|revenue|statistics|stats|operator|address|account|order)\b|\b(?:revenue|statistics|dashboard totals?|transaction id|how much (?:did|have) i (?:pay|paid)|did i pay|payment status|request status|pickup status)\b/i;
const sensitive =
  /\bSW-?[a-z0-9]{12,}\b|\S+@\S+\.\S+|(?:\d[ ()+.-]*){9}|\b(?:password|otp|api key|authorization|secret key)\b/i;
const platformClaim =
  /[\p{N}\p{Sc}%@<>]|https?:|www\.|smart\s*waste|eco\s*bot|\b(?:we|our|us|your account|here|platform|customers?|operators?|admins?|dashboard|app|catalog\w*|schedul\w*|request\w*|pick[ -]?ups?|collect(?:ed|s|ion|ing)?|order\w*|book\w*|accept\w*|offer\w*|available|provides?|approved|rejected|completed|confirmed|pending|cancel\w*|status|verified|transaction\w*|receipts?|fees?|paid|pay\w*|refund\w*|charges?|prices?|pricing|costs?|rates?|taka|bdt|balance|revenue|statistics|stats|totals?)\b/iu;
// Handle direct questions about the fixed pickup screens before asking the model.
const bookingAction =
  /\b(?:book|request|arrange|schedule|create|submit|make|place)\s+(?:(?:a|an|my|our|the)\s+)?(?:(?:first|new)\s+)?(?:waste\s+)?(?:(?:pick[ -]?up|collection)(?:\s+request)?|request)\b/i;

function pickupGuide(text: string): Reply | undefined {
  const normalized = text.toLowerCase().replace(/\s+/g, " ").trim();
  // "After I submit a request" includes a booking verb, but asks about the next stages.
  const afterSubmission =
    /\b(?:after|once)\s+(?:(?:i|we|you)\s+(?:have\s+)?)?(?:submit(?:ting|ted)?|book(?:ing|ed)?|request(?:ing|ed)?|plac(?:e|ing|ed))\b/;
  if (afterSubmission.test(normalized) && /\b(?:pick[ -]?up|collection|request)\b/.test(normalized)) {
    if (/\b(?:what happens|what comes next|what is next|what to expect|walk me through|explain the process)\b/.test(normalized))
      return workflow;
    return;
  }

  const action = bookingAction.exec(normalized);
  if (!action) return;
  // Leave questions about prices, materials and preparation to Gemini.
  const lead = normalized.slice(0, action.index).trim();
  const asksHow =
    /^(?:(?:please|can you|could you) )?(?:(?:explain|show me|tell me) )?(?:how|where)(?: to| (?:do|can|should|could|would) (?:i|we|you))?$/;
  const wantsSteps = asksHow.test(lead) || /^(?:steps to|help me|i want to|i need to)$/.test(lead);
  if (wantsSteps && !/\b(?:fees?|prices?|rates?|costs?|reschedule|cancel|refund|instead of)\b/.test(normalized))
    return booking;
}

function local(text: string): Reply | undefined {
  if (sensitive.test(text))
    return {
      ...records,
      answer:
        "Please leave out personal details, IDs and credentials. Check My requests or Payments directly for private information.",
    };
  // "Book my first pickup" is general help. Still protect any separate private question.
  const remaining = text.replace(bookingAction, (action, offset: number) => {
    const tail = text.slice(offset + action.length);
    return /^\s+(?:status|number|id|history|details)\b/i.test(tail) ? action : "";
  });
  if (!privateQuery.test(remaining)) return;
  if (/payment|transaction|receipt|paid|\bpay\b/i.test(remaining))
    return { ...records, destination: "payments" };
  if (/request|pick.?up|operator|collection/i.test(remaining))
    return { ...records, destination: "requests" };
  return records;
}

function material(row: Category) {
  const price = row.pricePerKgMinor;
  return {
    name: row.name,
    priceMinor:
      typeof price === "number" && Number.isSafeInteger(price) && price >= 0 ? price : null,
    examples: (row.acceptedExamples ?? []).slice(0, 3),
  };
}

// Typical industrial processes. These examples make no claims about local acceptance.
// Background: https://www.recyclenow.com/how-to-recycle/ (plastic, paper, glass and cans).
const processes = [
  {
    material: /\b(?:plastics?|pet bottles?)\b/i,
    transformation: /\b(?:flakes?|pellets?|extrud\w*|shred\w*|melt\w*)\b/i,
    preparation:
      "Empty plastic containers and rinse away residue. Sort by plastic type and check local rules for caps and film.",
    explanation:
      "Plastic — In mechanical recycling, workers sort plastic by type and wash it. Machines shred it into flakes. Many plants melt the flakes into pellets that manufacturers shape into new products.",
  },
  {
    material: /\b(?:paper|cardboard|newspapers?)\b/i,
    transformation: /\b(?:pulp\w*|fibres?|fibers?)\b/i,
    preparation:
      "Keep paper clean and dry. Flatten cardboard and separate any greasy or food-soiled sections.",
    explanation:
      "Paper — Mills sort the paper and mix it with water to make pulp. Screens remove unwanted material. The mill spreads the pulp onto a mesh, then presses and dries it into new sheets.",
  },
  {
    material: /\b(?:glass|jars?)\b/i,
    transformation: /\b(?:cullet|melt\w*|remelt\w*|furnaces?)\b/i,
    preparation:
      "Empty and rinse intact glass jars. Check local rules for lids. Keep ceramics and broken glass out of the jar bin.",
    explanation:
      "Glass — Plants sort bottles and jars by colour, remove contaminants and crush the glass into small pieces called cullet. A furnace melts the cullet. Moulds shape the molten glass into new bottles or jars.",
  },
  {
    material: /\b(?:metals?|cans|(?:food|drink|tin|beverage|soda) can|aluminium|aluminum|steel)\b/i,
    transformation: /\b(?:smelt\w*|melt\w*|remelt\w*|ingots?|alloys?|cast\w*)\b/i,
    preparation:
      "Empty and rinse food cans. Separate metal from other packaging and check local guidance for sharp edges or aerosols.",
    explanation:
      "Metal — Plants separate steel cans from aluminium cans. They clean and melt each metal separately, then cast it into solid blocks. Mills can roll the blocks into sheets to make new cans.",
  },
] as const;

function processingFallback(text: string, safeAnswer: string): Reply | undefined {
  // Distinguish a factory process from instructions for preparing a bin at home.
  if (/\b(?:prepar\w*|at home|before (?:pickup|collection|handing))\b/i.test(text)) return;
  const processQuestion =
    /\b(?:is|are|gets?|being)\s+recycled\b|\bhow (?:is|are|does|do)\b[^?!.]*\brecycled\b|\brecycling (?:process|steps|stages)\b|\bhow (?:do|does) (?:recyclers|plants|factories|mills) recycle\b/i;
  if (!processQuestion.test(text) && !(/\brecycl\w*/i.test(text) && /\bstep[ -]by[ -]step\b/i.test(text))) return;
  const requested = processes.filter((item) => item.material.test(text));
  if (!requested.length) return;
  // Prefer Gemini when it covers the materials and describes their transformation.
  const sections = safeAnswer.split(/\n+/);
  if (requested.every((item) =>
    sections.some((line) => item.material.test(line) && item.transformation.test(line))
  )) {
    return;
  }
  return { answer: requested.map((item) => item.explanation).join("\n\n") };
}

function materialTip(text: string): Reply | undefined {
  const matches = processes.filter((item) => item.material.test(text));
  if (!matches.length) return;
  return { answer: matches.map((item) => item.preparation).join("\n\n"), destination: "categories" };
}

const householdTips = [
  "Check the fridge and plan meals before you shop so you buy only what you need.",
  "Keep separate, labelled bins for the materials your local recycling program takes.",
  "Carry a reusable bag and a refillable water bottle.",
  "Keep paper and cardboard clean and dry so they can be recycled.",
  "Freeze extra portions for a day when you have less time to cook.",
  "Empty recyclable containers and rinse off food residue.",
  "Repair a torn seam or replace a button before buying new clothes.",
  "Check local recycling instructions for lids and plastic film before sorting them.",
  "Borrow tools you rarely use instead of buying them.",
  "Give usable furniture and household items to a neighbour or a reuse group.",
];

function guidanceBlocked(value: string): boolean {
  const normalized = value.normalize("NFKC");
  return platformClaim.test(normalized) || sensitive.test(normalized);
}

// Only use the general fallback for a counted list about household habits.
// Material-specific questions, private records and catalog results keep their own paths.
function householdList(text: string, guidance: string): Reply | undefined {
  const question = text.toLowerCase().replace(/\s+/g, " ").trim();
  const match = /\b(10|[1-9]|one|two|three|four|five|six|seven|eight|nine|ten) (?:(?:practical|easy|simple|useful|everyday|effective) )*(?:ways?|tips?|ideas?|steps?|habits?)\b/.exec(question);
  if (!match?.[1]) return;
  const subject = question
    .slice(match.index + match[0].length)
    .trim()
    .replace(/^(?:to|for|on how to) /, "")
    .replace(/[.?!]+$/, "")
    .replace(/ at home$/, "");
  const waste = /^(?:reduce|reducing|cut|cutting|minimize|prevent) (?:household |domestic )?waste$/;
  const recycling = /^(?:improve |improving |better )?recycling(?: habits)?$/;
  if (!subject.split(" and ").every((part) => waste.test(part) || recycling.test(part))) return;

  const words = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  const count = Number(match[1]) || words.indexOf(match[1]) + 1;
  const lines = guidance.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const tips = lines.map((line, index) => {
    // Strip only the expected leading list marker. Check all remaining text as usual.
    const marker = /^(\d{1,2})[.)]\s+/.exec(line);
    if (marker && Number(marker[1]) === index + 1) return line.slice(marker[0].length);
    return line.replace(/^[-•*]\s+/, "");
  });
  const complete =
    tips.length === count &&
    tips.every((tip) => tip.trim()) &&
    !guidanceBlocked(tips.join("\n")) &&
    new Set(tips.map((tip) => tip.toLowerCase())).size === count;
  const selected = complete ? tips : householdTips.slice(0, count);
  return { answer: selected.map((tip, i) => (i + 1) + ". " + tip).join("\n") };
}

export function compose(plan: Plan, rows: Category[], text: string): Reply {
  switch (plan.topic) {
    case "booking":
      return booking;
    case "workflow":
      return workflow;
    case "outside":
      return outside;
    case "records":
      return records;
    case "guidance": {
      const tips = householdList(text, plan.guidance);
      if (tips) return tips;
      const blocked = guidanceBlocked(plan.guidance);
      const processReply = processingFallback(text, blocked ? "" : plan.guidance);
      if (processReply) return processReply;
      if (blocked)
        return (
          materialTip(text) ?? {
            answer:
              "Check the active categories for accepted items and current rates. For sorting advice, tell me what material you have.",
            destination: "categories",
          }
        );
      return { answer: plan.guidance };
    }
    case "catalog":
    case "suggest": {
      const all = plan.topic === "catalog";
      const chosen = all
        ? rows.slice(0, 12)
        : [...new Set(plan.choices)].flatMap((i) => (rows[i] ? [rows[i]] : []));
      if (!chosen.length)
        return {
          answer: !rows.length
            ? "No categories are active right now. Check again later."
            : "I couldn’t confirm an active category for that item. Tell me what it is made of or check the full list.",
          destination: "categories",
        };
      const prefix = all
        ? rows.length > chosen.length
          ? "Here are the first twelve active categories. Open the full list for more."
          : "These are the current active categories."
        : "These are possible matches. Check the examples before booking.";
      return {
        answer:
          prefix +
          " Rates are per kilogram for new requests. The final fee depends on actual weight.",
        materials: chosen.map(material),
        destination: "categories",
      };
    }
  }
}

export async function replyTo(input: Input): Promise<Reply> {
  const direct = local(input.question) ?? pickupGuide(input.question);
  if (direct) return direct;
  const choices = await catalogs.categories
    .find(
      { active: true, pricePerKgMinor: { $gt: 0 } },
      { _id: 0, name: 1, acceptedExamples: 1, pricePerKgMinor: 1 },
    )
    .sort({ name: 1, _id: 1 })
    .limit(100)
    .lean();
  const plan = await askGemini({
    activeCatalog: choices.map((row, index) => ({
      index,
      name: row.name,
      examples: row.acceptedExamples ?? [],
    })),
    history: input.history.filter(
      (turn) =>
        !local(turn.question) && turn.answer !== records.answer && !sensitive.test(turn.answer),
    ),
    question: input.question,
  });
  return compose(plan, choices, input.question);
}
