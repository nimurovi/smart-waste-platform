import type { ReactNode } from "react";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";

export function PublicPage({ children }: { children: ReactNode }) {
  return (
    <div className="sw-public" id="sw-top" tabIndex={-1}>
      <SiteHeader />
      {children}
      <SiteFooter />
    </div>
  );
}
