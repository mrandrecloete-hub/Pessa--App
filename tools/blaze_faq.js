
/* ---- Blaze's answer book (owner, 2026-12-27: "can these words help blaze", a list of 1000 questions with 110 different ones) ----
   Everyday questions about running a shop with Pesa that he must answer without internet. Before, "what is net sales" gave today's sales and
   "how do I remove an item from a sale" too. The questions are the owner's; every answer was checked against how Pesa works. A question must
   be nearly the same words (bfFind), so a job or a question about the shop's own figures is never caught. "ai" at the end: only when his
   online brain is off, because he does better with it. Specs bfaq_t and clear_t. */
var BF_BOOK = [
  /* getting started */
  ['What can you help me with', 'I can sell, make invoices and quotes, add products, stock, expenses and customers, and answer questions about your sales and profit. Just ask in your own words. Nothing is saved before you say yes.'],
  ['Can you run my business for me', 'I can do much of the work with you, but you decide. Whatever saves, changes money or stock, or goes to somebody waits for your Confirm tap.'],
  ['Can you explain things in simple language|Can you explain it like I am a beginner', 'Yes. Tell me the word or the page, for example: what is gross sales, or how do I close the till. I answer in everyday words.'],
  ['Can you see my business information', 'Yes, the records on this device that your job may see: sales, stock, customers and expenses. I do not guess: when something is not recorded, I say so.'],
  ['What if I make a mistake|I made a mistake and feel embarrassed', 'It happens to everybody and most things can be put right. A wrong sale: Sales and refunds, tap the sale, then Refund. A wrong expense or product: open it, change it and save. Tell me what went wrong and I take you there.'],
  ['Can you give me a quick summary|Can you prepare a management summary', 'Yes. Ask me: how much did I sell today, give me a weekly summary, or what is my profit this month.'],
  ['Do you understand Namibian businesses', 'Yes. I work in Namibian dollars, with VAT the way NamRA asks for it. For a final word on tax, ask NamRA or your accountant.'],
  ['Can you help me find a feature', 'Yes. Say: open, and then what you need, for example: open expenses, open reports or open suppliers.'],
  ['Can you explain a screen I am looking at', 'Yes. Open the page and ask me: what can you do here. Or tell me the word on the screen that is not clear.'],
  /* selling */
  ['Why is my sale total different from what I expected', 'Check three things in the cart: how many of each product, the price of each product, and a discount or special. Change the quantity with minus and plus before you tap Charge.'],
  ['Can I search for a product while selling', 'Yes. On Sell, type part of the name in Search products at the top, then tap the product.'],
  ['What is barcode scanning for', 'It finds a product at once, so you do not type or search. First save the barcode on the product in Stock. Then scan it when you sell.'],
  ['Can I sell more than one item at once', 'Yes. Tap every product the customer takes. Tap the same one again for one more. Then open the cart, check it and tap Charge.'],
  ['How do I remove an item from a sale', 'Open the cart and tap minus until the quantity is 0. If the sale is already paid, open Sales and refunds, tap the sale, then Refund.'],
  ['What does the sale amount mean', 'It is what the customer pays: all the products together, less any discount.'],
  ['Why does a product not appear in the sell search', 'Check the spelling, or type only a part of the name. If it is still not there, look on Stock: it may have another name or not be added yet.'],
  /* stock */
  ['What does stock availability mean', 'It is how many Pesa thinks you still have. It goes down with every sale and up when you add stock or receive an order.'],
  ['Why is my stock quantity negative', 'More was sold than was put in. Usually stock came in and nobody added it. Count what is on the shelf, open the product in Stock and put the right number in.'],
  ['How do I check low stock items', 'Open Stock: products that are low have a red mark. Or ask me: what is low on stock.'],
  ['What is a stock adjustment', 'You correct the number in Pesa, so it is the same as what you counted. For broken, expired or stolen stock use Wastage, so the loss is shown.'],
  ['Why does the stock count not match the shelf', 'Usual reasons: a sale that was not rung up, stock that came in and was not added, broken or expired items, own use, or theft. Do a Stock take: Pesa shows each difference.'],
  ['Can I scan a barcode to find stock', 'Yes, if the barcode is saved on the product. Open Stock and use the scan button or a barcode scanner.'],
  ['What is stock variance', 'It is the difference between what Pesa says you have and what you counted. Pesa says 10 and you count 8: the variance is 2 short.'],
  ['How do I know when to reorder', 'Ask me: what must I order. I look at how fast each product sells and what is left. You can also set a low stock number on each product, and Pesa warns you.'],
  /* expenses */
  ['How do I add an expense|How do I record an expense', 'Open Expenses, tap the plus button, choose the category, type the amount and a note, then tap Add expense. Or tell me, for example: add expense 150 for transport.'],
  ['What should I write in the expense description', 'Short and clear: what it was for. Write: taxi to fetch stock, and not: money used.'],
  ['Why should I upload a receipt|Why should I keep receipts', 'It proves what you paid. NamRA or your accountant can ask for it. Type the receipt number on the expense in Pesa and keep the paper.'],
  ['Can I edit an expense|Why is an expense in the wrong category', 'You can change it. Open Expenses, tap the expense, choose the right category or amount, and save.'],
  ['Can I delete an expense', 'Yes: open Expenses, tap it, then Delete. It cannot be undone and the activity log shows who did it. If only the amount is wrong, change it instead.'],
  ['What is a recurring expense', 'A cost that comes back, such as rent every month. I can remind you, for example: remind me to pay the rent tomorrow at 9.'],
  ['How do I see this month\'s expenses', 'Open Expenses: This month is at the top. Or ask me: how much did I spend this month.'],
  ['What is the difference between an expense and a purchase of stock', 'Stock is what you buy to sell again. An expense is what it costs to run the shop, such as rent, airtime and transport. Stock lowers your profit only when it is sold.'],
  ['Can you help me reduce expenses', 'Start with the biggest one. Ask me: what did I spend this month. Then look at what grew, and what you pay for but do not use.'],
  /* people and tills */
  ['How do I check an employee\'s sales|How do I check an employee\'s activity for today|Can I compare staff sales', 'Open Employee tracking in the menu, choose Today, Last 7 days or This month, and tap the person. To be fair, compare the same days and the hours worked.'],
  ['What is a till summary', 'One shift on one till: the money it started with, the cash, card, wallet and credit sales, what was counted, and if it was short or over.'],
  ['Why is the cash total different from the card total', 'They are two different ways to pay. Cash is what must be in the drawer. Card is what the bank must pay you. Together with wallet and credit they make your sales.'],
  ['What should I do if a till does not balance|How should I handle a cash shortage', 'First count the cash again. Then check the opening float, cash refunds, and money taken out for expenses. Still short? Write down the real amount and a note. Never change a figure to make it fit.'],
  ['Can every employee see all business information|Can employees see everything', 'No. Each job sees only what it needs. Open Team to see or change somebody\'s job.'],
  ['Why is an employee missing from the list', 'Open Team. The person may be switched off, or was never added. For figures, choose a longer time, such as This month.'],
  ['What is an end of day check', 'You count the cash and compare it with what Pesa expects. Open Till, then Close till and count cash. Do it every day: a mistake is easy to find on the same day.'],
  /* reports */
  ['What is a sales report', 'It shows what you sold in the days you choose: how much, which products, how people paid and what profit you made.'],
  ['What period should I choose for a report', 'A day to check the till, a month to see your profit. To compare, take two periods of the same length.'],
  ['Why are my report totals different from my dashboard', 'Mostly they show different days. The dashboard shows today, a report shows the dates you chose. Refunds also take money off.'],
  ['What does gross sales mean|What is gross sales', 'Everything you sold, before refunds and discounts are taken off.'],
  ['What is net sales|What does net sales mean', 'Your sales after refunds and discounts are taken off.'],
  ['What is profit|What does profit mean', 'What is left of your sales after you pay for the stock you sold and your expenses. You sell for N$100, the stock cost N$60 and expenses are N$25: your profit is N$15.'],
  ['Can high sales still mean low profit', 'Yes. If you pay nearly as much for the stock as you sell it for, or your expenses are high, little is left. Ask me: what is my profit this month.'],
  ['How can I compare two months', 'Ask me: compare this month with last month. Or open Reports and look at the two months. Remember that one month can have more trading days.'],
  ['What does a trend mean|What is a trend', 'It is which way things go over time: up, down or the same. One good day is not a trend. Look at several weeks.'],
  /* tax */
  ['What is a VAT reconciliation', 'You check that the VAT in your books is the same as on your invoices and on the VAT return, so nothing is missing or counted twice.'],
  ['Why is a VAT warning showing', 'Something for your VAT is missing or does not fit, for example a VAT number or a date that is near. Open the warning and read which record it names.'],
  ['Can I rely on you to decide my VAT treatment', 'No. I work out the figures and explain them. For how a sale must be taxed, ask NamRA or your accountant.'],
  ['What is a tax invoice', 'An invoice with the details that VAT rules ask for, such as your name and VAT number, the date, a number, what was sold and the VAT. Check with NamRA what must be on it.'],
  ['Why should I keep tax records', 'So you can prove your figures when NamRA asks. Keep invoices, receipts and bank statements safe. Ask NamRA or your accountant for how many years.'],
  ['What if a transaction has no VAT information', 'Look at the invoice or slip first. Do not guess. If the seller is not registered for VAT, there is no VAT to claim.'],
  ['Can you calculate VAT', 'Yes. For your shop, open NamRA VAT summary and choose the dates. For one amount, ask me, for example: what is 15% of 200.'],
  ['What does VAT inclusive mean', 'The VAT is already in the price. At 15%, a price of N$115 has N$15 VAT in it. VAT exclusive means the VAT still comes on top.'],
  ['Why should I review VAT before filing', 'A missing or double invoice changes what you pay. Check your VAT summary against your invoices first, or let your accountant look.'],
  /* suppliers */
  ['Why should I keep supplier details up to date', 'Then orders and payments go to the right place, and I can fill in an order for you.'],
  ['What is a supplier balance', 'What you still owe that supplier: their invoices less what you paid.'],
  ['How do I check what I owe a supplier', 'Open Suppliers and tap the supplier. You see the invoices, the payments and what is still open.'],
  ['What if a supplier invoice is duplicated|How can I avoid paying an invoice twice', 'Compare the invoice number, the date and the amount. The same number twice is one invoice, so remove one. Record every payment on the day you pay it.'],
  ['What is a purchase order', 'A list you send to a supplier of what you want to buy. Tell me: make a purchase order. When the goods arrive, tap Mark as received and your stock goes up.'],
  ['Why should I compare an invoice with the delivery', 'So you pay only for what you got. Count the goods, then check the numbers and prices on the invoice before you pay.'],
  ['Can I record a supplier payment', 'Yes. Tell me: record a supplier payment. I ask which supplier and how much, and you confirm.'],
  ['What if the supplier says I still owe money', 'Ask for a statement. Compare it with the invoices and payments under that supplier in Pesa. Look for a payment that was not recorded.'],
  /* messages */
  ['Can you help me write a message to a customer', 'Yes. Tell me who and what, for example: send Maria a payment reminder. You read it before it goes out.', 'ai'],
  ['How do I write a polite payment reminder', 'For example: Hello Maria, a friendly reminder that N$200 is still open on your account. Please let me know if something is not clear. Thank you. Or tell me: send Maria a payment reminder.', 'ai'],
  ['How should I respond to an unhappy customer', 'Listen first and say sorry for the trouble. Ask what happened and look at the receipt. Say what you will do and when. Do not promise before you checked.', 'ai'],
  ['Can you write a thank you message', 'For example: Thank you for buying from us today. We are happy to have you as a customer. See you again soon.', 'ai'],
  ['What should I say if an order is delayed', 'For example: I am sorry, your order is late. I will tell you by tomorrow at 12:00 when it comes. Give only a day you are sure of.', 'ai'],
  ['How do I make a short announcement', 'Say the most important thing first, then the day and the time. For your team, tell me: tell the team, and then your words.', 'ai'],
  ['Can you help me answer a customer asking for a price', 'Yes. Ask me the price first, for example: price of milk. Then send the customer that price.'],
  ['Should I send a customer\'s private information in a group chat', 'No. Names with amounts, phone numbers and addresses go only to people who need them, never in a group.'],
  ['Can you make this message sound professional|Can you translate a customer message', 'For that I need my online brain. Tap Menu on my page, then the line about Blaze.', 'ai'],
  /* when something is wrong */
  ['The app is loading slowly. What should I do|The app is slow', 'Close other apps and pages, then open Pesa again. Pesa keeps working without internet, so you can go on selling.'],
  ['I cannot save a record. What should I check', 'Read the message on the form. Mostly a name or an amount is missing, or an amount has letters in it. If it still does not save, tell me which page you are on.'],
  ['Why does a number look wrong', 'Check the dates first, then refunds, then a product with no cost price. Tell me which number it is and I look with you.'],
  ['I entered the wrong date. Can I fix it', 'Open the record. If it has a date box, change it and save. An invoice that is finished stays as it is: make a new one with the right date.'],
  ['I cannot find a transaction. What should I do', 'Open Sales and refunds and choose more days. Search for the receipt number. Also check that you are in the right business.'],
  ['What should I do if I see a duplicate', 'Look if the number, the time and the amount are the same. If a sale was really rung up twice, refund one: Sales and refunds, tap the sale, then Refund.'],
  ['Can you recover deleted information', 'Only from a backup. Open Automatic backups or Backup and data safety. A restore replaces what is in Pesa now, so save a new backup first.'],
  ['Should I share my password with you', 'No. Never give your password or PIN to me or to anybody else.'],
  ['What information should I send to support', 'The page you were on, what you did, the time, and the exact words of the message. A picture of the screen helps. Never send a password or PIN.'],
  ['Can you change a financial record without asking', 'No. I always show you what I am going to do, and nothing is saved until you tap Confirm.'],
  /* talking */
  ['Good morning, how are you', 'Good day! I am well, thank you, and ready to work. What must I do for you?'],
  ['Thank you for helping me', 'It is a pleasure. Tell me when you need something else.'],
  ['I do not understand this report', 'No problem. Tell me the word or the number that is not clear, for example: what is gross sales.'],
  ['I am stressed about my business', 'I am sorry, a shop is hard work. Let us take one thing at a time. What worries you most: sales, money owed to you, stock or bills?'],
  ['Can you give me advice', 'Yes. Ask me: what must I do today. I look at your own shop and say what comes first. You decide.'],
  ['What if you do not know the answer', 'Then I say so. I do not make things up.']
];
var BF_DROP = /^(?:a|an|the|is|are|do|does|did|i|my|me|to|of|for|in|on|it|its|be|am|you|your|please|should|can|could|would|will|we|our|with|and|from|s|this|that|so|if)$/;
function bfWords(t){
  var o = {}; String(t || '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\bi'm\b/g, 'i am').replace(/n't\b/g, ' not').replace(/\bcannot\b/g, 'can not').replace(/'s\b/g, '').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).forEach(function(w){
    if(!w || BF_DROP.test(w)) return; if(w.length > 4) w = w.replace(/(?:ies)$/, 'y').replace(/s$/, ''); o[w === 'item' || w === 'article' ? 'product' : w === 'staff' || w === 'worker' || w === 'cashier' ? 'employee' : w] = 1; });
  return Object.keys(o);
}
var _bfIdx = null;
/* the entry whose words are nearly the same, or null */
function bfFind(text){
  var t = String(text || '').trim(); if(t.length < 8 || t.length > 160 || /\d/.test(t)) return null;
  var w = bfWords(t); if(!w.length) return null;
  if(!_bfIdx){ _bfIdx = []; BF_BOOK.forEach(function(b, i){ b[0].split('|').forEach(function(q){ _bfIdx.push({ i:i, w:bfWords(q), q:q.toLowerCase().replace(/[^a-z ]+/g, '') }); }); }); }
  var plain = t.toLowerCase().replace(/[^a-z ]+/g, '').trim(), best = null, top = 0;
  /* only a question may match: "record a supplier payment" and "can you add an expense" are jobs, he must do them */
  var ask = t.toLowerCase().replace(/^(?:(?:hey|hi|please|blaze|ok(?:ay)?)[\s,]+)+/, ''), youAsk = /^(?:can|could|will|would) you\b/.test(ask), isQ = /^(?:what|why|how|when|which|who|where|can|could|will|would|should|do|does|is|are|if|i|my|the)\b/.test(ask);
  _bfIdx.forEach(function(e){
    if(e.q !== plain && (!isQ || (youAsk && !/^(?:can|do) you\b/.test(e.q)) || (/^i\b/.test(ask) && !/^i\b/.test(e.q)))) return;
    var n = e.q === plain ? 9 : 0; if(!n && w.length > 1){ var hit = w.filter(function(x){ return e.w.indexOf(x) >= 0; }).length; n = hit / (w.length + e.w.length - hit); }
    if(n > top){ top = n; best = e; }
  });
  /* short questions must have all the same words: "what is net sales" is not "what is my sales" */
  return best && top >= (Math.min(w.length, best.w.length) <= 3 ? 1 : .75) ? BF_BOOK[best.i] : null;
}
function bfAnswer(text){
  if(!State.session) return null;
  var b = bfFind(text); if(!b || (b[2] === 'ai' && typeof aiReady === 'function' && aiReady())) return null;
  return { text:tr(b[1]) };
}
