"use client";

import SearchSelect from "@/components/ui/SearchSelect";
import { FieldError } from "./ActionForm";

export type Cat = { id: string; name: string; parentId: string | null; pending?: boolean };

/**
 * A product's category in two steps: the main category, then the sub category inside it. The form gets one `categoryId`:
 * the sub category, or the main one when it has none inside or none is chosen yet (the server then asks for it).
 */
export default function CategoryPicker({ id, cats, value, onChange }: { id: string; cats: Cat[]; value: string; onChange: (id: string) => void }) {
  const cur = cats.find((c) => c.id === value);
  const main = cur ? cur.parentId ?? cur.id : "";
  const subs = cats.filter((c) => main && c.parentId === main);
  const note = (c: Cat) => (c.pending ? "waiting for approval" : undefined);
  return (
    <div className="p-row">
      <input type="hidden" name="categoryId" value={value} />
      <div className="s-field"><label htmlFor={id}>Main category</label>
        <SearchSelect id={id} value={main} onChange={(v) => { if (v !== main) onChange(v); }} placeholder="Type to find a category"
          options={cats.filter((c) => !c.parentId).map((c) => ({ value: c.id, label: c.name, sub: note(c) }))} />
        <FieldError name="categoryId" /></div>
      <div className="s-field"><label htmlFor={`${id}-sub`}>Sub category</label>
        {subs.length > 0
          ? <SearchSelect key={main} id={`${id}-sub`} value={cur?.parentId ? cur.id : ""} onChange={onChange} placeholder="Choose a sub category" options={subs.map((c) => ({ value: c.id, label: c.name, sub: note(c) }))} />
          : <input id={`${id}-sub`} disabled placeholder={main ? "None in this category" : "Choose the main category first"} />}</div>
    </div>
  );
}
