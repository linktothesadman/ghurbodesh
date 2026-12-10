const mongoose = require("mongoose");
const Hotel = require("../models/Hotel");
const HeritageSite = require("../models/HeritageSite");
const Wishlist = require("../models/Wishlist");
const RoomListing = require("../models/RoomListing");
const { asyncHandler, httpError } = require("./helpers");

const TYPES = ["hotel", "site"];
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const byIdOrSlug = (key) => (mongoose.isValidObjectId(key) ? { _id: key } : { slug: String(key).toLowerCase() });

// Only approved hotels are public, so only they can be saved or shown
async function findItem(itemType, key) {
  if (!TYPES.includes(itemType)) throw httpError(400, "itemType must be 'hotel' or 'site'");
  if (!key) throw httpError(400, "itemId is required");
  const item = itemType === "hotel"
    ? await Hotel.findOne({ ...byIdOrSlug(key), approvalStatus: "approved" })
    : await HeritageSite.findOne(byIdOrSlug(key));
  if (!item) throw httpError(404, itemType === "hotel" ? "Hotel not found" : "Heritage site not found");
  return item;
}

// Lowest price per hotel: published room listings, else the room types from the application
async function startingPrices(hotels) {
  const listed = await RoomListing.aggregate([
    { $match: { hotel: { $in: hotels.map((h) => h._id) }, status: "published" } },
    { $group: { _id: "$hotel", min: { $min: "$baseRate" } } },
  ]);
  const fromListings = new Map(listed.map((l) => [String(l._id), l.min]));
  return (h) => fromListings.get(String(h._id)) ?? (h.roomTypes.length ? Math.min(...h.roomTypes.map((r) => r.pricePerNight)) : null);
}

const siteCard = (s) => ({ itemType: "site", itemId: String(s._id), slug: s.slug, name: s.name, district: s.district, category: s.category, description: s.description, image: s.imageUrl || null });
const hotelCard = (h, price) => ({ itemType: "hotel", itemId: String(h._id), slug: h.slug, name: h.name, district: h.district, starRating: h.starRating, guestRating: h.guestRating, startingPrice: price(h), image: h.images?.[0] || null });

// The wishlist with full details, newest first, and grouped by district for the planner
async function present(wishlist) {
  const entries = wishlist?.items || [];
  const ids = (type) => entries.filter((e) => e.itemType === type).map((e) => e.item);
  const [hotels, sites] = await Promise.all([
    Hotel.find({ _id: { $in: ids("hotel") }, approvalStatus: "approved" }),
    HeritageSite.find({ _id: { $in: ids("site") } }),
  ]);
  const price = await startingPrices(hotels);
  const cards = new Map([...hotels.map((h) => [`hotel:${h._id}`, hotelCard(h, price)]), ...sites.map((s) => [`site:${s._id}`, siteCard(s)])]);

  const items = entries
    .map((e) => cards.get(`${e.itemType}:${e.item}`) && { ...cards.get(`${e.itemType}:${e.item}`), savedAt: e.savedAt })
    .filter(Boolean) // a hotel that is no longer approved drops out
    .sort((a, b) => b.savedAt - a.savedAt);

  const districts = {};
  for (const i of items) {
    const d = (districts[i.district] ||= { district: i.district, hotels: 0, sites: 0, items: [] });
    d[i.itemType === "hotel" ? "hotels" : "sites"] += 1;
    d.items.push(i);
  }
  const plan = Object.values(districts).sort((a, b) => b.items.length - a.items.length || a.district.localeCompare(b.district));

  return { count: items.length, districtCount: plan.length, items, plan };
}

// API 6.1  GET /api/sites?q=&district=
// Heritage sites for the explore page
exports.listSites = asyncHandler(async (req, res) => {
  const filter = {};
  const q = String(req.query.q || "").trim();
  if (q) filter.$or = [{ name: new RegExp(escapeRegex(q), "i") }, { district: new RegExp(escapeRegex(q), "i") }];
  if (req.query.district) filter.district = new RegExp(`^${escapeRegex(req.query.district)}$`, "i");
  const sites = await HeritageSite.find(filter).sort({ name: 1 });
  res.json({ success: true, count: sites.length, sites });
});

// API 6.2  GET /api/sites/:idOrSlug
exports.getSite = asyncHandler(async (req, res) => {
  res.json({ success: true, site: await findItem("site", req.params.idOrSlug) });
});

// API 6.3  GET /api/wishlist
exports.getWishlist = asyncHandler(async (req, res) => {
  const wishlist = await Wishlist.findOne({ user: req.user._id });
  res.json({ success: true, wishlist: await present(wishlist) });
});

// API 6.4  POST /api/wishlist   { itemType: "hotel" | "site", itemId: id or slug }
// Saving the same place twice keeps one entry
exports.addToWishlist = asyncHandler(async (req, res) => {
  const { itemType, itemId } = req.body || {};
  const item = await findItem(itemType, itemId);
  await Wishlist.updateOne({ user: req.user._id }, { $setOnInsert: { user: req.user._id, items: [] } }, { upsert: true });
  const added = await Wishlist.updateOne(
    { user: req.user._id, items: { $not: { $elemMatch: { itemType, item: item._id } } } },
    { $push: { items: { itemType, item: item._id, savedAt: new Date() } } }
  );
  const wishlist = await present(await Wishlist.findOne({ user: req.user._id }));
  res.status(added.modifiedCount ? 201 : 200).json({ success: true, message: added.modifiedCount ? `${item.name} saved to your wishlist` : `${item.name} is already in your wishlist`, wishlist });
});

// API 6.5  DELETE /api/wishlist/:itemType/:itemId
exports.removeFromWishlist = asyncHandler(async (req, res) => {
  const { itemType, itemId } = req.params;
  if (!TYPES.includes(itemType)) throw httpError(400, "itemType must be 'hotel' or 'site'");
  const Model = itemType === "hotel" ? Hotel : HeritageSite;
  const item = await Model.findOne(byIdOrSlug(itemId));
  if (item) await Wishlist.updateOne({ user: req.user._id }, { $pull: { items: { itemType, item: item._id } } });
  const wishlist = await present(await Wishlist.findOne({ user: req.user._id }));
  res.json({ success: true, message: "Removed from your wishlist", wishlist });
});
