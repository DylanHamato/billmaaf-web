import type { ReactNode } from "react";
import PortalGate from "../components/PortalGate";

export default function CreatorLayout({ children }: { children: ReactNode }) {
  return <PortalGate portalName="Creator Relief Deck">{children}</PortalGate>;
}