// Seeded demo accounts (api/seed.py). All use the same password.
export const DEMO_PASSWORD = "demo1234";
export const DEMO_ACCOUNTS = [
  { role: "Traveller", name: "Rahim Uddin", email: "rahim@example.com", note: "Trips to pay and review, a TravelMart shopping bag and a wishlist" },
  { role: "Front Desk Agent", name: "Kamal Uddin", email: "frontdesk@ghurbodesh.com", note: "Check guests in and out" },
  { role: "Front Desk Supervisor", name: "Shirin Sultana", email: "supervisor@ghurbodesh.com", note: "Check-in, plus cancel bookings, resend codes, move rooms" },
  { role: "Housekeeping", name: "Babul Mia", email: "housekeeping@ghurbodesh.com", note: "Mark rooms clean or under maintenance" },
  { role: "Accounts / Cashier", name: "Liton Das", email: "cashier@ghurbodesh.com", note: "Hotel payments, take payment at the desk" },
  { role: "Hotel manager", name: "Ayesha Siddiqua", email: "manager@ghurbodesh.com", note: "Publish room listings" },
  { role: "Tourism Board admin", name: "Shahana Parvin", email: "admin@ghurbodesh.com", note: "Approve or reject hotels" },
];

export default function DemoAccounts({ onPick, busy }) {
  return (
    <div className="space-y-2">
      {DEMO_ACCOUNTS.map((a) => (
        <button key={a.email} type="button" disabled={busy} onClick={() => onPick(a)}
          className="flex w-full items-center justify-between gap-3 rounded-[10px] border border-line px-4 py-3 text-left transition hover:border-brand hover:bg-brand-soft disabled:opacity-60">
          <span>
            <span className="block text-[14px] font-semibold text-ink">{a.role} <span className="font-normal text-muted">· {a.name}</span></span>
            <span className="block text-[12px] text-muted">{a.email} · {a.note}</span>
          </span>
          <span className="shrink-0 text-[13px] font-semibold text-brand">Sign in →</span>
        </button>
      ))}
    </div>
  );
}
