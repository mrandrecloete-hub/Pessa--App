/* ---- Back goes one page back: a page opened from Bookings, Rooms, Guests, Settings or a menu group returns there, at the same place. ---- */
var _npFrom = null;   // the last press inside such a page: { go, at }
function npHub(fn){
  return function wrapped(){
    var self = this, args = arguments, r = fn.apply(this, arguments);
    try{ var root = document.getElementById('modalRoot'), ov = root && root.lastElementChild; if(ov && ov.classList.contains('overlay')){ ov._npGo = function(){ _npFrom = null; wrapped.apply(self, args); }; ov._npParent = null; } }catch(e){}
    return r;
  };
}
/** Called by openSheet for every new page. */
function npOpened(ov){ if(_npFrom && Date.now() - _npFrom.at < 1500){ ov._npParent = _npFrom.go; } }
/** Closes the page on top and, when it was opened from a main page, shows that page again. */
function npClose(){
  var root = document.getElementById('modalRoot'), ov = root && root.lastElementChild, go = ov && ov._npParent;
  _npFrom = null; closeModal();
  if(go && State.session) try{ go(); }catch(e){}
}
document.addEventListener('click', function(e){
  var ov = e.target && e.target.closest ? e.target.closest('#modalRoot .overlay') : null; if(!ov){ _npFrom = null; return; }
  if(e.target.closest('.sheet-backrow')) return;
  var go = ov._npParent || null;
  if(ov._npGo){ var again = ov._npGo, sh = ov.querySelector('.sheet'), top = sh ? sh.scrollTop : 0, otop = ov.scrollTop;
    go = function(){ again(); var put = function(){ var o = document.querySelector('#modalRoot .overlay'), s = o && o.querySelector('.sheet'); if(s && o._npGo){ s.scrollTop = top; o.scrollTop = otop; } }; put(); setTimeout(put, 120); }; }
  _npFrom = go ? { go:go, at:Date.now() } : null;
}, true);
openSettingsSheet = npHub(openSettingsSheet); openMenuHub = npHub(openMenuHub); openBizHub = npHub(openBizHub); openAccountantSheet = npHub(openAccountantSheet);
openBookingsSheet = npHub(openBookingsSheet); openRoomsSheet = npHub(openRoomsSheet); openGuestsSheet = npHub(openGuestsSheet); openTabsSheet = npHub(openTabsSheet); openResvSheet = npHub(openResvSheet); openDaySheet = npHub(openDaySheet); openHouseSheet = npHub(openHouseSheet);
openTasksSheet = npHub(openTasksSheet); openMaintSheet = npHub(openMaintSheet); openNewsSheet = npHub(openNewsSheet); openActivitiesSheet = npHub(openActivitiesSheet); openStoresSheet = npHub(openStoresSheet); openShopsHub = npHub(openShopsHub); openApptSheet = npHub(openApptSheet);
