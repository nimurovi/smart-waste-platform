"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { Brand } from "./brand";
import { Logout } from "./account-actions";

export function DashboardNavigation({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const id = useId();
  const Icon = open ? X : Menu;
  return (
    <aside
      className="dashboard-nav"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open && toggle.current?.offsetWidth) {
          setOpen(false);
          toggle.current.focus();
        }
      }}
    >
      <Brand />
      <button
        className="dashboard-toggle"
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        ref={toggle}
      >
        <Icon size={19} aria-hidden />
        {open ? "Close" : "Menu"}
      </button>
      <div id={id} className="dashboard-links">
        <nav
          aria-label="Account"
          onClick={(event) => {
            if (event.target instanceof Element && event.target.closest("a")) setOpen(false);
          }}
        >
          {children}
        </nav>
        <Logout />
      </div>
    </aside>
  );
}
