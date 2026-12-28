import { Suspense } from "react";
import Image from "next/image";
import {
  ArrowDown,
  ClipboardList,
  ReceiptText,
  Scale,
  Truck,
} from "lucide-react";
import { PublicPage } from "@/components/public/public-page";
import { PickupAction } from "@/components/public/site-header";
import {
  ServiceCards,
  ServiceLoading,
} from "@/components/services/service-cards";
import s from "@/components/services/services.module.css";

export const metadata = {
  title: "Services",
  description:
    "Explore available waste collection services, check rates per kilogram and learn how your pickup fee is calculated.",
};

const fees = [
  {
    Icon: ClipboardList,
    title: "Estimate your pickup",
    text: "Enter each weight. Both the estimate and the measured fee must be ৳10 to ৳500,000 per pickup. Combine small loads or split larger ones.",
  },
  {
    Icon: Scale,
    title: "Weigh each material",
    text: "Your operator weighs each material at pickup. The price per kilogram stays at the rate saved when you submitted your request.",
  },
  {
    Icon: ReceiptText,
    title: "Pay the final amount",
    text: "We multiply each collected weight by its saved rate, then add the amounts together. Pay in My requests once the fee is confirmed.",
  },
];

export default function Page() {
  return (
    <PublicPage>
      <main className={s.page}>
        <section className={s.hero} aria-labelledby="services-title">
          <div>
            <p className="kicker">
              <Truck size={20} aria-hidden />
              Home &amp; business pickups
            </p>
            <h1 id="services-title">
              Our <em>services</em>
            </h1>
            <p>
              Choose the materials you want us to collect. Combine several
              categories in one pickup and see the estimated cost before you
              book.
            </p>
            <div className={s.actions}>
              <PickupAction />
              <a className={s.link} href="#fees">
                How pricing works <ArrowDown aria-hidden size={17} />
              </a>
            </div>
          </div>
          <Image
            src="/collection-services.svg"
            alt="Three recycling bins on a leafy city street"
            width={600}
            height={360}
            unoptimized
            loading="eager"
          />
        </section>
        <section className={s.catalog} aria-labelledby="services-catalog">
          <h2 id="services-catalog">Available collections</h2>
          <p>
            Check the rate per kilogram and see which items belong in each
            category.
          </p>
          <Suspense fallback={<ServiceLoading />}>
            <ServiceCards />
          </Suspense>
        </section>
        <section className={s.fees} id="fees" aria-labelledby="fee-title">
          <h2 id="fee-title">How pricing works</h2>
          <ol>
            {fees.map(({ Icon, title, text }) => (
              <li key={title}>
                <Icon aria-hidden size={28} strokeWidth={1.7} />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className={s.banner} aria-labelledby="book-title">
          <div>
            <h2 id="book-title">Ready for a pickup?</h2>
            <p>
              Choose an available service area and tell us when you’d like us to
              visit.
            </p>
          </div>
          <PickupAction />
        </section>
      </main>
    </PublicPage>
  );
}
