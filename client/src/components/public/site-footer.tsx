import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, ArrowUp, ArrowUpRight, Mail, Phone } from "lucide-react";
import { Brand } from "@/components/brand";
import { publicLinks } from "@/lib/public-navigation";
import { categoryHref, publicCategories } from "@/lib/public-categories";
import { publicContact } from "@/lib/public-contact";
import "./footer.css";

async function CategoryLinks() {
  const categories = await publicCategories();
  if (!categories) return <p>Category links are temporarily unavailable.</p>;
  if (!categories.length) return <p>No active categories yet.</p>;
  return (
    <ul>
      {categories.slice(0, 4).map(({ id, name }) => (
        <li key={id}>
          <a href={categoryHref(id)}>{name}</a>
        </li>
      ))}
    </ul>
  );
}

async function Contact() {
  await connection();
  const { email, phone, profiles } = publicContact();
  return (
    <>
      {email || phone ? (
        <address>
          {email && (
            <a href={"mailto:" + email}>
              <Mail size={17} aria-hidden />
              <span>{email}</span>
            </a>
          )}
          {phone && (
            <a href={phone.href}>
              <Phone size={17} aria-hidden />
              <span>{phone.label}</span>
            </a>
          )}
        </address>
      ) : (
        <p>Email and phone support are currently unavailable.</p>
      )}
      {profiles.length > 0 && (
        <ul className="sw-social" aria-label="Social media">
          {profiles.map(({ name, href }) => (
            <li key={name}>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={name + " (opens in a new tab)"}
              >
                {name === "X" ? (
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <path
                      fillRule="evenodd"
                      d="M2 2h6.3l5.1 7.4L19.8 2H22l-7.6 8.8L22.2 22h-6.3l-5.5-7.9L3.6 22H1.4l8-9.3L2 2Zm3.1 1.6 11.6 16.8H19L7.4 3.6H5.1Z"
                    />
                  </svg>
                ) : (
                  name
                )}
                <ArrowUpRight size={14} aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

async function Year() {
  await connection();
  return new Intl.DateTimeFormat("en", { timeZone: "Asia/Dhaka", year: "numeric" }).format(
    new Date(),
  );
}

export function SiteFooter() {
  return (
    <footer className="sw-footer">
      <div className="sw-footer-inner">
        <div className="sw-footer-columns">
          <div className="sw-footer-brand">
            <Brand />
            <p>
              Book a pickup for your home or business, track your collection and see how much was
              recycled.
            </p>
          </div>
          <nav aria-label="Footer navigation">
            <h2>Quick links</h2>
            <ul>
              {publicLinks.map(({ label, href }) => (
                <li key={href}>
                  <Link href={href}>{label}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Waste categories">
            <h2>Waste categories</h2>
            <Suspense fallback={<p role="status">Loading categories…</p>}>
              <CategoryLinks />
            </Suspense>
            <Link className="sw-view-all" href="/waste-categories" prefetch={false}>
              All categories <ArrowRight size={15} aria-hidden />
            </Link>
          </nav>
          <section className="sw-contact" aria-label="Contact">
            <h2>Get in touch</h2>
            <Suspense fallback={<p role="status">Loading contact details…</p>}>
              <Contact />
            </Suspense>
          </section>
        </div>
        <div className="sw-footer-base">
          <small>
            ©{" "}
            <Suspense fallback={null}>
              <Year />
            </Suspense>{" "}
            SmartWaste. All rights reserved.
          </small>
          <div>
            <Link href="/privacy-policy">Privacy Policy</Link>
            <Link href="/terms-and-conditions">Terms and Conditions</Link>
          </div>
          <a className="sw-top-link" href="#sw-top" aria-label="Back to top">
            <ArrowUp size={18} aria-hidden />
          </a>
        </div>
      </div>
    </footer>
  );
}
