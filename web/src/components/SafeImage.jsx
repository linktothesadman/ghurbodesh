import { useState } from "react";
import Icon from "./Icon";

// Image that falls back to a soft placeholder when the link is missing or broken
export default function SafeImage({ src, alt = "", className = "", icon = "hotel" }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return <div className={`grid place-items-center bg-brand-soft text-brand/60 ${className}`}><Icon name={icon} size={28} strokeWidth={1.3} /></div>;
  }
  return <img src={src} alt={alt} className={`object-cover ${className}`} onError={() => setBroken(true)} loading="lazy" />;
}
