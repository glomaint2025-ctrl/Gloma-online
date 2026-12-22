import type { Metadata } from "next";
import LegalPage from "@/components/legal/LegalPage";
import { LEGAL } from "@/content/legal";

export const metadata: Metadata = { title: LEGAL["supplier-agreement"].title, description: LEGAL["supplier-agreement"].intro };

export default function Page() {
  return <LegalPage slug="supplier-agreement" />;
}
