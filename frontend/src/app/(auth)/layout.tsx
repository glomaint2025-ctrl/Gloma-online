import "@/styles/store.css";
import LangSwitch from "@/i18n/LangSwitch";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <><LangSwitch className="lang--auth" />{children}</>;
}
