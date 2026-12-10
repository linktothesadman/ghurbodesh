const mongoose = require("mongoose");
const Souvenir = require("../models/Souvenir");
const Cart = require("../models/Cart");
const { asyncHandler, httpError } = require("./helpers");

// Local Souvenir Storefront: browse crafts, keep a bag, and add it to a booking's bill at payment.
const FIELDS = ["merchantId", "name", "category", "district", "price", "stock", "tag", "description", "imageUrl", "isFeatured"];
const pick = (body) => Object.fromEntries(FIELDS.filter((f) => body?.[f] !== undefined).map((f) => [f, body[f]]));
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const SORTS = { featured: { isFeatured: -1, createdAt: 1 }, price_asc: { price: 1 }, price_desc: { price: -1 }, newest: { createdAt: -1 } };

async function findSouvenir(id) {
  if (!mongoose.isValidObjectId(id)) throw httpError(400, "Invalid product id");
  const product = await Souvenir.findById(id);
  if (!product) throw httpError(404, "Souvenir not found");
  return product;
}

// GET /api/souvenirs?search=&district=&category=&sort=featured|price_asc|price_desc|newest
exports.listSouvenirs = asyncHandler(async (req, res) => {
  const { search, district, category, sort } = req.query;
  const filter = {};
  if (district && district.toLowerCase() !== "all") filter.district = new RegExp(`^${escapeRegex(district.trim())}$`, "i");
  if (category && category !== "all") filter.category = category;
  if (search?.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), "i");
    filter.$or = [{ name: rx }, { district: rx }, { tag: rx }, { category: rx }];
  }
  const [products, districts] = await Promise.all([Souvenir.find(filter).sort(SORTS[sort] || SORTS.featured), Souvenir.distinct("district")]);
  res.json({ success: true, count: products.length, products, districts: districts.sort(), categories: Souvenir.CATEGORIES });
});

exports.getSouvenir = asyncHandler(async (req, res) => res.json({ success: true, product: await findSouvenir(req.params.id) }));

exports.createSouvenir = asyncHandler(async (req, res) => {
  const product = await Souvenir.create(pick(req.body));
  res.status(201).json({ success: true, message: "Souvenir created", product });
});

exports.updateSouvenir = asyncHandler(async (req, res) => {
  const product = await findSouvenir(req.params.id);
  const changes = pick(req.body);
  if (!Object.keys(changes).length) throw httpError(400, "No valid fields to update");
  product.set(changes);
  await product.save();
  res.json({ success: true, message: "Souvenir updated", product });
});

exports.deleteSouvenir = asyncHandler(async (req, res) => {
  const product = await findSouvenir(req.params.id);
  await Promise.all([product.deleteOne(), Cart.updateMany({}, { $pull: { items: { product: product._id } } })]);
  res.json({ success: true, message: "Souvenir deleted", id: product._id });
});

// ---- Bag (cart) for the signed-in user ----
async function cartResponse(userId) {
  const cart = await Cart.findOne({ user: userId }).populate("items.product");
  const items = (cart?.items || [])
    .filter((i) => i.product)
    .map((i) => ({
      productId: i.product._id,
      name: i.product.name,
      price: i.product.price,
      imageUrl: i.product.imageUrl,
      district: i.product.district,
      stock: i.product.stock,
      quantity: i.quantity,
      lineTotal: i.product.price * i.quantity,
    }));
  return { items, itemCount: items.reduce((t, i) => t + i.quantity, 0), subtotal: items.reduce((t, i) => t + i.lineTotal, 0), currency: "BDT" };
}

const positiveInt = (v) => Number.isInteger(v) && v > 0;

// GET /api/cart
exports.getCart = asyncHandler(async (req, res) => res.json({ success: true, cart: await cartResponse(req.user._id) }));

// POST /api/cart/items  { productId, quantity? }
exports.addToCart = asyncHandler(async (req, res) => {
  const { productId, quantity = 1 } = req.body || {};
  if (!positiveInt(quantity)) throw httpError(400, "quantity must be a positive whole number");
  const product = await findSouvenir(productId);
  const cart = (await Cart.findOne({ user: req.user._id })) || new Cart({ user: req.user._id, items: [] });
  const line = cart.items.find((i) => i.product.equals(product._id));
  const next = (line?.quantity || 0) + quantity;
  if (next > product.stock) throw httpError(409, product.stock ? `Only ${product.stock} in stock` : `${product.name} is sold out`);
  if (line) line.quantity = next;
  else cart.items.push({ product: product._id, quantity });
  await cart.save();
  res.status(201).json({ success: true, message: "Added to bag", cart: await cartResponse(req.user._id) });
});

// PATCH /api/cart/items/:productId  { quantity }
exports.updateCartItem = asyncHandler(async (req, res) => {
  const { quantity } = req.body || {};
  if (!positiveInt(quantity)) throw httpError(400, "quantity must be a positive whole number");
  const product = await findSouvenir(req.params.productId);
  if (quantity > product.stock) throw httpError(409, `Only ${product.stock} in stock`);
  const result = await Cart.updateOne({ user: req.user._id, "items.product": product._id }, { $set: { "items.$.quantity": quantity } });
  if (!result.matchedCount) throw httpError(404, "Item not in bag");
  res.json({ success: true, message: "Quantity updated", cart: await cartResponse(req.user._id) });
});

// DELETE /api/cart/items/:productId
exports.removeCartItem = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.productId)) throw httpError(400, "Invalid product id");
  const result = await Cart.updateOne({ user: req.user._id }, { $pull: { items: { product: req.params.productId } } });
  if (!result.modifiedCount) throw httpError(404, "Item not in bag");
  res.json({ success: true, message: "Item removed from bag", cart: await cartResponse(req.user._id) });
});
