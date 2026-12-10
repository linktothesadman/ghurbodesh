import { useState } from 'react';
import { Landmark, MapPin, Star, Hotel } from 'lucide-react';
import HeartButton from './HeartButton';
import { money } from '../utils';

// One card for both hotels (type="hotel") and heritage sites (type="site").
export default function ItemCard({ type, id, name, district, images = [], price, rating, category, description }) {
  const [broken, setBroken] = useState(false);
  const src = images[0];
  const Icon = type === 'hotel' ? Hotel : Landmark;

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-white">
      <div className="relative h-36 bg-gradient-to-br from-brand-light to-[#cfe6db]">
        {src && !broken ? (
          <img src={src} alt={name} className="h-full w-full object-cover" onError={() => setBroken(true)} />
        ) : (
          <div className="flex h-full items-center justify-center text-brand/50"><Icon size={36} /></div>
        )}
        <div className="absolute right-3 top-3"><HeartButton type={type} id={id} /></div>
      </div>
      <div className="p-4">
        <div className="text-sm font-medium">{name}</div>
        <div className="mt-1 flex items-center gap-1 text-xs text-gray-500">
          <MapPin size={12} /> {district}
        </div>
        {type === 'hotel' ? (
          <div className="mt-3 flex items-center justify-between text-xs">
            <span className="font-medium text-brand">{price ? `From ${money(price)} / night` : ''}</span>
            {rating != null && (
              <span className="flex items-center gap-1"><Star size={12} className="fill-amber-400 text-amber-400" />{rating}</span>
            )}
          </div>
        ) : (
          <>
            <span className="mt-3 inline-block rounded bg-brand-light px-2 py-0.5 text-[10px] font-medium text-brand">{category}</span>
            <p className="mt-2 text-xs leading-relaxed text-gray-600">{description}</p>
          </>
        )}
      </div>
    </div>
  );
}
