"use client";
import { useEffect, useState } from "react";

export default function Rain({ drops = 90 }: { drops?: number }) {
  const [items, setItems] = useState<{ left: number; delay: number; dur: number; hue: number; glyph: string }[]>([]);
  // generated client-side to avoid hydration mismatch
  useEffect(() => {
    setItems(
      Array.from({ length: drops }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 3,
        dur: 0.6 + Math.random() * 0.9,
        hue: i % 3,
        glyph: "竹01パンダ{}<>/".charAt(Math.floor(Math.random() * 13)),
      })),
    );
  }, [drops]);
  return (
    <div className="rain" aria-hidden>
      {items.map((d, i) => (
        <span key={i} className={`drop h${d.hue}`} style={{ left: `${d.left}%`, animationDelay: `${d.delay}s`, animationDuration: `${d.dur}s` }}>
          {i % 4 === 0 ? d.glyph : ""}
        </span>
      ))}
    </div>
  );
}
