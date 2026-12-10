import Icon from "./Icon";

export default function Stars({ count, size = 14 }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-pending" aria-label={`${count} star hotel`}>
      {Array.from({ length: count }, (_, i) => <Icon key={i} name="star" size={size} strokeWidth={1.5} className="fill-current" />)}
    </span>
  );
}
