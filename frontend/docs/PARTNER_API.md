# Partner API guide (OnlineXco and other stores)

For the developer connecting a store to Gloma Online. Replace `https://glomaonline.lk` with the site's address.

## Before you start

Gloma Online makes one API key for each store in **Admin > Integrations** and links it to that store's reseller shop. Orders sent with the key belong to that shop, and so do the earnings. Send the key in the `X-API-Key` header, from your server only, never from a web page or app.

All amounts are whole numbers of **cents** (Rs. 2,500.00 is `250000`). Every order is cash on delivery.

## 1. Copy products

| Request | What you get |
|---|---|
| `GET /api/v1/products?limit=100&offset=0` | Approved products with photos (`images`) |
| `GET /api/v1/products/{slug}` | One product with its options: `sku`, `company_price_cents`, `min_price_cents`, `retail_price_cents`, `available_stock` |

You choose the selling price. It can't be lower than the company price or `min_price_cents`, whichever is higher.

## 2. Send an order

`POST /partner/v1/orders`

```json
{
  "externalId": "OX-1001",
  "customer": {
    "name": "Kamal Perera",
    "phone": "0771234567",
    "phone2": null,
    "address": "12 Temple Road",
    "city": "Kandy",
    "district": "Kandy",
    "postalCode": "20000",
    "deliveryInstructions": null
  },
  "items": [{ "sku": "LAMP-01", "qty": 1, "unitPriceCents": 250000 }],
  "note": null,
  "expectedTotalCents": 285000
}
```

- `externalId` is your own order number. If you get no answer, send the same order again: you get the first order back with `"duplicate": true`, never a second one. The rest of a repeated request is ignored, so an order can't be changed this way.
- Each item has `sku` or `variantId`, not both.
- `expectedTotalCents` is optional but recommended. The courier collects the items plus Gloma Online's delivery charge. If your total is different, nothing is created and the answer (`total_mismatch`) gives the right `totalCents` and `deliveryChargeCents`.
- A new order is `pending_confirmation`: Gloma Online checks it, then reserves the stock.

Answer (`201`, or `200` for a repeat):

```json
{
  "ok": true,
  "duplicate": false,
  "order": {
    "reference": "ST-7K4M9Q2X",
    "externalId": "OX-1001",
    "status": "pending_confirmation",
    "paymentStatus": "pending_payment",
    "itemsCents": 250000,
    "deliveryChargeCents": 35000,
    "totalCents": 285000,
    "placedAt": "2026-12-21T06:00:00.000Z",
    "updatedAt": "2026-12-21T06:00:00.000Z",
    "cancelReason": null,
    "parcels": []
  }
}
```

`GET /partner/v1/orders/{reference}` returns the same `order` at any time. After booking, `parcels` holds `courier`, `trackingNumber`, `status` and `trackingUrl`.

### Errors

Errors look like `{"ok": false, "code": "…", "error": "…"}`. `field` or `fields` says which part is wrong.

| HTTP | `code` | What to do |
|---|---|---|
| 400 | `validation_error`, `invalid_json` | Fix the request |
| 401 | `missing_api_key`, `invalid_api_key` | Check the key |
| 403 | `no_shop`, `shop_not_approved`, `insufficient_scope` | Ask Gloma Online |
| 409 | `out_of_stock`, `unavailable`, `total_mismatch` | Refresh stock or total, then send again |
| 422 | `price`, `ambiguous_sku`, `invalid` | Fix the item in `field` |
| 429 | `rate_limited` | More than 120 requests in a minute: wait |
| 5xx | `server_error`, `ordering_closed` | Send the same order again later |

## 3. Receive updates (webhooks)

Give Gloma Online an `https://` address. Changes are checked about once a minute and sent as `POST` with JSON:

```json
{ "id": "…", "event": "stock.updated", "occurredAt": "2026-12-21T06:00:00.000Z", "data": { } }
```

| `event` | `data` |
|---|---|
| `order.updated` | The same `order` as above, for every order of the shop. Sent when its status, payment status or tracking changes, not when the order is first placed |
| `stock.updated` | `items`: `variantId`, `sku`, `product` (slug), `availableStock`, `forSale`. `forSale: false` means take it off your store. Also sent for new products |
| `price.updated` | `items`: `variantId`, `sku`, `product`, `companyPriceCents`, `minPriceCents`, `retailPriceCents` (may be null) |
| `ping` | A test from the Integrations page |

Webhooks tell you what changed **after** you were connected. Copy the products once first (step 1).

Answer with any 2xx status within 10 seconds. Otherwise the update is tried again after 1 minute, 5 minutes, 30 minutes, 2, 6, 12 and 24 hours. The same update can arrive twice, so ignore an `id` you have already handled. Updates can also arrive out of order after a failure, so ignore one whose `occurredAt` is older than what you last saved for that order or product.

### Check the signature

Every webhook has the header `X-Gloma-Signature: t=<unix seconds>,v1=<signature>`. The signature is the HMAC-SHA256 (hex) of `<t>.<raw body>`, made with your signing secret. Check it before trusting the message:

```js
const crypto = require("node:crypto");

function isFromGloma(rawBody, header, secret) {
  const { t, v1 } = Object.fromEntries(header.split(",").map((p) => p.split("=")));
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false; // older than 5 minutes
  const expected = crypto.createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  return v1?.length === expected.length && crypto.timingSafeEqual(Buffer.from(v1), Buffer.from(expected));
}
```
