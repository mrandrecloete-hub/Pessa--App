/* ---- Blaze talks back (2026-12-27) ----
 * The owner asked: "blaze should respond when i ask are you there, or are you still busy. like you would answer and respond".
 * btTalk(text) answers everyday talk to Blaze himself: is he there, is he busy, did he finish, thanks, sorry, stop, goodbye. The answers are
 * true: _bt.run is the question his model is working on right now, _bt.last the one he finished last, and a form or a screen job counts as busy too.
 * In English, Afrikaans and German. Nothing here reads or changes a shop record. It runs before everything else, because "busy", "slow" and
 * "best" used to be read as questions about sales and stock. Spec: tests/specs/talk_t.js */
var _bt = { run:null, last:null, n:0, dock:null, form:null, mix:false };
var BT_SAY = [
  // is he there
  ['there', 'en', /^(?:(?:are )?(?:you|u) (?:still )?(?:there|here|awake|alive|around|online|listening|up|on|ready|available)|(?:you )?still (?:there|here)|(?:is )?any(?:one|body) (?:there|home)|can (?:you|u) (?:hear|see) me|do you hear me|(?:hello |hi )?(?:blaze|you there)|knock knock|ping|test(?:ing)?)$/],
  ['there', 'af', /^(?:is jy (?:nog )?(?:daar|hier|wakker|aan|aanlyn|gereed)|(?:nog )?daar|(?:kan|hoor) jy my(?: hoor)?|luister jy)$/],
  ['there', 'de', /^(?:(?:bist|sind) (?:du|sie) (?:noch )?(?:da|hier|wach|online|bereit)|noch da|h\u00f6rst du mich|kannst du mich h\u00f6ren)$/],
  // is he busy
  ['busy', 'en', /^(?:(?:are |r )?(?:you|u) (?:still |already )?(?:busy|working|thinking|loading|stuck|at it|frozen|hanging)(?: on (?:it|that|this))?|still (?:busy|working|thinking|loading|going)(?: on (?:it|that|this))?|(?:what are|what're|wat are) you (?:busy with|doing|working on)(?: now| right now)?|how (?:long|much longer)(?: (?:still|more|now|to go|will (?:it|this|you) (?:take|be)))?|(?:is it |are you )?(?:almost|nearly) (?:done|finished|there|ready)|why (?:is it|are you|is this) (?:taking )?(?:so )?(?:long|quiet|slow)(?: today)?|what is taking so long|hurry(?: up)?)$/],
  ['busy', 'af', /^(?:is jy (?:nog |al )?(?:besig|vas|aan die (?:werk|dink))(?: daarmee)?|nog besig|(?:wat|waarmee) (?:maak|doen|is) jy(?: nou)?(?: besig)?|hoe lank (?:nog|vat dit)|maak gou)$/],
  ['busy', 'de', /^(?:(?:bist|sind) (?:du|sie) (?:noch |gerade )?(?:besch\u00e4ftigt|dabei|am arbeiten)|was machst du(?: gerade)?|wie lange (?:noch|dauert (?:es|das)(?: noch)?)|beeil dich)$/],
  // did he finish
  ['done', 'en', /^(?:(?:are|r) (?:you|u) (?:done|finished|ready)(?: (?:yet|now|with (?:it|that)))?|(?:did|have) you (?:finish(?:ed)?|done|do(?:ne)? (?:it|that)|complete[d]?)(?: (?:it|that|yet|already|now))*|(?:is it|is that) (?:done|finished|ready)(?: yet| now)?|(?:done|finished|ready)(?: yet)?\?|did it work|what happened)$/],
  ['done', 'af', /^(?:is jy (?:al )?klaar(?: daarmee)?|(?:al )?klaar\?|is dit (?:al )?klaar|het jy dit (?:al )?(?:gedoen|klaargemaak)|wat het gebeur)$/],
  ['done', 'de', /^(?:(?:bist|sind) (?:du|sie) (?:schon )?fertig|(?:schon )?fertig\?|ist es fertig|was ist passiert)$/],
  // how is he
  ['fine', 'en', /^(?:how (?:are|r) (?:you|u)(?: (?:doing|today|feeling))*|are you (?:ok|okay|fine|well|good|alright)|you (?:ok|okay|good|alright)|how do you feel|what'?s up|whats up|sup)$/],
  ['fine', 'af', /^(?:hoe gaan dit(?: met jou)?(?: vandag)?|is jy (?:ok|okay|reg|oukei))$/], ['fine', 'de', /^(?:wie geht(?:'s| es)?(?: dir| ihnen)?(?: heute)?|alles (?:gut|klar))$/],
  // thanks and praise
  ['thanks', 'en', /^(?:(?:many )?thank(?:s| you)(?: (?:so much|very much|a lot|you|for (?:that|your help|the help|helping)))*|thanx|thx|ta|(?:that is |that's |that was )?(?:good|great|nice|well|excellent|amazing|awesome|perfect|brilliant|lovely)(?: (?:job|work|one|done|answer|stuff))?|(?:you are|you're|ur|you) (?:the best|good|great|amazing|awesome|smart|clever|a star|so good|very good|so smart|brilliant|helpful|very helpful)|i (?:love|like) (?:you|it|this|that))$/],
  ['thanks', 'af', /^(?:(?:baie )?dankie(?: (?:blaze|baie|vir jou hulp))?|goeie werk|mooi(?: so)?|jy is (?:die beste|goed|slim|oulik)|ek (?:is lief vir|hou van) jou)$/], ['thanks', 'de', /^(?:(?:vielen )?dank(?:e)?(?: (?:sch\u00f6n|dir|sehr))?|gut gemacht|super|prima|du bist (?:der beste|toll|gut|super))$/],
  // unhappy
  ['wrong', 'en', /^(?:(?:that|this|it) (?:is|was) (?:wrong|not (?:right|correct|true|what i (?:asked|meant|want(?:ed)?)))|(?:that's|thats|its|it's) (?:wrong|not (?:right|correct))|wrong(?: answer)?|(?:you are|you're|you) wrong|(?:you|u) (?:made a mistake|do not understand(?: me)?|don'?t understand(?: me)?|did not answer(?: me)?|didn'?t answer(?: me)?)|not (?:that|what i (?:asked|meant)))$/],
  ['wrong', 'af', /^(?:dit is (?:verkeerd|nie reg nie)|verkeerd|jy is verkeerd|jy verstaan (?:my )?nie|nie dit nie)$/], ['wrong', 'de', /^(?:(?:das|es) ist (?:falsch|nicht richtig)|falsch|du verstehst mich nicht)$/],
  ['slow', 'en', /^(?:(?:you are|you're|you|ur|it is|this is) (?:so |very |too |really )?(?:slow|useless|stupid|dumb|bad|boring|annoying))(?: today)?$/], ['slow', 'af', /^(?:jy is (?:so |baie |te )?(?:stadig|dom|nutteloos))$/], ['slow', 'de', /^(?:du bist (?:so |sehr |zu )?(?:langsam|dumm|nutzlos))$/],
  ['sorry', 'en', /^(?:(?:i am |i'm |im |so )?sorry(?: about that)?|my (?:bad|mistake)|apologies|oops)$/], ['sorry', 'af', /^(?:(?:ek is )?jammer|ekskuus|oeps)$/], ['sorry', 'de', /^(?:(?:tut mir leid|entschuldigung|sorry))$/],
  // stop, wait, goodbye
  ['stop', 'en', /^(?:stop(?: it| that| now)?|cancel(?: it| that)?|never ?mind|forget it|leave it)$/], ['stop', 'af', /^(?:hou op|los dit|kanselleer|toemaar)$/], ['stop', 'de', /^(?:h\u00f6r auf|stopp|abbrechen|vergiss es)$/],
  ['wait', 'en', /^(?:wait(?: a (?:minute|moment|second|bit))?|hold on|one (?:moment|minute|second|sec)|(?:i'?ll|i will) be (?:right )?back|brb|just now)$/], ['wait', 'af', /^(?:wag(?: (?:\u0027?n bietjie|net))?|net \u0027?n oomblik|ek kom nou)$/], ['wait', 'de', /^(?:warte(?: mal| kurz)?|(?:einen )?moment(?: mal)?)$/],
  ['bye', 'en', /^(?:(?:good ?)?bye(?: bye)?(?: for now)?|good ?night|see (?:you|u|ya)(?: (?:later|tomorrow|soon))?|later|cheers|sleep well|have a (?:good|nice|great) (?:day|evening|night|weekend))$/], ['bye', 'af', /^(?:totsiens|koebaai|baai|(?:lekker|goeie) nag|sien jou(?: (?:later|m\u00f4re))?|lekker slaap)$/], ['bye', 'de', /^(?:tsch\u00fcss|auf wiedersehen|gute nacht|bis (?:bald|sp\u00e4ter|morgen))$/],
  // what he is
  ['what', 'en', /^(?:are (?:you|u) (?:a )?(?:robot|bot|human|person|real|real person|an ai|ai|a machine|machine|alive person|chatgpt|claude)|(?:is this|am i talking to) (?:a )?(?:robot|bot|human|person|real person|ai|an ai)|do you (?:sleep|eat|get tired|have feelings))$/], ['what', 'af', /^is jy (?:\u0027?n )?(?:robot|mens|regte mens|regtig|masjien)$/], ['what', 'de', /^(?:bist du (?:ein |eine )?(?:roboter|mensch|echt|ki|maschine))$/],
  // only when nothing else takes them: they can also answer a question Blaze asked
  ['ok', 'en', /^(?:ok(?:ay)?|k|cool|fine|alright|all right|sure|great|got it|i see|noted|understood|no problem|ok(?:ay)? (?:cool|great|good|fine|thanks|thank you))$/], ['ok', 'af', /^(?:oukei|goed(?: so)?|reg so|ek sien|geen probleem)$/], ['ok', 'de', /^(?:alles klar|gut|verstanden|kein problem)$/],
  ['yes', 'en', /^(?:yes|yep|yeah|yebo)$/], ['yes', 'af', /^ja$/], ['yes', 'de', /^jawohl$/], ['no', 'en', /^(?:no|nope|nah)$/], ['no', 'af', /^nee$/], ['no', 'de', /^nein$/]
];
var BT_SOFT = { ok:1, yes:1, no:1 };
/* {n} his owner's name, {q} the question, {s} seconds, {t} how long ago */
var BT_ANS = {
  en:{
    there:['Yes, I am here. What do you need?', 'I am here{n}. Go ahead.', 'Right here. How can I help?'],
    there_off:['Yes, I am here. You are offline now, but I can still answer from the records on this device.'],
    there_run:['Yes, I am here. I am still working on "{q}", {s} so far.'],
    busy_run:['Yes, still busy with "{q}". {s} so far. The answer will show here. You can wait, or say stop.'],
    busy_slow:['Yes, still busy with "{q}". It is taking long: {s} so far. You can wait, or say stop and ask in fewer words.'],
    busy_watch:['Yes, I am busy on the screen now. I will tell you when it is done.'],
    busy_form:['I am waiting for you. Answer my question, or say cancel.'],
    free:['No, I am free. What can I do for you?', 'Not busy{n}. What do you need?'],
    free_last:['No, I am free. I finished "{q}" {t}. What is next?'],
    done_ok:['Yes, I am done. I answered "{q}" {t}. It is higher up in this chat.'],
    done_bad:['I could not finish "{q}". Ask it again, or in other words.'],
    done_stop:['No, "{q}" was stopped before I had an answer.'],
    done_none:['Nothing is running now. Tell me what you want done.'],
    fine:['I am well, thank you{n}. How is your day?', 'All good here. How can I help?'],
    thanks:['It is a pleasure{n}.', 'You are welcome. I am here when you need me.', 'Glad I could help.'],
    wrong:['I am sorry. Tell me what is not right, or ask again with a name, a date or an amount, and I will look again.'],
    slow:['I am sorry. Questions about your own shop are the quickest. Open questions take longer, because I must think about them first.'],
    sorry:['No problem at all. What do you need?'],
    stop_run:['Stopped. I left "{q}". What do you need?'], stop_none:['Okay. Nothing is running now.'],
    wait:['Take your time. I am here.'], bye:['Goodbye{n}. I am here when you need me.', 'See you later{n}.'],
    what:['I am Blaze, a computer assistant, not a person. I can make mistakes, so check important figures.'],
    ok:['Good. I am here when you need me.', 'Okay. What is next?'], yes:['Yes to what? Tell me what you want me to do.'], no:['Okay. Tell me if you need something else.'],
    now:'just now', min:'{m} min ago', hr:'more than an hour ago', sec:'{x} seconds', mins:'{x} min'
  },
  af:{
    there:['Ja, ek is hier. Wat het jy nodig?', 'Ek is hier. S\u00ea maar.', 'Hier is ek. Hoe kan ek help?'],
    there_off:['Ja, ek is hier. Jy is nou van die internet af, maar ek kan nog antwoord uit die rekords op hierdie toestel.'],
    there_run:['Ja, ek is hier. Ek werk nog aan "{q}", {s} tot nou toe.'],
    busy_run:['Ja, nog besig met "{q}". {s} tot nou toe. Die antwoord kom hier. Jy kan wag, of s\u00ea stop.'],
    busy_slow:['Ja, nog besig met "{q}". Dit vat lank: {s} tot nou toe. Jy kan wag, of s\u00ea stop en vra korter.'],
    busy_watch:['Ja, ek is nou besig op die skerm. Ek s\u00ea vir jou wanneer dit klaar is.'],
    busy_form:['Ek wag vir jou. Beantwoord my vraag, of s\u00ea cancel.'],
    free:['Nee, ek is vry. Wat kan ek vir jou doen?'], free_last:['Nee, ek is vry. Ek het "{q}" {t} klaargemaak. Wat is volgende?'],
    done_ok:['Ja, ek is klaar. Ek het "{q}" {t} beantwoord. Dit is ho\u00ebr op in hierdie gesprek.'], done_bad:['Ek kon "{q}" nie klaarmaak nie. Vra dit weer, of in ander woorde.'], done_stop:['Nee, "{q}" is gestop voor ek \u0027n antwoord gehad het.'], done_none:['Niks is nou besig nie. S\u00ea wat jy gedoen wil h\u00ea.'],
    fine:['Dit gaan goed, dankie. Hoe gaan dit met jou?', 'Alles goed hier. Waarmee kan ek help?'], thanks:['Dis \u0027n plesier.', 'Plesier. Ek is hier wanneer jy my nodig het.'],
    wrong:['Ek is jammer. S\u00ea wat nie reg is nie, of vra weer met \u0027n naam, \u0027n datum of \u0027n bedrag, dan kyk ek weer.'], slow:['Ek is jammer. Vrae oor jou eie winkel is die vinnigste. Oop vrae vat langer, want ek moet eers daaroor dink.'], sorry:['Geen probleem nie. Wat het jy nodig?'],
    stop_run:['Gestop. Ek het "{q}" gelos. Wat het jy nodig?'], stop_none:['Goed. Niks is nou besig nie.'], wait:['Vat jou tyd. Ek is hier.'], bye:['Totsiens. Ek is hier wanneer jy my nodig het.'],
    what:['Ek is Blaze, \u0027n rekenaarhulp, nie \u0027n mens nie. Ek kan foute maak, so kyk belangrike syfers na.'], ok:['Goed. Ek is hier wanneer jy my nodig het.'], yes:['Ja vir wat? S\u00ea wat ek moet doen.'], no:['Goed. S\u00ea as jy iets anders nodig het.'],
    now:'nou net', min:'{m} min gelede', hr:'meer as \u0027n uur gelede', sec:'{x} sekondes', mins:'{x} min'
  },
  de:{
    there:['Ja, ich bin da. Was brauchst du?', 'Ich bin hier. Wie kann ich helfen?'], there_off:['Ja, ich bin da. Du bist gerade offline, aber ich kann aus den Daten auf diesem Ger\u00e4t antworten.'], there_run:['Ja, ich bin da. Ich arbeite noch an "{q}", bisher {s}.'],
    busy_run:['Ja, ich arbeite noch an "{q}". Bisher {s}. Die Antwort erscheint hier. Du kannst warten oder stopp sagen.'], busy_slow:['Ja, ich arbeite noch an "{q}". Es dauert lange: bisher {s}. Du kannst warten oder stopp sagen und k\u00fcrzer fragen.'],
    busy_watch:['Ja, ich arbeite gerade auf dem Bildschirm. Ich sage dir, wenn es fertig ist.'], busy_form:['Ich warte auf dich. Beantworte meine Frage oder sage cancel.'], free:['Nein, ich bin frei. Was kann ich f\u00fcr dich tun?'], free_last:['Nein, ich bin frei. "{q}" habe ich {t} fertig gemacht. Was kommt als N\u00e4chstes?'],
    done_ok:['Ja, ich bin fertig. "{q}" habe ich {t} beantwortet. Es steht weiter oben in diesem Chat.'], done_bad:['Ich konnte "{q}" nicht fertig machen. Frage noch einmal oder mit anderen Worten.'], done_stop:['Nein, "{q}" wurde gestoppt, bevor ich eine Antwort hatte.'], done_none:['Im Moment l\u00e4uft nichts. Sage mir, was ich tun soll.'],
    fine:['Mir geht es gut, danke. Wie geht es dir?'], thanks:['Gern geschehen.', 'Gerne. Ich bin da, wenn du mich brauchst.'], wrong:['Es tut mir leid. Sage mir, was nicht stimmt, oder frage noch einmal mit einem Namen, einem Datum oder einem Betrag.'], slow:['Es tut mir leid. Fragen zu deinem eigenen Gesch\u00e4ft gehen am schnellsten. Offene Fragen dauern l\u00e4nger, weil ich erst nachdenken muss.'], sorry:['Kein Problem. Was brauchst du?'],
    stop_run:['Gestoppt. Ich habe "{q}" gelassen. Was brauchst du?'], stop_none:['Gut. Im Moment l\u00e4uft nichts.'], wait:['Lass dir Zeit. Ich bin da.'], bye:['Auf Wiedersehen. Ich bin da, wenn du mich brauchst.'], what:['Ich bin Blaze, ein Computerassistent, kein Mensch. Ich kann Fehler machen, also pr\u00fcfe wichtige Zahlen.'],
    ok:['Gut. Ich bin da, wenn du mich brauchst.'], yes:['Ja wozu? Sage mir, was ich tun soll.'], no:['Gut. Sage mir, wenn du etwas anderes brauchst.'],
    now:'gerade eben', min:'vor {m} Min.', hr:'vor mehr als einer Stunde', sec:'{x} Sekunden', mins:'{x} Min.'
  }
};
/* Blaze asked something and the next words are the answer (an email text, a form, a change on the page, a row of jobs): then only a clear question about
   himself is talk, so "thank you" can be the text of an email, "test" a name, and "stop" still stops the right thing */
function btWaiting(){
  try{ if(_bzJob) return true; }catch(e){} try{ if(paMailPending()) return true; }catch(e){} try{ if(pePendingOn()) return true; }catch(e){} try{ if(LINK.chain.length) return true; }catch(e){}
  return false;
}
/* what kind of talk is it? null when it is anything else, so real questions are never taken away from the rest */
function btKind(text){
  var k = btMatch(text); if(!k || !btWaiting()) return k;
  return /^(?:there|busy|done)$/.test(k[0]) && /\b(?:you|u|jy|du|sie|still|nog|noch|long|lank|lange)\b/i.test(String(text)) ? k : null;
}
function btMatch(text){
  var raw = String(text || '').trim(); if(!raw || raw.length > 70) return null;
  var qm = /\?\s*$/.test(raw), q = raw.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[?!.,\s]+$/, '').replace(/,/g, ' ').replace(/\s+/g, ' ');
  if(/^(?:(?:hey|hi|hello|yo|hallo|haai) )?blaze$/.test(q)) return (/^blaze$/.test(q) || qm) ? ['there', ''] : null;       // "hi blaze" keeps its own greeting
  var c = q.replace(/^(?:(?:hey|hi|hello|yo|eish|hallo|haai|so|please|and|but|blaze|boss|my friend) )+(?=\S)/, '').replace(/(?: (?:blaze|please|boss|my friend|bro|asseblief|bitte|man|now now))+$/, '');
  for(var i = 0; i < BT_SAY.length; i++) if(BT_SAY[i][2].test(c) || (qm && BT_SAY[i][2].test(c + '?'))) return [BT_SAY[i][0], BT_SAY[i][1]];
  return null;
}
function btClip(s){ s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > 48 ? s.slice(0, 45).replace(/\s+\S*$/, '') + '...' : s; }
function btTalk(text, only){
  var k = btKind(text); if(!k || (only && only.indexOf(k[0]) < 0)) return null;
  var lang = k[1], app = ''; try{ app = currentLangCode(); }catch(e){} if(lang === 'en' || !lang) lang = BT_ANS[app] ? app : 'en';      // asked in Afrikaans: answered in Afrikaans
  var A = BT_ANS[lang], kind = k[0], run = _bt.run, last = _bt.last, id = kind, now = Date.now(), v = { q:'', s:'', t:'', n:'' };
  function ago(ms){ var m = Math.round((now - ms) / 60000); return m < 1 ? A.now : m < 60 ? A.min.replace('{m}', m) : A.hr; }
  function took(ms){ var s = Math.max(1, Math.round((now - ms) / 1000)); return s < 90 ? A.sec.replace('{x}', s) : A.mins.replace('{x}', Math.round(s / 60)); }
  if(run){ v.q = btClip(run.q); v.s = took(run.t0); }
  else if(last){ v.q = btClip(last.q); v.t = ago(last.at); }
  var screen = false, form = false; try{ screen = !!_watch.busy; }catch(e){} form = btWaiting();
  if(kind === 'there'){ var off = false; try{ off = !agentOnline(); }catch(e){} id = run ? 'there_run' : off ? 'there_off' : 'there'; }
  else if(kind === 'busy' || (kind === 'done' && (run || screen || form))) id = run ? (now - run.t0 > 45000 ? 'busy_slow' : 'busy_run') : screen ? 'busy_watch' : form ? 'busy_form' : last && last.ok === 1 && now - last.at < 3600000 ? 'free_last' : 'free';
  else if(kind === 'done') id = !last || now - last.at > 3600000 ? 'done_none' : last.ok === 1 ? 'done_ok' : last.ok === 2 ? 'done_stop' : 'done_bad';
  else if(kind === 'stop') id = run ? 'stop_run' : 'stop_none';
  var list = A[id], s = list[_bt.n++ % list.length], nm = ''; try{ nm = agName(); }catch(e){} if(nm && nm !== 'there') v.n = ', ' + nm;
  s = s.replace('{n}', v.n).replace('{q}', function(){ return v.q; }).replace('{s}', v.s).replace('{t}', v.t);
  if(id === 'stop_run') try{ aiCancel(); }catch(e){}
  return { text:s, talk:kind };
}
(function(){
  /* what his model is working on, whichever page asked */
  function track(fn, skip){ return function(q){
    var t = String(q || ''), pre = ''; if(skip) try{ pre = docLearnPrefix(); }catch(e){} if(pre && t.indexOf(pre) === 0) t = t.slice(pre.length);
    var me = { q:t, t0:Date.now() }; _bt.run = me;
    function end(ok){ if(_bt.run === me) _bt.run = null; _bt.last = { q:t, at:Date.now(), ok:ok }; }
    var p; try{ p = fn.apply(this, arguments); }catch(e){ end(0); throw e; }
    return Promise.resolve(p).then(function(a){ end(1); return a; }, function(e){ end(e && e.name === 'AbortError' ? 2 : 0); throw e; });
  }; }
  if(typeof aiAsk === 'function') aiAsk = track(aiAsk, true);
  if(typeof aiWebAsk === 'function') aiWebAsk = track(aiWebAsk, false);
  docSmartParse = (function(orig){ return function(t){
    var k = btKind(t);
    if(k && !BT_SOFT[k[0]]) return btTalk(t);
    var r = orig.call(this, t);
    if(k && r && !r.page && !r.confirm && !r.run && !r.go && /^(?:I did not understand|I am not sure|You are welcome)/.test(r.text || '')) return btTalk(t);     // "yes" to an offer still opens it
    return r;
  }; })(docSmartParse);
  /* in the Blaze bar he answers, and then shows the question or the Confirm button that was open again */
  agDock = (function(orig){ return function(text){ if(!_bt.mix && text !== 'Working on it'){ _bt.dock = Array.prototype.slice.call(arguments); _bt.form = _bzFormNext; } return orig.apply(this, arguments); }; })(agDock);
  agDockSay = (function(orig){ return function(text){
    var d = _bt.dock, open = !!(d && (btWaiting() || d[3] || (/\?/.test(d[0] || '') && !/What next\?\s*$/.test(d[0]))));      // something of his is still open: a question, a form or a Confirm button
    var r = State.session ? btTalk(text, open ? ['there', 'busy', 'done', 'fine', 'wait'] : ['there', 'busy', 'done', 'fine', 'wait', 'what', 'thanks', 'wrong', 'slow', 'sorry', 'stop', 'bye']) : null;
    if(!r) return orig.apply(this, arguments);
    if(!open){ agDock(r.text); return; }
    _bt.mix = true; try{ _bzFormNext = _bt.form || null; agDock.apply(null, d); } finally { _bt.mix = false; }
    var m = document.querySelector('#bzDock #bzMsg'); if(m){ var e = document.createElement('div'); e.className = 'bz-ln bz-talk'; e.style.cssText = 'font-weight:700;margin-bottom:6px;'; e.setAttribute('role', 'status'); e.textContent = r.text; m.insertBefore(e, m.firstChild); }
  }; })(agDockSay);
})();
