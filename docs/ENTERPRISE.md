# Pesa for bigger operations

This page compares what a large operation (many items, many branches, many staff, an online shop and table service) needs with what Pesa already did, and says what was added in 2026.10.182. Code: `tools/enterprise.js` (the ENT block, embedded in `app.js` with `python3 tools/embed_block.py ENT enterprise.js`). Tests: `tests/specs/ent_t.js`.

## The enterprise migration that was reviewed

A proposed Supabase migration and React component (matrix inventory, shifts, e-commerce sync log, hospitality tables) were checked against Pesa. Pesa does not use those tables or that component: the app is plain JavaScript and every record is a document in a synced collection (`Store.collection(name)`), saved on the device first and then sent to the shop's own `pesa_docs` table. The ideas were built on that model instead, so the SQL does not need to be run and nothing in the existing database setup changes.

| Proposed table or field | Pesa version |
|---|---|
| `products.parent_id`, `variant_attributes` | `parentId`, `parentName`, `variantAttrs` on ordinary products |
| `staff_shifts` (clock in, out, break) | the existing `clockLogs` collection, now with `breaks:[{from,to}]` |
| `ecommerce_sync_logs` | `channelLogs` collection (orders and stock lines, each with a status) |
| `hospitality_tables` (active cart per table) | not built: Pesa is retail only |

## What Pesa already had

Sell, till and cash up, point of sale terminal, branches (records belong to a branch), purchase orders, suppliers and supplier reconciliation, stock take and variances, wastage, batches and expiry, barcodes and labels, loyalty, quotes and recurring invoices, VAT in cents with rate history, an accountant page with filed monthly packs, payroll and payslips, attendance with clock in and out, tips, roles (owner, manager, cashier, stock clerk), refunds and voids with manager approval, audit trail, backups and recovery, and offline use with sync.

## Added in 2026.10.182 (the kitchen and bar tickets and the hospitality parts were removed again in 2026.10.192, because Pesa is retail only)

| Need | Where | Notes |
|---|---|---|
| Product families (matrix inventory) | Business tools, Enterprise tools, Product families | Up to three options (colour, size, style) and 200 variants in one go. Each variant is a normal product, so selling, scanning, counting and the books are unchanged. Colour by size stock grid and one step price change for the whole family |
| Branch dashboard | Enterprise tools | Sales, profit, number of sales and stock at cost for every branch side by side, today, this month or this year, with a CSV download |
| Stock transfers between branches | Enterprise tools | Send (stock leaves the first branch at once), then Received (it joins the second branch). Stock in transit is not counted in either branch. Stock moves are recorded for both steps |
| Online shop and sales channels | Enterprise tools, Sales channels | WooCommerce, Shopify, BigCommerce or CSV orders are read, matched to products by barcode (used as the SKU) or exact name, and recorded through the normal Charge sheet so receipts, VAT, the till and the books apply. The same online order cannot be recorded twice. A stock file (CSV) and a stock queue keep the online shop in step |
| Breaks on shifts | My shift card | Start and end a break. Break time is taken off the hours worked, so it also lowers hourly pay runs. Clocking out ends an open break |

## Pesa Shop (2026.10.204)

| Need | Where | Notes |
|---|---|---|
| Order page for customers | Enterprise tools, Pesa Shop | One self contained web page built from the shop's stock. A customer picks items (never more than is in stock) and taps Send order on WhatsApp, which opens a message to the shop number in a fixed format starting with PESA ORDER |
| Price list | Pesa Shop | Plain text by category, to share on WhatsApp or copy |
| Receive an order | Pesa Shop | Paste the message. Items are matched by product id, then exact name, and put in the cart at the shop's own current prices. Prices typed into a message are ignored and flagged. Short stock is limited and reported |

With live pages (2026.10.205, setup in `docs/provisioning/SHOP.md`) Pesa hosts the page: the owner taps Publish my page and gets a link on the Pesa website, kept in step with stock and prices. Without that, the page is a file the owner sends, or puts on any web hosting to get a link. There is no online card payment: the shop confirms the order and takes payment in the normal Charge sheet. Demo products: Pesa Shop can add 24 real products marked `demo:true` and named `(demo)` to try a page, and remove them with the removal approval. Spec: `shop_t`.

## Order references, payment choice and customer messages (2026.10.520)

The customer order page now gives every order a reference (`Ref: PS` and five letters or numbers), asks how the customer will pay (cash on collection or delivery, EFT or bank transfer, card when we meet) and shows the reference after the order is sent. The WhatsApp message has two new lines, `Ref:` and `Pay:`, which `shopParseOrder` reads. In Receive an order, four buttons open WhatsApp to the customer's number with a short message: order received, pay by EFT (asks them to use the reference as the payment reference and send proof), ready to collect, out for delivery (`shopStatusText`, `shopTellCustomer`). Nothing is stored on a server and nothing is charged online: the shop still confirms stock and price and charges in the normal Charge sheet. Spec: `shop_t`.

## Product pictures on the order page (2026.10.522)

Pictures saved on products (see Product pictures) are made into 96 pixel thumbnails of about 3 KB (`shopThumbOf`, kept for the session) and added to the rows as `i` (`shopAddPics`). A downloaded page takes up to about 2 MB of them (about 400 pictures, `shopBuildHtmlPics`). A published page takes only what fits under 640 KB for the whole request, because the page service refuses more than 700 KB: about 100 pictures, and none if the products alone fill that room. The switch "Show product pictures on the page" in Pesa Shop turns this off. The page only shows `i` when it is a small webp, png or jpeg data picture and adds a credit line for Open Food Facts, Open Products Facts and Open Beauty Facts (CC BY-SA) and the shop's own photos. The page service (`shophandler.mjs`, `shop-function-paste.ts`) keeps `i` with the same check. A service deployed before this change simply drops the pictures, so the owner must redeploy the `shop` function once (SHOP.md) before live pages show them. Spec: `shop_t`, `tests/shop_srv_t.mjs`.

## Delivery fees by area (2026.10.521)

In Pesa Shop the owner types delivery fees once ("Katutura 30, Khomasdal 40"). They travel with the page note in the page's one `how` line (up to 200 letters, `shopHow`: note, then ` | Fees: Katutura 30; Khomasdal 40`), so the live page service needed no change. A customer who chooses Deliver picks an area, the fee is added to the total on screen and in the order message (`Area:` and `Delivery fee:` lines, `Total:` includes it). Receive an order shows the area and the fee and the customer messages use the total with delivery. The fee is not put in the cart: add it when you charge. Collection has no fee. Spec: `shop_t`.

## Split payments and discounts (2026.10.203)

A sale can be paid in more than one way (`sale.payments`, parts of cash, card and wallet that add up to what was paid) and can carry a discount (a negative cart line, approved by a manager or the owner). The till, reports, the books, receipts and refunds follow each part. Specs: `split_t`, `disc_t`.

## What is not built yet

Be clear with a customer about these before they buy for a large operation.

- **Live connection to an online shop.** Pesa does not log in to WooCommerce, Shopify or BigCommerce and does not receive their webhooks, because the app has no server of its own. Orders are pasted or loaded as JSON or CSV. Stock updates are sent only to a web address (https) that the owner types in, for example their own small service or an automation tool, and are kept in a queue when it cannot be reached. A built in connector needs a server component (see `supabase/functions`).
- **Split bills between several people.** One sale paid in several ways is built, splitting a bill by person is not.
- **Recipes and ingredient stock (bill of materials), modifiers.**
- **Approval chains** such as purchase orders above a limit needing the owner. Refunds and removals already need a manager or owner password.
- **Price lists** (wholesale and retail prices for different customers) and **layby**.
- **Central head office view across separate businesses.** The branch dashboard covers branches inside one business.
- **Roster planning and overtime rules.** Shifts record hours and breaks only.

Tax, privacy and records wording in the app is to be confirmed with the relevant legal bodies, authorities and entities of Namibia.

## Order tracking, customer accounts and pay link (2026.10.525)
On a live page (not a downloaded file) the customer's order is also saved on the page service (`a=order`, tables `pesa_orders` and `pesa_customers`, SQL in `docs/provisioning/07_pesa_orders.sql`) while WhatsApp still opens as before, so an order is never lost if the service is down. The customer gets a tracking link (`?s=<shop>&o=<ref>&p=<last 4 digits of the phone>`); without both the reference and the 4 digits nothing is shown, and no name or full phone is ever returned. An optional PIN of 4 to 6 digits (hashed with the shop and phone, locked for 15 minutes after 5 wrong tries) opens My orders: list, Track and Again. The owner sees Online orders in Pesa Shop (`openShopOnlineSheet`), sets a status (`a=setstatus`: confirmed, paid, ready, out, done, cancelled) or puts the order in the cart. The shop can paste an https payment link from its own bank or card provider; customers who choose Pay online get a button that opens it. Pesa does not take, hold or confirm card payments: the owner marks the order paid. Tax, privacy and records wording is to be confirmed with the relevant legal bodies, authorities and entities of Namibia (the page stores names and phone numbers). Paste file for the dashboard: `python3 tools/build_shop_paste.py`. Specs `shop_srv_t.mjs`, `shoplive_t`.


## Stock held for online orders (2026.10.538)
Confirming, Paid, Ready or On its way on an online order holds its items (`shopHoldSet`, in `State.settings.shopHold`, keyed by order ref). `shopRows` and `shopMatchOrder` count only free stock (stock minus held, ignoring the order's own hold and any hold older than 14 days), so the live page and later orders cannot sell the same goods twice. Cancel, Done, or charging a cart carrying `shopRef` (sale gets `shopRef`, see `entSaleMeta`) releases the hold. Held stock is not taken off the shelf: the sale does that. Paid and Done offer to put the order in the cart (`putOrderInCart`) after Confirm. Spec `shop_hold_t`.
