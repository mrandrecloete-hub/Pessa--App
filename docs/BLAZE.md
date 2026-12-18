# Blaze: Pesa's own AI model

Blaze is Björn's own assistant model: Qwen2.5 1.5B Instruct, fine tuned with LoRA, merged and exported as one GGUF file (`blaze-q8.gguf`, about 1.6 GB, and a phone sized `blaze-q4_k_m.gguf`, about 1 GB). It says it was built and fine tuned by Björn. It answers shop questions by calling Pesa's read only tools and then explaining the result.

Honest limits: a 1.5 billion parameter model can be wrong or miss what you meant. Pesa checks every N$ amount in an answer against the numbers its tools returned and warns the owner when one did not come from the shop records. Blaze is not tax, legal or accounting advice, and nothing here claims it is always accurate, secure or compliant.

## Three ways it runs
| | Where | Needs | Private? |
|---|---|---|---|
| A. Server | Your own server (llama.cpp or Ollama) reached through the shop's Supabase function | Server, HTTPS, a key | Shop figures pass through your server, never an outside AI company |
| B. On the device | Inside Pesa, in the browser (wllama, llama.cpp compiled to WebAssembly) | A recent phone or computer, 4 GB memory or more, a one time download | Nothing leaves the device |
| C. Outside Pesa | The same server as A, called by other tools | The OpenAI compatible address and key | Your server |

Pesa chooses in this order: Blaze on this device (if turned on and downloaded), then your server, then the normal rules assistant. The switch "Never send shop data off this device" removes the server from that list.

## Tier A: server
See `docs/provisioning/ASSISTANT.md`, section "Run your own model, Blaze". In short: run `llama-server` with `--jinja`, put it behind HTTPS with an API key, then set `LOCAL_AI_BASE_URL`, `LOCAL_AI_KEY` and `AI_MODEL_FAST=local:blaze` in the shop's Supabase project.

## Tier B: on the device
1. Host the model files on Hugging Face (a public repo is free) together with `MODEL_LICENSE_NOTICE.txt` from `tools/blaze_training/`. The file address must start with `https://` and end with `.gguf`. Hugging Face allows downloads from other sites. Files over 2 GB do not work in the browser; both Blaze files are under that.
2. In Pesa: Assistant, Pesa AI. Turn on "Run Blaze on this device", paste the two file addresses (small file for phones, full size for computers), then tap "Download Blaze to this device". Pesa shows the size, asks first, checks free space, shows progress, and lets the owner cancel. The model is kept by the browser, so it is downloaded once. "Remove Blaze from this device" deletes it.
3. The model library (wllama 3.8.1, MIT licence) ships inside Pesa (`vendor/wllama/`). It is loaded only when the owner uses Blaze on the device, never at app start. Inference runs inside the library's own worker, so the screen never freezes. Cancel works.
4. Pesa checks the device before offering it: WebAssembly with SIMD, and `navigator.deviceMemory` when the browser reports it (under 4 GB is refused with a plain message). Phones and computers under 8 GB get the small file. If the device is too weak, Pesa says so and uses your server instead (or the normal assistant when the owner chose never to send shop data off the device).
5. Without special web server headers (GitHub Pages cannot set them) the library runs on one thread. It still works but is slower than on a server. Expect a few seconds per answer on a recent computer and longer on a phone. This has not been measured on real devices yet.

## Tier C: using Blaze from outside Pesa
The server in Tier A speaks the OpenAI chat format, so other apps can call it directly:
```
curl https://<host>/v1/chat/completions \
  -H "Authorization: Bearer <the api key>" -H "Content-Type: application/json" \
  -d '{"model":"blaze","messages":[{"role":"system","content":"You are Blaze, a helpful, friendly assistant built by Björn. Use the provided tools when they help."},{"role":"user","content":"Hello"}]}'
```
Keep the key on a server, never in a web page or an app that others can open. Do not expose the raw llama.cpp port. Without Pesa's tools Blaze can only chat. To let other apps use shop figures, go through the Pesa function (`supabase/functions/assistant`), which keeps its own key, limits (`AI_HOURLY_LIMIT`, `AI_DAILY_TOKENS`) and the read only tool list.

## What Blaze can read (all read only)
Original tools: calc, shop_summary, find_product, low_stock, customers_owing, recall_memory, remember (only when the owner asks, and Pesa asks to confirm), analyze_csv.
Added tools for every business: sales_by_period, top_products, sales_by_staff, payment_methods, stock_value, stock_variances, out_of_stock, slow_movers, supplier_balances, supplier_reconciliation, reconciliation_status, customer_history, expenses_summary, till_status, refunds_summary, vat_summary, profit_and_loss, forecast, compare_periods, unusual_days, alerts_and_notes.
Only the owner and managers can use them. Each returns small JSON (at most 3000 characters), money rounded to two decimals, and a list of numbers for the amount check. vat_summary and profit_and_loss use the books engine (`acctGather`, `acctBuild`, `acctView`) without changing it. VAT wording stays "to be confirmed with the relevant legal bodies, authorities and entities of Namibia".
The read only tools never write. Actions go through the action tools below (drafts, or a Confirm tap); the assistant's own commands keep their Confirm step, passwords and reasons, and anything that removes a record stays out of Blaze's hands.
All 29 tools are offered to every business, so the prompt stays short for a small model.

## Action tools: Blaze finishes the job
When the owner asks for something to be done (draft an invoice, write or send a message, record an expense, a payment or a stock change), Blaze is shown a short list of action tools instead of the read only list (the same rule on the phone, the Blaze computer and the server: `ACT_INTENT_SRC` in `aihandler.mjs`, copied into the app and the training files by `sync_tools.mjs`). The list is short on purpose: Blaze's context is 4096 tokens.
| Tool | What it does | Needs Confirm? |
|---|---|---|
| `find_customer(name)` | id, phone, what they owe (at most 3) | no |
| `find_product(query)` | id, price, stock (the read tool, also in this list) | no |
| `create_invoice_draft(type, customer_id, lines[{product_id, qty, price}], note)` (invoice, quote or delivery note) | makes a draft: no invoice number is used and nothing is saved | no |
| `update_invoice_draft(draft_id, changes{note, customer_id, lines})` | changes that draft | no |
| `draft_message(to, text)` | a message draft for a customer (id or phone number) or a staff member | no |
| `draft_expense(amount, category, note)` | fills in the Expenses form, not saved | no |
| `draft_form(form, name, phone, price, text, lines)` | fills in a new customer, supplier, product, letter or purchase order form, not saved | no |
| `send_message(draft_id)` | sends a message draft (staff inbox, or WhatsApp) | **yes** |
| `record_payment(customer_id, amount)` | records money a customer paid | **yes** |
| `adjust_stock(product_id, change, reason)` | adds or takes off units | **yes** |
Rules that never change: Blaze never sends, records money or changes stock on its own. A tool that needs Confirm only returns "waiting for Confirm", and the app shows a Confirm button under the answer that runs it when the owner taps it. Nothing can be deleted. Drafts are kept in memory only (they are gone when the page reloads); the next question carries a short note `(Open drafts: D1 invoice for Maria Nangolo)` so "send it" can name the draft.
After the answer the app opens the page with the draft filled in (the invoice sheet for an invoice, the Expenses form, the message form for a staff message). A customer message is shown in the answer with its Confirm button, because the send itself is the step.
The loop stops after 6 steps and each tool result Blaze reads is cut to about 400 characters. The amount check on final answers is unchanged: any N$ amount that no tool returned is flagged.
The switch "Let Blaze do the drafting first" (Pesa AI settings, off by default) sends drafting requests to Blaze before the built in rules; if Blaze cannot be reached the rules answer. Turn it on only after Blaze is retrained on these tools. Spec: `npm test -- blazefirst`.
The code is in `tools/blaze.js` (`bzActRun`, `blazeOpenResult`), the loop in `blazeRun` (phone and Blaze computer) and `aiAskServer` (the Supabase function route), the Confirm and open step in `tools/agent.js` (`agentWireActs`). Spec: `npm test -- blazeact`, server rules: `node tests/ai_t.mjs`.

## Training Blaze on the Pesa tools
Blaze today only knows three demo tools. It must be retrained before it calls Pesa's tools reliably. See `tools/blaze_training/README.md`: it makes `train.jsonl` from the same tool list the app uses, then you retrain in Colab, export new GGUF files, and replace the hosted files.

## Privacy and licence
- Do not log requests on the model server. Do not put keys in the app: the address and key a shop owner pastes stay on that device, and the Hugging Face file addresses are public.
- Qwen2.5 1.5B Instruct is Apache 2.0 licensed. Keep `MODEL_LICENSE_NOTICE.txt` next to the hosted model files. If a larger Qwen size is ever used, check its licence first.
- wllama is MIT licensed (`vendor/wllama/LICENCE`).

## Tests
`node tests/ai_t.mjs` (server and the Blaze prompt), `npm test -- blaze` (tools, chat format, on device flow with a pretend model, routing, settings), `node tests/check.js` (tool list sync). Real model speed and answer quality still need to be measured on real devices once the model files are hosted.

## Web search (2026.10.325)
Blaze can look things up when the owner asks it to search the web, or asks about news, exchange rates, weather, capitals or populations (and the question is not about the shop). Pesa sends only the words of the question (up to 160 characters) to the owner's own Pesa AI server (`action: 'websearch'`, header `x-pesa-key`). The server keeps the search key and returns at most 5 results (title, https link, snippet). Blaze gets them as `<untrusted_web_results>`, without shop tools or shop data, and answers only from them. The sources are listed under the answer with a note that web results can be wrong.

Setup (the owner does this, it cannot be done from the app):
1. Create a Brave Search API account and key (check the current free limits and prices).
2. In Supabase set the secrets `PESA_AI_KEY` and `SEARCH_API_KEY`, then `supabase functions deploy assistant --no-verify-jwt`.
3. In Pesa AI settings enter the server address and access key. The box "Let Blaze look things up on the web" is on by default.

Off when "Never send shop data off this device" is on, when the box is cleared, or when no server address and key are set. Tests: `node tests/ai_t.mjs` (server) and `npm test -- blaze` (app).

Serper instead of Brave: set the secret `SEARCH_PROVIDER` to `serper` and put the Serper key in `SEARCH_API_KEY`, then redeploy the function. Serper advertises 2,500 free queries on signup with no card (check their site for current terms).

## Set up another device (2026.10.327)
Pesa AI settings, "Set up another device": shows a setup link and QR code carrying the Pesa AI server address, its access key, the Blaze computer address and key, and the web switch. The data sits after `#pesaai=` so browsers never send it to a server. Opening the link applies it and clears the address bar; a "Paste a setup link" box does the same where there is no address bar. The link works like a password: send it only to your own devices. The Pesa AI server address is built in (`AI_DEFAULT_URL`); the keys are never built in. To cut off a leaked link, change `PESA_AI_KEY` on the server and the laptop key, then set up devices again.

## Pictures (2026.10.328)
When a question asks for pictures, photos or images (or what something looks like) and is not about the shop (2026.10.329: a plain picture request shows only the pictures, with no text and no list of websites; asking for links, or for facts such as "tell me about", brings back the written answer and sources too), Pesa also calls the server with `action: 'imagesearch'` (Serper only, `/images`, one extra query). The server keeps only thumbnails hosted on `*.gstatic.com` with an https link to the source page; Pesa shows up to 4 thumbnails under the answer, each opening its page. The page's content security policy allows images from `https://*.gstatic.com` for this. Blaze itself is a text model and does not look at the pictures. Redeploy the `assistant` function after this update.

## Voice
Tap the mic in the Pesa AI panel and speak a command: the answer is read aloud. The Voice note button keeps listening through pauses until you tap Stop, then sends the whole text. The switch Read answers aloud reads every answer, typed ones too. It uses the speech recognition and speech synthesis of the phone browser (Chrome on Android works best), so what is heard and where the audio is processed is decided by that browser. Uploading a recorded audio file to be transcribed is not built. Spec: voice_t.

## Uploading documents
The paperclip in the Pesa AI panel takes CSV, TSV, text (.txt, .md) and Word (.docx) files. A Word file is read on the device (no upload). Text and Word files open in the letter editor, where the owner edits by hand or asks Blaze to change it (Blaze reads the first 3000 characters). PDF, old .doc and scanned files are not read. The edited text downloads as PDF; saving back to .docx is not built. Spec: upload_t.

## Actions by talking
Each asks for a confirm first. Specs: actions_t, sellmany_t, demostock_t. add customer NAME PHONE; NAME paid AMOUNT (or received AMOUNT from NAME); sell 2 bread and 1 milk [cash or card]; complete the sale [by card]; clear the cart; sell 20 products; add 100 demo products and remove the demo stock; increase or lower all prices by N percent (optionally for a category, demo products are skipped, undo the price change works in the same session); write off 2 bread as expired, stolen or damaged. Removals stay behind the manager or owner password and a reason.

## Watch Blaze work
Switch under the question box (saved per device as watch). When on, selling (sell N products, sell several items, complete the sale) and opening pages run through the real screens: Sell, tick each product, View cart, Charge, payment method, Confirm sale, with a caption bar, a ring and cursor on the control, and a Stop button. Steps jump, there is no moving animation (Pesa has none). If a control is not on screen, Blaze falls back to the app function for that step. Spec: watch_t.

## Welcome intro
Before sign in or sign up Blaze appears, says Welcome to Pesa (browser speech, en-US, a male voice if the device has one, low pitch), the Pesa name and logo appear, Blaze points at them, then it fades out (about 6 seconds). Uses the owner supplied artwork (arrows and lines painted out), two WebP pictures of about 75 KB in total (INTRO_TOP, INTRO_BOT in tools/agent.js); Blaze floats, sparkles twinkle, a shine sweeps the Pesa name. Once per visit (sessionStorage), Skip button, switch Play the welcome intro in the Pesa AI panel (localStorage pesa_intro_off). Browsers often block speech before the first tap, so a Tap for sound button appears. Reduced motion devices see the same steps without movement. Blaze's arms do not open: the art is one picture with a waving hand. Spec: intro_t.

## Profile and fetching lists
Blaze fills in the company profile after you confirm: "set my business phone to 0811234567, email info@example.com, town Windhoek", "my VAT number is 12345678", "update my slogan to ...". Only the owner or a manager can do this. Emails and phone numbers are checked first. "Show my company details" reads it back. Blaze also fetches lists: "get my stock list", "low stock", "who owes us", "customers list", "sales for this month", each opened with Download (CSV or PDF) and Print. Code: `docProfileRequest`, `docFetchRequest`, `docFetchSheet` in tools/docs_ai.js, spec profile_t. PDF needs the PDF library to load.

## Double checking, suggestions and learning
Before a receipt, invoice or report preview opens, Pesa and Blaze run checks (`pcDraft`, `pcRows`, `pcBooks` in tools/docs_ai.js): lines against totals, tax figures, split payments, due dates, plus the existing books and VAT integrity checks. The result shows above the preview; if something failed the button reads Confirm anyway. Lists Blaze fetches show their own checks. These checks cover arithmetic and consistency only; tax and legal wording is to be confirmed with the relevant legal bodies, authorities and entities of Namibia.
Blaze suggests actions when opened (`docSuggestions`) and on "what can you do".
Blaze learns by memory, not by changing the model: "remember that ...", "when I say X I mean Y", "that is wrong, the answer is ...", "forget ...", "what have you learned", "export what you learned". Facts go to the model with each question. Unanswered questions are counted so they can be exported as training data for a stronger Blaze. Stored in `State.settings.blazeMem` (spec learn_t).
Own name and phone: "my name is ...", "call me ...", "my phone number is ..." change the signed in person only, never the PIN.

## Pesa Ad Maker
"Make an advert for Pesa", "story ad about the stock screen", "A4 poster for the Pesa app", "Facebook banner for Pesa" open the Pesa Ad Maker (`openAdSheet`, `docAdRequest`, `stAdTemplate` in tools/studio.js, spec ads_t). It uses the phone pictures in `site/img` (the website slides), the app icon and the QR code, drawn on a canvas on the device. Four sizes, 14 screens, editable words, a caption to copy, Download and Share. No prices are invented, and nothing claims approval, accreditation or full security. Website and WhatsApp default to the Pesa site address and the Mula Pride number and can be edited. If the site pictures cannot load, a plain phone shape is drawn instead. Store badges stay out until the app is on the stores.

## Hey Blaze (always listening)
Optional switch in the Blaze panel (`hotOn`, `hotTick`, `hotHear`, `hotRun` in tools/agent.js, spec hot_t). While on and signed in, Blaze listens on every screen for "Hey Blaze" or "Blaze", then answers out loud with a short bubble. "Hey Blaze" alone answers "Hello Founder, I am here. What can I do for you?" and takes the next sentence. "Hey Blaze, log out" logs the account out. "Stop listening" turns it off. Anything that changes data is asked as a question ("Shall I go ahead? Say yes or no.") and waits for a spoken yes or no for 15 seconds, or a tap on Confirm. He then says On it, does it and reports Done. The owner is greeted as Founder; other people by first name. It stops at the sign in screen and when the tab is hidden, so signing in is by PIN or password only. A small microphone dot shows while it is on; tap it to turn off. The browser sends the speech to its speech service while it is on, and the switch says so. Browsers pause listening when the screen locks or the app is in the background, and iPhone Safari may not allow continuous listening.

## Ad Maker: your picture, caption rewrite and video
Add my picture (resized to 500 px and kept in this browser as `pesa_ad_photo`) puts a round portrait with a name and title in every advert; Take my picture out removes it. Ask Blaze to rewrite the caption uses the Blaze model and says to read it before posting. Make a video builds a silent slideshow of 3, 5 or 8 screens with `stAdVideo`, recorded on the device with MediaRecorder (mp4 where the browser can, otherwise webm). No sound is added. Upload limits for Blaze documents: Word files up to 3 MB, text, CSV and Markdown up to 400 KB; at most 60,000 characters of a Word file are read.

## Blaze grows: briefing, insights, reminders
"Good morning", "brief me", "how is the shop" give a briefing (today and yesterday, stock, who owes you, reminders, risk warnings, best seller). "Compare this week with last week" (or this month, or today), "top sellers this week", "what should I order" (uses the existing reorder suggestions), and "show slow moving stock" (stock with no sale in 60 days) answer from your own records, with lists that open for Download and Print. "Remind me to order bread tomorrow" saves a reminder (today, tomorrow, a weekday, in N days, next week or a date); due reminders show in suggestions and the briefing, and Hey Blaze speaks each one once a day. "My reminders", "done with ..." and "clear reminders" manage them. Code in tools/docs_ai.js (`docBriefRequest`, `docInsightRequest`, `docRemindRequest`), spec grow_t. Figures come from the records on this device; Blaze does not forecast.

## Voice, writing and filling in forms
Blaze speaks in a deep male voice: the phone supplies voices, so he picks a male English one (or the one chosen under Blaze voice in the panel, with a Hear it button) and lowers the pitch. Quality depends on the phone. "Write a thank you note to my customers about ...", "write a WhatsApp message about ...", "write a post about ...", "write a product description for ..." open an editable sheet with a plain draft, written in full by Blaze when he is on, with Download, Print, Copy and Send on WhatsApp. "Fill in name Maria, phone 0811234567" or "put 25 in the price" types into the open form (by field label, also dropdowns) and never saves: the owner taps Save. Password fields, PINs, one time codes, card numbers and secrets are never filled, by label, field type or autocomplete hint, and he says so. Code in tools/docs_ai.js (`docWriteRequest`, `docFillRequest`) and tools/agent.js (`bvPick`, `bvApply`); specs write_t, fill_t.

## Supplier orders, debtor reminders and stock take
"Order from my suppliers" (also "message my suppliers", "supplier orders") builds one editable message per supplier from the reorder suggestions, with Open in WhatsApp, Email and Copy; products with no supplier are counted and the full order screen opens from the sheet. "Chase debtors" (also "remind all debtors", "payment reminders") builds a short polite reminder for each customer who owes money, largest balance first. Blaze never sends: each message opens in WhatsApp or the mail app and the owner taps send. "Counted 12 bread, 8 milk" (or "stock take") compares the counts with system stock, lists the differences, and changes stock only after Confirm, with an audit entry per product; cashiers cannot do it. Code in tools/docs_ai.js (`dsSheet`, `docSupplierOrderRequest`, `docDebtorChaseRequest`, `docStockTakeRequest`), spec chase_t.

## More Blaze: summaries, expenses, customers, margins, watch, log
"Weekly summary" and "monthly summary" (sales against the period before, gross profit on those sales, expenses recorded, top sellers, debtors, stock, refunds; not an accounting statement). "Record expense 450 for electricity from bank" or "I paid 120 for transport" asks first, maps to the expense categories and saves with an audit entry (managers and owners only). "Best customers" and "customers who stopped buying" (30 days or more, with a friendly message sheet). "Check my margins" lists products at or below cost or under 10 percent margin with a suggested price at 20 percent on cost; nothing is changed. "Cashier watch" shows counts of sales, refunds, voids and discounted sales by cashier for 30 days and says it is not proof of anything. "Who changed the price of bread" and "what changed today" read the audit log. "Message all customers about ..." (or best customers) writes one editable message per customer with a phone number; the owner sends each. "End of day" gives takings by payment method (through `salePayParts`), expenses, open till and stock to order. Code in tools/docs_ai.js (`docSummaryRequest`, `docExpenseRequest`, `docCustomerInsightRequest`, `docMarginRequest`, `docCashierWatchRequest`, `docChangeLogRequest`, `docCustomerMessageRequest`, `docEndDayRequest`), spec more_t.

## Cash up, birthdays, loyalty, plain profit and loss
"Cash up" or "close my till" says what the drawer should hold (opening float plus cash sales minus cash back and payouts, the same sum as the close screen). "Counted 1250 in the drawer" (optionally "and paid out 50") says balanced, short or over, then opens the Close till screen with the count filled in; Blaze never closes the till, the person taps Confirm cash-up, and a difference needs a written reason there as always. "Maria birthday is 5 March" saves a birthday only after Confirm, in Blaze's own memory (`blazeMem.bdays`, not in the customer record); "birthdays this week" lists them and "birthday messages" writes one wish per customer for the owner to send. "Loyalty" shows the points leaderboard and tiers. "Did I make a profit this month" or "explain my profit and loss" (also last month, this year) reads the books through `acctGather`, `acctBuild` and `acctView` without changing them and explains sales, cost of goods, gross profit, running costs and the bottom line in plain words, compared with the month before, with a note that it is not audited and tax is to be confirmed. Code in tools/docs_ai.js (`docTillRequest`, `docBirthdayRequest`, `docLoyaltyRequest`, `docPlainPlRequest`), spec close_t.

## Cost changes, price targets, count sheet, quiet hours
"Cost of bread is now 12" (or "bread now costs 12") works out the margin you have today and the price that keeps it, rounded to 5 cents, then asks before updating cost and price together (managers and owners; "undo prices" puts the price back). "Suggest prices at 25% margin" lists products earning less, with a suggested price; it changes nothing. "Open the stock count sheet" shows up to 120 products with a box for each count, the difference live, and a second tap to apply, with an audit entry per product. "Quiet hours from 9pm to 6am", "what are my quiet hours", "turn off quiet hours": Hey Blaze does not listen inside those hours (`pesa_hot_quiet`, checked by `hotQuiet`). Code in tools/docs_ai.js (`docCostChangeRequest`, `docPriceTargetRequest`, `openCountSheet`, `docQuietRequest`) and tools/agent.js, spec count_t.

## Statements, supplier balances, plan of the day
"Statement for Maria" (or "Maria's statement") opens the existing Statement of account sheet for that customer after Confirm, with Download, Print and the WhatsApp summary. "Who do I owe" or "supplier balances" reads the supplier pages (invoices minus payments, `rcSupplierData`), lists them with the oldest invoice date, and can write one message per supplier asking for their statement so it can be matched; it does not promise a payment date. "What should I do today" or "plan my day" ranks reminders, birthdays, expiring stock, stock to order, debtors, supplier balances and high risk warnings into a short numbered list. Code in tools/docs_ai.js (`docStatementRequest`, `docSupplierOwedRequest`, `docPlanRequest`), spec plan_t.

## Repeating reminders, routines, spoken plan
"Remind me every Monday to order stock" (also every day, every weekday, any weekday name) is kept as a repeating reminder; it shows as due on those days until ticked off with "done with ..." (which hides it for that day only). "When I say close up, do end of day then chase debtors" (up to 6 steps, separated by then or commas) is saved after Confirm as a routine in Blaze's memory (`blazeMem.macros`). Saying "close up" runs each step: read only answers and viewing lists run and show their results; any step that would change something, open a screen or send is listed as needing the owner, who says it and confirms it. Routines cannot include log out, delete, erase, reset or remove. "What routines do you know" and "forget routine X" manage them. "Speak my plan when I open Pesa" turns on a once a day spoken plan a few seconds after sign in (browsers may block speech until the screen was tapped once); "stop speaking my plan" turns it off. Code in tools/docs_ai.js (`docRemindRequest`, `docMacroRequest`, `docPlanOpenRequest`) and tools/agent.js (`planOpenTick`), spec routine_t.

## ElevenLabs studio voice (2026.10.358)
Optional. Blaze can speak with a voice from ElevenLabs (the owner chose Veyron, deep and clear). The app sends each line to the `speak` function on the shop's own Supabase project, which holds the ElevenLabs key and voice id; the app never does. Switch it on in the Blaze panel ("Use the ElevenLabs studio voice"). If the function cannot be reached or a cap is reached, Blaze falls back to the phone voice for 10 minutes and tells the owner once. English only; Afrikaans and German keep the phone voice. Setup: `docs/provisioning/VOICE.md`. Tests: `node tests/speak_t.mjs`, spec `eleven_t`.

## Ready made routines, read aloud, and the memory sheet (2026.10.361)
- `close up` (also `close up the shop`, `closing routine`) runs end of day, till cash up, show debtors and what should I order. `open up` runs plan my day and show low stock. Steps that need your confirmation are listed for you, never done. A routine you teach with the same name wins; forgetting it brings the ready made one back.
- `read out my end of day`, `read my plan out loud`, `say <request> out loud`: Blaze answers as usual and speaks the answer. Requests that would change something (they need a confirm) are not read aloud, only answered. Uses the Blaze voice settings (phone voice or the studio voice).
- `show everything you have learned` (also `open what you know`, `manage your memory`) opens one sheet with the things you told Blaze, nicknames, routines and birthdays, each with a cross to forget it. Spec `blaze2_t`.

## Questions about the books, and the spoken end of day (2026.10.362)
- Read only questions answered from the shop's own records, with the period said in the words (today, yesterday, this week, last week, this month, last month; the last 30 days when none is given): `how much did I spend (on rent) this month`, `my expenses last month`, `what was my best (worst) day this month`, `what is my average sale`, `how many sales did I make this week`, `how much did I sell of <product> this month`, `how much does <customer> owe`. Blaze says plainly when nothing is found. These are from recorded sales, expenses and customer balances only; tax and accounting figures are to be confirmed with the relevant legal bodies, authorities and entities of Namibia.
- `speak my end of day when I close the till` switches on a spoken summary after the till is closed (sales, profit, expenses and whether the till balanced); `stop speaking the end of day` switches it off. Off by default; it uses the Blaze voice settings. Spec `books_t`.

The studio voice switch is hidden in the Blaze panel by default (2026.10.363). It shows again only if it is already on, or when `localStorage.pesa_eleven_show` is `1`.

## Blaze out loud on or off (2026.10.364)
Say `turn on Blaze voice` or `turn off Blaze voice` (also `be quiet`, `stop talking`, `turn off reading answers aloud`). It is the same switch as Read answers aloud in the Blaze panel. A bare `stop` is not taken as quiet. Spec `vswitch_t`.

## Voice commands removed (2026.10.365)
At the owner's request on 2026-12-16 Pesa is typing only: the microphone buttons (Sell page voice search, Blaze panel, the assistant box), Hey Blaze (always listening) and its quiet hours command are gone from the screens and switched off (`hotSupported` returns false, the old switch is cleared). Kept: the Voice note button in the Blaze panel (record, stop, then the whole sentence is asked), and the optional Read answers aloud switch, the Blaze voice choice, and the spoken end of day and plan on open switches, which are spoken replies and not commands. The old code stays in the files, dormant.

## Voice command code deleted (2026.10.366)
The dormant Hey Blaze engine, the microphone search (`startVoiceSearch`), the quiet hours command and their buttons are deleted from the source, not only switched off. What remains: the Voice note (`agVoiceNote`), optional spoken answers (`agSpeak`), and the spoken plan on open, which uses `planBubble` and `agSpeak`.

## Voice picker removed (2026.10.367)
The Blaze voice picker and the Hear it button are gone from the Blaze panel. Spoken answers (optional) use the automatic deep male voice.

## Finishing documents (2026.10.368)
When the owner gives Blaze the information, he completes the job. Invoice: customer, items, optional "due in N days", "note: ...", "paid N". After one confirm tap he saves the invoice with its number (same record as the Invoices page), then builds the PDF and opens Download as, then the Send invoice screen. If the PDF engine cannot load, the invoice is still saved and he says where to find it. Reports: confirm once, the PDF step opens straight away. Quotes were already saved in full. Blaze never sends anything himself. Spec: finish_t.

## One document style, and more documents finished (2026.10.369)
All PDFs (invoice, quote, statement, reports, letters, receipts, payslips, training handouts) use one clean style modelled on the owner's tax invoice example: the owner's own logo, name and details top left (the Pesa mark is gone everywhere), a large plain title top right, number and balance due, a dark table header, plain totals, Terms and Conditions with TIN and VAT lines. The shared pieces are pdPal, pdBandClean, pdFooterRaw, pdTitle, pdTotalRows and pdTotalBar in app.js. Blaze now also makes statements ("statement for Maria last 30 days"), payment reminders, letters and notices to the PDF step after one confirm (docFinishStatement, docFinishLetter). A letter or notice is written by Blaze when the AI is on, else from the plain template. Colour templates no longer change PDFs.

## More plain wording (2026.10.377 and 378)
Documents: docSaleFallback finds the customer by name anywhere in the text, so "bill Jane for 3 bread" and "invoice Jane 2 bread 3 milk" work. docItems reads "bread x 5", "2 bread 3 milk". Actions: docPick finds a product from a short name (asks which one when several match). New: add stock, change one price, sell one product, sell to a customer or on account, receive payment. Specs: sweep_t (24 document phrasings), acts_t. Known gaps from a 60 phrase sweep: best sellers and out of stock lists answer by opening a page, "what is expiring soon", WhatsApp or email a customer about a payment, switch language, dark mode.

## Conversation history (2026.10.392)
Blaze keeps its chats like a chat app. Each chat is saved with a title (its first question, can be renamed) and the time of its last message. In the Blaze panel, **History** lists the chats, newest first, with a search box; a chat can be opened and carried on, renamed or deleted (Delete asks first; **Delete all chats** too). **New chat** starts a clean chat. Closing the panel or opening a page keeps the chat: it is there again when Blaze opens.
- Kept on this device only (`localStorage` key `pesa_bzchats_v1`), separately for each business and each person, up to 40 chats of 60 questions each. Only text is kept: no pictures, files or keys. Chats do not sync to other devices yet.
- A follow up question carries the last few turns of the open chat (`bzcContext`: up to 4 questions and answers, each cut short, about 1200 characters, older questions as one short line), so "and yesterday?" works. On the phone and the Blaze computer they go in front of the question in the prompt (at most about 300 tokens of the 4096); the Pesa AI server gets them as plain messages (`aiHistoryTurns`). Error messages are never sent as history. Drafts are still kept in memory only, so after a reload "send it" needs the draft made again.
- Code: `bzc*` in `tools/agent.js` (store and the History panel in `openAgentSheet`), `aiHistoryTurns` in `tools/smartai.js`, the prompt in `blazeRun` (`tools/blaze.js`). Spec: `npm test -- bzchat`.
## Page agents (2026.10.394)
Every page has its own agent (Customers agent, Stock agent, Till agent, Suppliers agent, Wastage agent, Branches agent, Team agent, Email agent, and one for every other page and form). When the owner tells Blaze something, Blaze passes it to the agent of the page it is about, or to the agent of the page on screen. The Blaze bar shows which agent is ready on the page and which one is working.
- The agent works inside its page: it opens the page's own form, fills it in in front of the owner, and after the owner taps Confirm it presses the page's own Save button. Filling in is free. Saving, sending, money and stock changes wait for Confirm. Removing, resetting and signing out are refused. Passwords are never filled in.
- Own jobs: add customer, record payment from a customer, statement for a customer, add supplier, record a supplier payment, record wastage, add branch, open the till (with a float), fill in Close till (the owner closes it), fill in Add staff (the owner types the password). Where Blaze already did a job itself with a Confirm (add customer, a customer paid, statements, expenses, products, sales), that stays as it was.
- On any page: "press <button>", "fill <field> with <value>", "search <text>", "save it" (Confirm first), "what can you do here", "on the stock page, press add product", "show agents".
- Email agent: any command with an email address, for example "email name@mail.com saying the order is ready", "email the last invoice to name@mail.com", "email quote QUO-0003 to name@mail.com", "email statement for Maria to name@mail.com". It sends through the owner's EmailJS account (`emailSendNow`, PDF attached when the attachment option is on) only after Send email is tapped. Without EmailJS set up (Settings, Notifications) it opens the email app with the message ready, or the send page with the address filled in for documents, and the owner taps Send.
- Code: `tools/page_agents.js` (PAGEAGENTS block). It wraps `agentParse`, `agentBlazeJob`, `agDock` and `agWatchShow`; tools/agent.js is unchanged. Spec: `npm test -- paagents`.

## HR agent and Finance agent (2026.10.398)
Two more page agents, for the HR dashboard and for Finance and Accounting. They answer from the shop's own records and never save anything without a Confirm tap.
- HR agent: "who is late today?" (needs a usual start time on each employee profile), "who is on shift", "who is on leave this week", "approve John's leave" or "decline the leave request for John" (Confirm, then the same decision and message as the Leave page), "clock out Maria" (Confirm, owner or manager), "what needs attention in HR?", "when is pay day?", "leave balance for Maria", "what is coming up in HR". "Add employee Maria cashier" fills in Add staff as before.
- Finance agent: "show my profit this month" (also today, this week, last month, this year), "what needs attention in my books?", "what bills are due?", "close the month" (Confirm, then files every finished month that is not filed yet, the same as File missing months). "Who owes me" and "record an expense of N$200 for fuel" stay with Blaze's own answers, which already ask for Confirm.
- Code: `sdHrAgentAct` and `sdFinAgentAct` in `tools/smart_dash.js`, listed in `tools/page_agents.js`. Spec: `npm test -- smartdash`.

## Going back and changing things (2026.10.401)
Blaze can change what it just filled in, or a record that is already saved. Code in `tools/page_edit.js` (PAEDIT block), spec `pedit_t`.
- On an open form: "change the date to 15 December", "make it 3 not 2", "change the milk quantity to 6", "make the price of bread 55", "the notes should be call first", "verander die datum na 18 Desember". "go back and fix the notes" asks what it should be and takes the next message as the value.
- Saved records, found by what the owner says: expenses ("change yesterday's fuel expense to N$250", "move the rent expense to 3 November"), customers ("change Maria's phone to 081..."), suppliers, products, quotes ("change quote QUO-0003 valid date to 20 December"), staff (job title, name, contact; never role or password), supplier invoices and payments. "it", "that one" and "go back" mean the record Blaze last changed, or the newest one saved in the last half hour.
- Blaze opens the record's own edit form, fills the new value, shows old -> new and presses Save only after Confirm. Moving an expense's date is a direct change after Confirm, with an audit line.
- Kept as they are, with the reason: issued invoices and receipts (Blaze offers to draft a corrected one), completed sales (refund), wastage (remove it in Wastage with a manager password, then record again), saved leave, closed tills, quotes already turned into invoices. An edit in a month filed in Accountant says the filed pack keeps its figures; moving a date into or out of a filed month is refused.

## Blaze understands more ways of asking (2026.10.402)
When Blaze does not understand the words as typed, it reads them again through a word list in `tools/blaze_words.js` and says how it read them ("I read that as: add expense 150 for transport"). Everything that saves still waits for Confirm.
- Typos and short forms: pls, wat, yday, invioce, custmer, expence, suplier, wastge, emial.
- Namibian English: "eish how far with sales today", "cash up 2300", "i spent 80 on airtime", "bill Tomas for 2 bread", "what is finished".
- Afrikaans: "hoeveel het ek vandag verkoop", "wie skuld my geld", "voeg klient Maria by", "maak n faktuur vir Maria", "uitgawe 150 vir vervoer", "maak die kasregister oop met 400", "Maria het 200 betaal", "stuur n epos na x@y.com wat se ...", "gaan terug en verander die datum na 15 Desember".
- How to questions ("how do I add a product?", "hoe maak ek n faktuur") open the right help topic and give the command that does it.
- Email addresses and the words of an email are never changed.

The Blaze model (Qwen 1.5B) learns the new phrasings only after the Colab notebook is run again: it clones this repository and runs `make_dataset.py`, which now adds about 105 new question phrasings, Afrikaans period words, how to rows, edit rows and Afrikaans greetings.

## The Finance agent is an accounting and finance expert (2026.10.414)
The owner asked: "the agent in accounting and finance, should be an expert in those fields". `tools/acct_expert.js` (ACCTEXPERT) gives the Finance agent, and the Reports, Bank, Customers, Suppliers and Expenses agents with it, three new skills. All of them only read.
- **Explains the ideas** like an accountant, in plain words with a worked example and the owner's own figures next to it: double entry, debits and credits, trial balance, balance sheet, the accounting equation, profit and loss, gross and net profit, margin and markup, cost of sales, VAT (input, output, zero rated, exempt), cash flow against profit, working capital, current and quick ratio, debtors and creditors days, stock days and turnover, break even, depreciation, accruals and prepayments, drawings, budgets, reconciliations, shrinkage, filed months, month end and income tax. Tax wording always says rules, rates and due dates are to be confirmed with NamRA and the relevant legal bodies, authorities and entities of Namibia.
- **Works things out**: "cost 50 sell 80" (margin, markup, and the figures without VAT when the shop is VAT registered), "what price for a 30% margin on cost 50", "price with 40% markup if cost is 50", "add VAT to 1000", "how much VAT is in 115", "break even fixed costs 20000 margin 25%", "break even if fixed costs 10000 price 80 cost 50". VAT uses the rate set in Pesa.
- **Reads the owner's books**: "what is my gross margin this month", "my debtors" (with debtors days and who is over their limit), "how much do I owe my suppliers" (by age, creditors days), "what is my stock worth" (stock days), "my cash flow this month" (and why cash and profit differ), "my biggest expenses", "my break even", "explain my figures" / "how is my business doing" (a health check with advice), "my month end checklist" / "how do I close the month". From the books engine, read only: "show my balance sheet", "does my trial balance balance", "what is my current ratio" / "my working capital", "how much VAT do I owe". These read `acctGather`, `acctBuild` and `acctView` and change nothing.
- Afrikaans works: wins, bruto wins, BTW, debiteure, krediteure, balansstaat, proefbalans, kontantvloei, gelykbreekpunt, "wat is", "verduidelik".
- Commands that save or send ("add product ... price 18 cost 12", "close the month", "record an expense") are left to their own jobs and keep their Confirm.

## The agents work as one team (Pesa Link, 2026.10.415)
- **One picture of the business**: every agent reads the same records. Say "business status", "shop summary" or "show me the agents" and each agent reports its part: sales today, what is low or out of stock, who owes you and who is over their limit, what you owe suppliers and which received orders still have no supplier invoice, expenses this month, open tills, overdue invoices and the AI Assistant's notes. ("team status" still opens Employee tracking.)
- **Hand-offs**: after a job, the agent whose part it touched adds its news in the Blaze bar, for example "Stock agent: Rice 2kg is low (3 left)", "Customers agent: Maria now owes N$500.00, over the credit limit", "Suppliers agent: the order from Namib Wholesale is received. Say: add the supplier invoice for the last order".
- **Several jobs in a row**: "Maria paid 200 cash then sell 2 bread then what should I reorder". Blaze does up to 5 jobs one after the other (split on "then", "and then", "after that" or ";"). A job that saves still waits for your Confirm, and the list carries on after it. "Stop the list" or "cancel" ends it. Messages and emails are never split, because their words could contain "then".
- **Supplier invoice for a received order**: "add the supplier invoice for the last order" opens Add supplier invoice with the order and its total filled in; Confirm presses Save invoice. When you mark an order received, Blaze offers this straight away, and the order stays in Needs attention until the invoice is added.
- **Payments say how they were paid**: "Maria paid 200 cash" (or EFT, card, wallet) fills in How was it paid, so the books put the money in cash, bank or wallet, and cash paid into an open till is counted at cash up.
- Nothing here sends, pays, deletes or changes stock on its own. Records still do not travel between phones until the cloud connection is set up.
