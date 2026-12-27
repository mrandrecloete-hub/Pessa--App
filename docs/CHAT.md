# Pesa Chat (2026-12-23)
Edited in `tools/pesa_chat.js` (CHAT block, `python3 tools/embed_block.py CHAT pesa_chat.js 'Store.ready.then(function(){'`). It replaces `openInboxSheet`, `openThreadSheet` and `openMessageSheet`; the Send a message form (`openComposeMessageSheet`) is unchanged.

- One chat for each person, the Whole team chat (messages with `to:'all'`) and Blaze (`pesa-ai`). Older thread replies show in the person's chat with the message they answered.
- `kind:'sig'` records hold reactions, votes and task steps: one record for each person and message with a fixed id (`sg-type-message-user`), so two devices never overwrite each other. `msgVisible` hides them from every count.
- New fields on a message: `re` (what it answers), `card` (product, sale, cust, today, low), `task:{due}`, `poll:{q,o}`, `sendAt`, `fwd`. An instruction is shown as a task. Cards store only the id; price and stock are read when drawn and follow the stock while the chat is open.
- `sendAt`: the reader's device hides the message until that time (`pcLater`), so nothing has to be open to send it. The message is already on the other device before then.
- Emoji window (tabs Emoji, GIF, Stickers): `PC_EMO` holds every emoji up to 15.1 with its name (made from unicode-emoji-json, MIT); newer ones the phone cannot draw are left out. GIFs (no online search: that needs an outside service and its key) and made stickers are kept on the device in the `pesa_chat_media` database, erased with the business.
- Pesa stickers: 50 moving WebP stickers in `media/stickers/`, cut from the owner's gift sticker sheet by `tools/make_stickers.py`, listed in `PC_STICKERS`, sent like any sticker (`img`, `stk:1`).
- Files: `file` (data URL), `fname`, `fsize`, at most 900 KB (one synced record). Apps, scripts and web pages are refused. A file is only saved, or opened as a PDF. Stickers are `img` with `stk:1`, GIFs `img` with `gif:1`. The media sweep removes files too. Test `chatmedia_t`.
- Smart parts, all on the device: `pcProducts` (products named in a message), `pcAnswer` (stock and price answers), `pcWhen` (times, English and some Afrikaans), `pcReplies`, `pcBrief` (catch up). `pcBlaze` uses the same rules as Blaze's own page (`docSmartParse`), asks his model when it is on and the rules do not know, and only answers; anything that needs Confirm is sent to Blaze's own page.
- Who may write: staff to the owner and managers. The owner's switch `teamChat` lets staff write to each other and in the team chat (off at first).
- Drafts, stars, pins (hold a chat) and reminders stay on that device (`pesa_chat_<user>`). Reminders need Pesa to be open.

- Alerts when Pesa is closed (bell in the chat list): `pcPing` calls the shop service's `pushchat`, which reaches only the phones linked to the people the message is for (`who` on `pesa_push`) and says who wrote, never the words. One a minute for each chat, urgent always. Owner and manager alerts (orders, refunds, tills) go only to phones with `boss`. Needs the two columns in `08_pesa_push.sql` and the new `shop-function-paste.ts`; until then `pushchat` is unknown to the server and nothing is sent. A message for later is only announced when Pesa is open on the sender's device at that time.

Tests: `pesachat_t`, `pesachat_alone_t`, `node tests/push_t.mjs`, `mv_t`, `md_t`, `chat_t`, `chat_off_t`, `media_t`.
