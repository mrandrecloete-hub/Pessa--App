# Pesa Power (2026.10.542)
Edited in `tools/pesa_power.js` (POWER block, `python3 tools/embed_block.py POWER pesa_power.js 'Store.ready.then(function(){'`, so it wraps last). All pages open from Business tools (`openBizSection`).

- **Specials and combos** (`specials`): `State.settings.specials`, types `price`, `multi`, `bxgy`, `combo`, with dates, days and times. `pwrPrice` runs on every cart change and before Charge. Price specials change the line price; the others add a negative line with `promo` and the VAT category of the goods it is taken from, so VAT, books and refunds follow. The best saving goes first and a unit is used once. The order page shows price specials only; the other kinds go on when the order is put in the cart.
- **Wholesale**: `wholesalePrice`, `wholesaleMin` on the product; without a minimum it is switched on per sale (a cashier needs approval).
- **Weight** (`weigh`): `byWeight`, `plu`. Label barcodes: 2, one digit, 5 item, 5 value, check digit (`pwrScaleRead`). A price label is charged exactly (`pwrQtyFor`).
- **Serial numbers** (`serials`): `serialTrack`, `warrantyMonths`; the sold line keeps `serials` and `warrantyUntil`.
- **Lay by** (`laybys` collection), **gift vouchers and store credit** (`giftCards`), and their money in `depositLog`, which `dataGuard` lets nobody change or delete. Balances are always added up from the log. Books: `pwrDepositJournal`, accounts 2200 (lay by deposits) and 2210 (vouchers and store credit). The closing sale is paid with `sale.voucher.kind` `layby` or `gift`, so no new money is counted. A refund of lay by goods always goes to store credit. Cash goes on the open till through `customerCashIn`.
- **Bank matching** (`bankmatch`, `bankLines` collection): reads CSV and Excel, day first dates. Exact amounts only; card days can be joined (up to 4) and be up to 6 percent less for the fee when the line reads like a card settlement. It never changes the books; an expense is only recorded after Confirm.
- **Phone alerts** (`phonealerts`): web push through the `shop` function (`_shared/webpush.mjs`). Needs `docs/provisioning/08_pesa_push.sql` and the new `shop-function-paste.ts` deployed, and a published Pesa Shop. Order alerts carry the reference and total, never the customer's name or number.

Limits: a voucher spent on two devices that are both offline cannot be caught until they sync. VAT timing on deposits and vouchers is to be confirmed with the relevant legal bodies, authorities and entities of Namibia.

Tests: `npm test -- power_t`, `node tests/push_t.mjs`.
