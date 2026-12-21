import Link from "next/link";
import { Icon } from "@/components/ui/Icons";
import { Status } from "./ui";

/** Products as a list of large rows with a photo; the whole row opens the product. */
export default function ProductRows({ rows }: { rows: { id: string; href: string; name: string; status: string; cover: string | null; sub: React.ReactNode; right?: React.ReactNode }[] }) {
  return (
    <ul className="gx-rows">
      {rows.map((p) => (
        <li key={p.id}>
          {p.cover ? <img src={`/media/products/${p.cover}-sm.webp`} alt="" width={60} height={60} loading="lazy" /> : <span className="gx-rows__none"><Icon id="camera" size={20} /></span>}
          <div className="gx-rows__main"><Link href={p.href}>{p.name}</Link><span>{p.sub}</span></div>
          {p.right && <div className="gx-rows__right">{p.right}</div>}
          <Status value={p.status} />
          <Icon id="chevron" size={18} />
        </li>
      ))}
    </ul>
  );
}
