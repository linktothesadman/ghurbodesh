const Hotel = require("../models/Hotel");
const AuditLog = require("../models/AuditLog");
const { findHotel, asyncHandler, httpError } = require("./helpers");
const { sendMail } = require("../utils/mailer");

const STATUSES = ["pending", "approved", "rejected"];
const LIST_FIELDS = "name slug district address applicationId owner approvalStatus createdAt reviewedAt rejectionReason starRating";

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Until login is added, the reviewer's name comes from a header (falls back to a generic label)
const reviewerName = (req) => String(req.get("x-admin-name") || "Tourism Board Admin").slice(0, 80);

// GET /api/admin/stats
// Numbers for the dashboard cards
exports.getStats = asyncHandler(async (req, res) => {
  const grouped = await Hotel.aggregate([{ $group: { _id: "$approvalStatus", count: { $sum: 1 } } }]);
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  grouped.forEach((g) => { if (g._id in counts) counts[g._id] = g.count; });
  res.json({
    success: true,
    stats: { total: counts.pending + counts.approved + counts.rejected, pending: counts.pending, verified: counts.approved, rejected: counts.rejected },
  });
});

// GET /api/admin/hotels?status=pending|approved|rejected|all&q=&page=1&limit=6
// Paged list of hotel applications, newest first, with search on hotel name, owner or location
exports.listHotels = asyncHandler(async (req, res) => {
  const status = req.query.status || "all";
  if (status !== "all" && !STATUSES.includes(status)) throw httpError(400, `status must be one of: all, ${STATUSES.join(", ")}`);
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 6));

  const filter = status === "all" ? {} : { approvalStatus: status };
  const q = String(req.query.q || "").trim();
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ name: rx }, { "owner.name": rx }, { district: rx }, { address: rx }, { applicationId: rx }];
  }

  // pending: newest submissions first; decided: newest decisions first
  const sort = status === "approved" || status === "rejected" ? { reviewedAt: -1, createdAt: -1 } : { createdAt: -1 };
  const [total, hotels] = await Promise.all([
    Hotel.countDocuments(filter),
    Hotel.find(filter).select(LIST_FIELDS).sort(sort).skip((page - 1) * limit).limit(limit),
  ]);
  res.json({ success: true, status, page, limit, total, pages: Math.max(1, Math.ceil(total / limit)), hotels });
});

// GET /api/admin/pending-hotels
// Shortcut used by the approval queue
exports.listPending = (req, res, next) => {
  req.query.status = "pending";
  return exports.listHotels(req, res, next);
};

// GET /api/admin/hotels/:idOrSlug
// Everything the reviewer needs: hotel info, owner contact, images, trade license and decision history
exports.getHotel = asyncHandler(async (req, res) => {
  const hotel = await findHotel(req.params.idOrSlug);
  const history = await AuditLog.find({ hotel: hotel._id }).sort({ createdAt: -1 }).limit(20);
  res.json({ success: true, hotel, history });
});

async function decide(req, res, decision) {
  const hotel = await findHotel(req.params.idOrSlug);
  if (hotel.approvalStatus !== "pending") throw httpError(409, `This application is already ${hotel.approvalStatus}`);

  const reason = String(req.body?.reason || "").trim();
  if (decision === "rejected" && reason.length < 5) throw httpError(400, "Give a reason for rejection (at least 5 characters)");

  const reviewer = reviewerName(req);
  // Only update if it is still pending, so two admins can't decide the same application at once
  const updated = await Hotel.findOneAndUpdate(
    { _id: hotel._id, approvalStatus: "pending" },
    {
      approvalStatus: decision,
      reviewedAt: new Date(),
      reviewedBy: reviewer,
      rejectionReason: decision === "rejected" ? reason : undefined,
    },
    { new: true, runValidators: true }
  );
  if (!updated) throw httpError(409, "This application was just reviewed by someone else");

  await AuditLog.create({
    action: decision === "approved" ? "hotel.approved" : "hotel.rejected",
    hotel: updated._id,
    hotelName: updated.name,
    applicationId: updated.applicationId,
    performedBy: reviewer,
    reason: decision === "rejected" ? reason : undefined,
  });

  // Notify the owner without making the admin wait for the email
  const subject = decision === "approved" ? `${updated.name} is now verified on GhurboDesh` : `Update on your GhurboDesh application ${updated.applicationId}`;
  const html =
    decision === "approved"
      ? `<p>Hello ${updated.owner?.name || ""},</p><p>Your hotel <b>${updated.name}</b> (${updated.applicationId}) has been approved. It is now visible to travellers on GhurboDesh.</p>`
      : `<p>Hello ${updated.owner?.name || ""},</p><p>Your application for <b>${updated.name}</b> (${updated.applicationId}) was not approved.</p><p><b>Reason:</b> ${reason.replace(/</g, "&lt;")}</p><p>You can update your details and apply again.</p>`;
  sendMail({ to: updated.owner?.email, subject, html });

  res.json({
    success: true,
    message: decision === "approved" ? `${updated.name} approved` : `${updated.name} rejected`,
    hotel: updated,
  });
}

// PATCH /api/admin/hotels/:idOrSlug/approve
exports.approveHotel = asyncHandler((req, res) => decide(req, res, "approved"));

// PATCH /api/admin/hotels/:idOrSlug/reject   { reason }
exports.rejectHotel = asyncHandler((req, res) => decide(req, res, "rejected"));

// GET /api/admin/audit-log?limit=50
exports.getAuditLog = asyncHandler(async (req, res) => {
  const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 50));
  const entries = await AuditLog.find().sort({ createdAt: -1 }).limit(limit);
  res.json({ success: true, count: entries.length, entries });
});
