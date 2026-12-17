import { useLanguage } from "../lib/LanguageContext";
import { Link } from "react-router-dom";
import Icon from "./Icon";
import SafeImage from "./SafeImage";
import HeartButton from "./HeartButton";
import { taka } from "../lib/format";

// One card for a hotel or a heritage site, with the wishlist heart
export default function PlaceCard({ place }) {
  const { t } = useLanguage();
  const hotel = place.itemType === "hotel";
  return (
    <article className="card flex flex-col overflow-hidden">
      <div className="relative">
        <SafeImage src={place.image} alt={place.name} icon={hotel ? "hotel" : "landmark"} className="h-36 w-full" />
        <HeartButton type={place.itemType} id={place.itemId} name={place.name} className="absolute right-3 top-3" />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-[15px] font-semibold text-ink">
          {hotel ? <Link to={`/hotels/${place.slug}`} className="hover:text-brand">{place.name}</Link> : place.name}
        </h3>
        <div className="mt-1 flex items-center gap-1 text-[13px] text-muted"><Icon name="pin" size={14} /> {t(place.district)}</div>
        {hotel ? (
          <div className="mt-auto flex items-center justify-between pt-3 text-[13px]">
            <span className="font-semibold text-brand">{place.startingPrice ? <>{t("From")} {taka(place.startingPrice)}<span className="font-normal text-muted"> {t("/ night")}</span></> : null}</span>
            {place.guestRating > 0 && <span className="rounded-[8px] bg-brand px-2 py-0.5 text-xs font-bold text-white" title="Guest rating out of 10">{place.guestRating.toFixed(1)}</span>}
          </div>
        ) : (
          <>
            {place.category && <span className="mt-3 w-fit rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-medium text-brand">{t(place.category)}</span>}
            <p className="mt-2 text-[13px] leading-relaxed text-muted">{place.description}</p>
          </>
        )}
      </div>
    </article>
  );
}
