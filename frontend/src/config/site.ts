/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  Gloma Online landing page: ALL editable content lives in this file.
 *
 *  Facts here were read from https://smarttime.lk/index.php (3 Dec 2026).
 *  Anything that could not be verified there is left empty and is hidden on
 *  the page until you fill it in (phone, WhatsApp, email, address, socials).
 *  Lines marked CONFIRM describe the dropshipping service: check them before launch.
 * ─────────────────────────────────────────────────────────────────────────────
 */

// All links stay inside this redesign (store at /shop, sign-up at /create-shop). Nothing points to the live smarttime.lk.
const ST = "/shop"; // the catalogue: resellers and staff only
const TRACK = "/track";
const SIGNUP = "/create-shop";
const SUPPLIER_SIGNUP = "/supplier-signup";
const cat = (q: string) => `/shop?${q}`;

/** Bump after re-encoding media: /videos and /posters are cached as immutable. */
const V = "2";

export type Rendition = { src: string; type: "av1" | "mp4"; h: number };
export type Clip = { landscape: Rendition[]; portrait?: Rendition[]; poster: string; poster2160?: string; posterPortrait?: string };

/** A clip encoded by scripts/encode-footage.sh at the given heights. */
const clip = (name: string, heights: number[], opts: { portrait?: boolean; mp4Max?: number } = {}): Clip => {
  const mp4Max = opts.mp4Max ?? 1440;
  const landscape: Rendition[] = [];
  for (const h of heights) {
    landscape.push({ src: `/videos/${name}-${h}.av1.webm?v=${V}`, type: "av1", h });
    if (h <= mp4Max) landscape.push({ src: `/videos/${name}-${h}.mp4?v=${V}`, type: "mp4", h });
  }
  return {
    landscape,
    portrait: opts.portrait
      ? [
          { src: `/videos/${name}-portrait.av1.webm?v=${V}`, type: "av1", h: 1920 },
          { src: `/videos/${name}-portrait.mp4?v=${V}`, type: "mp4", h: 1920 },
        ]
      : undefined,
    poster: `/posters/${name}.webp?v=${V}`,
    poster2160: `/posters/${name}-2160.webp?v=${V}`,
    posterPortrait: opts.portrait ? `/posters/${name}-portrait.webp?v=${V}` : undefined,
  };
};

/** Footage behind the sign-in and sign-up pages, one scene per page. */
export const authScenes = {
  seller: clip("seller", [1440, 1080]),
  warehouse: clip("warehouse", [1440, 1080]),
  dispatch: clip("dispatch", [1440, 1080]),
  delivery: clip("delivery", [1440, 1080]),
  deals: clip("deals", [1440, 1080]),
};
export type AuthScene = keyof typeof authScenes;

export const site = {
  name: "Gloma Online",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3100").replace(/\/+$/, ""), // set to the final domain when you deploy
  tagline: "Shop for everyone",
  description:
    "Gloma Online is a Sri Lankan online marketplace and dropshipping platform. Open your own shop, choose from imported, locally made and branded products across 101+ categories, and start selling online.",
  operator: "A Gloma International (Pvt) Ltd platform", // CONFIRM

  links: {
    track: TRACK,
    createShop: SIGNUP,
    supplierSignup: SUPPLIER_SIGNUP,
    signIn: "/signin",
  },

  contact: {
    phone: "", // e.g. "+94 11 000 0000": hidden until set
    whatsapp: "", // international format without +, e.g. "94770000000": shows the floating WhatsApp button
    email: "",
    address: "",
  },
  social: [
    { label: "Facebook", href: "" },
    { label: "Instagram", href: "" },
    { label: "TikTok", href: "" },
    { label: "YouTube", href: "" },
  ],

  nav: [
    { label: "Features", href: "#features" },
    { label: "Profit", href: "#sellers" },
    { label: "Categories", href: "#categories" },
    { label: "How it works", href: "#how" },
    { label: "FAQ", href: "#faq" },
  ],

  hero: {
    eyebrow: "Sri Lanka's dropshipping marketplace",
    lead: "Start selling online.",
    rotatingPrefix: "Without the",
    rotating: ["stock.", "warehouse.", "upfront cost.", "guesswork."],
    copy:
      "Open your own shop on Gloma Online, pick products from a catalogue of imported, locally made and branded goods, and sell them to your customers. You don't need to buy stock first.", // CONFIRM
    ctas: [
      { label: "Create your own shop", href: SIGNUP, kind: "primary" },
      { label: "Track your order", href: TRACK, kind: "light" },
    ],
    // Short facts under the buttons. Keep them true; no made-up sales numbers.
    stats: [
      { value: 101, suffix: "+", label: "Product categories" },
      { value: 0, prefix: "Rs ", suffix: "", label: "Stock to buy first" },
      { text: "Island-wide", label: "Courier delivery" },
      { text: "COD", label: "Cash on delivery" },
    ],
    video: clip("hero", [2160, 1440, 1080], { portrait: true }),
  },

  /** Handbag story under the hero: one scene per screen of scrolling. The visuals in Story.tsx follow this order, so keep the six scenes. */
  story: {
    // Example figures only, shown with an "Example" label. Change them here.
    example: { shop: "Nimal's shop", product: "Leather handbag", company: 4000, profit: 1500, sales: 10 }, // CONFIRM
    scenes: [
      { word: "Gloma", title: "Follow one handbag from our shelf to your profit.", copy: "Scroll to see how a sale works on Gloma Online.",
        ctas: [{ label: "Create your own shop", href: SIGNUP, kind: "gold" }] },
      { word: "Pick", title: "Pick a product", copy: "Choose from imported, locally made and branded goods. You don't buy any stock first." },
      { word: "Price", title: "Set your price", copy: "You see the Company price. You decide what your customer pays, and the difference is yours." },
      { word: "Share", title: "Share your link", copy: "Send it on WhatsApp or Facebook in one tap. Your customer orders from your own shop." },
      { word: "Ship", title: "We deliver it", copy: "A courier takes the parcel island-wide. Your customer pays cash on delivery." },
      { word: "Earn", title: "You keep the profit", copy: "Sell the same bag ten times and this example adds up to Rs 15,000.",
        ctas: [{ label: "Create your own shop", href: SIGNUP, kind: "dark" }] },
    ] as { word: string; title: string; copy: string; ctas?: { label: string; href: string; kind: "gold" | "dark" }[] }[],
  },

  about: {
    kicker: "About Gloma Online",
    title: ["An online store for everyone.", "A business for anyone."],
    body: [
      "Gloma Online gives resellers a wide Sri Lankan catalogue to sell from. They open their own shop, set their own prices and share the link, without holding inventory. Customers order from that link and pay cash on delivery.",
      "The catalogue spans imported items, locally manufactured goods and branded products, organised in Sinhala and English categories so every reseller finds what their customers need.",
    ],
    // Figures shown on smarttime.lk on 3 Dec 2026. Update them as the catalogue grows.
    stats: [
      { value: 101, suffix: "+", label: "Product categories" },
      { value: 14, suffix: "", label: "Main departments" },
      { value: 3, suffix: "", label: "Origins: imported, local & branded" },
      { value: 50, suffix: "+", label: "Products in the catalogue" },
    ],
    video: clip("seller", [1440, 1080]),
  },

  features: {
    title: "Everything you need to sell online",
    // From the store's seller and admin screens (screen recording, 3 Dec 2026).
    items: [
      { icon: "store", bg: "#0f2950", on: "#fff", title: "Your own shop link", copy: "Every reseller gets a shop on Gloma Online with its own link to share with customers." },
      { icon: "coins", bg: "#e3b557", on: "#081830", title: "See your profit first", copy: "Each product shows its selling price, your Company price and the profit you make, before you sell it." },
      { icon: "box", bg: "#f3e7cf", on: "#081830", title: "No upfront stock", copy: "Sell from the Gloma Online catalogue without buying inventory first. That is the dropshipping model." },
      { icon: "share", bg: "#2b5a96", on: "#fff", title: "One-tap sharing", copy: "Share any product to Facebook or WhatsApp straight from its page." },
      { icon: "truck", bg: "#081830", on: "#fff", title: "Cash on delivery & tracking", copy: "Customers pay cash on delivery. Every order gets a courier and a tracking ID." },
      { icon: "receipt", bg: "#d8bd8b", on: "#081830", title: "Invoices & payouts", copy: "A printable invoice for every order, and your profits paid out to you." }, // CONFIRM payout wording
    ],
  },

  sellerTools: {
    title: "Know your profit before you sell",
    note: "Before courier and other costs. Your real prices show on each product.",
    example: { selling: 4250, company: 3500 }, // CONFIRM
    statuses: ["Pending", "Courier", "Delivered"],
    cta: { label: "Create your own shop", href: SIGNUP },
  },

  /** Every section of the page shows its own products: check the others before reusing a photo. */
  /** Products that walk into the spotlight. Cut-out photos live in /public/showcase. `on` is the text colour that reads on `bg`; `size` is the photo height as a share of the card. */
  runway: {
    title: "Pick a product. Start selling.",
    copy: "No stock to buy. Your customer pays cash on delivery.",
    cta: { label: "Create your own shop", href: SIGNUP },
    items: [
      { img: "table-fan", w: 449, h: 798, name: "Table fan", bg: "#1f4476", on: "light", size: 0.86 },
      { img: "sunglasses", w: 900, h: 655, name: "Sunglasses", bg: "#e3b557", on: "dark", size: 0.45 },
      { img: "perfume", w: 795, h: 900, name: "Perfume", bg: "#f3e7cf", on: "dark", size: 0.66 },
      { img: "indoor-camera", w: 419, h: 775, name: "Security camera", bg: "#1a3a68", on: "light", size: 0.76 },
      { img: "ceramic-mugs", w: 761, h: 655, name: "Ceramic mugs", bg: "#d8bd8b", on: "dark", size: 0.53 },
      { img: "smartwatch", w: 517, h: 554, name: "Smart watch", bg: "#2b5a96", on: "light", size: 0.7 },
    ],
  },

  /** Big text strip that slides with the scroll. */
  strip: ["Zero stock", "Cash on delivery", "Island-wide courier", "101+ categories"],

  categories: {
    title: "101+ categories. One marketplace.",
    items: [
      { label: "Imported items", img: "drone", hint: "Trending goods from abroad", href: cat("origin=imported"), icon: "plane" },
      { label: "Locally made", img: "clay-pot", hint: "Proudly made in Sri Lanka", href: cat("origin=local"), icon: "leaf" },
      { label: "Branded items", img: "leather-wallet", hint: "Names customers trust", href: cat("origin=branded"), icon: "badge" },
      { label: "Home appliances", img: "humidifier", hint: "For every room", href: cat("cat=home"), icon: "home" },
      { label: "Kitchen appliances", img: "air-fryer", hint: "Cook, blend and brew", href: cat("cat=kitchen"), icon: "kettle" },
      { label: "Automotive", img: "car-vacuum", hint: "Car care and gadgets", href: cat("cat=automotive"), icon: "car" },
      { label: "Mobile accessories", img: "phone-holder", hint: "Cases, chargers, cables", href: cat("cat=mobile"), icon: "phone" },
      { label: "Smart watches", img: "fitness-band", hint: "Fitness and style", href: cat("cat=watches"), icon: "watch" },
      { label: "Security cameras", img: "cctv", hint: "Keep homes and shops safe", href: cat("cat=security"), icon: "camera" },
      { label: "Fashion", img: "linen-shirt", hint: "Clothes and accessories", href: cat("cat=fashion"), icon: "shirt" },
      { label: "Health & beauty", img: "serum", hint: "Care and grooming", href: cat("cat=beauty"), icon: "sparkle" },
      { label: "Kids & toys", img: "building-blocks", hint: "Play and learn", href: cat("cat=kids"), icon: "toy" },
    ],
    all: { label: "Browse all categories", href: ST },
  },

  how: {
    title: "From sign‑up to doorstep in four steps",
    steps: [
      { title: "Create your shop", copy: "Sign up through Create your own shop. Your shop gets its own link on Gloma Online.", img: "seller" },
      { title: "Choose your products", copy: "Pick products from the catalogue. Each one shows your Company price and the profit you make on it.", img: "warehouse" },
      { title: "Share and sell", copy: "Share products to Facebook and WhatsApp in one tap. Customers order and pay cash on delivery.", img: "dispatch" },
      { title: "We deliver, you earn", copy: "The order goes out by courier with a tracking ID. Follow it to Delivered, and your profit is paid out to you.", img: "delivery" }, // CONFIRM
    ],
  },

  solutions: {
    title: "Which door is yours?",
    items: [
      {
        door: "I want to sell", img: "blender", bg: "#1f4476", on: "#fff",
        title: "Dropshipping for resellers",
        points: ["Your own shop link", "Profit shown on every product", "One-tap Facebook & WhatsApp sharing", "No stock to buy upfront"],
        cta: { label: "Create your own shop", href: SIGNUP },
      },
      {
        door: "I want to buy", img: "earbuds", bg: "#e3b557", on: "#081830",
        title: "Buying from a reseller",
        points: ["No account needed", "Cash on delivery", "Delivered by courier", "Track it with your order number"],
        cta: { label: "Track your order", href: TRACK },
      },
      {
        door: "I have products", img: "tool-kit", bg: "#2b5a96", on: "#fff",
        title: "Supplying products",
        points: ["Add products and stock", "Get approved by Gloma Online", "Receive supplier orders", "Track supplier earnings"],
        cta: { label: "Become a supplier", href: SUPPLIER_SIGNUP },
      },
    ],
  },

  deals: {
    eyebrow: "Deals for resellers",
    title: "Products ready for your shop",
    cta: { label: "See the catalogue", href: ST },
    video: clip("deals", [1440, 1080]),
  },

  faq: [
    {
      q: "What is dropshipping on Gloma Online?",
      a: "Dropshipping is a way to sell online without holding stock. You open a shop on Gloma Online and list products from the Gloma Online catalogue. When your customer orders, the product is sent to them, so you never have to buy or store inventory yourself.", // CONFIRM
    },
    {
      q: "How do I open my own shop?",
      a: "Choose Create your own shop at the top of this page. Enter your details and NIC, name your shop, pick where you sell, and add your bank account (now or later). Gloma Online checks new shops, then you get your own shop link.",
    },
    {
      q: "Do I need to buy stock first?",
      a: "No. With dropshipping you sell first and the order is fulfilled from the catalogue, so there is no upfront inventory to buy.", // CONFIRM
    },
    {
      q: "How much do I earn on a sale?",
      a: "Every product shows a selling price and a Company price. The difference is your profit, and it is shown on the product before you list it.",
    },
    {
      q: "How do customers pay, and how are orders delivered?",
      a: "Customers pay cash on delivery. Each order is sent by courier with a tracking ID, and its status moves from Pending to Courier to Delivered.", // CONFIRM other payment methods
    },
  ],

  cta: {
    title: ["Your shop.", "Your customers.", "Zero stock."],
    primary: { label: "Create your own shop", href: SIGNUP },
    secondary: { label: "Become a supplier", href: SUPPLIER_SIGNUP },
  },
};

export type Site = typeof site;
