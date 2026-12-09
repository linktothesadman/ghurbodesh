// Fills the database with sample hotels, rooms and today's bookings.  Run: npm run seed
require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const Hotel = require("./models/Hotel");
const Room = require("./models/Room");
const Booking = require("./models/Booking");
const { dayRange } = require("./controllers/helpers");

const hotels = [
  {
    name: "Inani Shore Resort", slug: "inani-shore-resort", district: "Cox's Bazar",
    address: "Marine Drive, Inani, Ukhia", starRating: 5, guestRating: 8.9, reviewCount: 1240,
    amenities: ["Free Wi-Fi", "Pool", "Sea View", "Breakfast Included", "Airport Shuttle", "Spa", "Parking"],
    roomTypes: [{ type: "Deluxe", pricePerNight: 9500, capacity: 2 }, { type: "Suite", pricePerNight: 16000, capacity: 4 }],
    location: { lat: 21.2240, lng: 92.0435 },
    landmarks: [{ name: "Inani Beach", distanceKm: 0.3 }, { name: "Himchari National Park", distanceKm: 14 }, { name: "Cox's Bazar Airport", distanceKm: 26 }],
    distanceFromCenterKm: 24, approvalStatus: "approved",
  },
  {
    name: "Kolatoli Bay Hotel", slug: "kolatoli-bay-hotel", district: "Cox's Bazar",
    address: "Kolatoli Road, Cox's Bazar Sadar", starRating: 4, guestRating: 8.2, reviewCount: 860,
    amenities: ["Free Wi-Fi", "Sea View", "Breakfast Included", "Parking", "Restaurant"],
    roomTypes: [{ type: "Standard", pricePerNight: 4500, capacity: 2 }, { type: "Deluxe", pricePerNight: 6500, capacity: 3 }],
    location: { lat: 21.4190, lng: 91.9790 },
    landmarks: [{ name: "Kolatoli Beach", distanceKm: 0.2 }, { name: "Himchari National Park", distanceKm: 8 }, { name: "Cox's Bazar Airport", distanceKm: 4.5 }],
    distanceFromCenterKm: 2.5, approvalStatus: "approved",
  },
  {
    name: "Laboni Point Inn", slug: "laboni-point-inn", district: "Cox's Bazar",
    address: "Laboni Beach Point, Cox's Bazar Sadar", starRating: 3, guestRating: 7.6, reviewCount: 410,
    amenities: ["Free Wi-Fi", "Parking", "Restaurant"],
    roomTypes: [{ type: "Standard", pricePerNight: 2800, capacity: 2 }, { type: "Family", pricePerNight: 4200, capacity: 4 }],
    location: { lat: 21.4320, lng: 91.9700 },
    landmarks: [{ name: "Laboni Beach", distanceKm: 0.1 }, { name: "Burmese Market", distanceKm: 1.2 }, { name: "Cox's Bazar Airport", distanceKm: 2.8 }],
    distanceFromCenterKm: 0.8, approvalStatus: "approved",
  },
  {
    name: "Srimangal Tea Valley Resort", slug: "srimangal-tea-valley-resort", district: "Moulvibazar",
    address: "Radhanagar, Srimangal", starRating: 4, guestRating: 9.1, reviewCount: 530,
    amenities: ["Free Wi-Fi", "Pool", "Breakfast Included", "Garden", "Parking", "Bicycle Rental"],
    roomTypes: [{ type: "Cottage", pricePerNight: 7000, capacity: 3 }],
    location: { lat: 24.3065, lng: 91.7296 },
    landmarks: [{ name: "Lawachara National Park", distanceKm: 6 }, { name: "Srimangal Railway Station", distanceKm: 3.5 }],
    distanceFromCenterKm: 4, approvalStatus: "approved",
  },
  {
    name: "Nilgiri Cloud Retreat", slug: "nilgiri-cloud-retreat", district: "Bandarban",
    address: "Thanchi Road, Bandarban", starRating: 3, guestRating: 0, reviewCount: 0,
    amenities: ["Mountain View", "Restaurant"],
    roomTypes: [{ type: "Standard", pricePerNight: 3500, capacity: 2 }],
    location: { lat: 21.9070, lng: 92.3470 },
    landmarks: [{ name: "Nilgiri Hills", distanceKm: 1 }, { name: "Bandarban Town", distanceKm: 46 }],
    distanceFromCenterKm: 46, approvalStatus: "pending",
  },
];

const roomsFor = {
  "inani-shore-resort": [["101", "Deluxe", 1], ["102", "Deluxe", 1], ["103", "Deluxe", 1], ["201", "Suite", 2], ["202", "Suite", 2]],
  "kolatoli-bay-hotel": [["101", "Standard", 1], ["102", "Standard", 1], ["201", "Deluxe", 2], ["202", "Deluxe", 2]],
  "laboni-point-inn": [["11", "Standard", 1], ["12", "Standard", 1], ["21", "Family", 2]],
  "srimangal-tea-valley-resort": [["C1", "Cottage", 1], ["C2", "Cottage", 1], ["C3", "Cottage", 1]],
  "nilgiri-cloud-retreat": [["1", "Standard", 1]],
};

(async () => {
  await connectDB();
  await Promise.all([Hotel.deleteMany(), Room.deleteMany(), Booking.deleteMany()]);

  const created = await Hotel.insertMany(hotels);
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

  console.log(`Seeded ${created.length} hotels, rooms and 4 bookings`);
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
