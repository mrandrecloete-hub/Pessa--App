/* ================================ PESA PRIDE LOOK (2026-12-22) ================================
 * The owner asked to give every page, and the tabs inside the pages, the same consistent Pesa look. The colours and shapes live in the
 * #pridePages style in index.html. This block gives each page the same header as the Finance and HR dashboards. It is the first
 * thing in #content and is put back when a page redraws itself (searching on Sell or Stock). */
var PP_TITLES = { sell:['Point of', 'sale'], stock:['Your', 'stock'], credit:['Customer', 'credit'], invoices:['Your', 'invoices'], reports:['Your', 'reports'], expenses:['Your', 'expenses'],
  till:['Till and', 'cash up'], reconcile:['Money', 'reconciliation'], team:['Your', 'team'] };
var ppWatched = null;
function ppHead(){
  var c = document.getElementById('content'); if(!c) return;
  if(ppWatched !== c){ ppWatched = c; new MutationObserver(ppHead).observe(c, { childList:true }); }
  var t = State.session ? PP_TITLES[State.tab] : null, h = c.querySelector(':scope > #ppHead'), key = t ? State.tab : '';
  if(!t){ if(h) h.remove(); return; }
  if(h && h === c.firstChild && h.getAttribute('data-k') === key) return;
  if(h) h.remove();
  h = document.createElement('div'); h.id = 'ppHead'; h.className = 'pp-hd'; h.setAttribute('data-k', key);
  h.innerHTML = '<h2>' + esc(tr(t[0])) + ' <span>' + esc(tr(t[1])) + '</span></h2><div class="pp-tag">' + esc(tr('Your Mula, Your Pride')) + '</div>';
  c.insertBefore(h, c.firstChild);
}
document.documentElement.classList.add('pesa-pride');
var _ppRender = render;
render = function(){ var r = _ppRender.apply(this, arguments); try{ ppHead(); }catch(e){} return r; };
