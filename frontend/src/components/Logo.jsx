export default function Logo({ subtitle = 'HOTEL APPROVAL PORTAL' }) {
  return (
    <div>
      <div className="text-lg font-semibold tracking-tight text-brand">GhurboDesh</div>
      {subtitle && <div className="mt-0.5 text-[9px] tracking-wider text-gray-500">{subtitle}</div>}
    </div>
  );
}
