/* Longevity Coffee store: settings + cart.
   Checkout uses PayPal's standard cart (only needs the PayPal account email, no API keys).
   Checkout stays off until every price, the shipping cost and the PayPal email are filled in. */

const STORE = {
  paypalEmail: "",        // PayPal account email that receives payments
  sandbox: false,         // true = PayPal test money
  currency: "USD",
  minOrder: 100,          // minimum order before shipping
  shippingFlat: null,     // flat US shipping per order. 0 = free. null = not decided yet
  maxQty: 50,

  // price: null = not set yet (shows "Price coming soon")
  products: [
    {
      id: "lc-12oz-wb", name: "12 oz Bag", paypalName: "Longevity Coffee 12 oz Bag (Organic Whole Bean)",
      price: null, img: "img/bag-12oz.webp", w: 716, h: 1200, artHeight: "66%",
      blurb: "Organic whole bean. Makes about 16 twelve-ounce cups.",
    },
    {
      id: "lc-5lb-wb", name: "5 lb Bag", paypalName: "Longevity Coffee 5 lb Bag (Organic Whole Bean)",
      price: null, img: "img/bag-5lb.webp", w: 760, h: 1149, artHeight: "88%",
      blurb: "Organic whole bean. Makes about 108 twelve-ounce cups. The one for offices, cafés and big households.",
    },
  ],
};

/* Local preview only: ?sample=1 on localhost fills in made-up numbers so the cart can be tried. */
const SAMPLE = ["localhost", "127.0.0.1"].includes(location.hostname) && new URLSearchParams(location.search).has("sample");
if (SAMPLE) { STORE.products[0].price = 18; STORE.products[1].price = 85; STORE.shippingFlat = 0; }

/* ---------- cart ---------- */
const CART_KEY = SAMPLE ? "lc_cart_sample" : "lc_cart_v2";
const money = (n) => "$" + n.toFixed(2);
const short = (n) => money(n).replace(".00", "");
const productById = (id) => STORE.products.find((p) => p.id === id);
const storeReady = () => !!STORE.paypalEmail && STORE.shippingFlat != null && STORE.products.every((p) => p.price > 0);

function cleanLine(l) {
  const p = l && productById(l.id), qty = Number(l && l.qty);
  if (!p || p.price == null || !Number.isInteger(qty) || qty < 1) return null;
  return { id: p.id, qty: Math.min(qty, STORE.maxQty) };
}
let memCart = []; // used when the browser blocks storage
function currentCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (raw == null) return memCart;
    const a = JSON.parse(raw);
    return Array.isArray(a) ? a.map(cleanLine).filter(Boolean) : [];
  } catch { return memCart; }
}
function saveCart(c) {
  memCart = c.map(cleanLine).filter(Boolean);
  try { localStorage.setItem(CART_KEY, JSON.stringify(memCart)); } catch {}
  renderCart();
}
function addToCart(id, qty) {
  const c = currentCart(), line = c.find((l) => l.id === id);
  if (line) line.qty += qty; else c.push({ id, qty });
  saveCart(c); openCart();
}
function setQty(id, qty) {
  saveCart(currentCart().map((l) => (l.id === id ? { id, qty } : l)));
}
function totals(c) {
  const sub = c.reduce((s, l) => s + productById(l.id).price * l.qty, 0);
  const ship = sub ? STORE.shippingFlat : 0;
  return { sub, ship, total: sub + (ship || 0), left: Math.max(0, STORE.minOrder - sub) };
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function stepper(qty, label, onChange) {
  const s = el("div", "step"), minus = el("button", null, "−"), plus = el("button", null, "+");
  minus.type = plus.type = "button";
  minus.setAttribute("aria-label", "One fewer " + label);
  plus.setAttribute("aria-label", "One more " + label);
  minus.onclick = () => onChange(-1); plus.onclick = () => onChange(1);
  const n = el("span", null, String(qty));
  n.setAttribute("aria-live", "polite");
  s.append(minus, n, plus);
  return s;
}
function bagImg(p) {
  const i = el("img"); i.src = p.img; i.width = p.w; i.height = p.h;
  i.alt = "Longevity Coffee " + p.name + ", organic whole bean";
  return i;
}

function renderCart() {
  const c = currentCart(), count = c.reduce((s, l) => s + l.qty, 0);
  document.querySelectorAll("[data-cart-count]").forEach((b) => { b.textContent = count; b.hidden = !count; });
  const list = document.getElementById("cart-lines");
  if (!list) return;
  list.replaceChildren();
  if (!c.length) list.append(el("p", "cart-empty", "Your cart is empty."));
  c.forEach((l) => {
    const p = productById(l.id), row = el("div", "cart-line"), pic = el("div", "pic");
    pic.append(bagImg(p));
    row.append(pic, el("strong", null, p.name + ", organic whole bean"), el("span", null, money(p.price * l.qty)),
      stepper(l.qty, p.name, (d) => setQty(l.id, l.qty + d)));
    list.append(row);
  });
  const t = totals(c), $ = (id) => document.getElementById(id);
  $("min-text").textContent = t.left > 0
    ? (t.sub ? `Add ${short(t.left)} more to reach the ${short(STORE.minOrder)} minimum.` : `Orders start at ${short(STORE.minOrder)}. Mix sizes any way you like.`)
    : `You've reached the ${short(STORE.minOrder)} minimum.`;
  $("min-bar").style.width = Math.min(100, (t.sub / STORE.minOrder) * 100) + "%";
  $("cart-sub").textContent = money(t.sub);
  $("cart-ship").textContent = !t.sub ? "–" : t.ship == null ? "To be confirmed" : t.ship === 0 ? "Free" : money(t.ship);
  $("cart-total").textContent = money(t.total);
  const b = $("checkout-btn");
  b.disabled = !c.length || t.left > 0;
  b.textContent = t.sub && t.left > 0 ? `${short(t.left)} to go` : "Check out with PayPal";
}

let lastFocus = null;
function openCart() {
  const cart = document.getElementById("cart");
  if (!document.body.classList.contains("cart-open")) lastFocus = document.activeElement;
  document.body.classList.add("cart-open");
  cart.inert = false; cart.querySelector(".cart-head button").focus();
}
function closeCart() {
  if (!document.body.classList.contains("cart-open")) return;
  document.body.classList.remove("cart-open");
  document.getElementById("cart").inert = true;
  if (lastFocus) lastFocus.focus();
}

/* ---------- PayPal checkout (standard cart upload) ---------- */
function paypalFields(c) {
  const t = totals(c), base = location.href.replace(/[^/]*([?#].*)?$/, "");
  const f = {
    cmd: "_cart", upload: "1", business: STORE.paypalEmail, currency_code: STORE.currency,
    charset: "utf-8", no_shipping: "2", no_note: "0",
    return: base + "thanks.html", cancel_return: base + "index.html#shop",
  };
  c.forEach((l, i) => {
    const p = productById(l.id), n = i + 1;
    f["item_name_" + n] = p.paypalName; f["item_number_" + n] = p.id;
    f["amount_" + n] = p.price.toFixed(2); f["quantity_" + n] = String(l.qty);
    f["shipping_" + n] = n === 1 ? t.ship.toFixed(2) : "0.00"; f["shipping2_" + n] = "0.00";
  });
  return f;
}
function checkout() {
  const c = currentCart();
  if (!c.length || totals(c).left > 0) return;
  if (SAMPLE || !storeReady()) {
    alert("Online checkout isn't open yet. Please call the café at (805) 836-2849 to order.");
    return;
  }
  const form = el("form");
  form.method = "post";
  form.action = STORE.sandbox ? "https://www.sandbox.paypal.com/cgi-bin/webscr" : "https://www.paypal.com/cgi-bin/webscr";
  for (const [k, v] of Object.entries(paypalFields(c))) {
    const i = el("input"); i.type = "hidden"; i.name = k; i.value = v; form.append(i);
  }
  document.body.append(form);
  form.submit();
}

/* ---------- shop ---------- */
function renderShop() {
  const grid = document.getElementById("shop-grid");
  if (!grid) return;
  STORE.products.forEach((p) => {
    let qty = 1;
    const card = el("article", "product"), art = el("div", "art"), info = el("div", "info"), buy = el("div", "buy");
    const img = bagImg(p); img.style.height = p.artHeight; art.append(img);
    info.append(el("h3", null, p.name),
      p.price == null ? el("span", "price tbd", "Price coming soon") : el("span", "price", short(p.price)),
      el("p", null, p.blurb));
    const add = el("button", "btn", "Add to cart"); add.type = "button";
    add.setAttribute("aria-label", `Add ${p.name} to cart`);
    if (p.price == null) { add.disabled = true; add.textContent = "Available soon"; buy.append(add); }
    else {
      const s = stepper(1, p.name, (d) => { qty = Math.max(1, Math.min(STORE.maxQty, qty + d)); s.children[1].textContent = qty; });
      add.onclick = () => { addToCart(p.id, qty); qty = 1; s.children[1].textContent = 1; };
      buy.append(s, add);
    }
    card.append(art, info, buy); grid.append(card);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  renderShop(); renderCart();
  const cart = document.getElementById("cart");
  if (cart) cart.inert = true;
  document.querySelectorAll("[data-min]").forEach((e) => { e.textContent = short(STORE.minOrder); });
  document.querySelectorAll("[data-shipping]").forEach((e) => {
    e.textContent = STORE.shippingFlat == null ? "Your cart shows the shipping cost before you pay."
      : STORE.shippingFlat === 0 ? "Shipping is free on every order." : `Every order ships for a flat ${short(STORE.shippingFlat)}.`;
  });
  if (SAMPLE) document.body.append(el("div", "sample", "Preview: sample prices, not real"));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeCart(); });
});
