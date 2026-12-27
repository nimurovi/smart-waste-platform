import Link from "next/link";
import Image from "next/image";
import {
  CalendarClock,
  Layers3,
  Route,
  ShieldCheck,
  ReceiptText,
  ChartPie,
  ClipboardList,
  ClipboardCheck,
  Truck,
  CreditCard,
  Recycle,
  Plus,
  type LucideIcon,
} from "lucide-react";
import s from "./home.module.css";

type Feature = [LucideIcon, string, string];

const benefits: Feature[] = [
  [
    CalendarClock,
    "Choose a time",
    "Suggest a date and time slot. Your operator will confirm the schedule.",
  ],
  [
    Layers3,
    "One pickup, several materials",
    "Include different categories in one request, each with its own weight.",
  ],
  [
    ReceiptText,
    "Know the rates",
    "Review your estimate before you book. The rates you see are saved with your request.",
  ],
  [
    Route,
    "Track your request",
    "Follow each change from approval to completion in My requests.",
  ],
  [
    ShieldCheck,
    "Verified payments",
    "Pay through the payment gateway and find your transaction in Payments.",
  ],
  [
    ChartPie,
    "See the sorting results",
    "Check how much of each material was recyclable after processing.",
  ],
];

export function Benefits() {
  return (
    <section className={s.wrap} aria-labelledby="why-title">
      <p className={s.eyebrow}>Why choose us</p>
      <h2 id="why-title">A clear plan for every pickup</h2>
      <ul className={s.benefits}>
        {benefits.map(([Icon, title, text]) => (
          <li key={title}>
            <Icon size={26} aria-hidden strokeWidth={1.8} />
            <div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const steps: Feature[] = [
  [
    ClipboardList,
    "Request",
    "Choose your materials, estimate the weights and enter pickup details.",
  ],
  [
    ClipboardCheck,
    "Approval",
    "An admin reviews your request and assigns an operator if approved.",
  ],
  [
    Truck,
    "Collection",
    "Your operator confirms the time, collects the waste and records actual weights.",
  ],
  [
    CreditCard,
    "Payment",
    "Pay the final fee based on the collected weights and your saved rates.",
  ],
  [
    Recycle,
    "Recycling",
    "After payment is verified, the operator sorts the waste and records what can be recycled.",
  ],
];

export function Process() {
  return (
    <section className={s.process} aria-labelledby="process-title">
      <p className={s.eyebrow}>How it works</p>
      <h2 id="process-title">From your door to recycling</h2>
      <ol className={s.steps}>
        {steps.map(([Icon, title, text], i) => (
          <li key={title}>
            <span aria-hidden>
              <Icon size={34} strokeWidth={1.65} />
              <b>{i + 1}</b>
            </span>
            <div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Awareness() {
  return (
    <section className={s.awareness} aria-labelledby="awareness-title">
      <div>
        <p className={s.eyebrow}>Recycling awareness</p>
        <h2 id="awareness-title">Give materials a second life</h2>
        <p>
          Start with what you already have. Refill a bottle, reuse a box or
          repair a bag. Each extra use helps keep waste out of landfills.
        </p>
        <p>
          When it’s time to recycle, keep food scraps away from clean paper.
          Dry, clean fibres can become new packaging, reducing the need for
          fresh wood pulp.
        </p>
      </div>
      <Image
        src="/reuse.svg"
        width={540}
        height={384}
        alt="A reused glass bottle and cardboard box with a growing plant"
        unoptimized
      />
    </section>
  );
}

const questions = [
  [
    "How do I request a pickup?",
    <>
      Sign in as a Customer and choose Request pickup. Select one or more
      categories, estimate each weight, enter your address in an active service
      area and choose a preferred date and time. Review the estimate and submit.
    </>,
  ],
  [
    "Which materials can I include?",
    <>
      Check the examples under{" "}
      <Link href="/waste-categories">Waste categories</Link>. Only active
      categories are available when you make a new request.
    </>,
  ],
  [
    "Why might the final fee differ from the estimate?",
    <>
      Your estimate uses the weights you enter. For the final fee, we multiply
      each collected weight by the price per kilogram saved when you submitted
      your request, then add those amounts together.
    </>,
  ],
  [
    "Can I cancel a pickup?",
    <>
      Yes. Open the pickup in My requests while its status is Requested,
      Approved or Scheduled. You can’t cancel it there once collection starts.
    </>,
  ],
  [
    "How do I track a request?",
    <>
      Open My requests in your Customer dashboard and search for the request
      number. Open its details to see the timeline and confirmed schedule.
    </>,
  ],
  [
    "When do I pay?",
    <>
      Wait until the final fee is confirmed and your request shows Awaiting
      payment. Open the request and select Pay Now. The payment must be verified
      before sorting begins.
    </>,
  ],
  [
    "What happens after collection?",
    <>
      The operator records the actual weight of each material. After you pay and
      the payment is verified, the operator records the recyclable and
      non-recyclable portions separately.
    </>,
  ],
  [
    "Where can I see the recycling results?",
    <>
      Open the completed pickup in My requests. Its recycling summary shows the
      processing results for your materials.
    </>,
  ],
] as const;

export function Questions() {
  return (
    <section className={s.split} aria-labelledby="faq-title">
      <div>
        <p className={s.eyebrow}>Frequently asked questions</p>
        <h2 id="faq-title">Before you book</h2>
      </div>
      <div className={s.questions}>
        {questions.map(([question, answer]) => (
          <details key={question} name="pickup-questions">
            <summary>
              {question}
              <Plus size={20} aria-hidden />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
