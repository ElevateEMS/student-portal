/* =========================================================
   SKILLS VIDEO LIBRARY (Student Portal, Course Content)
   The 19 skills videos (the "EMT Skills" YouTube playlist), each with its chapter. They play here in the portal (a
   pop-up player) so watching can be tracked; a chapter row's "Skills Videos (n)" opens that chapter's, the library
   at the bottom of Course Content lists all of them.

   Tracking (classes with a quiz pass only, see quizzes.js): only seconds actually played count (skipping ahead
   doesn't), and only while this tab is showing. Progress goes to the quiz server (Cloud Functions: videoProgress)
   every 15 seconds, on pause, at the end and on close; the server adds it up and a video counts as Watched at 90%.
   Their saved progress comes with quizStatus (QZ.videos: { id: { pct, done } }).
   When Bunny replaces YouTube, only the player part changes. Keep this list the same as SKILL_VIDEOS in the Cloud
   Function (and the Admin app's skills videos card).
   ========================================================= */
const SKILL_VIDEOS = [
  { id: 'W_GdnvB934M', title: 'Stretcher', ch: 8, secs: 242 },
  { id: 'PMEEp97zrP4', title: 'Reeves Sleeve', ch: 8, secs: 192 },
  { id: 'MMZPEmha0uE', title: 'How to Obtain Vital Signs as an EMT', ch: 10, secs: 956 },
  { id: 'kPFUUgDqwRA', title: 'Medical Assessment', ch: 10, secs: 630 },
  { id: 'RxCKXLKsDBY', title: 'Suctioning', ch: 11, secs: 153 },
  { id: 'rz1T_OR53qc', title: 'Opening the Airway', ch: 11, secs: 93 },
  { id: 'OLFiSF4edAU', title: 'OPA & NPA', ch: 11, secs: 252 },
  { id: 'wA2iKXuOPnc', title: 'O2 Cylinder', ch: 11, secs: 66 },
  { id: 'iO8r2E9hvRk', title: 'NC & NRB', ch: 11, secs: 187 },
  { id: 'etNGDON3Cw8', title: 'BVM', ch: 11, secs: 204 },
  { id: 'IeVSHa4Mdms', title: 'Head-to-Toe Assessment', ch: 24, secs: 587 },
  { id: 'YYuIKc9iyH0', title: 'Tourniquet', ch: 25, secs: 374 },
  { id: 'FCsajhwDVoo', title: 'Makeshift Tourniquet', ch: 25, secs: 136 },
  { id: 'Ea-c5Bzt1wI', title: 'Cervical Spine Immobilization', ch: 27, secs: 359 },
  { id: 'ZpEXOuHQ3kg', title: 'Spinal Immobilization - Backboard', ch: 28, secs: 650 },
  { id: 'AbJSE6W26eQ', title: 'Sling & Swath', ch: 31, secs: 428 },
  { id: 'OqewLlgGySk', title: 'Splinting the Upper Extremity', ch: 31, secs: 702 },
  { id: 'FOvqFnYsnuo', title: 'Splinting the Lower Extremity', ch: 31, secs: 533 },
  { id: 'gme4wyrtQis', title: 'Traction Splint', ch: 31, secs: 359 },
];
const SV_WATCHED = 90; // % played that counts as watched (the server decides; this is only for the screen)
let svOpenLib = (() => { try { return localStorage.getItem('svLibOpen') !== '0'; } catch(e){ return true; } })();  // the library section open / folded (remembered on this device; open the first time)

// Tracking is on for students whose class has quizzes (a quiz pass). Staff preview and older classes just watch.
// (QZ first: the page draws Course Content before the sign-in variables exist, and QZ is null until sign-in.)
const svTracked = () => { try{ return typeof QZ !== 'undefined' && !!QZ && !QZ.off && !QZ.failed && typeof siteQzPass === 'string' && !!siteQzPass; }catch(e){ return false; } };
const svState = id => (svTracked() && QZ.videos && QZ.videos[id]) || { pct: 0, done: false };
function svCounts(){ return { done: SKILL_VIDEOS.filter(v => svState(v.id).done).length, total: SKILL_VIDEOS.length }; }
const svEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SV_PLAY = '<svg class="play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
const SV_CHECK = '<span class="hm-check"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg></span>';

/* ---------- The library (bottom of Course Content) ---------- */
function svPaint(){
  const box = document.getElementById('svLibrary');
  if(!box) return;
  const tracked = svTracked(), c = svCounts();
  const rows = SKILL_VIDEOS.map(v => {
    const st = svState(v.id), part = tracked && !st.done && st.pct > 0 ? ` · ${st.pct}% watched` : '';
    return `<div class="sv-row ${st.done ? 'done' : ''}"><div class="sv-row-main"><div class="sv-tile">${SV_PLAY}${SV_CHECK}</div>
        <div><b>${svEsc(v.title)}</b><small>Chapter ${v.ch} · ${Math.round(v.secs / 60) || 1} min${part}</small></div></div>
      <div class="sv-row-r">${st.done ? `<span class="sv-watched">Watched</span><button type="button" class="hm-btn ghost" onclick="svOpen('${v.id}')">Rewatch</button>`
        : `<button type="button" class="hm-btn" onclick="svOpen('${v.id}')">${part ? 'Continue' : 'Watch'}</button>`}</div></div>`;
  }).join('');
  box.innerHTML = `<section class="sv-lib ${svOpenLib ? 'open' : ''}">
    <button type="button" class="hm-mod-head" aria-expanded="${svOpenLib}" onclick="svToggleLib()">
      <span class="hm-num sv-num"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="15" height="14" rx="2"/><path d="M17 10l5-3v10l-5-3"/></svg></span>
      <span class="hm-mod-t"><b>Skills Video Library</b></span>
      ${tracked ? `<span class="hm-mod-sum"><span>${c.done} of ${c.total} watched</span><span class="hm-bar"><i style="width:${Math.round(c.done / c.total * 100)}%"></i></span></span>` : ''}
      <svg class="hm-caret" viewBox="0 0 24 24" aria-hidden="true" style="${svOpenLib ? 'transform:rotate(180deg)' : ''}"><path d="M6 9l6 6 6-6"/></svg><svg class="hm-lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg></button>
    <div ${svOpenLib ? '' : 'hidden'}>${rows}</div></section>`;
  if(typeof qzPaintProgress_ === 'function' && tracked) qzPaintProgress_();
}
// The progress card's Skills videos box: scroll down to the library and open it if it's folded (remembered, like its header).
function svJumpToLib(){
  if(!svOpenLib) svToggleLib();
  const box = document.getElementById('svLibrary'); if(box) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function svToggleLib(){ if(document.body.classList.contains('syl-gate') && typeof sylNeedFirst_ === 'function'){ sylNeedFirst_(); return; } svOpenLib = !svOpenLib; try { localStorage.setItem('svLibOpen', svOpenLib ? '1' : '0'); } catch(e){} svPaint(); }

/* ---------- The player (pop-up) ---------- */
let SVP = null; // { list: [ids], id, player, ranges: [[a, b]…] (this visit, not yet saved), last, timer, sinceSave }
function svOpenChapter(n){
  const list = SKILL_VIDEOS.filter(v => v.ch === n).map(v => v.id);
  if(!list.length) return;
  svOpen(list.find(id => !svState(id).done) || list[0], list);
}
function svOpen(id, list){
  if(SVP) svClose();
  const v = SKILL_VIDEOS.find(x => x.id === id);
  if(!v) return;
  SVP = { list: list || [id], id, ranges: [], last: null, sinceSave: 0, timer: null, player: null };
  const ov = document.createElement('div');
  ov.className = 'sv-overlay';
  ov.id = 'svOverlay';
  ov.innerHTML = `<div class="sv-box" role="dialog" aria-modal="true" aria-labelledby="svTitle">
      <div class="sv-head"><b id="svTitle"></b><button type="button" class="sv-x" onclick="svClose()" aria-label="Close">×</button></div>
      <div class="sv-player"><div id="svPlayerEl"></div></div>
      <div class="sv-foot"><div class="sv-prog" id="svProg"></div><div class="sv-list" id="svList"></div>
        <div class="sv-tip">${svTracked() ? 'Keep this window open while you watch: time only counts while the video plays here. Skipping ahead doesn’t count.' : ''}</div></div></div>`;
  ov.addEventListener('click', e => { if(e.target === ov) svClose(); });
  document.body.appendChild(ov);
  document.addEventListener('keydown', svKey_);
  svLoadApi_(() => svStart_(id));
}
function svKey_(e){ if(e.key === 'Escape') svClose(); }
// The YouTube player script, once.
function svLoadApi_(then){
  if(window.YT && window.YT.Player) return then();
  (window.svApiWaiting = window.svApiWaiting || []).push(then);
  if(document.getElementById('svApi')) return;
  const prev = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => { if(prev) prev(); (window.svApiWaiting || []).splice(0).forEach(f => f()); };
  const s = document.createElement('script'); s.id = 'svApi'; s.src = 'https://www.youtube.com/iframe_api';
  document.head.appendChild(s);
}
function svStart_(id){
  if(!SVP) return;
  SVP.id = id; SVP.ranges = []; SVP.last = null; SVP.sinceSave = 0;
  const v = SKILL_VIDEOS.find(x => x.id === id);
  document.getElementById('svTitle').innerHTML = `${svEsc(v.title)}<small>Chapter ${v.ch} skills video</small>`;
  svPaintFoot_();
  if(SVP.player && SVP.player.loadVideoById){ SVP.player.loadVideoById(id); }
  else SVP.player = new YT.Player('svPlayerEl', { videoId: id, playerVars: { rel: 0, modestbranding: 1, playsinline: 1, autoplay: 1 },
    events: { onStateChange: svState_ } });
  clearInterval(SVP.timer);
  SVP.timer = setInterval(svTick_, 1000);
}
function svPaintFoot_(){
  if(!SVP) return;
  const st = svState(SVP.id), prog = document.getElementById('svProg'), list = document.getElementById('svList');
  if(prog) prog.innerHTML = !svTracked() ? '' : st.done ? '<span class="ok">✓ Watched</span><span class="sv-tip">Rewatch anytime.</span>'
    : `<span><b>${st.pct}%</b> watched</span><span class="hm-bar navy"><i style="width:${st.pct}%"></i></span><span>Counts as watched at ${SV_WATCHED}%</span>`;
  if(list) list.innerHTML = SVP.list.length < 2 ? '' : SVP.list.map(id => { const v = SKILL_VIDEOS.find(x => x.id === id);
    return `<button type="button" class="sv-chip ${id === SVP.id ? 'on' : ''} ${svState(id).done ? 'done' : ''}" onclick="svSwitch('${id}')">${svEsc(v.title)}</button>`; }).join('');
}
function svSwitch(id){ if(!SVP || id === SVP.id) return; svSave_(); svStart_(id); }
// Every second while it's playing and this tab is showing: the stretch since the last second counts (a jump means
// they skipped, which doesn't). Up to 2× speed counts.
function svTick_(){
  if(!SVP || !SVP.player || !SVP.player.getPlayerState) return;
  const playing = SVP.player.getPlayerState() === 1 && !document.hidden;
  const t = playing ? SVP.player.getCurrentTime() : null;
  if(playing && SVP.last != null && t > SVP.last && t - SVP.last <= 2.6) { svAdd_(SVP.last, t); SVP.sinceSave++; }
  SVP.last = t;
  if(SVP.sinceSave >= 15) svSave_();
}
function svAdd_(a, b){
  const r = SVP.ranges; r.push([a, b]); r.sort((x, y) => x[0] - y[0]);
  const out = [];
  r.forEach(x => { const l = out[out.length - 1]; if(l && x[0] <= l[1] + 1) l[1] = Math.max(l[1], x[1]); else out.push([x[0], x[1]]); });
  SVP.ranges = out;
}
function svState_(e){ if(e.data === 2 || e.data === 0) svSave_(); } // (paused / ended: save now)
async function svSave_(){
  if(!SVP || !svTracked() || !SVP.ranges.length) { if(SVP) SVP.sinceSave = 0; return; }
  const id = SVP.id, ranges = SVP.ranges.map(([a, b]) => [Math.floor(a), Math.ceil(b)]);
  SVP.sinceSave = 0;
  try{
    const r = await qzPost_({ type: 'videoProgress', video: id, ranges });
    QZ.videos = QZ.videos || {};
    QZ.videos[id] = { pct: r.pct, done: !!r.done };
    svPaintFoot_(); svPaint();
  }catch(err){ console.error('videoProgress error:', err); }
}
function svClose(){
  if(!SVP) return;
  svSave_();
  clearInterval(SVP.timer);
  try{ if(SVP.player && SVP.player.destroy) SVP.player.destroy(); }catch(e){}
  SVP = null;
  const ov = document.getElementById('svOverlay'); if(ov) ov.remove();
  document.removeEventListener('keydown', svKey_);
}
// Leaving the tab: save what's played so far.
document.addEventListener('visibilitychange', () => { if(document.hidden && SVP) svSave_(); });
document.addEventListener('DOMContentLoaded', svPaint);
