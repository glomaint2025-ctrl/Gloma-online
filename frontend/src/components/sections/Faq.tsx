"use client";
/* eslint-disable @next/next/no-img-element */

import { useRef, useState } from "react";
import { site } from "@/config/site";

/** Questions on the left, the chosen one answered as a chat on the right. */
export default function Faq() {
  const [on, setOn] = useState(0);
  const chat = useRef<HTMLDivElement>(null);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: site.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  const ask = (i: number) => {
    setOn(i);
    // on phones the chat sits below the questions: bring the answer into view
    if (window.innerWidth <= 800) requestAnimationFrame(() => chat.current?.scrollIntoView({ block: "nearest" }));
  };
  return (
    <section id="faq" className="ld ld-faq" aria-labelledby="faq-title">
      <div>
        <h2 id="faq-title" className="h2 ld-h" data-reveal>Ask us anything</h2>
        <ul>{site.faq.map((f, i) => <li key={f.q}><button type="button" aria-pressed={i === on} onClick={() => ask(i)}>{f.q}</button></li>)}</ul>
      </div>
      <div className="ld-chat" ref={chat}>
        <p className="ld-chat__top"><img src="/brand/mark.png" alt="" width={38} height={38} loading="lazy" /> {site.name}</p>
        <div className="ld-chat__log" aria-live="polite" key={on}><p data-me>{site.faq[on].q}</p><p>{site.faq[on].a}</p></div>
      </div>
      <noscript><dl>{site.faq.map((f) => <div key={f.q}><dt>{f.q}</dt><dd>{f.a}</dd></div>)}</dl></noscript>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </section>
  );
}
