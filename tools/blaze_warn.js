/* ============================== PESA: BLAZE EXPLAINS HIS WARNINGS ==============================
 * Owner, 2027-01-02: "If blaze give a risk warning, and I ask what is going on, or what's wrong he must be able to answer".
 * bwThink(text) answers what is wrong, why, who, how much, when, is it serious, show me and what must I do about the warning he gave last, or the most
 * urgent one that stands now. Every line comes from the shop's own records, so it needs no model and no internet. He always says it is a sign, not proof.
 * Owners and managers only, the forensic signs only for the owner; everybody else gets the same answer whether a warning stands or not.
 * It runs first in doFirst (his page, his bar, the team chat). Spec: tests/specs/warnask_t.js */
var _bw = { key:'', at:0, other:0 }, BW_MS = 15 * 60000;
function bwSee(){ try{ return !!(State.session && isManagerOrOwner() && !isRestricted()); }catch(e){ return false; } }
function bwMark(key){ _bw.key = key || ''; _bw.at = Date.now(); _bw.other = 0; }
function bwL(l, a){ return a[l === 'af' ? 1 : l === 'de' ? 2 : 0]; }
function bwT(l, k){ try{ var s = l !== currentLangCode() && LANGS[l] && LANGS[l].strings; if(s && s[k]) return s[k]; }catch(e){} return tr(k); }
function bwSum(ev){ return ev.reduce(function(a, e){ return a + Math.round((Number(e.amt) || 0) * 100); }, 0) / 100; }

/* ---- what was seen, why he warns, how it can be innocent and what to do, for the signs of the last days ---- */
var BW_KIND = {
  short:{ t:['{w}: the till was short {n} times in 7 days', '{w}: die kassa was {n} keer in 7 dae kort', '{w}: Kasse {n} Mal in 7 Tagen zu wenig'],
    r:['I warn you when the till of the same person is short at cash up two times or more in 7 days.', 'Ek waarsku jou wanneer dieselfde persoon se kassa twee keer of meer in 7 dae kort is.', 'Ich warne, wenn die Kasse derselben Person in 7 Tagen zweimal oder \u00f6fter zu wenig hat.'],
    i:['Wrong change, or a float that was counted wrong.', 'Verkeerde kleingeld, of \u0027n wisselgeld wat verkeerd getel is.', 'Falsches Wechselgeld oder ein falsch gez\u00e4hlter Anfangsbestand.'],
    d:['Count the till together at the start and at the end of the next shifts, and ask what happened on these days.', 'Tel die kassa saam aan die begin en einde van die volgende skofte, en vra wat op hierdie dae gebeur het.', 'Z\u00e4hlt die Kasse in den n\u00e4chsten Schichten am Anfang und am Ende gemeinsam und frage, was an diesen Tagen war.'] },
  del:{ t:['{w} removed {n} records in one day', '{w} het {n} rekords in een dag verwyder', '{w} hat {n} Eintr\u00e4ge an einem Tag gel\u00f6scht'],
    r:['I warn you when one person removes three records or more within a day.', 'Ek waarsku jou wanneer een persoon drie of meer rekords binne \u0027n dag verwyder.', 'Ich warne, wenn eine Person an einem Tag drei oder mehr Eintr\u00e4ge l\u00f6scht.'],
    i:['Mistakes or double entries were cleaned up.', 'Foute of dubbele inskrywings is reggemaak.', 'Fehler oder doppelte Eintr\u00e4ge wurden bereinigt.'],
    d:['Read the lines in the Activity log and ask why each one was removed.', 'Lees die lyne in die Aktiwiteitslog en vra hoekom elkeen verwyder is.', 'Lies die Zeilen im Aktivit\u00e4tsprotokoll und frage nach dem Grund.'] },
  ex:{ t:['Alcohol or tobacco was sold as tax exempt, {n} sale lines in 7 days', 'Alkohol of tabak is as belastingvry verkoop, {n} verkooplyne in 7 dae', 'Alkohol oder Tabak wurde steuerfrei verkauft, {n} Verkaufszeilen in 7 Tagen'],
    r:['Alcohol and tobacco normally carry VAT at the standard rate. If it stays like this, your VAT return can be wrong.', 'Alkohol en tabak dra gewoonlik BTW teen die standaardkoers. As dit so bly, kan jou BTW opgawe verkeerd wees.', 'Auf Alkohol und Tabak f\u00e4llt normalerweise der volle Steuersatz an. Sonst kann deine Steuererkl\u00e4rung falsch sein.'],
    i:['The tax category was simply never set on the product.', 'Die belastingkategorie is net nooit op die produk gestel nie.', 'Die Steuerkategorie wurde beim Produkt nur nie eingestellt.'],
    d:['Open the product, choose the right tax category, and ask your accountant about the sales already made.', 'Maak die produk oop, kies die regte belastingkategorie, en vra jou rekenmeester oor die verkope wat klaar gemaak is.', '\u00d6ffne das Produkt, w\u00e4hle die richtige Steuerkategorie und frage deinen Buchhalter zu den bisherigen Verk\u00e4ufen.'] },
  below:{ t:['Alcohol or tobacco was sold below cost, {n} sale lines in 7 days', 'Alkohol of tabak is onder kosprys verkoop, {n} verkooplyne in 7 dae', 'Alkohol oder Tabak wurde unter Einkaufspreis verkauft, {n} Verkaufszeilen in 7 Tagen'],
    r:['You lose money on every one of these sales. It can also mean that goods were given away cheaply to a friend.', 'Jy verloor geld op elkeen van hierdie verkope. Dit kan ook beteken dat goed goedkoop aan \u0027n vriend gegee is.', 'Bei jedem dieser Verk\u00e4ufe verlierst du Geld. Es kann auch hei\u00dfen, dass Ware billig an Freunde ging.'],
    i:['The cost price is old or wrong, or it was a clearance sale.', 'Die kosprys is oud of verkeerd, of dit was \u0027n uitverkoping.', 'Der Einkaufspreis ist alt oder falsch, oder es war ein Abverkauf.'],
    d:['Check the cost price and the selling price of these products.', 'Kyk na die kosprys en die verkoopprys van hierdie produkte.', 'Pr\u00fcfe Einkaufspreis und Verkaufspreis dieser Produkte.'] },
  tsref:{ t:['{w}: {n} refunds or voids in 7 days', '{w}: {n} terugbetalings in 7 dae', '{w}: {n} Erstattungen in 7 Tagen'],
    r:['This is more than usual for one person. Cash can be taken with a refund after the customer has left.', 'Dit is meer as gewoonlik vir een persoon. Kontant kan met \u0027n terugbetaling geneem word nadat die kli\u00ebnt weg is.', 'Das ist mehr als \u00fcblich f\u00fcr eine Person. Mit einer Erstattung kann Bargeld genommen werden, wenn der Kunde weg ist.'],
    i:['This person may simply serve the most customers.', 'Hierdie persoon bedien dalk net die meeste kli\u00ebnte.', 'Diese Person bedient vielleicht nur die meisten Kunden.'],
    d:['Compare these with the receipts and the reasons, and check that the goods are back on the shelf.', 'Vergelyk dit met die strokies en die redes, en kyk of die goed terug op die rak is.', 'Vergleiche sie mit den Belegen und Gr\u00fcnden und pr\u00fcfe, ob die Ware wieder im Regal ist.'] },
  tsdisc:{ t:['{w}: {n} discounts in 7 days', '{w}: {n} afslag in 7 dae', '{w}: {n} Rabatte in 7 Tagen'],
    r:['This is more discount than usual for one person.', 'Dit is meer afslag as gewoonlik vir een persoon.', 'Das sind mehr Rabatte als \u00fcblich f\u00fcr eine Person.'],
    i:['There was a special, or this person serves the most customers.', 'Daar was \u0027n spesiale aanbod, of hierdie persoon bedien die meeste kli\u00ebnte.', 'Es gab eine Aktion, oder diese Person bedient die meisten Kunden.'],
    d:['Ask who got the discount and who approved it.', 'Vra wie die afslag gekry het en wie dit goedgekeur het.', 'Frage, wer den Rabatt bekam und wer ihn genehmigt hat.'] },
  tscan:{ t:['{w}: {n} sales cancelled before payment in 7 days', '{w}: {n} verkope voor betaling gekanselleer in 7 dae', '{w}: {n} Verk\u00e4ufe vor der Zahlung abgebrochen in 7 Tagen'],
    r:['This is more than usual. A customer can pay cash while the sale is cancelled, and then no receipt exists.', 'Dit is meer as gewoonlik. \u0027n Kli\u00ebnt kan kontant betaal terwyl die verkoop gekanselleer word, en dan is daar geen strokie nie.', 'Das ist mehr als \u00fcblich. Ein Kunde kann bar zahlen, w\u00e4hrend der Verkauf abgebrochen wird, und dann gibt es keinen Beleg.'],
    i:['Customers changed their minds, or the wrong items were scanned.', 'Kli\u00ebnte het van plan verander, of die verkeerde items is geskandeer.', 'Kunden haben es sich anders \u00fcberlegt, oder es wurde falsch gescannt.'],
    d:['Compare the times with your camera and count the stock of these items.', 'Vergelyk die tye met jou kamera en tel die voorraad van hierdie items.', 'Vergleiche die Zeiten mit deiner Kamera und z\u00e4hle den Bestand dieser Artikel.'] },
  tsout:{ t:['{w}: cash paid out without an expense at {n} cash ups in 7 days', '{w}: kontant uitbetaal sonder \u0027n uitgawe by {n} kassatellings in 7 dae', '{w}: Bargeld ohne Ausgabe ausgezahlt bei {n} Kassenabschl\u00fcssen in 7 Tagen'],
    r:['Cash left the till and no expense was recorded for it.', 'Kontant het die kassa verlaat en geen uitgawe is daarvoor aangeteken nie.', 'Bargeld verlie\u00df die Kasse, und es wurde keine Ausgabe daf\u00fcr erfasst.'],
    i:['The expense was paid but nobody typed it in.', 'Die uitgawe is betaal, maar niemand het dit ingetik nie.', 'Die Ausgabe wurde bezahlt, aber niemand hat sie eingetragen.'],
    d:['Ask for the slips and record the expenses.', 'Vra vir die strokies en teken die uitgawes aan.', 'Frage nach den Belegen und trage die Ausgaben ein.'] },
  tsre:{ t:['{w}: the till count was changed after the difference was shown, {n} times in 7 days', '{w}: die kassatelling is verander nadat die verskil gewys is, {n} keer in 7 dae', '{w}: Kassenz\u00e4hlung nach Anzeige der Differenz ge\u00e4ndert, {n} Mal in 7 Tagen'],
    r:['A count that changes after the difference is seen can hide money that is missing.', '\u0027n Telling wat verander nadat die verskil gesien is, kan geld wegsteek wat kort is.', 'Eine Z\u00e4hlung, die nach der Differenz ge\u00e4ndert wird, kann fehlendes Geld verdecken.'],
    i:['A note was missed in the first count and found in the second.', '\u0027n Noot is in die eerste telling gemis en in die tweede gekry.', 'Ein Schein wurde erst bei der zweiten Z\u00e4hlung gefunden.'],
    d:['Open the till session, compare the counts, and let a second person count with them next time.', 'Maak die kassasessie oop, vergelyk die tellings, en laat \u0027n tweede persoon volgende keer saam tel.', '\u00d6ffne die Kassensitzung, vergleiche die Z\u00e4hlungen und lass beim n\u00e4chsten Mal eine zweite Person mitz\u00e4hlen.'] }
};
/* the records behind a sign: date, what it was, and the amount */
function bwEvidence(k, who, l){
  var d1 = Date.now() - 864e5, d7 = Date.now() - 7 * 864e5, at = function(x){ return new Date(x).getTime(); }, out = [], add = function(a, t, n){ out.push({ at:a, text:t, amt:n }); };
  var mine = function(n){ return (n || 'Unknown') === who; }, rn = function(s){ return bwT(l, 'Receipt') + ' ' + (s.receiptNo || String(s.id).slice(-6)); }, by = {}; (State.products || []).forEach(function(p){ by[p.id] = p; });
  (State.tillSessions || []).forEach(function(t){
    var w = t.closedAt || t.openedAt; if(t.status !== 'closed' || !mine(t.cashierName) || at(w) < d7) return; var c = t.counts || [];
    if(k === 'short' && t.variance < -0.009) add(w, t.expectedCash != null && t.closingCash != null ? bwL(l, ['should have been ', 'moes gewees het ', 'sollte sein ']) + fmtMoney(t.expectedCash) + bwL(l, [', counted ', ', getel ', ', gez\u00e4hlt ']) + fmtMoney(t.closingCash) + bwL(l, [', short', ', kort', ', es fehlen']) : bwL(l, ['till short', 'kassa kort', 'Kasse zu wenig']), -t.variance);
    if(k === 'tsout' && t.payoutExtra > 0) add(w, bwL(l, ['paid out of the till', 'uit die kassa betaal', 'aus der Kasse gezahlt']) + (t.payoutNote ? ', ' + t.payoutNote : ''), t.payoutExtra);
    if(k === 'tsre' && c.length > 1) add(w, bwL(l, ['first count ', 'eerste telling ', 'erste Z\u00e4hlung ']) + fmtMoney(c[0].counted) + bwL(l, [', last count ', ', laaste telling ', ', letzte Z\u00e4hlung ']) + fmtMoney(c[c.length - 1].counted));
  });
  if(k === 'del' || k === 'tscan') (State.auditLog || []).forEach(function(a){
    if(k === 'del' && (a.action === 'delete' || a.action === 'invoice_deleted') && mine(a.userName) && at(a.createdAt) >= d1) add(a.createdAt, a.summary || a.action);
    if(k === 'tscan' && (a.cartKind === 'cancel' || a.cartKind === 'left') && mine(a.cartBy || a.userName) && at(a.createdAt) >= d7) add(a.createdAt, String(a.summary || '').replace(/^[^:]*:\s*/, ''), a.cartAmount);
  });
  if(/^(?:ex|below|tsref|tsdisc)$/.test(k)) (State.sales || []).forEach(function(s){
    if(at(s.createdAt) < d7) return;
    if(k === 'tsref'){ if(s.refundOf && mine(s.cashierName)) add(s.createdAt, bwT(l, 'Refund') + (s.reason ? ', ' + s.reason : '') + (s.approvedBy ? ', ' + bwL(l, ['approved by ', 'goedgekeur deur ', 'genehmigt von ']) + s.approvedBy : ''), Math.abs(Number(s.total) || 0)); return; }
    if(k === 'tsdisc'){ if(!s.refundOf && s.discount && s.discount.amount > 0 && mine(s.cashierName)) add(s.createdAt, rn(s) + (s.discount.approvedBy ? ', ' + bwL(l, ['approved by ', 'goedgekeur deur ', 'genehmigt von ']) + s.discount.approvedBy : ''), s.discount.amount); return; }
    bwLines(s).forEach(function(x){ var it = x.it, p = by[it.productId] || {}, cost = Number(it.cost) || Number(p.costPrice) || 0; if(!EL_SIN.test(String(it.name || p.name || ''))) return;
      if(k === 'ex' ? p.taxCategory === 'EXEMPT' || it.taxCategory === 'EXEMPT' : cost > 0 && x.price < cost - 0.004) add(s.createdAt, (it.name || p.name) + ', ' + rn(s) + (s.cashierName ? ', ' + s.cashierName : '') + ', ' + bwL(l, ['sold for ', 'verkoop vir ', 'verkauft f\u00fcr ']) + fmtMoney(x.price) + (k === 'below' ? bwL(l, [', cost ', ', kos ', ', Einkauf ']) + fmtMoney(cost) : '')); });
  });
  return out.sort(function(a, b){ return at(b.at) - at(a.at); });
}
/* every warning that stands now, most urgent first. risk: a sign in the records, otherwise something that needs doing */
function bwList(l){
  var L = [], have = {};
  try{ agentRiskFindings().forEach(function(f){
    var p = f.key.split('|'), k = p[0], who = /^(?:ex|below)$/.test(k) ? '' : p[1], K = BW_KIND[k], ev = []; if(!K){ L.push({ key:f.key, risk:true, high:f.level === 'high', title:f.title, seen:f.body, ev:[], run:bwRisk, label:'Open risk warnings' }); return; }
    try{ ev = bwEvidence(k, who, l); }catch(e){} have[k + '|' + String(who).toLowerCase()] = 1;
    L.push({ key:k + '|' + who, risk:true, high:f.level === 'high', who:who, title:bwL(l, K.t).replace('{w}', function(){ return who; }).replace('{n}', ev.length || f.title.replace(/^.*?: /, '').replace(/\D+/g, ' ').trim().split(' ')[0] || ''), why:bwL(l, K.r), seen:'', fine:bwL(l, K.i), todo:bwL(l, K.d), ev:ev, amt:bwSum(ev), run:bwRisk, label:'Open risk warnings' });
  }); }catch(e){}
  try{ if(isOwner()) frnOpen().forEach(function(f){ var t = FRN_T[f.id]; if(have[f.id + '|' + String(f.who).toLowerCase()] || f.id === 'people') return;
    L.push({ key:'frn|' + f.key, risk:true, high:f.level === 'high', who:f.who, title:bwT(l, t[1]) + (f.who ? ': ' + f.who : ''), why:t[2] ? bwT(l, t[2]) : '', seen:'', fine:bwT(l, t[3]), todo:bwT(l, t[4]), ev:f.ev, amt:f.amt, run:function(){ frnDetail(f.key); }, label:'Show me the evidence' }); }); }catch(e){}
  try{ bwJobs(l).forEach(function(j){ L.push(j); }); }catch(e){}
  return L.map(function(x, i){ x.i = i; x.s = x.risk ? (x.high ? 0 : 2) : 1; return x; }).sort(function(a, b){ return a.s - b.s || a.i - b.i; });
}
function bwRisk(){ openSmartSection('risk'); }

/* ---- is it a question about a warning? returns { k:what he wants to know, l:language, a:about whom or what, how:'warn' | 'vague' | 'more' } ---- */
var BW_VAGUE = [
  ['en', /^(?:what(?:'s| is|s| was| went)? (?:(?:really |actually |so )?(?:wrong|going on|happening)|the (?:matter|problem|issue|trouble))|(?:is|has) (?:something|anything|there something|there anything) (?:gone )?wrong|(?:is there|are there|is|got)? ?(?:a|any) (?:problems?|issues?|trouble)|is (?:everything|all|it all) (?:ok|okay|fine|good|alright|all right)|should i (?:be )?worr(?:y|ied)|what should i (?:worry|know) about)(?: (?:here|now|right now))?(?: (?:with|in|at|about) (.+))?$/],
  ['af', /^(?:wat (?:is|was) (?:hier )?(?:fout|verkeerd|die probleem|aan die gang)|wat gaan (?:hier )?aan|wat makeer|is (?:daar )?iets (?:fout|verkeerd)|is alles (?:reg|ok|in orde)|is daar (?:\u0027?n )?probleme?)(?: (?:hier|nou))?(?: (?:met|in|by) (.+))?$/],
  ['de', /^(?:was ist (?:hier |denn )?(?:los|falsch|das problem)|was stimmt (?:hier )?nicht|was geht hier vor|stimmt (?:hier )?etwas nicht|gibt es (?:ein )?probleme?|ist alles (?:ok|okay|gut|in ordnung))(?: (?:mit|in|bei) (.+))?$/]];
var BW_MORE = [
  ['why', 'en', /^(?:why|how come|why (?:is|was) (?:that|this|it)|why (?:do|did|are) you (?:say|saying|think|tell me|telling me|show(?:ing)? me) (?:that|this|it)|how do you know(?: (?:that|this|it))?)$/], ['why', 'af', /^(?:hoekom|waarom)(?: (?:dit|s\u00ea jy (?:dit|so)))?$/], ['why', 'de', /^(?:warum|wieso|weshalb)(?: (?:das|denn|sagst du das))?$/],
  ['what', 'en', /^(?:what (?:happened|went wrong)|what(?: does|s|'s| is) (?:it|this|that)(?: (?:mean|about|all about|supposed to mean))?|explain(?: (?:it|this|that|more|better))?(?: to me)?|(?:can you |please )?tell me (?:more|about (?:it|this|that)|more about (?:it|this|that)|what happened)|more(?: details| information| info)?|(?:give me |show me )?(?:the |more )?details|i (?:do not|don't|dont) (?:understand|get it)(?: (?:it|this|that))?)$/],
  ['what', 'af', /^(?:wat het gebeur|wat beteken (?:dit|dat)|wat is (?:dit|dat)|verduidelik(?: dit)?(?: (?:vir|aan) my)?|(?:s\u00ea|vertel) (?:vir )?my meer|ek verstaan (?:dit )?nie)$/], ['what', 'de', /^(?:was ist (?:passiert|das)|was (?:bedeutet|hei\u00dft) das|erkl\u00e4r(?:e|en sie)?(?: (?:es|das|mir das|es mir))?|(?:sag|erz\u00e4hl)e? mir mehr|mehr(?: details)?|ich verstehe (?:es |das )?nicht)$/],
  ['who', 'en', /^who(?: (?:did (?:it|this|that)|is (?:it|this|that|responsible|involved|to blame|behind (?:it|this))|was (?:it|that|this|involved|responsible)|took (?:it|the money)|made (?:it|this|them)|(?:removed|deleted|sold) (?:it|them|this)))?$/], ['who', 'af', /^wie(?: (?:het dit gedoen|is dit|was dit|is verantwoordelik))?$/], ['who', 'de', /^wer(?: (?:war (?:es|das)|ist (?:es|das)|hat das gemacht))?$/],
  ['much', 'en', /^how (?:much|many|big|bad)(?: (?:money|is|was|it|this|that|missing|short|gone|lost|stolen|did we lose|did i lose|have i lost|in all|in total|altogether|times|is it))*$/], ['much', 'af', /^hoeveel(?: (?:geld|is|dit|kort|weg|altesaam|keer))*$/], ['much', 'de', /^wie ?viel(?: (?:geld|ist|fehlt|es|das|insgesamt|weg))*$/],
  ['when', 'en', /^when(?: (?:was (?:it|this|that)|did (?:it|this|that) (?:happen|start)|is it))?$/], ['when', 'af', /^wanneer(?: (?:was dit|het dit gebeur))?$/], ['when', 'de', /^wann(?: (?:war das|ist das passiert))?$/],
  ['do', 'en', /^(?:what (?:must|should|can|do|shall) (?:i|we) do(?: (?:now|next|then|about (?:it|this|that)))?|(?:so )?(?:now what|what now)|how (?:do|can|must|should) (?:i|we) (?:fix|solve|check|stop|handle) (?:it|this|that)|what do you (?:suggest|advise|recommend)|can you (?:fix|check|solve) (?:it|this|that)|fix it)$/], ['do', 'af', /^(?:wat (?:moet|kan) (?:ek|ons) (?:nou |hieraan |daaraan )?doen|wat nou|hoe maak ek dit reg)$/], ['do', 'de', /^(?:was (?:soll|muss|kann) ich (?:jetzt |dagegen )?(?:tun|machen)|was (?:jetzt|nun))$/],
  ['bad', 'en', /^(?:is (?:it|this|that) (?:very |really )?(?:serious|bad|urgent|dangerous|theft|fraud|stealing|true|real|normal|a (?:big )?problem|proof)|are you (?:sure|certain)|how sure are you|(?:is|did|does|was) (?:he|she|they) (?:steal|stealing|stole|guilty)(?: (?:it|from me|money))?|should i fire (?:him|her|them))$/], ['bad', 'af', /^(?:is dit (?:ernstig|sleg|dringend|diefstal|bedrog|waar|normaal)|is jy seker|steel (?:hy|sy|hulle))$/], ['bad', 'de', /^(?:ist (?:es|das) (?:ernst|schlimm|dringend|diebstahl|betrug|wahr|normal)|bist du sicher|stiehlt (?:er|sie))$/],
  ['ev', 'en', /^(?:show (?:me|it|it to me)|(?:show (?:me )?|give me |where is )?(?:the |your )?(?:proof|evidence)|prove it|which (?:ones?|records?|sales?|days?|tills?|items?|products?)|what (?:was|were|did (?:he|she|they)) (?:removed?|deleted?|sold|sell))$/], ['ev', 'af', /^(?:wys (?:dit )?(?:vir )?my|wys (?:die )?bewyse?|watter (?:een|rekords?|dae|verkope))$/], ['ev', 'de', /^(?:zeig(?:e)? (?:es )?mir|(?:zeige? (?:mir )?)?(?:die )?beweise?|welche)$/],
  ['next', 'en', /^(?:(?:and )?(?:the )?(?:next|second|other)(?: (?:one|ones|warning|warnings|problem))?|(?:and )?the others|what else|anything else|what are the others)$/], ['next', 'af', /^(?:(?:die )?(?:volgende|tweede|ander)(?: (?:een|waarskuwing))?|wat nog|nog iets)$/], ['next', 'de', /^(?:(?:das |die )?(?:n\u00e4chste|zweite|andere)(?: warnung)?|was noch|noch etwas)$/]];
function bwKey(t){
  return String(t || '').toLowerCase().replace(/[\u2018\u2019`]/g, "'").replace(/[?!.,;\s]+/g, ' ').trim().replace(/^(?:(?:hi|hey|hello|hallo|blaze|pesa|ok|okay|please|pls|so|but|and|eish|yoh|wait|no|asseblief|bitte|maar|aber)\s+)+/, '').replace(/(?: (?:please|pls|blaze|boss|man|asseblief|bitte|then|dan))+$/, '');
}
function bwRead(text){
  var raw = String(text || ''), q = bwKey(raw), m, i, lang = function(){ return /\b(?:wat|hoekom|waarom|watter|waarsku\w*|verduidelik|wys|die|jy|hierdie)\b/.test(q) ? 'af' : /\b(?:was|warum|wieso|welche\w*|warnung\w*|erkl\u00e4r\w*|zeige?|gewarnt|diese\w*)\b/.test(q) && !/\b(?:what|why|the|this|is|are)\b/.test(q) ? 'de' : ''; };
  if(!q || raw.length > 140) return null;
  for(i = 0; i < BW_VAGUE.length; i++) if((m = q.match(BW_VAGUE[i][1]))) return { how:'vague', k:'what', l:BW_VAGUE[i][0], a:m[2] || m[1] || '', q:q };
  for(i = 0; i < BW_MORE.length; i++) if(BW_MORE[i][2].test(q)) return { how:'more', k:BW_MORE[i][0], l:BW_MORE[i][1], a:'', q:q };
  var w = /\b(?:warnings?|warn(?:ed|ing)?|alerts?|red flags?|waarsku\w*|warnung(?:en)?|gewarnt)\b/.test(q), ask = /^(?:what|why|which|who|when|how|explain|tell|show|give|is|are|was|were|do|did|have|any|i|the|this|that|your|warnings?|risk|wat|hoekom|waarom|watter|wie|verduidelik|wys|is daar|die|hierdie|waarskuwings?|was|warum|wieso|welche|wer|erkl\u00e4re?|zeige?|gibt|diese|warnung(?:en)?)\b/.test(q);
  if(!w) w = /^(?:what(?:'s| is| are)?|which|explain|why|show me|tell me(?: about)?|are there(?: any)?|is there(?: a| any)?|any|wat is|watter|was ist|welche)(?: (?:the|this|that|these|a|my|die|das|hierdie|dieses?))? (?:risks?|risiko\w*)(?: (?:here|now|about|all about|in my (?:shop|business|lodge)))?$/.test(q) && !/^what(?:'s| is) a risk/.test(q);
  if(!w || !ask || /\b(?:check|scan|audit|run|stock|expiry|expired|email|e-mail|whatsapp|sms|notifications?|set|turn|switch|stop|mute|off|delete|remove|dismiss|clear|add|send|write|create|make|remind|work|sound|credit|weather)\b/.test(q) || /^(?:what(?:'s| is) an? |how (?:do|can|to) )/.test(q)) return null;
  return { how:'warn', k:/^(?:why|hoekom|waarom|warum|wieso)\b/.test(q) ? 'why' : /^(?:who|wer)\b/.test(q) ? 'who' : /^when\b/.test(q) ? 'when' : /^how (?:much|many)\b/.test(q) ? 'much' : /\b(?:do i do|must i do|should i do|can i do|moet ek|soll ich|fix)\b/.test(q) ? 'do' : /\b(?:serious|ernstig|ernst|true|sure)\b/.test(q) ? 'bad' : /^(?:show|wys|zeige?|are there|is there|any|do i have|do you have|have you|what are|which|watter|welche|gibt)\b/.test(q) ? 'list' : 'what', l:lang(), a:'', q:q };
}
/* one warning about this person or with these words */
function bwFind(list, t){
  t = ' ' + bwKey(t) + ' '; if(t.length < 4) return null;
  return list.filter(function(x){ return t.indexOf(bwKey(x.title)) > 0; })[0] || list.filter(function(x){ return x.who && String(x.who).toLowerCase().split(/ \+ |\s+/).some(function(n){ return n.length > 2 && t.indexOf(' ' + n + ' ') > -1 || t.indexOf(' ' + n + "'s ") > -1; }); })[0] || null;
}
var BW_WHERE = /^(?:(?:the|my|our|this|die|my|ons|dem|der|meinem|meiner) )?(?:this|that|it|shop|store|business|lodge|place|money|winkel|besigheid|dit|gesch\u00e4ft|laden|till|tills|cash|kassa|kasse)$/;
/* the answer: { text, lines, run, label, more:[[button, what it says]] }, or null when it is not about a warning */
function bwThink(text, lang){
  var r = bwRead(text); if(!r) return null;
  var l = r.l && r.l !== 'en' ? r.l : lang || 'en', now = Date.now(), hot = now - _bw.at < BW_MS; if(!hot) try{ hot = bwSeen(); }catch(e){}
  if(!bwSee()) return r.how === 'more' || r.a ? null : { text:bwL(l, ['Only the owner or a manager can see warnings about the business. If something is not right, tell them straight away.', 'Net die eienaar of \u0027n bestuurder kan waarskuwings oor die besigheid sien. As iets nie reg is nie, s\u00ea dadelik vir hulle.', 'Nur der Inhaber oder ein Manager sieht Warnungen zum Betrieb. Wenn etwas nicht stimmt, sage es ihnen sofort.']) };
  if(r.how === 'more' && !hot && _bw.other && now - _bw.other < BW_MS) return null;      // he is talking about something else now
  if(r.k === 'bad' && !hot && /steal|stole|theft|fraud|guilty|diefstal|bedrog|steel|diebstahl|betrug|stiehlt/.test(r.q)) return null;      // no warning is being talked about: the Forensics agent answers this
  var L = bwList(l), risk = L.filter(function(x){ return x.risk; }), last = hot && _bw.key ? L.filter(function(x){ return x.key === _bw.key; })[0] : null, w = null;
  if(r.a && !BW_WHERE.test(r.a)){ w = bwFind(L, r.a); if(!w){ var u = agentFindUser(r.a); return u && u.name.toLowerCase().indexOf(r.a.split(' ')[0]) === 0 ? { text:bwL(l, ['I have no warning about ', 'Ek het geen waarskuwing oor ', 'Ich habe keine Warnung zu ']) + u.name + '.' } : null; } }
  if(r.how === 'more' && !last && !(hot ? L.length : risk.some(function(x){ return x.high; }))) return null;
  if(!w && r.how === 'warn') w = bwFind(L, r.q);
  if(!w && r.a && /till|cash|kass/.test(r.a)) w = L.filter(function(x){ return /^(?:short|ts)|^frn\|short/.test(x.key); })[0];
  var two = false; if(!w && r.k === 'next' && last){ w = L[(L.indexOf(last) + 1) % L.length]; two = true; if(w === last) return { text:bwL(l, ['There is no other warning.', 'Daar is geen ander waarskuwing nie.', 'Es gibt keine andere Warnung.']) }; }
  if(!w && !(r.how === 'vague' && last && !last.high && L[0] !== last && now - _bw.at > 120000)) w = last;
  if(!w) w = L[0];
  if(!w){ if(r.how === 'vague' && /going on|happening|aan die gang|gaan|geht|know about/.test(r.q)) return bwQuiet(l);
    return { text:bwL(l, ['I see nothing wrong right now, and no warning is open.', 'Ek sien nou niks verkeerd nie, en geen waarskuwing is oop nie.', 'Ich sehe gerade nichts Falsches, und keine Warnung ist offen.']), lines:[bwL(l, ['I looked at the tills, refunds, discounts, cancelled sales, removed records and prices on this device.', 'Ek het gekyk na die kassas, terugbetalings, afslag, gekanselleerde verkope, verwyderde rekords en pryse op hierdie toestel.', 'Ich habe Kassen, Erstattungen, Rabatte, abgebrochene Verk\u00e4ufe, gel\u00f6schte Eintr\u00e4ge und Preise auf diesem Ger\u00e4t gepr\u00fcft.'])] }; }
  bwMark(w.key);
  var ev = function(n){ var a = w.ev.slice(0, n).map(function(e){ return [e.at ? frnDate(e.at) : '', e.text, e.amt != null ? fmtMoney(e.amt) : ''].filter(Boolean).join(', '); }); if(w.ev.length > n) a.push(bwL(l, ['and {n} more', 'en nog {n}', 'und {n} weitere']).replace('{n}', w.ev.length - n)); return a; };
  var sign = w.risk ? bwL(l, ['This is a sign, not proof.', 'Dit is \u0027n teken, nie bewys nie.', 'Das ist ein Hinweis, kein Beweis.']) : '', fine = w.fine ? bwL(l, ['It can be innocent: ', 'Dit kan onskuldig wees: ', 'Es kann harmlos sein: ']) + w.fine : '', todo = w.todo ? bwL(l, ['What to do: ', 'Wat om te doen: ', 'Was zu tun ist: ']) + w.todo : '';
  var sum = w.amt > 0 && w.ev.length > 1 ? bwL(l, ['Together: ', 'Altesaam: ', 'Zusammen: ']) + fmtMoney(w.amt) + '.' : '', t = w.title.replace(/[.\s]+$/, '') + '.', rest = L.filter(function(x){ return x !== w; }), o = { run:w.run, label:w.label }, X = [], k = r.k;
  if(k === 'why') X = [w.why || w.seen].concat(ev(4), [sum, fine, sign]);
  else if(k === 'who'){ o.text = w.who ? bwL(l, ['It is about ', 'Dit gaan oor ', 'Es geht um ']) + w.who + '.' : bwL(l, ['The records do not point to one person.', 'Die rekords wys nie na een persoon nie.', 'Die Eintr\u00e4ge zeigen nicht auf eine Person.']); X = [t, w.who && w.risk ? bwL(l, ['The records carry this name. That is not proof that this person did it, because someone else may have used the login.', 'Die rekords dra hierdie naam. Dit is nie bewys dat hierdie persoon dit gedoen het nie, want iemand anders kon die aanmelding gebruik het.', 'Die Eintr\u00e4ge tragen diesen Namen. Das beweist nicht, dass es diese Person war, denn jemand anderes kann die Anmeldung benutzt haben.']) : ''].concat(w.who ? [] : ev(4)); }
  else if(k === 'much'){ o.text = w.amt > 0 ? fmtMoney(w.amt) + (w.ev.length > 1 ? ' ' + bwL(l, ['in {n} records.', 'in {n} rekords.', 'in {n} Eintr\u00e4gen.']).replace('{n}', w.ev.length) : '.') : w.ev.length ? bwL(l, ['{n} records, without one amount.', '{n} rekords, sonder een bedrag.', '{n} Eintr\u00e4ge, ohne einen Betrag.']).replace('{n}', w.ev.length) : t; X = [w.ev.length ? t : w.seen].concat(ev(4)); }
  else if(k === 'when' || k === 'ev'){ X = w.ev.length ? ev(8).concat([k === 'ev' ? sum : '', sign]) : [w.seen]; }
  else if(k === 'do'){ o.text = w.todo || t; X = [w.todo ? t : w.seen, fine, w.risk ? bwL(l, ['Ask calmly first. This is a sign, not proof.', 'Vra eers rustig. Dit is \u0027n teken, nie bewys nie.', 'Frage zuerst ruhig nach. Das ist ein Hinweis, kein Beweis.']) : bwL(l, ['Tap the button and I open it for you.', 'Tik die knoppie en ek maak dit vir jou oop.', 'Tippe auf den Knopf, und ich \u00f6ffne es.'])]; }
  else if(k === 'bad'){ o.text = !w.risk ? t : w.high ? bwL(l, ['Yes, check this one first. But it is a sign, not proof.', 'Ja, kyk eers na hierdie een. Maar dit is \u0027n teken, nie bewys nie.', 'Ja, pr\u00fcfe das zuerst. Aber es ist ein Hinweis, kein Beweis.']) : bwL(l, ['It is worth checking, but it is not urgent. It is a sign, not proof.', 'Dit is die moeite werd om na te kyk, maar nie dringend nie. Dit is \u0027n teken, nie bewys nie.', 'Es lohnt sich nachzusehen, aber es eilt nicht. Es ist ein Hinweis, kein Beweis.']); X = [w.risk ? t : w.seen, sum, fine, todo]; }
  else if(k === 'list'){ o.text = L.length === 1 ? bwL(l, ['There is one thing to check.', 'Daar is een ding om na te kyk.', 'Es gibt eine Sache zu pr\u00fcfen.']) : bwL(l, ['There are {n} things to check.', 'Daar is {n} dinge om na te kyk.', 'Es gibt {n} Dinge zu pr\u00fcfen.']).replace('{n}', L.length); X = L.slice(0, 6).map(function(x, i){ return (i + 1) + '. ' + x.title.replace(/[.\s]+$/, '') + (x.amt > 0 ? ', ' + fmtMoney(x.amt) : '') + '.'; }).concat([L.length > 6 ? bwL(l, ['and {n} more', 'en nog {n}', 'und {n} weitere']).replace('{n}', L.length - 6) : '', risk.length ? bwL(l, ['These are signs, not proof.', 'Dit is tekens, nie bewys nie.', 'Das sind Hinweise, keine Beweise.']) : '']); bwMark(L[0].key); rest = L; if(!w.risk || L[0] !== w){ o.run = L[0].run; o.label = L[0].label; } }
  else X = [w.seen || w.why].concat(ev(4), [sum, fine, todo, sign]);
  if(!o.text) o.text = t;
  if(k !== 'list' && !two && rest.length && /^(?:what|bad|do)$/.test(k)) X.push(bwL(l, rest.length === 1 ? ['I have one more thing to check after this.', 'Ek het nog een ding om hierna na te kyk.', 'Danach gibt es noch eine Sache zu pr\u00fcfen.'] : ['I have {n} more things to check after this.', 'Ek het nog {n} dinge om hierna na te kyk.', 'Danach gibt es noch {n} Dinge zu pr\u00fcfen.']).replace('{n}', rest.length));
  o.lines = X.filter(Boolean);
  o.more = []; if(k !== 'do' && w.todo && k === 'list') o.more.push([bwL(l, ['Explain the first one', 'Verduidelik die eerste een', 'Erkl\u00e4re die erste']), bwL(l, ['explain the warning', 'verduidelik die waarskuwing', 'erkl\u00e4re die warnung']) + ' ' + L[0].title]); else if(rest.length) o.more.push([bwL(l, ['The next one', 'Die volgende een', 'Die n\u00e4chste']), bwL(l, ['the next one', 'die volgende een', 'die n\u00e4chste'])]);
  return o;
}

/* ---- what is his own in Pesa: the other things that need the owner, and where the questions come in ---- */
function bwLines(s){ return dpSaleLines(s).map(function(x){ return { it:x.it, price:x.qty > 0 ? x.net / x.qty : Number(x.it.unitPrice) || 0 }; }); }
function bwJobs(){
  var ids = {}, L = ldList().filter(function(x){ return !/^risk-/.test(x.id); }).map(function(x){ ids[x.id.replace(/^al-/, '')] = 1; return { key:'ld-' + x.id, title:x.text, seen:x.lines.join(' '), ev:[], run:x.go, label:x.label }; });
  smartAlerts().forEach(function(a){ if(a.go && !ids[a.id] && !/^(?:reorder|late|sm-|agent-|risk)/.test(a.id) && a.level !== 'info') L.push({ key:'ld-al-' + a.id, title:tr(a.title), seen:a.body ? tr(a.body) : '', ev:[], run:function(){ openSmartSection(a.go); }, label:a.label || 'Open' }); });
  return L;
}
/* the warning in his bar earlier today, also after the app was opened again */
function bwSeen(){ var o = ldSeen(), k = Object.keys(o.ids); if(!k.length || Date.now() - o.at > BW_MS || _bw.other > o.at) return false; if(!_bw.key) _bw.key = bwLead(k[k.length - 1]); return true; }
function bwLead(id){ if(!/^risk-/.test(id)) return 'ld-' + id; var f = agentRiskFindings().filter(function(x){ return 'risk-' + x.key.split('|').slice(0, 2).join('-') === id; })[0], p = f ? f.key.split('|') : []; return f ? p[0] + '|' + (/^(?:ex|below)$/.test(p[0]) ? '' : p[1]) : ''; }
function bwQuiet(l){ return { text:bwL(l, ['All is quiet. Nothing needs you right now.', 'Alles is rustig. Niks het jou nou nodig nie.', 'Alles ist ruhig. Gerade braucht dich nichts.']), lines:[], more:[[tr('Today\u2019s sales'), 'how much did I sell today']] }; }
function bwAnswer(text){
  var r = null; try{ if(_bdNeed) return null; r = bwThink(text, currentLangCode()); }catch(e){ r = null; }
  if(!r){ _bw.other = Date.now(); return null; }
  var o = { text:r.text, lines:r.lines || [] }, m = (r.more || [])[0]; if(m) o.next = { label:m[0], say:m[1] };
  if(r.run && agPageOpen()){ o.go = 'risk'; o.run = r.run; o.label = r.label; }      // on his page a plain button, in his bar the button that waits for a tap
  else if(r.run){ o.confirmLabel = r.label; o.confirm = function(){ setTimeout(r.run, 60); return tr('Opening') + '.'; }; }
  return o;
}
doFirst = (function(orig){ return function(t){ return bwAnswer(t) || orig.apply(this, arguments); }; })(doFirst);
/* "what happened" is about the warning when that came last, otherwise about the job he did */
btKind = (function(orig){ return function(t){ var k = orig.apply(this, arguments); if(k && !_bt.run && Date.now() - _bw.at < BW_MS && !(_bt.last && _bt.last.at > _bw.at)){ var r = bwRead(t); if(r && !btWaiting()) return null; } return k; }; })(btKind);
bsAnswer = (function(orig){ return function(t){ var r = bwSee() ? null : bwThink(t, currentLangCode()); return r ? { text:r.text, use:false, run:null } : orig.apply(this, arguments); }; })(bsAnswer);
ldShow = (function(orig){ return function(x){ try{ bwMark(bwLead(x.id)); }catch(e){} return orig.apply(this, arguments); }; })(ldShow);
agNewsShow = (function(orig){ return function(l){ if(l && l[0]) bwMark('ld-al-' + l[0].id); return orig.apply(this, arguments); }; })(agNewsShow);
frnDetail = (function(orig){ return function(k){ bwMark('frn|' + k); return orig.apply(this, arguments); }; })(frnDetail);
openRiskSheet = (function(orig){ return function(){ bwMark(_bw.key); return orig.apply(this, arguments); }; })(openRiskSheet);
