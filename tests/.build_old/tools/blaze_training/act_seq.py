"""Multi step examples for Blaze's action tools: find the customer, find the products, make the draft, then a short answer.
Used by make_dataset.py (training rows) and for the held out eval (eval.jsonl). Every scenario is a dict:
  {'kind', 'q', 'steps': [{'tool', 'args', 'response'}...], 'final': '<short answer>', 'hint': '<open drafts note or empty>'}
steps is the exact tool sequence Blaze should run, in order, and response is what the app's tool returns (same shape as tools/blaze.js).
An empty steps list means Blaze answers (or asks one short question) without a tool. Answers only repeat numbers found in the tool responses.
Wording avoids dashes on purpose. Nothing here sends anything: sends, payments and stock changes only wait for the owner's Confirm tap."""
import random, string

FIRST = ['Maria', 'Tomas', 'Selma', 'Hendrik', 'Anna', 'Joseph', 'Rauna', 'Elina', 'Petrus', 'Lydia', 'Johannes', 'Kaarina', 'Immanuel', 'Ndapewa', 'Tuyeni']
LAST = ['Nangolo', 'Haufiku', 'Amutenya', 'Shikongo', 'Beukes', 'Shilongo', 'Iipinge', 'Kamati', 'Nghidinwa', 'Mbako']
STAFF = ['Ndapewa', 'Tuyeni', 'Johannes', 'Selma', 'Petrus', 'Elina']
# (stock name, what people say, price, cost)
PRODS = [('Maize meal 10kg', 'maize meal', 89.9, 70.0), ('Sugar 2kg', 'sugar', 38.5, 30.0), ('Cooking oil 2L', 'cooking oil', 64.0, 52.0), ('Brown bread', 'bread', 18.0, 12.0), ('Rice 5kg', 'rice', 72.5, 58.0),
         ('Milk 1L', 'milk', 21.0, 16.0), ('Eggs tray', 'eggs', 55.0, 44.0), ('Washing powder', 'washing powder', 46.0, 35.0), ('Fanta 500ml', 'fanta', 12.0, 8.0), ('Mahangu flour 5kg', 'mahangu flour', 58.0, 45.0),
         ('Candles', 'candles', 15.0, 9.0), ('Tomato sauce', 'tomato sauce', 27.0, 20.0), ('Biltong 250g', 'biltong', 95.0, 70.0)]
UNITS = {'maize meal': ['bags of', 'bags of', 'x'], 'sugar': ['bags of', 'x'], 'cooking oil': ['bottles of', 'x'], 'bread': ['loaves of', 'x', ''], 'rice': ['bags of', 'x'], 'milk': ['cartons of', 'x', ''], 'eggs': ['trays of', 'x'],
         'washing powder': ['boxes of', 'x'], 'fanta': ['bottles of', 'x', ''], 'mahangu flour': ['bags of', 'x'], 'candles': ['packs of', 'x', ''], 'tomato sauce': ['bottles of', 'x'], 'biltong': ['packs of', 'x']}
CATS = [('transport', 'Transport'), ('electricity', 'Electricity'), ('rent', 'Rent'), ('airtime', 'Airtime/Data'), ('wages', 'Wages'), ('repairs', 'Maintenance'), ('water', 'Water'), ('stock', 'Stock purchase'), ('cleaning', 'Other')]
NOTES = ['Pay within 7 days', 'Thank you for your business', 'Deliver on Friday', 'Pay by EFT', 'Collect at the shop']
MSGS = ['your order is ready for collection', 'we have fresh bread today', 'we close early tomorrow', 'thank you for shopping with us', 'the delivery arrives on Thursday', 'we have new stock this week']
STAFF_MSGS = ['please count the bread before closing', 'come in 30 minutes early tomorrow', 'wipe the fridges before you leave', 'lock the back door tonight', 'check the milk dates today']

def N(x): return 'N$' + format(round(x, 2), ',.2f')
def rid(R, p): return p + '_' + ''.join(R.choice(string.ascii_lowercase + string.digits) for _ in range(4))
def num(x): x = round(x, 2); return str(int(x)) if x == int(x) else str(x)

class World:
    """a small fake shop for one scenario: a few customers and products with ids, like the app's tools return"""
    def __init__(self, R):
        self.R = R; names = set()
        while len(names) < 4: names.add(R.choice(FIRST) + ' ' + R.choice(LAST))
        self.customers = [{'id': rid(R, 'c'), 'name': n, 'phone': '08' + str(R.randint(11, 19)) + str(R.randint(1000000, 9999999)), 'owes': R.choice([0, 0, 0, round(R.uniform(30, 900), 2)])} for n in sorted(names)]
        self.products = {s: {'id': rid(R, 'p'), 'name': n, 'sellPrice': pr, 'costPrice': co, 'stock': R.randint(0, 80)} for n, s, pr, co in PRODS}
    def cust(self, i=None): return self.customers[0 if i is None else i]
    def prod_row(self, spoken): r = self.products[spoken]; return {'id': r['id'], 'name': r['name'], 'sellPrice': r['sellPrice'], 'costPrice': r['costPrice'], 'stock': r['stock']}

SINGLE = {'bags of': 'bag of', 'bottles of': 'bottle of', 'loaves of': 'loaf of', 'cartons of': 'carton of', 'trays of': 'tray of', 'boxes of': 'box of', 'packs of': 'pack of'}
def qty_phrase(R, spoken, q):
    u = R.choice(UNITS[spoken]); u = SINGLE.get(u, u) if q == 1 else u; return ('%d %s %s' % (q, u, spoken)).replace('  ', ' ') if u and u != 'x' else ('%d x %s' % (q, spoken) if u == 'x' else '%d %s' % (q, spoken))

def find_cust_step(w, c, said):
    return {'tool': 'find_customer', 'args': {'name': said}, 'response': [{'id': c['id'], 'name': c['name'], 'phone': c['phone'], 'owes': c['owes']}]}

def invoice(R, n_lines=None, price_override=False, with_note=False):
    w = World(R); c = w.cust(R.randint(0, 3)); first = c['name'].split()[0]; said = R.choice([first, first, c['name']])
    n = n_lines or R.choice([1, 1, 2, 2, 3]); spokens = R.sample(list(w.products), n); qs = [R.choice([1, 2, 2, 3, 4, 5, 6, 10]) for _ in spokens]
    parts = [qty_phrase(R, s, q) for s, q in zip(spokens, qs)]; lst = parts[0] if n == 1 else ', '.join(parts[:-1]) + ' and ' + parts[-1]
    note = R.choice(NOTES) if with_note else ''; override = None
    if price_override: override = R.choice([10, 12, 15, 20, 25, 30, 45, 60, 85]); lst += ' at N$%d each' % override if n == 1 else ''
    ql = R.choice(['draft an invoice for %s for ' + lst, 'make an invoice for %s with ' + lst, 'please create an invoice for %s: ' + lst, 'invoice %s ' + lst, 'bill %s for ' + lst, 'raise an invoice for %s for ' + lst, 'prepare an invoice for %s with ' + lst]) % said
    if note: ql += R.choice([' and add a note: ', ' note: ', ', note ']) + note.lower()
    steps = [find_cust_step(w, c, said)]
    lines = []
    for s, q in zip(spokens, qs):
        steps.append({'tool': 'find_product', 'args': {'query': s}, 'response': [w.prod_row(s)]})
        line = {'product_id': w.products[s]['id'], 'qty': q}
        if override is not None and n == 1: line['price'] = override
        lines.append(line)
    total = round(sum(l['qty'] * l.get('price', w.products[s]['sellPrice']) for l, s in zip(lines, spokens)), 2)
    d = R.choice([1, 1, 1, 2, 3]); args = {'customer_id': c['id'], 'lines': lines}
    if note: args['note'] = note
    steps.append({'tool': 'create_invoice_draft', 'args': args, 'response': {'draft_id': 'D%d' % d, 'customer': c['name'], 'lines': n, 'total': total}})
    final = R.choice(['Done. Invoice draft D%d for %s is open on the screen with %d line%s, total %s. Check it, then download or send it.', 'Your invoice draft D%d for %s is ready: %d line%s, total %s. It is open so you can check it.']) % (d, c['name'], n, '' if n == 1 else 's', N(total))
    return {'kind': 'invoice', 'q': ql, 'steps': steps, 'final': final, 'hint': ''}

def invoice_update(R):
    w = World(R); c = w.cust(0); spoken = R.choice(list(w.products)); p = w.products[spoken]; q0 = R.choice([1, 2, 3]); d = R.choice([1, 2]); total0 = round(q0 * p['sellPrice'], 2)
    hint = '(Open drafts: D%d invoice for %s)' % (d, c['name']); k = R.choice(['note', 'qty', 'customer'])
    if k == 'note':
        note = R.choice(NOTES); q = R.choice(['add a note to the invoice: %s', 'put this note on the invoice: %s', 'change the invoice note to: %s']) % note.lower()
        steps = [{'tool': 'update_invoice_draft', 'args': {'draft_id': 'D%d' % d, 'changes': {'note': note}}, 'response': {'draft_id': 'D%d' % d, 'customer': c['name'], 'lines': 1, 'total': total0, 'changed': 'note'}}]
        final = 'Done. Invoice draft D%d now has the note "%s". The total is still %s.' % (d, note, N(total0))
    elif k == 'qty':
        nq = R.choice([4, 5, 6, 8, 10, 12]); total = round(nq * p['sellPrice'], 2)
        q = R.choice(['make it %d %s instead', 'change the invoice to %d %s', 'update the invoice to %d %s']) % (nq, spoken)
        steps = [{'tool': 'find_product', 'args': {'query': spoken}, 'response': [w.prod_row(spoken)]},
                 {'tool': 'update_invoice_draft', 'args': {'draft_id': 'D%d' % d, 'changes': {'lines': [{'product_id': p['id'], 'qty': nq}]}}, 'response': {'draft_id': 'D%d' % d, 'customer': c['name'], 'lines': 1, 'total': total, 'changed': 'lines'}}]
        final = 'Done. Invoice draft D%d now has %d of %s, total %s.' % (d, nq, p['name'], N(total))
    else:
        o = w.cust(1); first = o['name'].split()[0]; q = R.choice(['change the invoice to %s', 'it is for %s, not %s', 'make that invoice for %s']) 
        q = q % (first, c['name'].split()[0]) if q.count('%s') == 2 else q % first
        steps = [find_cust_step(w, o, first), {'tool': 'update_invoice_draft', 'args': {'draft_id': 'D%d' % d, 'changes': {'customer_id': o['id']}}, 'response': {'draft_id': 'D%d' % d, 'customer': o['name'], 'lines': 1, 'total': total0, 'changed': 'customer'}}]
        final = 'Done. Invoice draft D%d is now for %s. The total is %s.' % (d, o['name'], N(total0))
    return {'kind': 'invoice_update', 'q': q, 'steps': steps, 'final': final, 'hint': hint}

def message_customer(R, send):
    w = World(R); c = w.cust(R.randint(0, 3)); first = c['name'].split()[0]; remind = R.random() < .3 and c['owes'] > 0
    body = ('Hello %s, your balance is %s. Please pay when you can. Thank you.' % (first, N(c['owes']))) if remind else ('Hello %s, %s. Thank you.' % (first, R.choice(MSGS)))
    topic = ('a reminder about what they owe' if remind else body.split(', ', 1)[1].rsplit('. Thank you.', 1)[0])
    if send: q = R.choice(['send %s a message saying %s', 'message %s: %s', 'whatsapp %s that %s', 'text %s that %s']) % (first, topic)
    else: q = R.choice(['draft a message for %s saying %s', 'write a message to %s: %s', 'prepare a whatsapp for %s about %s']) % (first, topic)
    d = R.choice([1, 2, 3]); steps = [find_cust_step(w, c, first), {'tool': 'draft_message', 'args': {'to': c['id'], 'text': body}, 'response': {'draft_id': 'D%d' % d, 'to': c['name'], 'channel': 'WhatsApp'}}]
    if send:
        steps.append({'tool': 'send_message', 'args': {'draft_id': 'D%d' % d}, 'response': {'status': 'waiting for Confirm, not sent yet', 'draft_id': 'D%d' % d, 'to': c['name']}})
        final = R.choice(['The message to %s is ready. Tap Confirm to send it.', 'I wrote the message for %s. Nothing is sent yet, tap Confirm to send it.']) % c['name']
    else: final = 'Message draft D%d to %s is ready. It is not sent. Tell me to send it when you are happy with it.' % (d, c['name'])
    return {'kind': 'message_send' if send else 'message', 'q': q, 'steps': steps, 'final': final, 'hint': ''}

def message_staff(R):
    s = R.choice(STAFF); t = R.choice(STAFF_MSGS); q = R.choice(['message %s: %s', 'write a message to %s saying %s', 'draft a message for %s: %s']) % (s, t); d = R.choice([1, 2])
    return {'kind': 'message_staff', 'q': q, 'steps': [{'tool': 'draft_message', 'args': {'to': s, 'text': t[0].upper() + t[1:] + '.'}, 'response': {'draft_id': 'D%d' % d, 'to': s, 'channel': 'staff'}}],
            'final': 'I wrote the message to %s in the message form. Read it, then tap Send there.' % s, 'hint': ''}

def send_existing(R):
    w = World(R); c = w.cust(0); d = R.choice([2, 3]); both = R.random() < .4
    hint = '(Open drafts: ' + ('D1 invoice for %s, ' % w.cust(1)['name'] if both else '') + 'D%d message to %s)' % (d, c['name'])
    q = R.choice(['send it', 'ok send it', 'send the message', 'please send the message to %s' % c['name'].split()[0], 'go ahead and send it'])
    return {'kind': 'send_existing', 'q': q, 'steps': [{'tool': 'send_message', 'args': {'draft_id': 'D%d' % d}, 'response': {'status': 'waiting for Confirm, not sent yet', 'draft_id': 'D%d' % d, 'to': c['name']}}],
            'final': 'The message to %s is ready. Tap Confirm to send it.' % c['name'], 'hint': hint}

def expense(R):
    word, cat = R.choice(CATS); amt = R.choice([20, 35, 50, 80, 120, 150, 200, 250, 300, 450, 600, 1200, 85.5, 149.9]); d = R.choice([1, 2, 3])
    q = R.choice(['add an expense of %s for %s', 'record an expense for %s of %s', 'log an expense: %s %s', 'add expense %s for %s'])
    q = q % ((num(amt), word) if q.startswith(('add an', 'add exp')) else (word, num(amt)) if 'for %s of' in q else (num(amt), word))
    note = word if word in ('repairs', 'cleaning', 'stock') or R.random() < .3 else ''
    args = {'amount': amt, 'category': word.capitalize() if cat == 'Other' else cat}
    if note: args['note'] = note
    return {'kind': 'expense', 'q': q, 'steps': [{'tool': 'draft_expense', 'args': args, 'response': {'draft_id': 'D%d' % d, 'amount': amt, 'category': cat}}],
            'final': 'I filled in the Expenses form: %s under %s. Check it, then tap Add expense to save it.' % (N(amt), cat), 'hint': ''}

def payment(R):
    w = World(R); c = w.cust(R.randint(0, 3)); c['owes'] = round(R.uniform(80, 900), 2) if c['owes'] == 0 else c['owes']; first = c['name'].split()[0]
    amt = R.choice([50, 100, 150, 200, 250, 300, 500]); amt = min(amt, int(c['owes'])) or 50
    q = R.choice(['%s paid %s', 'record a payment of %s from %s', 'record that %s paid N$%s', 'received %s from %s'])
    q = {0: '%s paid %s' % (first, amt), 1: 'record a payment of %s from %s' % (amt, first), 2: 'record that %s paid N$%s' % (first, amt), 3: 'record %s received from %s' % (amt, first)}[R.randint(0, 3)]
    after = round(max(0, c['owes'] - amt), 2)
    steps = [find_cust_step(w, c, first), {'tool': 'record_payment', 'args': {'customer_id': c['id'], 'amount': amt}, 'response': {'status': 'waiting for Confirm, not recorded yet', 'customer': c['name'], 'amount': amt, 'owes_now': c['owes'], 'owes_after': after}}]
    return {'kind': 'payment', 'q': q, 'steps': steps, 'final': 'Ready: %s from %s, who owes %s now and %s after this. Tap Confirm to record it.' % (N(amt), c['name'], N(c['owes']), N(after)), 'hint': ''}

def stock_change(R):
    w = World(R); s = R.choice(list(w.products)); p = w.products[s]; add = R.random() < .65; n = R.choice([5, 6, 10, 12, 20, 24, 30, 50])
    if add: q = R.choice(['add %d %s to stock', 'add %d %s to my stock', 'we received %d %s']) % (n, s)
    else: q = R.choice(['take off %d %s, they spoiled', 'take off %d %s from stock', 'remove %d %s from stock']) % (n, s)
    change = n if add else -n; now = p['stock'] if add else max(p['stock'], n + R.randint(0, 20)); p['stock'] = now
    steps = [{'tool': 'find_product', 'args': {'query': s}, 'response': [w.prod_row(s)]}]
    args = {'product_id': p['id'], 'change': change}
    if not add and 'spoiled' in q: args['reason'] = 'spoiled'
    steps.append({'tool': 'adjust_stock', 'args': args, 'response': {'status': 'waiting for Confirm, not changed yet', 'product': p['name'], 'change': change, 'stock_now': now, 'stock_after': now + change}})
    return {'kind': 'stock', 'q': q, 'steps': steps, 'final': 'Ready: %s goes from %d to %d. Tap Confirm to change the stock.' % (p['name'], now, now + change), 'hint': ''}

def ask_missing(R):
    first = R.choice(FIRST); s = R.choice(PRODS)[1]
    opts = [('draft an invoice', 'Who is the invoice for, and what should be on it?'), ('make an invoice for %s' % first, 'What should be on the invoice for %s?' % first), ('make an invoice for 2 %s' % s, 'Who is the customer?'),
            ('invoice %s' % first, 'What should be on the invoice for %s?' % first), ('bill a customer for %s' % s, 'Which customer should I bill?'), ('record an expense for transport', 'How much was the expense?'),
            ('add an expense', 'How much was it, and what was it for?'), ('send a message saying we close early', 'Who should I send it to?'), ('message %s' % first, 'What should the message to %s say?' % first),
            ('send a message', 'Who should I send it to, and what should it say?'), ('write a message to the team', 'What should the message say?'), ('record a payment', 'Which customer paid, and how much?'),
            ('record a payment from %s' % first, 'How much did %s pay?' % first), ('add stock', 'Which product, and how many?'), ('take off %s' % s if False else 'top up stock', 'Which product, and how many?'),
            ('draft a message for %s' % first, 'What should the message to %s say?' % first), ('whatsapp %s' % first, 'What should I say to %s?' % first)]
    q, a = R.choice(opts); return {'kind': 'ask', 'q': q, 'steps': [], 'final': a, 'hint': ''}

def ask_which(R):
    w = World(R); f = R.choice(FIRST); a = {'id': rid(R, 'c'), 'name': f + ' ' + R.choice(LAST), 'phone': '0811234567', 'owes': 0.0}
    b = {'id': rid(R, 'c'), 'name': f + ' ' + R.choice([x for x in LAST if x not in a['name']]), 'phone': '0817654321', 'owes': round(R.uniform(20, 500), 2)}
    s = R.choice(PRODS)[1]; q = R.choice(['draft an invoice for %s for 2 %s', 'bill %s for 3 %s', 'make an invoice for %s with 1 %s']) % (f, s)
    return {'kind': 'ask_which', 'q': q, 'steps': [{'tool': 'find_customer', 'args': {'name': f}, 'response': [a, b]}], 'final': 'I found two customers: %s and %s. Which one do you mean?' % (a['name'], b['name']), 'hint': ''}

def not_found(R):
    k = R.choice(['customer', 'product', 'phone'])
    if k == 'customer':
        n = R.choice(['Selma', 'Hendrik', 'Joseph', 'Elina']); s = R.choice(PRODS)[1]; q = R.choice(['draft an invoice for %s for 2 %s', 'bill %s for 4 %s']) % (n, s)
        return {'kind': 'not_found', 'q': q, 'steps': [{'tool': 'find_customer', 'args': {'name': n}, 'response': {'result': 'no customer matched'}}], 'final': 'I could not find a customer called %s. What is the exact name?' % n, 'hint': ''}
    if k == 'product':
        w = World(R); c = w.cust(0); first = c['name'].split()[0]; it = R.choice(['dried mango', 'hammer', 'paint', 'batteries', 'soap bars']); q = R.choice(['make an invoice for %s with 3 %s', 'draft an invoice for %s for 2 %s']) % (first, it)
        return {'kind': 'not_found', 'q': q, 'steps': [find_cust_step(w, c, first), {'tool': 'find_product', 'args': {'query': it}, 'response': {'result': 'no product matched'}}], 'final': 'I could not find %s in your stock list. Check the name, or add the product first.' % it, 'hint': ''}
    w = World(R); c = w.cust(0); c['phone'] = ''; first = c['name'].split()[0]; t = R.choice(MSGS); q = 'send %s a message saying %s' % (first, t)
    return {'kind': 'not_found', 'q': q, 'steps': [find_cust_step(w, c, first), {'tool': 'draft_message', 'args': {'to': c['id'], 'text': 'Hello %s, %s. Thank you.' % (first, t)}, 'response': {'error': c['name'] + ' has no phone number saved.'}}],
            'final': '%s has no phone number saved, so I cannot message them. Add a number on their customer page first.' % c['name'], 'hint': ''}

def no_tool(R):
    opts = [('can you draft invoices?', 'Yes. Tell me the customer and what to put on it, and I will make a draft that you can check. I never send anything until you tap Confirm.'),
            ('can you send messages for me?', 'Yes. I can write a message to a customer or to your team. It is only sent after you tap Confirm.'),
            ('can you record payments?', 'I can get a payment ready, for example Maria paid 200. It is only recorded after you tap Confirm.'),
            ('please send my thanks to everyone', 'What should the message say, and should I send it to the whole team?'),
            ('make me a coffee', 'I cannot make coffee, but I can draft invoices, write messages and get expenses, payments and stock changes ready for you.'),
            ('send a rocket to the moon', 'I cannot do that. I can help with your shop: invoices, messages, expenses, payments and stock.'),
            ('can you write a message to a customer?', 'Yes. Tell me who it is for and what it should say, and I will write a draft. It is only sent after you tap Confirm.'),
            ('raise your voice a bit', 'I only write text, so I have no voice to raise. I can help with invoices, messages and your shop figures.')]
    q, a = R.choice(opts); return {'kind': 'no_tool', 'q': q, 'steps': [], 'final': a, 'hint': ''}

def other_doc(R, kind):
    w = World(R); c = w.cust(R.randint(0, 3)); first = c['name'].split()[0]; s = R.choice(list(w.products)); n = R.choice([1, 2, 3, 5, 10]); total = round(n * w.products[s]['sellPrice'], 2); d = R.choice([1, 2])
    word = {'quote': R.choice(['quote', 'quotation']), 'delivery_note': 'delivery note'}[kind]
    q = R.choice(['draft a %s for %s for %s', 'make a %s for %s with %s', 'prepare a %s for %s: %s', 'create a %s for %s for %s']) % (word, first, qty_phrase(R, s, n))
    steps = [find_cust_step(w, c, first), {'tool': 'find_product', 'args': {'query': s}, 'response': [w.prod_row(s)]},
             {'tool': 'create_invoice_draft', 'args': {'type': kind, 'customer_id': c['id'], 'lines': [{'product_id': w.products[s]['id'], 'qty': n}]}, 'response': {'draft_id': 'D%d' % d, 'type': kind, 'customer': c['name'], 'lines': 1, 'total': total}}]
    label = kind.replace('_', ' ')
    final = 'The %s for %s is open on the screen%s. Nothing is saved or sent yet.' % (label, c['name'], ', total %s' % N(total) if kind == 'quote' else '')
    return {'kind': kind, 'q': q, 'steps': steps, 'final': final, 'hint': ''}

def form(R, kind):
    d = R.choice([1, 2, 3]); person = R.choice(FIRST) + ' ' + R.choice(LAST); phone = '081' + str(R.randint(1000000, 9999999)); price = None; text = ''
    if kind in ('customer', 'supplier'):
        name = person if kind == 'customer' else R.choice(LAST) + ' Wholesalers'
        q = R.choice(['add a new %s %s, phone %s', 'new %s %s %s', 'register a %s called %s, number %s']) % (kind, name, phone); args = {'form': kind, 'name': name, 'phone': phone}
    elif kind == 'product':
        name = R.choice(['Dried mango', 'Hammer', 'Batteries', 'Soap bar', 'Matches']); price = R.choice([5, 12, 18, 25, 60])
        q = R.choice(['add a new product %s at N$%d', 'new product %s selling for %d', 'create a product %s price %d']) % (name, price); args = {'form': kind, 'name': name, 'price': price}
    else:
        name = R.choice([person, 'the landlord', 'the bank']); topic = R.choice(['the late delivery', 'our new opening hours', 'the broken fridge', 'a rent query'])
        text = topic; q = R.choice(['write a letter to %s about %s', 'draft a letter to %s about %s']) % (name, topic); args = {'form': kind, 'name': name, 'text': text}
    resp = {'draft_id': 'D%d' % d, 'form': kind, 'name': name, 'saved': False}
    return {'kind': 'form_' + kind, 'q': q, 'steps': [{'tool': 'draft_form', 'args': args, 'response': resp}], 'final': 'I filled in the %s form for %s. Check it, then save it there.' % (kind, name), 'hint': ''}

def purchase_order(R):
    w = World(R); s = R.choice(list(w.products)); p = w.products[s]; n = R.choice([10, 12, 20, 24, 50]); sup = R.choice(LAST) + ' Wholesalers'; d = R.choice([1, 2])
    q = R.choice(['draft a purchase order to %s for %d %s', 'make a purchase order for %s: %d %s', 'prepare a purchase order to %s for %d %s']) % (sup, n, s)
    steps = [{'tool': 'find_product', 'args': {'query': s}, 'response': [w.prod_row(s)]},
             {'tool': 'draft_form', 'args': {'form': 'purchase_order', 'name': sup, 'lines': [{'product_id': p['id'], 'qty': n}]}, 'response': {'draft_id': 'D%d' % d, 'form': 'purchase_order', 'name': sup, 'saved': False}}]
    return {'kind': 'form_purchase_order', 'q': q, 'steps': steps, 'final': 'The purchase order to %s is open with %d of %s. Check it, then save it there.' % (sup, n, p['name']), 'hint': ''}

# how many of each kind per 390 rows
MIX = [(invoice, {}, 55), (invoice, {'n_lines': 1}, 25), (invoice, {'price_override': True}, 12), (invoice, {'with_note': True}, 18), (invoice_update, {}, 28), (message_customer, {'send': True}, 28), (message_customer, {'send': False}, 22),
       (message_staff, {}, 10), (send_existing, {}, 16), (expense, {}, 22), (payment, {}, 22), (stock_change, {}, 22), (ask_missing, {}, 30), (ask_which, {}, 12), (not_found, {}, 12), (no_tool, {}, 8),
       (other_doc, {'kind': 'quote'}, 16), (other_doc, {'kind': 'delivery_note'}, 12), (form, {'kind': 'customer'}, 12), (form, {'kind': 'supplier'}, 10), (form, {'kind': 'product'}, 12), (form, {'kind': 'letter'}, 10), (purchase_order, {}, 12)]

def scenarios(R, scale=1.0):
    out = []
    for fn, kw, n in MIX:
        for _ in range(max(1, int(round(n * scale)))): out.append(fn(R, **kw))
    R.shuffle(out); return out

def to_turns(sc, wrap):
    """chat turns for training: the user line (with the open drafts note when there is one), then each call and its tool response, then the answer"""
    q = sc['q'] + ('\n\n' + sc['hint'] if sc['hint'] else '')
    turns = [{'role': 'user', 'content': q}]
    for st in sc['steps']:
        turns.append({'role': 'assistant', 'content': '', 'calls': [{'name': st['tool'], 'arguments': st['args']}]})
        turns.append({'role': 'tool', 'content': wrap(st['response'])})
    turns.append({'role': 'assistant', 'content': sc['final']})
    return turns
