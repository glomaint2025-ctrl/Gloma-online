/**
 * Terms, privacy notice and the two partner agreements. Plain data so both the pages and the
 * sign-up pop-ups use the same text. DRAFT: Gloma International (Pvt) Ltd should have these
 * checked by a lawyer before launch; bump `version` whenever the text changes.
 */
export type LegalSlug = "terms" | "privacy" | "reseller-agreement" | "supplier-agreement";
export type LegalDoc = { slug: LegalSlug; title: string; short: string; version: string; updated: string; intro: string; sections: { h: string; p: string[] }[] };

const COMPANY = "Gloma International (Pvt) Ltd";

export const LEGAL: Record<LegalSlug, LegalDoc> = {
  terms: {
    slug: "terms", title: "Terms of Service", short: "Terms", version: "draft-2026-12", updated: "22 December 2026",
    intro: `These terms apply to everyone who uses Gloma Online, the marketplace and dropshipping platform run by ${COMPANY} ("Gloma Online", "we"). By using the site you agree to them.`,
    sections: [
      { h: "1. What Gloma Online is", p: [
        "Gloma Online connects suppliers, who list products, with resellers, who sell those products to their own customers through a shop link. Gloma Online arranges courier delivery and collects cash on delivery (COD).",
        "Resellers and suppliers are independent businesses. They are not our employees or agents.",
      ] },
      { h: "2. Accounts", p: [
        "Customers can order without an account. Resellers and suppliers need an account, and we approve each one before it can sell.",
        "Give true details and keep your password private. You are responsible for what happens in your account. Tell us at once if you think someone else has used it.",
      ] },
      { h: "3. Buying from a reseller", p: [
        "The reseller sets the price you see. The order total, delivery charge and payment method are shown before you confirm.",
        "Most orders are paid by cash on delivery. Check the parcel when it arrives. Orders are delivered by our courier partners; delivery times are estimates.",
        "You can follow an order with its order number and your phone number on the Track order page.",
      ] },
      { h: "4. Returns and refunds", p: [
        "If a product arrives damaged, wrong or not as described, contact the reseller or Gloma Online within 7 days of delivery. We inspect returned products before a refund or replacement.",
        "Products that are used, damaged by the buyer or missing parts may not be accepted. Some products carry their own warranty, shown on the product page.",
      ] },
      { h: "5. What you must not do", p: [
        "Do not place fake orders, give false addresses, copy or scrape the site, try to get into accounts that are not yours, or use the site to break the law.",
        "We may cancel orders or close accounts that break these terms.",
      ] },
      { h: "6. Content and trademarks", p: [
        "The Gloma Online name, logo and site design belong to us. Product photos and descriptions belong to the supplier or to us, and may only be used to sell on Gloma Online.",
      ] },
      { h: "7. Our responsibility", p: [
        "We work to keep the site available and the information on it correct, but we cannot promise it will always be free of errors or interruptions.",
        "Nothing in these terms limits your rights under the Consumer Affairs Authority Act No. 9 of 2003 or other Sri Lankan law that cannot be excluded.",
      ] },
      { h: "8. Changes and law", p: [
        "We may update these terms. The date at the top shows the latest version. Important changes are shown on the site or sent to account holders.",
        "These terms are governed by the laws of Sri Lanka, and the courts of Sri Lanka decide any dispute.",
      ] },
    ],
  },

  privacy: {
    slug: "privacy", title: "Privacy Policy", short: "Privacy", version: "draft-2026-12-2", updated: "22 December 2026",
    intro: `This policy explains what personal data ${COMPANY} collects on Gloma Online, why, and your rights under the Personal Data Protection Act No. 9 of 2022.`,
    sections: [
      { h: "1. What we collect", p: [
        "Customers: name, phone number, email address if you give one, delivery address and order details.",
        "Resellers: name, email, mobile number, NIC number, address, where you sell, and bank account details for payouts.",
        "Suppliers: business and owner details, warehouse address, registration documents and bank account details.",
        "Everyone: basic technical data such as sign-in sessions and security logs.",
      ] },
      { h: "2. Why we use it", p: [
        "To take and deliver orders, collect cash on delivery, pay resellers and suppliers, check identities before approval, prevent fraud, answer questions and meet legal and tax duties.",
      ] },
      { h: "3. Who sees it", p: [
        "Couriers get the name, phone and address needed to deliver. A supplier sees what it needs to pack an order. A reseller sees the orders placed through their own shop.",
        "Only authorised Gloma Online staff see NIC numbers and bank details. We do not sell personal data.",
      ] },
      { h: "4. How we protect it", p: [
        "Passwords are stored as one-way hashes, bank account numbers are encrypted, and staff access is limited by role and recorded in an audit log.",
      ] },
      { h: "5. How long we keep it", p: [
        "Order and payment records are kept as long as tax and accounting law requires. Other data is deleted or anonymised when it is no longer needed.",
      ] },
      { h: "6. Your rights", p: [
        "You can ask to see, correct or delete your personal data, or object to how we use it. Resellers and suppliers can change most details themselves in their account.",
      ] },
      { h: "7. Cookies", p: [
        "We use only the cookies needed to keep you signed in and to remember your cart and your language. We do not use advertising cookies.",
      ] },
    ],
  },

  "reseller-agreement": {
    slug: "reseller-agreement", title: "Reseller Agreement", short: "Reseller Agreement", version: "draft-2026-12", updated: "22 December 2026",
    intro: `This agreement is between you (the "Reseller") and ${COMPANY} for selling products on Gloma Online through your own shop. It applies together with the Terms of Service and Privacy Policy.`,
    sections: [
      { h: "1. Your shop", p: [
        "We review every new shop. We may ask for more details or refuse a shop. Your shop gets its own link, made from your shop name.",
        "Your NIC, address and bank details must be your own and correct.",
      ] },
      { h: "2. Prices and earnings", p: [
        "Each product shows a company price. You choose your selling price, which may not be lower than the company price.",
        "Your earning on an item is your selling price minus the company price. Delivery charges, returns and approved deductions are shown in your earnings history.",
      ] },
      { h: "3. When you are paid", p: [
        "Earnings are Pending until the order is delivered and the courier's COD money reaches Gloma Online. They then become Available.",
        "You can ask to withdraw Available earnings to your own bank account. Finance staff check and approve each withdrawal.",
        "We may hold earnings linked to a return, dispute or suspected fraud until it is settled.",
      ] },
      { h: "4. Orders you pay for", p: [
        "You can pay for an order yourself from your earnings balance or by bank transfer with a slip. A bank-transfer order is confirmed only after we check the slip. If a paid order is cancelled, the amount goes back to your balance.",
      ] },
      { h: "5. How you sell", p: [
        "Describe products honestly, using the photos and details we provide. Do not promise delivery times, warranties or features we do not offer.",
        "Do not spam, post misleading ads, or place orders for customers who have not agreed to buy.",
      ] },
      { h: "6. Taxes", p: [
        "You are responsible for any tax on your own earnings.",
      ] },
      { h: "7. Suspension and ending", p: [
        "We may suspend or close a shop that breaks this agreement, gets many fake or refused orders, or harms customers. You can close your shop at any time; earnings that are due are still paid.",
      ] },
    ],
  },

  "supplier-agreement": {
    slug: "supplier-agreement", title: "Supplier Agreement", short: "Supplier Agreement", version: "2026-12-draft", updated: "22 December 2026",
    intro: `This agreement is between your business (the "Supplier") and ${COMPANY} for supplying products that resellers sell on Gloma Online. It applies together with the Terms of Service and Privacy Policy.`,
    sections: [
      { h: "1. Approval", p: [
        "We check every supplier before products go live. You agree to give true business, owner, warehouse and bank details, and the documents we ask for, such as your business registration.",
      ] },
      { h: "2. Products", p: [
        "Each product needs a clear name, description, category, at least 3 real photos, price and stock. Gloma Online approves products before resellers can see them, and may ask for changes.",
        "You confirm you have the right to sell each product, that it is genuine and safe, and that it meets Sri Lankan law. Counterfeit, illegal or dangerous goods are not allowed.",
        "You allow Gloma Online and its resellers to use your product photos, videos and descriptions to sell your products.",
      ] },
      { h: "3. Prices and stock", p: [
        "You set your supplier price. Gloma Online sets the company price that resellers see. Keep stock counts correct; orders are confirmed only up to the stock you show.",
      ] },
      { h: "4. Delivery", p: [
        "Ship from your warehouse: pack each confirmed order within 2 working days and hand it to the courier with the waybill we provide.",
        "Store at Gloma warehouse: send stock to us; we count it on arrival and pack and deliver orders. Stock that arrives damaged is recorded and returned or written off with you.",
      ] },
      { h: "5. Quality, returns and warranty", p: [
        "Honour the warranty you state on a product. Returned products are inspected; faulty or wrong items are charged back to you, and items in good condition go back into stock.",
      ] },
      { h: "6. Payment", p: [
        "You are paid your supplier price for each delivered order after the courier's COD money reaches Gloma Online. Payments go to the bank account in your supplier account after a finance check.",
        "We may hold payments linked to a return, dispute or suspected fraud until it is settled.",
      ] },
      { h: "7. Suspension and ending", p: [
        "We may suspend a supplier for poor quality, late shipping, wrong stock or breaking this agreement. Either side may end the agreement with 14 days' notice; open orders are completed and money due is paid.",
      ] },
    ],
  },
};

export const LEGAL_ORDER: LegalSlug[] = ["terms", "privacy", "reseller-agreement", "supplier-agreement"];
