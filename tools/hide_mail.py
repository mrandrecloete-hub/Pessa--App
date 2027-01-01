#!/usr/bin/env python3
"""Keeps email addresses out of the plain text of the websites, so robots that collect addresses for spam do not find them (owner, 2027-01-01).
A small script writes the address back when a person opens the page: it is shown, and can be tapped, as before. Without JavaScript the text
"name, at domain" is shown. hide(html) is used by mula/build.py, tools/build_lodge_site.py and tools/build_legal.py; run this file to do site/index.html."""
import os, re
NAME, DOMAIN = 'mulapride', 'pesanamibia.com'
EMAIL = NAME + '@' + DOMAIN
SCRIPT = ("<script>(function(){var m=['%s','%s'].join(String.fromCharCode(64));document.querySelectorAll('[data-em]').forEach(function(x){"
          "x.textContent=m;if(x.tagName==='A')x.href='mailto:'+m;});})();</script>") % (NAME, DOMAIN)
FALL = NAME + ', at ' + DOMAIN
def hide(h):
    if EMAIL not in h: return h
    h = re.sub(r'(<script(?![^>]*\bsrc=)[^>]*application/ld\+json[^>]*>)(.*?)(</script>)', lambda m: m[1] + re.sub(r',\s*"email"\s*:\s*"%s"' % re.escape(EMAIL), '', m[2]) + m[3], h, flags=re.S)
    def code(m):   # inside page scripts: a string that holds the address is joined when it runs
        return m[1] + re.sub(r'"((?:[^"\\]|\\.)*?)%s((?:[^"\\]|\\.)*)"' % re.escape(EMAIL), lambda s: '"%s" + ["%s", "%s"].join("\\u0040") + "%s"' % (s[1], NAME, DOMAIN, s[2]), m[2]) + m[3]
    h = re.sub(r'(<script(?![^>]*(?:\bsrc=|ld\+json))[^>]*>)(.*?)(</script>)', code, h, flags=re.S)
    h = re.sub(r'<a href="mailto:%s"([^>]*)>%s</a>' % (re.escape(EMAIL), re.escape(EMAIL)), lambda m: '<a data-em%s>%s</a>' % (m[1], FALL), h)
    parts = re.split(r'(<script.*?</script>)', h, flags=re.S)
    h = ''.join(p if p.startswith('<script') else p.replace(EMAIL, '<span data-em>%s</span>' % FALL) for p in parts)
    if EMAIL in h: raise SystemExit('the address is still in the page')
    i = h.rfind('<script src="js/main.js')
    if i < 0: i = h.rindex('</body>')
    return h[:i] + SCRIPT + h[i:]
if __name__ == '__main__':
    p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'site', 'index.html'); s = open(p, encoding='utf-8').read(); n = hide(s)
    if n != s: open(p, 'w', encoding='utf-8').write(n)
    print('site/index.html', 'done' if n != s else 'already hidden')
