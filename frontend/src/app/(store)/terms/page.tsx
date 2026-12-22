import type { Metadata } from "next";
import LegalPage from "@/components/legal/LegalPage";
import { LEGAL } from "@/content/legal";

export const metadata: Metadata = { title: LEGAL["terms"].title, description: LEGAL["terms"].intro };

export default function Page() {
  return <LegalPage slug="terms" />;
}
