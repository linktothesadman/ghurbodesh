// Fills the database with sample hotels, rooms, bookings, payments, reviews, room listings and souvenirs.  Run: npm run seed
require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const Hotel = require("./models/Hotel");
const Room = require("./models/Room");
const Booking = require("./models/Booking");
const AuditLog = require("./models/AuditLog");
const User = require("./models/User");
const Payment = require("./models/Payment");
const Review = require("./models/Review");
const RoomListing = require("./models/RoomListing");
const Souvenir = require("./models/Souvenir");
const Cart = require("./models/Cart");
const HeritageSite = require("./models/HeritageSite");
const Wishlist = require("./models/Wishlist");
const { dayRange } = require("./controllers/helpers");

const ADMIN_NAME = "Shahana Parvin"; // Tourism Board admin account

const hotels = [
  {
    name: "Inani Shore Resort", slug: "inani-shore-resort", district: "Cox's Bazar",
    address: "Marine Drive, Inani, Ukhia", starRating: 5, guestRating: 8.9, reviewCount: 1240,
    amenities: ["Free Wi-Fi", "Pool", "Sea View", "Breakfast Included", "Airport Shuttle", "Spa", "Parking"],
    roomTypes: [{ type: "Deluxe", pricePerNight: 9500, capacity: 2 }, { type: "Suite", pricePerNight: 16000, capacity: 4 }],
    location: { lat: 21.2240, lng: 92.0435 },
    landmarks: [{ name: "Inani Beach", distanceKm: 0.3 }, { name: "Himchari National Park", distanceKm: 14 }, { name: "Cox's Bazar Airport", distanceKm: 26 }],
    applicationId: "GD-0101", owner: { name: "Mahmud Hasan", phone: "01711000101", email: "mahmud.hasan@example.com" },
    tradeLicense: { number: "TRAD/0101/2026", validUntil: new Date("2027-06-30") },
    distanceFromCenterKm: 24, approvalStatus: "approved",
  },
  {
    name: "Kolatoli Bay Hotel", slug: "kolatoli-bay-hotel", district: "Cox's Bazar",
    address: "Kolatoli Road, Cox's Bazar Sadar", starRating: 4, guestRating: 8.2, reviewCount: 860,
    amenities: ["Free Wi-Fi", "Sea View", "Breakfast Included", "Parking", "Restaurant"],
    roomTypes: [{ type: "Standard", pricePerNight: 4500, capacity: 2 }, { type: "Deluxe", pricePerNight: 6500, capacity: 3 }],
    location: { lat: 21.4190, lng: 91.9790 },
    landmarks: [{ name: "Kolatoli Beach", distanceKm: 0.2 }, { name: "Himchari National Park", distanceKm: 8 }, { name: "Cox's Bazar Airport", distanceKm: 4.5 }],
    applicationId: "GD-0102", owner: { name: "Shirin Akter", phone: "01711000102", email: "shirin.akter@example.com" },
    tradeLicense: { number: "TRAD/0102/2026", validUntil: new Date("2027-03-31") },
    distanceFromCenterKm: 2.5, approvalStatus: "approved",
  },
  {
    name: "Laboni Point Inn", slug: "laboni-point-inn", district: "Cox's Bazar",
    address: "Laboni Beach Point, Cox's Bazar Sadar", starRating: 3, guestRating: 7.6, reviewCount: 410,
    amenities: ["Free Wi-Fi", "Parking", "Restaurant"],
    roomTypes: [{ type: "Standard", pricePerNight: 2800, capacity: 2 }, { type: "Family", pricePerNight: 4200, capacity: 4 }],
    location: { lat: 21.4320, lng: 91.9700 },
    landmarks: [{ name: "Laboni Beach", distanceKm: 0.1 }, { name: "Burmese Market", distanceKm: 1.2 }, { name: "Cox's Bazar Airport", distanceKm: 2.8 }],
    applicationId: "GD-0103", owner: { name: "Abdul Karim", phone: "01711000103", email: "abdul.karim@example.com" },
    tradeLicense: { number: "TRAD/0103/2026", validUntil: new Date("2027-01-31") },
    distanceFromCenterKm: 0.8, approvalStatus: "approved",
  },
  {
    name: "Srimangal Tea Valley Resort", slug: "srimangal-tea-valley-resort", district: "Moulvibazar",
    address: "Radhanagar, Srimangal", starRating: 4, guestRating: 9.1, reviewCount: 530,
    amenities: ["Free Wi-Fi", "Pool", "Breakfast Included", "Garden", "Parking", "Bicycle Rental"],
    roomTypes: [{ type: "Cottage", pricePerNight: 7000, capacity: 3 }],
    location: { lat: 24.3065, lng: 91.7296 },
    landmarks: [{ name: "Lawachara National Park", distanceKm: 6 }, { name: "Srimangal Railway Station", distanceKm: 3.5 }],
    applicationId: "GD-0104", owner: { name: "Joya Das", phone: "01711000104", email: "joya.das@example.com" },
    tradeLicense: { number: "TRAD/0104/2026", validUntil: new Date("2027-06-30") },
    distanceFromCenterKm: 4, approvalStatus: "approved",
  },
  {
    name: "Nilgiri Cloud Retreat", slug: "nilgiri-cloud-retreat", district: "Bandarban",
    address: "Thanchi Road, Bandarban", starRating: 3, guestRating: 0, reviewCount: 0,
    amenities: ["Mountain View", "Restaurant"],
    roomTypes: [{ type: "Standard", pricePerNight: 3500, capacity: 2 }],
    location: { lat: 21.9070, lng: 92.3470 },
    landmarks: [{ name: "Nilgiri Hills", distanceKm: 1 }, { name: "Bandarban Town", distanceKm: 46 }],
    applicationId: "GD-0105", owner: { name: "Mong Marma", phone: "01711000105", email: "mong.marma@example.com" },
    tradeLicense: { number: "TRAD/0105/2026", validUntil: new Date("2027-12-31") },
    distanceFromCenterKm: 46, approvalStatus: "pending",
  },
];

// Applications shown in the Hotel Approval Portal (from the Figma design)
// [applicationId, name, owner, district, address, submitted (Nov 2026), status, decided]
const applications = [
  ["GD-0121", "Hotel Shanti Nibash", "Rahim Uddin", "Cox's Bazar", "Sugandha Point, Kolatoli Road, Cox's Bazar", 10, "pending"],
  ["GD-0120", "Meghna Riverside Hotel", "Farhana Islam", "Chandpur", "Boro Station Road, Chandpur Sadar", 9, "pending"],
  ["GD-0119", "Paharika Hill Retreat", "Tanvir Ahmed", "Bandarban", "Chimbuk Road, Bandarban Sadar", 9, "pending"],
  ["GD-0118", "Surma Garden Hotel", "Nadia Akter", "Sylhet", "Zindabazar, Sylhet Sadar", 8, "approved", 8],
  ["GD-0117", "Bay Breeze Inn", "Kamal Hossain", "Chattogram", "Patenga Road, Chattogram", 8, "pending"],
  ["GD-0116", "Padma View Hotel", "Shahidul Alam", "Rajshahi", "Padma Residential Area, Rajshahi", 7, "rejected", 7, "Trade license is unclear. Please upload a readable copy."],
  ["GD-0115", "Tea Valley Lodge", "Sadia Rahman", "Moulvibazar", "Bhanugach Road, Sreemangal", 7, "pending"],
  ["GD-0114", "Green Bengal Suites", "Imran Hasan", "Dhaka", "Road 11, Banani, Dhaka", 6, "pending"],
  ["GD-0113", "Bengal Grand Hotel", "Rubina Chowdhury", "Dhaka", "Kemal Ataturk Avenue, Banani, Dhaka", 5, "approved", 7],
  ["GD-0112", "Royal Kuakata Inn", "Jahid Hasan", "Patuakhali", "Beach Road, Kuakata", 4, "approved", 6],
  ["GD-0111", "Sundarban Eco Stay", "Mitali Roy", "Khulna", "Mongla Port Road, Khulna", 3, "approved", 5],
  ["GD-0110", "North Star Residence", "Arif Rahman", "Rangpur", "Station Road, Rangpur", 2, "approved", 4],
  ["GD-0108", "City Comfort Inn", "Habib Ullah", "Dhaka", "Motijheel C/A, Dhaka", 2, "rejected", 6, "Address could not be verified."],
  ["GD-0107", "Sea Pearl Residence", "Selina Parvin", "Cox's Bazar", "Hotel Motel Zone, Cox's Bazar", 1, "rejected", 4, "Trade license has expired."],
  ["GD-0106", "Hill View Guest House", "Prodip Chakma", "Rangamati", "Reserve Bazar, Rangamati", 1, "rejected", 3, "Photos do not match the property address."],
].map(([applicationId, name, owner, district, address, submitted, approvalStatus, decided, rejectionReason], i) => ({
  name,
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  applicationId,
  district,
  address,
  starRating: 3 + (i % 2),
  amenities: ["Free Wi-Fi", "Parking", "Restaurant"],
  roomTypes: [{ type: "Standard", pricePerNight: 3000 + i * 250, capacity: 2 }],
  owner: { name: owner, phone: `0181100${String(121 - i).padStart(4, "0")}`, email: `${owner.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com` },
  tradeLicense: { number: `TRAD/${applicationId.slice(3)}/2026`, validUntil: new Date("2027-06-30") },
  approvalStatus,
  createdAt: new Date(`2026-11-${String(submitted).padStart(2, "0")}T10:00:00+06:00`),
  reviewedAt: decided ? new Date(`2026-11-${String(decided).padStart(2, "0")}T15:00:00+06:00`) : undefined,
  reviewedBy: decided ? ADMIN_NAME : undefined,
  rejectionReason,
}));

const roomsFor = {
  "inani-shore-resort": [["101", "Deluxe", 1], ["102", "Deluxe", 1], ["103", "Deluxe", 1], ["201", "Suite", 2], ["202", "Suite", 2]],
  "kolatoli-bay-hotel": [["101", "Standard", 1], ["102", "Standard", 1], ["201", "Deluxe", 2], ["202", "Deluxe", 2]],
  "laboni-point-inn": [["11", "Standard", 1], ["12", "Standard", 1], ["21", "Family", 2]],
  "srimangal-tea-valley-resort": [["C1", "Cottage", 1], ["C2", "Cottage", 1], ["C3", "Cottage", 1]],
  "nilgiri-cloud-retreat": [["1", "Standard", 1]],
};

// Every demo account uses the same password so the demo is easy to run
const DEMO_PASSWORD = "demo1234";
const users = [
  { name: "Rahim Uddin", email: "rahim@example.com", phone: "01711000001", role: "traveller" },
  { name: "Karim Hossain", email: "karim@example.com", phone: "01711000002", role: "traveller" },
  { name: "Nusrat Jahan", email: "nusrat@example.com", phone: "01712345678", role: "traveller" },
  { name: "Tanvir Ahmed", email: "tanvir@example.com", phone: "01898765432", role: "traveller" },
  { name: "Farhana Rahman", email: "farhana@example.com", phone: "01555123456", role: "traveller" },
  { name: "Rafiq Islam", email: "rafiq@example.com", phone: "01911222333", role: "traveller" },
  { name: "Ayesha Siddiqua", email: "manager@ghurbodesh.com", phone: "01711000009", role: "hotel_manager" },
  { name: "Kamal Uddin", email: "frontdesk@ghurbodesh.com", phone: "01711000010", role: "frontdesk" },
  { name: "Rupa Akter", email: "merchant@ghurbodesh.com", phone: "01711000011", role: "merchant" },
  { name: ADMIN_NAME, email: "admin@ghurbodesh.com", phone: "01711000012", role: "admin" },
];

const img = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=600&q=80`;

// Property & Room Listings (Farzad) – [name, type, rate, capacity, amenities, description, image, status]
const roomListings = [
  ["Tea Garden Suite", "Suite", 8500, 3, ["Wi-Fi", "Air conditioning", "Breakfast"], "Spacious suite with a private balcony over the tea garden and morning breakfast.", "1590490360182-c33d57733427", "published"],
  ["Heritage Double Room", "Double", 5200, 2, ["Wi-Fi", "Air conditioning", "Balcony"], "Classic double room with courtyard views.", "1566665797739-1674de7a421a", "published"],
  ["Family Courtyard Room", "Family", 9800, 5, ["Wi-Fi", "Air conditioning", "Kitchenette", "Parking"], "Large family room with a kitchenette and parking.", "1582719478250-c89cae4dc85b", "draft"],
  ["Standard Single Room", "Single", 3000, 1, ["Wi-Fi", "Air conditioning"], "Cosy room for solo travellers with fast Wi-Fi.", "1631049307264-da0ec9d70304", "published"],
  ["Garden View Twin Room", "Twin", 4600, 2, ["Wi-Fi", "Air conditioning"], "Twin beds overlooking the garden.", "1595576508898-0ad5c879a061", "published"],
  ["Executive Corner Suite", "Suite", 12000, 4, ["Wi-Fi", "Air conditioning", "Breakfast"], "Corner suite with a work desk and breakfast.", "1618773928121-c32242e63f39", "draft"],
];

// Local Souvenir Storefront (Farzad) – prices in BDT
const souvenirs = [
  ["Terracotta elephant", "Pottery", "Dhaka", 650, 20, "Clay", "Hand-moulded terracotta elephant made by Dhamrai artisans.", "1610701596007-11502861dcfa", true],
  ["Handwoven jute basket", "Weaving", "Tangail", 850, 15, "Jute", "Golden jute storage basket woven by rural cooperatives.", "1595408076683-5d11691724c7", true],
  ["Nakshi kantha quilt", "Textiles", "Jashore", 2400, 12, "Embroidery", "Hand-stitched cotton quilt with folk motifs.", "1584917865442-de89df76afd3", true],
  ["Jamdani woven scarf", "Textiles", "Narayanganj", 3200, 10, "Muslin", "Fine handloom Jamdani scarf from Sonargaon.", "1606760227091-3dd870d97f1d", false],
  ["Brass rickshaw miniature", "Crafts", "Dhaka", 1200, 18, "Metalwork", "Hand-assembled brass rickshaw keepsake.", "1513519245088-0e12902e5a38", false],
  ["Shital Pati woven mat", "Weaving", "Sylhet", 950, 14, "Cane", "Cool murta-cane floor mat woven in Sylhet.", "1540932239986-30128078f3c5", false],
];

// Wishlist & Destination Planner (Tirtho) – [code, name, district, category, description]
const heritageSites = [
  ["HS-01", "Lalbagh Fort", "Dhaka", "Mughal fort", "17th-century Mughal fort complex in old Dhaka with a mosque, tomb and gardens."],
  ["HS-02", "Ahsan Manzil", "Dhaka", "Palace museum", "The pink riverside palace of the Nawabs of Dhaka, now a national museum."],
  ["HS-03", "Sixty Dome Mosque", "Bagerhat", "UNESCO World Heritage", "15th-century mosque city of Khan Jahan Ali, a UNESCO World Heritage Site."],
  ["HS-04", "Paharpur Buddhist Vihara", "Naogaon", "UNESCO World Heritage", "Ruins of a large 8th-century Buddhist monastery, a UNESCO World Heritage Site."],
  ["HS-05", "Kantajew Temple", "Dinajpur", "Terracotta temple", "18th-century Hindu temple famous for its detailed terracotta panels."],
  ["HS-06", "Mainamati Ruins", "Cumilla", "Archaeological site", "Buddhist-era monasteries and mounds scattered across the Lalmai hills."],
  ["HS-07", "Ramu Buddhist Temples", "Cox's Bazar", "Buddhist heritage", "Centuries-old Buddhist monasteries and the giant reclining Buddha of Ramu."],
  ["HS-08", "Lawachara National Park", "Moulvibazar", "Rainforest", "Evergreen forest beside the tea gardens, home to hoolock gibbons."],
  ["HS-09", "Buddha Dhatu Jadi", "Bandarban", "Golden temple", "Hilltop Theravada temple built in the Myanmar style above Bandarban town."],
];

(async () => {
  await connectDB();
  await Promise.all([Hotel, Room, Booking, AuditLog, User, Payment, Review, RoomListing, Souvenir, Cart, HeritageSite, Wishlist].map((M) => M.deleteMany()));
  const accounts = await Promise.all(users.map(async (u) => { const user = new User(u); await user.setPassword(DEMO_PASSWORD); return user; }));
  const people = Object.fromEntries((await User.insertMany(accounts)).map((u) => [u.name, u]));

  const created = await Hotel.insertMany(hotels);
  const apps = await Hotel.insertMany(applications, { timestamps: false });
  await AuditLog.insertMany(
    apps.filter((h) => h.approvalStatus !== "pending").map((h) => ({
      action: h.approvalStatus === "approved" ? "hotel.approved" : "hotel.rejected",
      hotel: h._id, hotelName: h.name, applicationId: h.applicationId,
      performedBy: h.reviewedBy, reason: h.rejectionReason, createdAt: h.reviewedAt,
    }))
  );
  const bySlug = Object.fromEntries(created.map((h) => [h.slug, h]));

  for (const [slug, list] of Object.entries(roomsFor)) {
    await Room.insertMany(list.map(([roomNumber, type, floor]) => ({ hotel: bySlug[slug]._id, roomNumber, type, floor })));
  }
  // one room under maintenance so the room board shows more than one status
  await Room.updateOne({ hotel: bySlug["inani-shore-resort"]._id, roomNumber: "103" }, { status: "maintenance" });

  const { start: today } = dayRange();
  const day = 24 * 60 * 60 * 1000;
  const inani = bySlug["inani-shore-resort"];
  await Booking.insertMany([
    { bookingRef: "GD-7Q2K9A", confirmationCode: "482917", hotel: inani._id, user: people["Nusrat Jahan"]._id, guestName: "Nusrat Jahan", phone: "01712345678", roomType: "Deluxe", guests: 2,
      checkInDate: today, checkOutDate: new Date(today.getTime() + 2 * day), totalAmount: 19000 },
    { bookingRef: "GD-M4XP2R", confirmationCode: "731045", hotel: inani._id, user: people["Tanvir Ahmed"]._id, guestName: "Tanvir Ahmed", phone: "01898765432", roomType: "Suite", guests: 3,
      checkInDate: today, checkOutDate: new Date(today.getTime() + 3 * day), totalAmount: 48000 },
    { bookingRef: "GD-H8TC5W", confirmationCode: "905362", hotel: inani._id, user: people["Farhana Rahman"]._id, guestName: "Farhana Rahman", phone: "01555123456", roomType: "Deluxe", guests: 1,
      checkInDate: new Date(today.getTime() + 5 * day), checkOutDate: new Date(today.getTime() + 7 * day), totalAmount: 19000 },
    { bookingRef: "GD-K3NV7D", confirmationCode: "264810", hotel: bySlug["kolatoli-bay-hotel"]._id, user: people["Rafiq Islam"]._id, guestName: "Rafiq Islam", phone: "01911222333", roomType: "Standard", guests: 2,
      checkInDate: today, checkOutDate: new Date(today.getTime() + 1 * day), totalAmount: 4500 },
  ]);

  // Payment & review demo trips (Nafiul) for Rahim Uddin and other guests at Inani Shore Resort
  const at = (days) => new Date(today.getTime() + days * day);
  const rahim = people["Rahim Uddin"];
  const trip = (bookingRef, confirmationCode, user, roomType, guests, from, nights, rate, extra = {}) => ({
    bookingRef, confirmationCode, user: user._id, hotel: inani._id, guestName: user.name, phone: user.phone, roomType, guests,
    checkInDate: at(from), checkOutDate: at(from + nights), totalAmount: rate * nights, ...extra,
  });
  const past = (from, nights) => ({ status: "checked_out", paymentStatus: "paid", paidAt: at(from - 10), checkedInAt: at(from), checkedOutAt: at(from + nights) });
  const trips = await Booking.insertMany([
    trip("GD-PAY001", "482913", rahim, "Deluxe", 2, 0, 3, 9500),
    trip("GD-PAY002", "739104", rahim, "Suite", 2, 15, 2, 16000),
    trip("GD-REV003", "115577", rahim, "Deluxe", 2, -45, 3, 9500, past(-45, 3)),
    trip("GD-REV004", "660214", rahim, "Deluxe", 1, 26, 2, 9500, { paymentStatus: "paid", paidAt: at(-3) }),
    trip("GD-REV005", "300111", people["Karim Hossain"], "Deluxe", 2, -70, 3, 9500, past(-70, 3)),
    trip("GD-REV006", "300222", people["Nusrat Jahan"], "Deluxe", 2, -66, 3, 9500, past(-66, 3)),
    trip("GD-REV007", "300333", people["Tanvir Ahmed"], "Suite", 2, -62, 2, 16000, past(-62, 2)),
  ]);
  let invoice = 100001;
  for (const b of trips.filter((t) => t.paymentStatus === "paid")) {
    await Payment.create({
      transactionId: `TXN${b.bookingRef.slice(3)}0000`, invoiceNo: `INV-${invoice++}`, booking: b._id, user: b.user, method: "card",
      paymentReference: "Card ending 4242", amount: b.totalAmount, status: "success", createdAt: b.paidAt,
      items: [{ description: `${b.roomType} – ${inani.name}`, qty: b.nights, rate: b.totalAmount / b.nights, amount: b.totalAmount }],
    });
  }
  const reviewed = [["GD-REV005", 5, "Very neat and clean, and the staff were friendly.", -55], ["GD-REV006", 4, "Lovely sea view and tasty breakfast.", -56], ["GD-REV007", 5, "Great location, will visit again.", -57]];
  for (const [ref, rating, comment, when] of reviewed) {
    const b = trips.find((t) => t.bookingRef === ref);
    await Review.create({ booking: b._id, hotel: inani._id, user: b.user, rating, comment, createdAt: at(when) });
  }
  await Review.refreshHotelRating(inani._id);

  // Room listings and souvenirs (Farzad)
  await RoomListing.insertMany(roomListings.map(([roomName, roomType, baseRate, guestCapacity, amenities, description, image, status]) => ({
    hotel: bySlug["srimangal-tea-valley-resort"]._id, roomName, roomType, baseRate, guestCapacity, amenities, description, imageUrl: img(image), status,
  })));
  const crafts = await Souvenir.insertMany(souvenirs.map(([name, category, district, price, stock, tag, description, image, isFeatured]) => ({
    name, category, district, price, stock, tag, description, imageUrl: img(image), isFeatured,
  })));
  await Cart.create({ user: rahim._id, items: [{ product: crafts[0]._id, quantity: 1 }, { product: crafts[1]._id, quantity: 1 }] });

  const sites = await HeritageSite.insertMany(heritageSites.map(([code, name, district, category, description]) => ({
    code, name, district, category, description, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  })));
  const site = (code) => sites.find((x) => x.code === code)._id;
  const ago = (days) => new Date(Date.now() - days * 864e5);
  await Wishlist.create({ user: rahim._id, items: [
    { itemType: "hotel", item: inani._id, savedAt: ago(6) },
    { itemType: "site", item: site("HS-07"), savedAt: ago(5) },
    { itemType: "site", item: site("HS-01"), savedAt: ago(2) },
  ] });

  console.log(`Seeded ${created.length} hotels, ${apps.length} hotel applications, ${users.length} users, ${4 + trips.length} bookings, ` +
    `${reviewed.length} reviews, ${roomListings.length} room listings, ${souvenirs.length} souvenirs and ${sites.length} heritage sites`);
  console.log(`Demo accounts (password ${DEMO_PASSWORD}): ${users.filter((u) => u.role !== "traveller" || u.email === "rahim@example.com").map((u) => u.email).join(", ")}`);
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
