import type { ReactNode } from "react";
import PortalGate from "../components/PortalGate";

export default function BrandLayout({ children }: { children: ReactNode }) {
  return <PortalGate portalName="Brand Relief Portal">{children}</PortalGate>;
}