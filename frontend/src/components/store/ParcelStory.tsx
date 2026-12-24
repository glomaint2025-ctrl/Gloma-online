"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The moving picture on the order tracking page: an item is packed, labelled, driven and delivered, one step at a time.
 * The bar of the current step fills in 3 seconds and its end starts the next step, so pausing the CSS animation pauses it all.
 * It rests while off screen, and shows the last step standing still for people who ask for less motion.
 */
export default function ParcelStory({ label, steps }: { label: string; steps: readonly (readonly [title: string, text: string])[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [seen, setSeen] = useState(false); // still until the page is ready: a bar that ended before that would never start the next step
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setStep(steps.length - 1); return; }
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, [steps.length]);

  return (
    <div className="pk" ref={ref} data-step={step + 1} data-still={paused || !seen || undefined}>
      <div className="pk__stage" aria-hidden="true">
        <div className="pk__road" />
        <div className="pk__scene">
          <svg className="pk__home" viewBox="0 0 170 150">
            <path d="M10 66 85 8l75 58z" fill="#d9a243" /><path d="M24 62h122v88H24z" fill="#f7f1e2" /><path d="M68 92h34v58H68z" fill="#0f2950" />
            <circle cx="95" cy="122" r="2.6" fill="#f0ca7d" /><path d="M36 84h22v22H36zM112 84h22v22h-22z" fill="#ffdf9c" />
          </svg>
          <div className="pk__shadow" />
          <div className="pk__box"><div className="pk__shake">
            <i className="pk__f pk__f--floor" /><i className="pk__f pk__f--back" /><i className="pk__f pk__f--left" />
            <img className="pk__item" src="/showcase/shoe.webp" alt="" width={140} height={140} />
            <i className="pk__f pk__f--right" /><i className="pk__f pk__f--front" />
            <i className="pk__flap" /><i className="pk__flap pk__flap--b" /><i className="pk__tape" /><i className="pk__label" />
          </div></div>
          <div className="pk__ok"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></div>
        </div>
      </div>
      <div className="pk__foot">
        <ol className="pk__caps" aria-label={label}>
          {steps.map(([title, text], i) => <li key={title} data-on={i === step || undefined}><b>{title}</b><p>{text}</p></li>)}
        </ol>
        <button type="button" className="pk__pause" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play animation" : "Pause animation"}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={paused ? "M7 4.5v15l12.5-7.5z" : "M6.5 5h4v14h-4zM13.5 5h4v14h-4z"} /></svg>
        </button>
        <div className="pk__bars" aria-hidden="true">
          {steps.map(([title], i) => <i key={title} data-at={i < step ? "done" : i === step ? "now" : undefined} onAnimationEnd={() => setStep((s) => (s + 1) % steps.length)} />)}
        </div>
      </div>
    </div>
  );
}
