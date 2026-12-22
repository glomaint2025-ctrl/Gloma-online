import type { Metadata } from "next";
import LegalPage from "@/components/legal/LegalPage";
import { LEGAL } from "@/content/legal";

export const metadata: Metadata = { title: LEGAL["reseller-agreement"].title, description: LEGAL["reseller-agreement"].intro };

export default function Page() {
  return <LegalPage slug="reseller-agreement" />;
}
