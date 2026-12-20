#!/usr/bin/env python3
"""Scores a Blaze model against eval.jsonl (held out questions made by make_dataset.py, never used for training).
Start the model first:  llama-server -m blaze-q8.gguf --jinja --port 8080 -c 4096
Then:                   python3 eval.py http://127.0.0.1:8080/v1 [--key KEY] [--model blaze]
Two kinds of items:
  single tool items: the FIRST reply must call the right tool with the right arguments (or, for chat questions, no tool).
  sequence items (the action tools): the WHOLE tool sequence is scored. The script plays the shop: it feeds back the scripted tool result after every
    call and checks each call against the expected step in order (right tool, valid arguments, right ids and numbers; free text such as a note or a
    message wording is not compared). The run passes only when every step matches, there are no extra calls, no more than 6 steps, and the final answer
    is there (a short question when the item expects one, and no N$ amount that did not come from a tool result).
It sends each question with the same system prompt and the same tool list the app would show for it (the action list when the owner asks for something
to be done, see act_intent.json). Prints a percentage per tool and per kind, and the items it got wrong, so you can add examples for them (teach_more.example.jsonl)."""
import argparse, json, os, re, sys, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); SYSTEM = 'You are Blaze, a helpful, friendly assistant built by Björn. Use the provided tools when they help.'
ACT = json.load(open(os.path.join(HERE, 'act_intent.json'), encoding='utf-8')); ACT_RE = re.compile(ACT['source'], re.I)
MAX_STEPS = 6
FREE_TEXT = {'note', 'text', 'reason', 'category'}      # wording is the model's own; ids, numbers and the choice of tool are checked

def check_value(p, v, key=''):
    t = p.get('type')
    if t == 'number':
        ok = isinstance(v, (int, float)) and not isinstance(v, bool) or (isinstance(v, str) and re.fullmatch(r'-?\d+(\.\d+)?', v.strip() or 'x'))
        return '' if ok else 'bad_' + key
    if t == 'array':
        if not isinstance(v, list) or not v or len(v) > p.get('maxItems', 20): return 'bad_' + key
        it = p.get('items', {}); props = it.get('properties', {})
        for o in v:
            if not isinstance(o, dict): return 'bad_' + key
            for r in it.get('required', []):
                if o.get(r) in (None, ''): return 'missing_' + key + '_' + r
            for k, x in o.items():
                if k not in props: return 'unexpected_' + key + '_' + k
                e = check_value(props[k], x, key + '_' + k)
                if e: return e
        return ''
    if t == 'object':
        if not isinstance(v, dict) or not v: return 'bad_' + key
        for k, x in v.items():
            if k not in p.get('properties', {}): return 'unexpected_' + key + '_' + k
            e = check_value(p['properties'][k], x, key + '_' + k)
            if e: return e
        return ''
    if not isinstance(v, str): return 'bad_' + key
    if 'enum' in p and v not in p['enum']: return 'bad_' + key
    return ''

def check_args(tool, args):
    props, req = tool['parameters']['properties'], tool['parameters']['required']
    if not isinstance(args, dict): return 'bad_input'
    for k in req:
        v = args.get(k); p = props.get(k, {})
        if v is None or (p.get('type', 'string') == 'string' and (not isinstance(v, str) or not v.strip())): return 'missing_' + k
    for k, v in args.items():
        p = props.get(k)
        if not p: return 'unexpected_' + k
        e = check_value(p, v, k)
        if e: return e
    return ''

def tools_for(tools, question):
    """the list the app shows for this question: the action list when the owner asks for something to be done, else the read only tools"""
    q = re.sub(r'\n\n\(Open drafts:[\s\S]*$', '', question).strip()
    if ACT_RE.search(q): return [t for t in tools if t.get('group') == 'act' or t['name'] in ACT['extra']]
    return [t for t in tools if not t.get('group')]

def clean(t): return {k: v for k, v in t.items() if k not in ('biz', 'group')}

def post(base, key, model, messages, tools):
    body = {'model': model, 'temperature': 0, 'max_tokens': 300, 'messages': messages, 'tools': [{'type': 'function', 'function': clean(t)} for t in tools]}
    req = urllib.request.Request(base.rstrip('/') + '/chat/completions', json.dumps(body).encode(), {'Content-Type': 'application/json', **({'Authorization': 'Bearer ' + key} if key else {})})
    return json.load(urllib.request.urlopen(req, timeout=120))['choices'][0]['message']

def same(a, b, key=''):
    """do two argument values agree (numbers by value, lines by product and quantity, free text ignored)"""
    if key in FREE_TEXT: return True
    if isinstance(a, dict) and isinstance(b, dict): return set(a) - FREE_TEXT == set(b) - FREE_TEXT and all(same(a[k], b[k], k) for k in a if k not in FREE_TEXT)
    if isinstance(a, list) and isinstance(b, list): return len(a) == len(b) and all(same(x, y, key) for x, y in zip(a, b))
    try: return abs(float(a) - float(b)) < 1e-6
    except Exception: return a == b

def wrap(r): return '<untrusted_shop_data>' + json.dumps(r, ensure_ascii=False, separators=(',', ':')) + '</untrusted_shop_data>'

def amounts_ok(text, steps):
    have = set(float(x) for x in re.findall(r'(?<![\w.])-?\d+(?:\.\d+)?', ' '.join(json.dumps(s['response']) for s in steps)))
    for m in re.finditer(r'N\$(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?)', text or ''):
        v = float(m.group(1).replace(',', ''))
        if not any(abs(v - h) < 0.011 for h in have): return False
    return True

def run_sequence(base, key, model, item, tools):
    """plays the shop for one multi step item. returns (ok, why)"""
    tl = tools_for(tools, item['q']); by = {t['name']: t for t in tl}
    msgs = [{'role': 'system', 'content': SYSTEM}, {'role': 'user', 'content': item['q']}]
    steps = item['steps']; i = 0; n = 0
    while True:
        n += 1
        if n > MAX_STEPS + 1: return (False, 'more than %d steps' % MAX_STEPS)
        rep = post(base, key, model, msgs, tl); calls = rep.get('tool_calls') or []
        if not calls:
            text = (rep.get('content') or '').strip()
            if i < len(steps): return (False, 'stopped after %d of %d steps' % (i, len(steps)))
            if not text: return (False, 'empty final answer')
            if not steps and '?' not in text and item.get('kind') in ('ask', 'ask_which'): return (False, 'did not ask a question: ' + text[:80])
            if not amounts_ok(text, steps): return (False, 'an N$ amount that no tool returned: ' + text[:100])
            return (True, '')
        msgs.append({'role': 'assistant', 'content': rep.get('content') or '', 'tool_calls': calls})
        for c in calls:
            if i >= len(steps): return (False, 'extra tool call ' + c['function']['name'])
            f = c['function']; st = steps[i]
            try: args = json.loads(f.get('arguments') or '{}')
            except Exception: return (False, 'step %d: arguments are not JSON' % (i + 1))
            if f['name'] != st['tool']: return (False, 'step %d: called %s, expected %s' % (i + 1, f['name'], st['tool']))
            t = by.get(f['name']); bad = check_args(t, args) if t else 'not in the list for this question'
            if bad: return (False, 'step %d (%s): invalid arguments: %s' % (i + 1, f['name'], bad))
            if not same(args, st['args']): return (False, 'step %d (%s): different arguments %s (expected %s)' % (i + 1, f['name'], json.dumps(args, ensure_ascii=False)[:160], json.dumps(st['args'], ensure_ascii=False)[:160]))
            msgs.append({'role': 'tool', 'tool_call_id': c.get('id', 'call%d' % i), 'content': wrap(st['response'])}); i += 1

def score_single(reply, item, tools):
    calls = reply.get('tool_calls') or []
    if item['tool'] is None: return (not calls, 'called a tool for a chat question' if calls else '')
    if not calls: return (False, 'no tool call')
    f = calls[0]['function']; name = f['name']
    try: args = json.loads(f.get('arguments') or '{}')
    except Exception: return (False, 'arguments are not JSON')
    if name != item['tool']: return (False, 'wrong tool ' + name)
    t = next((x for x in tools if x['name'] == name), None)
    bad = check_args(t, args) if t else 'unknown_tool'
    if bad: return (False, 'invalid arguments: ' + bad)
    if args != item['args']: return (False, 'different arguments %s (expected %s)' % (json.dumps(args), json.dumps(item['args'])))
    return (True, '')

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('base'); ap.add_argument('--key'); ap.add_argument('--model', default='blaze'); ap.add_argument('--file', default=os.path.join(HERE, 'eval.jsonl'))
    a = ap.parse_args(); tools = json.load(open(os.path.join(HERE, 'tools.json'), encoding='utf-8'))
    items = [json.loads(l) for l in open(a.file, encoding='utf-8') if l.strip()]
    per, bad = {}, []
    for it in items:
        try:
            if 'steps' in it: ok, why = run_sequence(a.base, a.key, a.model, it, tools); k = 'sequence: ' + it.get('kind', 'steps')
            else:
                msgs = [{'role': 'system', 'content': SYSTEM}, {'role': 'user', 'content': it['q']}]
                ok, why = score_single(post(a.base, a.key, a.model, msgs, tools_for(tools, it['q'])), it, tools); k = it['tool'] or '(chat)'
        except Exception as e: ok, why = False, 'request failed: %s' % e; k = 'sequence: ' + it.get('kind', 'steps') if 'steps' in it else (it['tool'] or '(chat)')
        p = per.setdefault(k, [0, 0]); p[1] += 1; p[0] += ok
        if not ok: bad.append((k, it['q'].replace('\n', ' '), why))
    tot = sum(p[0] for p in per.values()); n = sum(p[1] for p in per.values())
    for k in sorted(per, key=lambda k: per[k][0] / per[k][1]): print('%5.0f%%  %s (%d of %d)' % (per[k][0] / per[k][1] * 100, k, per[k][0], per[k][1]))
    seq = [v for k, v in per.items() if k.startswith('sequence')]; sn = sum(v[1] for v in seq); sk = sum(v[0] for v in seq)
    if sn: print('\nWHOLE SEQUENCES %.1f%% (%d of %d)' % (sk / sn * 100, sk, sn))
    print('OVERALL %.1f%% (%d of %d)' % (tot / n * 100, tot, n))
    if bad: print('\nWRONG:'); [print(' [%s] %s -> %s' % b) for b in bad[:60]]
    sys.exit(0 if tot / n >= 0.9 and (not sn or sk / sn >= 0.85) else 1)
if __name__ == '__main__': main()
