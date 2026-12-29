"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, ChevronDown, LayoutDashboard, Menu, UserRound, X } from "lucide-react";
import { AccountAvatar } from "../account-avatar";
import { Brand } from "@/components/brand";
import { Logout } from "@/components/account-actions";
import { guestLinks, publicLinks, type navbarAccount } from "@/lib/public-navigation";

type Account = ReturnType<typeof navbarAccount>;
type Panel = "navigation" | "account" | null;

export function PublicNavbar({ account }: { account: Account | undefined }) {
  const path = usePathname();
  const [panel, setPanel] = useState<Panel>(null);
  const header = useRef<HTMLElement>(null);
  const mobileButton = useRef<HTMLButtonElement>(null);
  const accountButton = useRef<HTMLButtonElement>(null);
  const profile = useRef<HTMLDialogElement>(null);
  const id = useId();
  const menuOpen = panel === "navigation";
  const profileOpen = panel === "account";

  useEffect(() => {
    if (!panel) return;
    function outside(event: Event) {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setPanel(null);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setPanel(null);
      (panel === "navigation" ? mobileButton : accountButton).current?.focus();
    }
    const media = window.matchMedia("(max-width: 960px)");
    const close = () => setPanel(null);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", onKey);
    media.addEventListener("change", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", onKey);
      media.removeEventListener("change", close);
    };
  }, [panel]);

  const links = publicLinks.map(({ label, href }) => (
    <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>
      {label}
    </Link>
  ));
  const actions = account ? (
    <Link className="sw-dashboard" href={account.dashboardHref} prefetch={false}>
      <LayoutDashboard aria-hidden size={17} />Dashboard
    </Link>
  ) : account === null ? (
    guestLinks.map(({ label, href }) => (
      <Link key={href} href={href} className={href === "/register" ? "sw-register" : "sw-login"}>
        {label}{href === "/register" && <ArrowUpRight size={17} aria-hidden />}
      </Link>
    ))
  ) : (
    <span className="sw-loading" role="status">Checking account…</span>
  );

  return (
    <header
      ref={header}
      className="sw-header"
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest("a")) setPanel(null);
      }}
    >
      <div className="sw-bar">
        <Brand />
        <nav className="sw-links" aria-label="Main">{links}</nav>
        <div className="sw-controls">
          <div className="sw-actions">{actions}</div>
          {account && (
            <div className="sw-account">
              <button
                className="sw-trigger"
                type="button"
                aria-label={"Account for " + account.name}
                aria-expanded={profileOpen}
                aria-controls={id + "-account"}
                ref={accountButton}
                onClick={() => setPanel(profileOpen ? null : "account")}
              >
                <span><AccountAvatar name={account.name} version={account.photoVersion} /></span>
                <ChevronDown size={16} aria-hidden />
              </button>
              <div className="sw-popup sw-user" id={id + "-account"} hidden={!profileOpen}>
                <div className="sw-identity">
                  <strong>{account.name}</strong>
                  <span>{account.email}</span>
                </div>
                {account.role === "CUSTOMER" ? (
                  <Link href="/dashboard/profile" prefetch={false}>
                    <UserRound size={18} aria-hidden />Profile
                  </Link>
                ) : (
                  <button type="button" onClick={() => {
                    setPanel(null);
                    profile.current?.showModal();
                  }}>
                    <UserRound size={18} aria-hidden />Profile
                  </button>
                )}
                <Logout />
              </div>
              {account.role !== "CUSTOMER" && (
                <dialog
                  ref={profile}
                  aria-labelledby={id + "-title"}
                  className="sw-profile"
                  onClose={() => accountButton.current?.focus()}
                >
                  <button type="button" aria-label="Close profile" onClick={() => profile.current?.close()}>
                    <X aria-hidden size={20} />
                  </button>
                  <h2 id={id + "-title"}>Profile</h2>
                  <dl>
                    <dt>Name</dt><dd>{account.name}</dd>
                    <dt>Email</dt><dd>{account.email}</dd>
                    <dt>Role</dt><dd>{account.role === "ADMIN" ? "Admin" : "Operator"}</dd>
                  </dl>
                </dialog>
              )}
            </div>
          )}
          <button
            ref={mobileButton}
            type="button"
            className="sw-toggle"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            aria-controls={id + "-nav"}
            onClick={() => setPanel(menuOpen ? null : "navigation")}
          >
            {menuOpen ? <X aria-hidden /> : <Menu aria-hidden />}
          </button>
        </div>
        <nav hidden={!menuOpen} id={id + "-nav"} className="sw-popup sw-mobile" aria-label="Mobile">
          {links}
          <div className="sw-mobile-actions">{actions}</div>
        </nav>
      </div>
    </header>
  );
}
