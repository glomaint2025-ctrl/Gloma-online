/* eslint-disable @next/next/no-img-element */
import { site } from "@/config/site";
import { ArrowRight } from "@/components/ui/Icons";

/** Three origins as photo panels that widen under the pointer, then the departments as round photos. */
export default function Categories() {
  const { categories } = site;
  return (
    <section id="categories" className="ld ld-cats" aria-labelledby="categories-title">
      <header>
        <h2 id="categories-title" className="h2 ld-h" data-reveal>{categories.title}</h2>
        <a href={categories.all.href} className="btn btn--pill st__btn st__btn--dark">{categories.all.label} <ArrowRight size={18} /></a>
      </header>
      <ul className="ld-origins">
        {categories.items.slice(0, 3).map((c) => (
          <li key={c.label}><a href={c.href}><img src={`/products/${c.img}.webp`} alt="" loading="lazy" decoding="async" /><span>{c.label}<small>{c.hint}</small></span></a></li>
        ))}
      </ul>
      <ul className="ld-round" data-stagger>
        {categories.items.slice(3).map((c) => (
          <li key={c.label}><a href={c.href}><i><img src={`/products/${c.img}-sm.webp`} alt="" loading="lazy" decoding="async" /></i>{c.label}</a></li>
        ))}
      </ul>
    </section>
  );
}
