// Fills the database with sample hotels, rooms and today's bookings.  Run: npm run seed
require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const Hotel = require("./models/Hotel");
const Room = require("./models/Room");
const Booking = require("./models/Booking");
const AuditLog = require("./models/AuditLog");
const { dayRange } = require("./controllers/helpers");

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
  reviewedBy: decided ? "Nusrat Jahan" : undefined,
  rejectionReason,
}));

const roomsFor = {
  "inani-shore-resort": [["101", "Deluxe", 1], ["102", "Deluxe", 1], ["103", "Deluxe", 1], ["201", "Suite", 2], ["202", "Suite", 2]],
  "kolatoli-bay-hotel": [["101", "Standard", 1], ["102", "Standard", 1], ["201", "Deluxe", 2], ["202", "Deluxe", 2]],
  "laboni-point-inn": [["11", "Standard", 1], ["12", "Standard", 1], ["21", "Family", 2]],
  "srimangal-tea-valley-resort": [["C1", "Cottage", 1], ["C2", "Cottage", 1], ["C3", "Cottage", 1]],
  "nilgiri-cloud-retreat": [["1", "Standard", 1]],
};

(async () => {
  await connectDB();
  await Promise.all([Hotel.deleteMany(), Room.deleteMany(), Booking.deleteMany(), AuditLog.deleteMany()]);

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
    { bookingRef: "GD-7Q2K9A", confirmationCode: "482917", hotel: inani._id, guestName: "Nusrat Jahan", phone: "01712345678", roomType: "Deluxe", guests: 2,
      checkInDate: today, checkOutDate: new Date(today.getTime() + 2 * day), totalAmount: 19000 },
    { bookingRef: "GD-M4XP2R", confirmationCode: "731045", hotel: inani._id, guestName: "Tanvir Ahmed", phone: "01898765432", roomType: "Suite", guests: 3,
      checkInDate: today, checkOutDate: new Date(today.getTime() + 3 * day), totalAmount: 48000 },
    { bookingRef: "GD-H8TC5W", confirmationCode: "905362", hotel: inani._id, guestName: "Farhana Rahman", phone: "01555123456", roomType: "Deluxe", guests: 1,
      checkInDate: new Date(today.getTime() + 5 * day), checkOutDate: new Date(today.getTime() + 7 * day), totalAmount: 19000 },
    { bookingRef: "GD-K3NV7D", confirmationCode: "264810", hotel: bySlug["kolatoli-bay-hotel"]._id, guestName: "Rafiq Islam", phone: "01911222333", roomType: "Standard", guests: 2,
      checkInDate: today, checkOutDate: new Date(today.getTime() + 1 * day), totalAmount: 4500 },
  ]);

  console.log(`Seeded ${created.length} hotels, ${apps.length} hotel applications, rooms and 4 bookings`);
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
