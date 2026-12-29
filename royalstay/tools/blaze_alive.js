/* ---- Blaze alive, RoyalStay's own ----
 * His picture (blaze-body.webp) has an empty face. The eyes and the mouth are drawn live: he blinks, looks around, follows a touch, looks at the box while
 * the owner types, thinks while he works and moves his mouth while an answer is new. He breathes and sways a little. Nothing is a fixed loop. He stands
 * still when the device asks for less motion, and only runs while his page is open. */
var RA = { el:null, t:0, last:0, raf:0, blink:2, bl:0, x:0, y:0, tx:0, ty:0, look:1, talk:0, touch:0, type:0, mo:0, smile:1, seed:Math.random() * 99, sig:'', img:null };
function raNoise(t, k){ t += RA.seed + k * 57.3; var h = function(n){ var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }, i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return (h(i + k * 13) * (1 - u) + h(i + 1 + k * 13) * u) * 2 - 1; }
function raStill(){ try{ if(matchMedia('(prefers-reduced-motion: reduce)').matches) return true; if(navigator.webdriver && !window.__raForce) return true; }catch(e){} return false; }
function raStart(host){
  if(!host) return; var c = document.createElement('canvas'); c.id = 'blAlive'; c.className = 'ag-robot'; c.setAttribute('aria-hidden', 'true'); c.width = c.height = 640; c.style.aspectRatio = '1'; host.appendChild(c);
  RA.el = c; RA.last = 0; RA.sig = ''; RA.talk = RA.t + 1.6; var go = function(){ raDraw(); if(!raStill() && !RA.raf) RA.raf = requestAnimationFrame(raFrame); };
  if(RA.img && RA.img.complete) go(); else { RA.img = new Image(); RA.img.onload = go; RA.img.src = './blaze-body.webp'; }
}
function raFrame(now){
  RA.raf = 0; if(!RA.el || !RA.el.isConnected || document.hidden) { if(RA.el && RA.el.isConnected) setTimeout(function(){ if(!RA.raf) RA.raf = requestAnimationFrame(raFrame); }, 600); return; }
  if(now - RA.last > 28){ var dt = Math.min(.08, (now - (RA.last || now - 30)) / 1000); RA.last = now; RA.t += dt; raMove(dt); raDraw(); } RA.raf = requestAnimationFrame(raFrame);
}
function raMove(dt){
  var t = RA.t, out = document.getElementById('agOut'), think = !!(out && out.querySelector('.ag-think')), s = out ? out.textContent.length + '' : ''; if(s !== RA.sig){ RA.sig = s; if(!think && s !== '0') RA.talk = t + 2.4; }
  if(t > RA.look){ RA.look = t + 1.2 + Math.random() * 3.4; RA.tx = Math.random() < .4 ? 0 : (Math.random() * 2 - 1) * 9; RA.ty = (Math.random() * 2 - 1) * 5; }
  var gx = RA.tx, gy = RA.ty; if(t < RA.touch){ gx = RA.hx; gy = RA.hy; } else if(t < RA.type){ gx = -4; gy = 9; } else if(think){ gx = 7; gy = -8; }
  RA.x += (gx - RA.x) * Math.min(1, dt * 9); RA.y += (gy - RA.y) * Math.min(1, dt * 9); if(t > RA.blink){ RA.bl = t + .13; RA.blink = t + (Math.random() < .18 ? .32 : 1.8 + Math.random() * 4.2); }
  var m = !think && t < RA.talk ? Math.max(0, raNoise(t * 8, 4) * .8 + .4) : 0; RA.mo += (m - RA.mo) * Math.min(1, dt * 22); RA.smile += ((think ? .35 : 1) - RA.smile) * Math.min(1, dt * 5); RA.round = think || t < RA.type;
}
function raDraw(){
  var c = RA.el && RA.el.getContext('2d'); if(!c || !RA.img || !RA.img.naturalWidth) return; var k = 640 / 512, t = RA.t, b = Math.sin(t * 1.7); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 640, 640); c.setTransform(k, 0, 0, k, 0, 0); c.imageSmoothingQuality = 'high';
  c.translate(256, 512); c.rotate((raNoise(t * .22, 1) * 1.3) * Math.PI / 180); c.scale(1.03 + .003 * b, 1.03 + .007 * b); c.translate(-256 + raNoise(t * .2, 2) * 3, -512); c.drawImage(RA.img, 0, 0, 512, 512);
  var open = t < RA.bl ? .08 : 1; c.save(); c.translate(RA.x, RA.y); c.lineCap = 'round'; c.lineJoin = 'round'; c.shadowColor = '#FF9A1F'; c.shadowBlur = 16; c.strokeStyle = '#FFE1A0'; c.fillStyle = '#FFE1A0';
  [[188, 148, 27, .1], [286, 167, 22, .16]].forEach(function(e){ c.save(); c.translate(e[0], e[1]); c.rotate(e[3]); c.beginPath(); if(open < .5){ c.lineWidth = 7; c.moveTo(-e[2] * .8, 4); c.lineTo(e[2] * .8, 4); c.stroke(); } else if(RA.round){ c.ellipse(0, 0, e[2] * .42, e[2] * .62, 0, 0, Math.PI * 2); c.fill(); } else { c.lineWidth = 10; c.moveTo(-e[2], 11); c.quadraticCurveTo(0, -25, e[2], 11); c.stroke(); } c.restore(); });
  c.translate(238, 191); c.rotate(.14); c.beginPath(); if(RA.mo > .12){ c.ellipse(0, 2, 15 - 3 * RA.mo, 3 + 10 * RA.mo, 0, 0, Math.PI * 2); c.fill(); } else { var w = 19, d = 4 + 13 * RA.smile; c.moveTo(-w, -3); c.quadraticCurveTo(0, d * 2, w, -3); c.quadraticCurveTo(0, d * .35, -w, -3); c.fill(); } c.restore();
}
document.addEventListener('pointerdown', function(e){ if(!RA.el || !RA.el.isConnected) return; var r = RA.el.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height * .3, l = Math.max(60, Math.sqrt(dx * dx + dy * dy)); RA.hx = 10 * dx / l; RA.hy = 9 * dy / l; RA.touch = RA.t + 1.3; }, true);
document.addEventListener('input', function(e){ if(e.target && e.target.id === 'agQ') RA.type = RA.t + 1.3; }, true);
