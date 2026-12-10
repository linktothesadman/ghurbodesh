import { Link } from "react-router-dom";
import { useSession } from "../lib/SessionContext";

// One page that links to every screen, with the demo data each one needs
const SECTIONS = [
  {
    title: "Travellers",
    screens: [
      ["Verified hotels", "/hotels", "Filter by district, stars and price. Tap the heart to save, “Compare” to pick up to 3."],
      ["Hotel page", "/hotels/inani-shore-resort", "Rooms, verified reviews, amenities and nearby landmarks."],
      ["Side-by-side comparison", "/compare?ids=inani-shore-resort,kolatoli-bay-hotel,laboni-point-inn", "Rates, ratings, amenities and landmark distances, with the best values highlighted."],
      ["Verified guest reviews", "/hotels/inani-shore-resort/reviews", "Only guests who checked out can review."],
      ["Explore", "/explore", "Verified hotels and heritage sites with hearts."],
      ["Wishlist & destination planner", "/wishlist", "Saved places grouped by district."],
      ["Souvenir storefront", "/souvenirs", "Add local crafts to the bag; they are paid with the trip."],
      ["My trips", "/trips", "Upcoming and past bookings: pay, see receipts, write reviews."],
      ["Pay for a trip", "/trips/GD-PAY001/pay", "Card 4242 4242 4242 4242 works, a card ending 0002 is declined. bKash/Nagad OTP: 123456."],
      ["Receipt & invoice", "/receipts/TXNREV0030000", "Printable invoice for a paid stay."],
    ],
  },
  {
    title: "Hotel staff",
    screens: [
      ["Front-desk check-in", "/frontdesk", "Enter code 482913 (GD-PAY001, arrives today). Pay for it first to see “Paid online”."],
      ["Room listings (hotel manager)", "/manage/rooms", "Create, edit, publish and delete rooms. Published rooms set the prices travellers see."],
    ],
  },
  {
    title: "Tourism Board admin",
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
  "Admin approves Hotel Shanti Nibash → it shows on Hotels and Explore.",
  "Hotel manager publishes a room → its price shows on the hotel page and in Compare.",
  "Traveller (Rahim Uddin) saves places on Explore → Wishlist groups them by district.",
  "Traveller adds souvenirs, then pays for GD-PAY001 → receipt and invoice.",
  "Front desk enters 482913 → sees “Paid online” and the souvenirs, checks the guest in and out.",
  "Traveller reviews the stay from My trips → the verified rating updates on the hotel page and Compare.",
];

export default function DemoGuide() {
  const { user } = useSession();
  return (
    <div className="space-y-8">
      <div>
        <div className="eyebrow">CSE471 · Group 4</div>
        <h1 className="page-title mt-1">Demo guide</h1>
        <p className="mt-1 max-w-3xl text-[15px] text-muted">
          Every screen in GhurboDesh. Traveller pages act as the person picked at the top right
          ({user?.name || "Rahim Uddin"} now; Rahim Uddin has the demo trips). The demo data resets each time the app is restarted.
        </p>
      </div>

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
