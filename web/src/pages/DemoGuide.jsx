import { Link, useNavigate } from "react-router-dom";
import { homeFor, ROLE_LABELS, useSession } from "../lib/SessionContext";
import DemoAccounts, { DEMO_PASSWORD } from "./auth/DemoAccounts";

// One page that links to every screen, with the demo data each one needs
const SECTIONS = [
  {
    title: "Travellers (sign in as Rahim Uddin)",
    screens: [
      ["Verified hotels", "/hotels", "Filter by district, stars and price. Tap the heart to save, “Compare” to pick up to 3."],
      ["Book a room", "/hotels/inani-shore-resort", "Pick dates and guests, then Book. Pay for it on My trips to get the check-in code (OTP)."],
      ["Inbox", "/inbox", "Every email the app sent you, including the check-in code (also delivered by Gmail when it is set up)."],
      ["Side-by-side comparison", "/compare?ids=inani-shore-resort,kolatoli-bay-hotel,laboni-point-inn", "Rates, ratings, amenities and landmark distances, with the best values highlighted."],
      ["Verified guest reviews", "/hotels/inani-shore-resort/reviews", "Only guests who checked out can review."],
      ["Explore", "/explore", "Verified hotels and heritage sites with hearts."],
      ["Wishlist & destination planner", "/wishlist", "Saved places grouped by district."],
      ["Souvenir storefront", "/souvenirs", "Add local crafts to the bag; they are paid with the trip."],
      ["My trips", "/trips", "Upcoming and past bookings: pay, cancel, email the code again, see receipts, write reviews after checking out."],
      ["Pay for a trip", "/trips/GD-PAY001/pay", "Card opens Stripe's test checkout (card 4242 4242 4242 4242). bKash/Nagad OTP: 123456. Paying sends the check-in code."],
      ["Receipt & invoice", "/receipts/TXNREV0030000", "Printable invoice for a paid stay."],
    ],
  },
  {
    title: "Hotel staff (front desk or hotel manager account)",
    screens: [
      ["Front-desk check-in", "/frontdesk", "Enter 482917 (Nusrat Jahan, paid, arrives today) or the code emailed after paying. Check in, then check out to let the guest review."],
      ["Hotel staff (hotel manager)", "/manage/staff", "Create a staff account with a role (agent, supervisor, housekeeping or cashier) and its hotels; change the role, disable, reset the password or remove it. New staff must choose their own password at first sign-in."],
      ["Booking tools (supervisor@ghurbodesh.com)", "/frontdesk/bookings", "Search GD-7Q2K9A: email the guest a new check-in code or cancel the booking. Check a guest in, then move them to another room."],
      ["Room status (housekeeping@ghurbodesh.com)", "/frontdesk/rooms", "Rooms guests checked out of wait here; mark them clean, or send a room to maintenance."],
      ["Payments (cashier@ghurbodesh.com)", "/frontdesk/payments", "See the hotel's payments and take a cash, card or bKash payment at the desk for GD-PAY001 or a walk-in."],
      ["Change password (any account)", "/account/password", "The lock button next to sign out."],
      ["Room listings (hotel manager)", "/manage/rooms", "Create, edit, publish and delete rooms. Published rooms set the prices travellers see."],
    ],
  },
  {
    title: "Tourism Board (admin account)",
    screens: [
      ["Dashboard", "/admin", "Counts of pending, verified and rejected hotels."],
      ["Pending applications", "/admin/applications", "Open one, check the trade license, approve or reject with a reason."],
      ["Application details", "/admin/hotels/hotel-shanti-nibash", "Approve it: it appears on Hotels and Explore at once."],
      ["Verified hotels", "/admin/verified", ""],
      ["Rejected hotels", "/admin/rejected", ""],
      ["Search all hotels", "/admin/all", ""],
    ],
  },
];

const FLOW = [
  "Sign in as the admin: approve Hotel Shanti Nibash → it shows on Hotels and Explore.",
  "Sign in as the hotel manager: publish a room → its price shows on the hotel page and in Compare.",
  "Sign in as Rahim Uddin: save places on Explore → Wishlist groups them by district.",
  "Traveller pays for GD-PAY001 (bKash OTP 123456) → receipt, and the check-in code arrives in the Inbox.",
  "Sign in as the front desk: enter that code within 10 minutes → sees “Paid online”, checks the guest in and out.",
  "Traveller reviews the stay from My trips → the verified rating updates on the hotel page and Compare.",
];

export default function DemoGuide() {
  const { user, login, signOut } = useSession();
  const navigate = useNavigate();
  const switchTo = async (a) => { signOut(); navigate(homeFor(await login(a.email, DEMO_PASSWORD))); };
  return (
    <div className="space-y-8">
      <div>
        <div className="eyebrow">CSE471 · Group 4</div>
        <h1 className="page-title mt-1">Demo guide</h1>
        <p className="mt-1 max-w-3xl text-[15px] text-muted">
          Every screen in GhurboDesh. Each role has its own account (password <code className="font-mono text-ink">{DEMO_PASSWORD}</code>);
          a page opened without the right account asks you to sign in. Everything you change is saved; double-click <code className="font-mono text-ink">reset-demo.bat</code> (or run <code className="font-mono text-ink">python3 scripts/start.py --reset</code>) to load the demo data again.
        </p>
      </div>

      <section className="card p-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-ink">Demo accounts</h2>
          <span className="text-[13px] text-muted">{user ? <>Signed in as <b className="text-ink">{user.name}</b> ({ROLE_LABELS[user.role]}). Pick another to switch.</> : "Not signed in. Pick an account to sign in."}</span>
        </div>
        <DemoAccounts onPick={switchTo} />
      </section>

      <section className="card p-5">
        <h2 className="text-lg font-semibold text-ink">Suggested walkthrough</h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[15px] text-ink-2">
          {FLOW.map((s) => <li key={s}>{s}</li>)}
        </ol>
      </section>

      {SECTIONS.map((s) => (
        <section key={s.title}>
          <h2 className="mb-3 text-lg font-semibold text-ink">{s.title}</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {s.screens.map(([name, to, note]) => (
              <Link key={to} to={to} className="card block p-4 transition-shadow hover:shadow-md">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold text-ink">{name}</span>
                  <span className="truncate font-mono text-[12px] text-muted">{to.split("?")[0]}</span>
                </div>
                {note && <p className="mt-1 text-[13px] text-muted">{note}</p>}
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
