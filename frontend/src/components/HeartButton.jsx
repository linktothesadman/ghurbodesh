import { Heart } from 'lucide-react';
import { useWishlist } from '../context/WishlistContext';

export default function HeartButton({ type, id }) {
  const { isSaved, toggle } = useWishlist();
  const saved = isSaved(type, id);
  return (
    <button
      onClick={() => toggle(type, id)}
      aria-pressed={saved}
      aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
      className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow transition hover:scale-110"
    >
      <Heart size={16} className={saved ? 'fill-danger text-danger' : 'text-gray-500'} />
    </button>
  );
}
