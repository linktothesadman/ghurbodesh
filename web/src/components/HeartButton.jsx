import Icon from "./Icon";
import { useWishlist } from "../lib/WishlistContext";

// Heart that saves a hotel or heritage site to the traveller's wishlist
export default function HeartButton({ type, id, name, className = "" }) {
  const { isSaved, toggle } = useWishlist();
  const saved = isSaved(type, id);
  return (
    <button type="button" onClick={(e) => { e.preventDefault(); toggle(type, id); }} aria-pressed={saved}
      aria-label={`${saved ? "Remove" : "Save"} ${name || "this place"} ${saved ? "from" : "to"} your wishlist`}
      title={saved ? "Saved to your wishlist" : "Save to your wishlist"}
      className={`grid h-9 w-9 place-items-center rounded-full bg-surface/95 shadow-sm ring-1 ring-line transition hover:scale-110 ${className}`}>
      <Icon name="heart" size={18} strokeWidth={1.8} className={saved ? "fill-rejected text-rejected" : "text-muted"} />
    </button>
  );
}
