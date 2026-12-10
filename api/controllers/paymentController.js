const crypto = require("crypto");
const Booking = require("../models/Booking");
const Payment = require("../models/Payment");
const Cart = require("../models/Cart");
const Souvenir = require("../models/Souvenir");
const { asyncHandler, httpError } = require("./helpers");
const { findOwnBooking } = require("./bookingLookup");
const { sendMail } = require("../utils/mailer");

// Demo Payment Gateway & Receipt Generator. No real money moves: the mock gateway approves or
// declines based on the test details below.
//   card: any valid card; a number ending in 0002 is declined
//   mfs:  bKash / Nagad / Rocket / Upay; OTP 123456 approves, anything else is declined
//   bank: any account; an account ending in 0000 has insufficient balance
const METHODS = ["card", "mfs", "bank"];
const MFS_OPERATORS = ["bkash", "nagad", "rocket", "upay"];
const GATEWAY_DELAY_MS = Number(process.env.PAYMENT_DELAY_MS ?? 1200);

const fmtDate = (d) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
const str = (v) => (v === undefined || v === null ? "" : String(v).trim());

function validateDetails(method, data) {
  if (method === "card") {
    const number = str(data.cardNumber).replace(/[\s-]/g, "");
    const m = str(data.expiry).match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
    if (!str(data.cardholderName)) return "Cardholder name is required";
    if (!/^\d{13,19}$/.test(number)) return "Card number must be 13 to 19 digits";
    if (!m) return "Expiry must be in MM/YY format";
    const now = new Date();
    if (2000 + Number(m[2]) < now.getFullYear() || (2000 + Number(m[2]) === now.getFullYear() && Number(m[1]) < now.getMonth() + 1)) return "Card has expired";
    if (!/^\d{3,4}$/.test(str(data.cvv))) return "CVV must be 3 or 4 digits";
  } else if (method === "mfs") {
    if (!MFS_OPERATORS.includes(str(data.operator).toLowerCase())) return "Operator must be one of: bKash, Nagad, Rocket, Upay";
    if (!/^01[3-9]\d{8}$/.test(str(data.number))) return "Enter a valid 11-digit Bangladeshi mobile number";
    if (!/^\d{6}$/.test(str(data.otp))) return "OTP must be 6 digits";
  } else if (method === "bank") {
    if (!str(data.bankName)) return "Bank name is required";
    if (!/^\d{8,20}$/.test(str(data.accountNumber))) return "Account number must be 8 to 20 digits";
    if (!str(data.branch)) return "Branch is required";
  }
  return null;
}

function mockGateway(method, data) {
  if (method === "card") {
    const number = str(data.cardNumber).replace(/[\s-]/g, "");
    const reference = `Card ending ${number.slice(-4)}`;
    return number.endsWith("0002") ? { approved: false, reason: "Card declined by issuer (insufficient funds)", reference } : { approved: true, reference };
  }
  if (method === "mfs") {
    const number = str(data.number);
    const reference = `${str(data.operator).toLowerCase()} ${number.slice(0, 3)}******${number.slice(-2)}`;
    return str(data.otp) === "123456" ? { approved: true, reference } : { approved: false, reason: "Invalid OTP", reference };
  }
  const account = str(data.accountNumber);
  const reference = `${str(data.bankName)} A/C ending ${account.slice(-4)}`;
  return account.endsWith("0000") ? { approved: false, reason: "Bank account has insufficient balance", reference } : { approved: true, reference };
}

// Bill lines for a booking: the room, souvenirs already on it, and (optionally) the guest's bag
function billLines(booking, bagLines = []) {
  const nights = booking.nights;
  const lines = [{
    description: `${booking.roomType} – ${booking.hotel.name} (${fmtDate(booking.checkInDate)} to ${fmtDate(booking.checkOutDate)})`,
    qty: nights,
    rate: Math.round((booking.totalAmount || 0) / nights),
    amount: booking.totalAmount || 0,
  }];
  for (const s of [...booking.souvenirs, ...bagLines]) {
    lines.push({ description: `Souvenir: ${s.name}`, qty: s.quantity, rate: s.price, amount: s.price * s.quantity });
  }
  return lines;
}

// The guest's souvenir bag as bill lines
async function bagFor(user) {
  const cart = await Cart.findOne({ user: user._id }).populate("items.product");
  const items = (cart?.items || []).filter((i) => i.product);
  return items.map((i) => ({ product: i.product._id, name: i.product.name, quantity: i.quantity, price: i.product.price, stock: i.product.stock }));
}
const sum = (lines) => lines.reduce((t, l) => t + l.amount, 0);

async function receiptFor(payment) {
  await payment.populate([{ path: "booking", populate: { path: "hotel", select: "name slug district" } }, { path: "user", select: "name email" }]);
  const b = payment.booking;
  return {
    invoiceNo: payment.invoiceNo,
    date: payment.createdAt,
    transactionId: payment.transactionId,
    bookingId: b._id,
    bookingRef: b.bookingRef,
    hotel: b.hotel?.name,
    guestName: payment.user.name,
    guestEmail: payment.user.email,
    method: payment.method,
    paymentReference: payment.paymentReference,
    items: payment.items,
    total: payment.amount,
    currency: "BDT",
    status: payment.status === "success" ? "PAID" : "DECLINED",
    confirmationCode: b.confirmationCode,
    checkInDate: b.checkInDate,
    checkOutDate: b.checkOutDate,
  };
}

async function findOwnPayment(txnId, user) {
  const payment = await Payment.findOne({ transactionId: str(txnId).toUpperCase() });
  if (!payment) throw httpError(404, "Receipt not found");
  if (!payment.user.equals(user._id)) throw httpError(403, "This receipt belongs to another user");
  return payment;
}

async function nextInvoiceNo() {
  const last = await Payment.findOne({ invoiceNo: /^INV-\d+$/ }).sort({ invoiceNo: -1 }) // fixed width, so text order = number order.select("invoiceNo");
  return `INV-${last ? Number(last.invoiceNo.slice(4)) + 1 : 100001}`;
}

// GET /api/payment/summary/:bookingId
exports.summary = asyncHandler(async (req, res) => {
  const booking = await findOwnBooking(req.params.bookingId, req.user);
  const items = billLines(booking);
  const bag = booking.paymentStatus === "paid" ? [] : await bagFor(req.user);
  const bagItems = bag.map(({ product, name, quantity, price }) => ({ productId: product, name, quantity, price, amount: price * quantity }));
  const lastPaid = await Payment.findOne({ booking: booking._id, status: "success" }).select("transactionId");
  res.json({
    success: true,
    bookingId: booking._id,
    bookingRef: booking.bookingRef,
    hotel: { name: booking.hotel.name, slug: booking.hotel.slug, district: booking.hotel.district },
    roomType: booking.roomType,
    checkInDate: booking.checkInDate,
    checkOutDate: booking.checkOutDate,
    nights: booking.nights,
    guests: booking.guests,
    items,
    total: sum(items),
    bag: { items: bagItems, total: sum(bagItems) },
    currency: "BDT",
    bookingStatus: booking.status,
    paymentStatus: booking.paymentStatus,
    transactionId: lastPaid?.transactionId,
  });
});

// POST /api/payment/checkout
// body: { bookingId, method: card|mfs|bank, includeSouvenirs?: boolean, ...details for the method }
exports.checkout = asyncHandler(async (req, res) => {
  const data = req.body || {};
  const method = str(data.method).toLowerCase();
  if (!METHODS.includes(method)) throw httpError(400, "method must be one of: card, mfs, bank");

  const booking = await findOwnBooking(data.bookingId ?? data.booking_id, req.user);
  if (booking.status === "cancelled") throw httpError(409, "A cancelled booking cannot be paid");
  if (booking.paymentStatus === "paid") throw httpError(409, "This booking is already paid");

  const problem = validateDetails(method, data);
  if (problem) throw httpError(400, problem);

  const bag = data.includeSouvenirs ? await bagFor(req.user) : [];
  const short = bag.find((i) => i.quantity > i.stock);
  if (short) throw httpError(409, `Only ${short.stock} left of ${short.name}. Update your bag and try again.`);
  const items = billLines(booking, bag);
  const amount = sum(items);

  await new Promise((r) => setTimeout(r, GATEWAY_DELAY_MS)); // talking to the "gateway"
  const { approved, reason, reference } = mockGateway(method, data);
  const transactionId = `TXN${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
  const base = { transactionId, booking: booking._id, user: req.user._id, method, paymentReference: reference, amount, items };

  if (!approved) {
    await Payment.create({ ...base, status: "failed", failureReason: reason });
    return res.status(402).json({
      success: false,
      status: "DECLINED",
      title: "Payment Declined",
      message: `Payment declined: ${reason}. Your booking is not paid yet.`,
      reason,
      transactionId,
    });
  }

  // Claim the booking first so two payments can't both go through
  const claimed = await Booking.findOneAndUpdate({ _id: booking._id, paymentStatus: "unpaid" }, { paymentStatus: "paid", paidAt: new Date() }, { new: true });
  if (!claimed) throw httpError(409, "This booking is already paid");

  // Take souvenirs out of stock; undo everything if one has sold out in the meantime
  const taken = [];
  const undo = async () => {
    await Promise.all(taken.map((t) => Souvenir.updateOne({ _id: t.product }, { $inc: { stock: t.quantity } })));
    await Booking.updateOne({ _id: booking._id }, { paymentStatus: "unpaid", $unset: { paidAt: 1 } });
  };
  for (const item of bag) {
    const ok = await Souvenir.updateOne({ _id: item.product, stock: { $gte: item.quantity } }, { $inc: { stock: -item.quantity } });
    if (!ok.modifiedCount) {
      await undo();
      throw httpError(409, `${item.name} just sold out. Update your bag and try again.`);
    }
    taken.push(item);
  }

  let payment;
  try {
    for (let i = 0; i < 5 && !payment; i++) {
      try {
        payment = await Payment.create({ ...base, status: "success", invoiceNo: await nextInvoiceNo() });
      } catch (err) {
        if (err.code !== 11000 || !err.keyValue?.invoiceNo || i === 4) throw err; // retry only if another payment took the invoice number
      }
    }
  } catch (err) {
    await undo();
    throw err;
  }

  // Paid: move the bag onto the booking's bill
  if (bag.length) {
    await Booking.updateOne(
      { _id: booking._id },
      { $push: { souvenirs: { $each: bag.map(({ product, name, quantity, price }) => ({ product, name, quantity, price })) } }, $inc: { souvenirTotal: bag.reduce((t, i) => t + i.price * i.quantity, 0) } }
    );
    await Cart.updateOne({ user: req.user._id }, { items: [] });
  }
  const receipt = await receiptFor(payment);

  sendMail({
    to: req.user.email,
    subject: `GhurboDesh receipt ${receipt.invoiceNo} – ${receipt.hotel}`,
    html: `<p>Hi ${req.user.name},</p><p>We received your payment of <b>BDT ${amount.toLocaleString("en-IN")}</b> for booking ${booking.bookingRef}.</p>
      <p>Transaction ID: ${transactionId}<br>Confirmation code for check-in: <b>${booking.confirmationCode}</b></p><p>Enjoy the trip!<br>GhurboDesh</p>`,
  });

  res.json({ success: true, status: "PAID", title: "Payment Successful", message: "Your booking is paid and a receipt was sent to your email", receipt });
});

// GET /api/payment/receipt/:txnId
exports.receipt = asyncHandler(async (req, res) => {
  const payment = await findOwnPayment(req.params.txnId, req.user);
  if (payment.status !== "success") throw httpError(404, "Receipt not found");
  res.json({ success: true, receipt: await receiptFor(payment) });
});

// GET /api/payment/history  – the user's payment attempts, newest first
exports.history = asyncHandler(async (req, res) => {
  const payments = await Payment.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .populate({ path: "booking", select: "bookingRef hotel", populate: { path: "hotel", select: "name" } })
    .select("-items -user");
  res.json({ success: true, payments });
});

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const bdt = (n) => Number(n).toLocaleString("en-IN");

// GET /api/payment/invoice/:txnId  – printable HTML invoice (open in a new tab with ?user_id=)
exports.invoice = asyncHandler(async (req, res) => {
  const payment = await findOwnPayment(req.params.txnId, req.user);
  if (payment.status !== "success") throw httpError(404, "Invoice not found");
  const r = await receiptFor(payment);
  const rows = r.items.map((i) => `<tr><td>${esc(i.description)}</td><td>${i.qty}</td><td>${bdt(i.rate)}</td><td class="num">${bdt(i.amount)}</td></tr>`).join("");
  res.type("html").send(`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Invoice ${esc(r.invoiceNo)}</title>
<style>
 body{font-family:Inter,Arial,sans-serif;background:#f7f8f7;color:#1f2925;margin:0;padding:32px}
 .card{max-width:680px;margin:auto;background:#fff;border:1px solid #e6eae7;border-radius:8px;padding:32px}
 h1{color:#176b50;margin:0;font-size:22px} .muted{color:#68736d;font-size:13px}
 .top{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:24px}
 table{width:100%;border-collapse:collapse;margin:16px 0;font-size:14px}
 th{color:#68736d;font-weight:600;font-size:12px;text-transform:uppercase;text-align:left}
 th,td{padding:10px 8px;border-bottom:1px solid #eef0ee} .num{text-align:right}
 .paid{background:#eaf3ee;color:#176b50;padding:3px 10px;border-radius:5px;font-size:12px;font-weight:600}
 .total{display:flex;justify-content:flex-end;gap:16px;align-items:center;font-size:20px;font-weight:600}
 .code{margin-top:24px;padding:12px 16px;background:#f7f8f7;border-radius:6px;font-size:14px}
 button{margin-top:24px;padding:10px 20px;background:#176b50;color:#fff;border:0;border-radius:6px;font-weight:600;cursor:pointer}
 @media print{button{display:none}body{background:#fff;padding:0}.card{border:0}}
</style></head><body><div class="card">
 <div class="top"><div><h1>GhurboDesh</h1><div class="muted">National Tourism Platform, Bangladesh</div></div>
 <div style="text-align:right"><div style="font-weight:600">INVOICE</div><div class="muted">No: ${esc(r.invoiceNo)}<br>Date: ${esc(new Date(r.date).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" }))}</div></div></div>
 <div class="muted">Billed to</div><div style="font-weight:600">${esc(r.guestName)}</div><div class="muted">${esc(r.guestEmail)}</div>
 <table><tr><th>Description</th><th>Qty</th><th>Rate</th><th class="num">Amount</th></tr>${rows}</table>
 <div class="total"><span class="paid">PAID</span><span>BDT ${bdt(r.total)}</span></div>
 <div class="muted" style="margin-top:16px">Transaction ID: ${esc(r.transactionId)}<br>Method: ${esc(r.method.toUpperCase())} (${esc(r.paymentReference)})<br>Booking: ${esc(r.bookingRef)} · ${esc(r.hotel)}</div>
 <div class="code">Show this confirmation code at the front desk: <b style="letter-spacing:2px">${esc(r.confirmationCode)}</b></div>
 <button onclick="window.print()">Print / Save as PDF</button>
</div></body></html>`);
});
