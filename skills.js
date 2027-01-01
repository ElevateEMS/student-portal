/* =========================================================
   SKILLS VIDEO LIBRARY + LECTURE PLAYER (Student Portal, Course Content)
   The 19 skills videos, each with its chapter, and her own lecture videos (LECTURE_SECS: the "EMT Lectures"
   playlist, incl. Pearls). Both play here in the portal (a pop-up player) so watching can be tracked; a chapter row's
   "Skills Videos (n)" opens that chapter's, the library at the bottom of Course Content lists all of them, and a
   chapter's Lecture button opens its module's lectures (autoplays the next one).

   Tracking (classes with a quiz pass only, see quizzes.js): only seconds actually played count (skipping ahead
   doesn't), and only while this tab is showing. Progress goes to the quiz server (Cloud Functions: videoProgress)
   every 15 seconds, on pause, at the end and on close; the server adds it up and a video counts as Watched at 90%.
   Their saved progress comes with quizStatus (QZ.videos: { id: { pct, done } }).
   Videos are known by their YouTube id everywhere (saved progress, the Cloud Function, Admin). Bunny Stream (Dec 2026):
   BUNNY maps a YouTube id to its Bunny video; one that's in there plays from Bunny, the rest still from YouTube.
   Keep SKILL_VIDEOS + LECTURE_SECS the same as SKILL_VIDEOS + LECTURE_VIDEOS in the Cloud Function (and Admin's
   video lists in app.js).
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
// Her lecture videos: YouTube id → seconds. Which chapter/part each is comes from `chapters` (index.html).
const LECTURE_SECS = {
  'm-ZTSe6wupI': 3493, Z5YHfO0NSWs: 3482, HddCiz9V7kY: 2662, l2veViD9BiU: 3487, F5CjiuspW5g: 2055, QD_7ptEbTXM: 5521,
  wFdRIRDbc1g: 2548, orfVgoLqSU8: 2481, mcamMEbmU7k: 1922, '7B3aZeG1WVk': 5215, '4iHanvDKNWI': 875, '-Vq1ohifAxE': 5581,
  fAszbge9YZM: 790, ejC0WIJ06dQ: 3589, RPyGnTJg7yY: 3781, '1rm6N9ixxhQ': 509, snzXiwCor6g: 3219, dW1flGp7xzw: 2440,
  'l3bN-S-ZXhU': 5229, ZPzffk2WT9s: 2716, Wkq1ZkXHyaY: 3426, '3ybcSPV6s2Q': 1853, 'g7F84Eb-ln8': 2662, sVJpaWpUE5c: 3072,
  yAzFPC36jOg: 4328, SyMZrocegpI: 5194, xe3WyVyelRM: 3105, FnXntNRGYsQ: 2547, CQysGEkV4Ak: 3152, tBC75XEEQlE: 2425,
  'XuUD-xKlTJ8': 4273, '9kXTYvqLqjs': 2709, 'Echgi-z5ojI': 1909, '-a1CZ6weLKs': 2806, jlHIFM1m36k: 3769, xuYFkBq357c: 2244,
  oYr4XUWX0L0: 3108, M6aCoemSHsQ: 6334, AhwHctaaZN4: 2543, faB3GQuQzB8: 3059, am2GThd92d4: 1671, BzpKpWSBLhI: 2432,
  Y_s6CDa5Tkc: 2934, 'u5Vk2-z5mnE': 4424 };
// Bunny Stream: the library, and YouTube id → Bunny video id (filled in as the uploads finish).
const BUNNY_LIB = '851002';
const BUNNY = {
  '-Vq1ohifAxE': 'c390cd9e-e563-4e8c-9f91-4017c5bd253c', '-a1CZ6weLKs': 'cc9bea81-7a96-42b4-aa93-95625d1fc2ab', '1rm6N9ixxhQ': 'b791fb5b-04a7-4134-b973-a40747d32c78',
  '3ybcSPV6s2Q': '412d52a3-f563-4c71-b4d0-a0ea637d83bc', '4iHanvDKNWI': 'fd7ca0f4-c971-4edc-b54d-2d76c6266d49', '7B3aZeG1WVk': '075fa92c-bc7d-4a8b-baf8-2c5e1dbcbcf7',
  '9kXTYvqLqjs': '0ac897e7-f545-417f-ad3a-e4df06a9bf34', 'AbJSE6W26eQ': '4757e5eb-a8d8-41f1-b927-b3d37db84a29', 'AhwHctaaZN4': '63becfcd-da4d-479f-8899-316e7296b324',
  'BzpKpWSBLhI': '44c11e54-7c4d-4ccc-a65f-cbdce7a6f881', 'CQysGEkV4Ak': 'bc4cabef-df52-4b5a-861b-d6095914a8a6', 'Ea-c5Bzt1wI': '0d5235c7-8976-454b-b1cf-083233788ce0',
  'Echgi-z5ojI': '58d2df51-2ca7-4a0d-a5c0-4c1b5239dd7b', 'F5CjiuspW5g': '6ea8d0ba-104f-46aa-ae3d-bc17032f3b95', 'FCsajhwDVoo': 'e9e18e3e-5d42-4b8a-9b9a-82923ae0e184',
  'FOvqFnYsnuo': '72a63412-7687-44ee-8ab8-b22bf5fd7de4', 'FnXntNRGYsQ': '6e0767aa-d972-4ad1-bf1a-de2d90e6d01e', 'HddCiz9V7kY': 'f4362e3e-4459-4ad3-a128-d00122a796ac',
  'IeVSHa4Mdms': '3c167fc3-76b6-4abf-bc49-b5ef67d336e9', 'M6aCoemSHsQ': '0f3ec7c6-dd8b-4d78-9383-719c0a162958', 'MMZPEmha0uE': '5129b964-3527-44fa-9a68-ba6cce914661',
  'OLFiSF4edAU': '2afb3081-86f4-444b-8476-12d3fb6bbe3d', 'OqewLlgGySk': '39dfe381-c16a-42c2-afb3-72b1f207571c', 'PMEEp97zrP4': '26354661-429a-478e-a21c-f56e070c1586',
  'QD_7ptEbTXM': '6c2fd778-097b-4735-a5c0-00eddc7fd731', 'RPyGnTJg7yY': 'cd210fcc-1e36-4e85-9507-ce269343e405', 'RxCKXLKsDBY': '8a83b6ad-477d-4bd3-95ff-7418e7f3aad6',
  'SyMZrocegpI': 'ef24dbdd-a06f-419b-91bb-1fd7022d8c77', 'W_GdnvB934M': 'e0e70140-1260-4caf-8ee7-398be0598c1d', 'Wkq1ZkXHyaY': 'a69b6db6-c3f3-41bd-9c08-aae144586fab',
  'XuUD-xKlTJ8': 'e6320867-e31d-4a73-b7b5-1e1a9d5222d6', 'YYuIKc9iyH0': 'c1b8e142-c174-4313-a636-c79f38e693e7', 'Y_s6CDa5Tkc': '945091cd-7662-413b-b711-9f6421ad7c16',
  'Z5YHfO0NSWs': '38650f66-d01e-4f53-babe-6b992cedd763', 'ZPzffk2WT9s': 'cbcafaa9-5cf5-48b0-9c3f-b9eaa56d9052', 'ZpEXOuHQ3kg': 'af31f0cb-4a51-4570-8164-37a500a47ff9',
  'am2GThd92d4': '3be5f4cb-a4ab-4c6b-88ee-beb26de5495c', 'dW1flGp7xzw': 'd4e7af43-3556-417f-ac8e-c76ab94d4e64', 'ejC0WIJ06dQ': '009d3ac3-d06b-43b4-916d-fe785afe8546',
  'etNGDON3Cw8': 'ec87bca9-6638-412d-9420-f05802701acd', 'fAszbge9YZM': 'acc06fc0-1d7b-448d-91cf-2f6610609412', 'faB3GQuQzB8': '8381cc40-2a20-41be-b66b-9127f9ff5ac9',
  'g7F84Eb-ln8': '14bd7cc6-5f1a-418b-a006-d0be79f00f44', 'gme4wyrtQis': '3697cea2-8dc4-43ad-8be5-a6160af6531f', 'iO8r2E9hvRk': '13ce4748-a3e7-4d50-8405-f59c2b9326a8',
  'jlHIFM1m36k': '53b4945b-c62f-4edc-a2ab-f4873237687c', 'kPFUUgDqwRA': 'f7b1bf24-175e-4143-b50f-56fc65f47970', 'l2veViD9BiU': '67e4d75a-a157-4073-bb5e-72fa99becc25',
  'l3bN-S-ZXhU': '2f4279be-e8f2-48c8-b601-3ae62419998a', 'm-ZTSe6wupI': '59ef5d09-719d-4005-a30b-773520a47125', 'mcamMEbmU7k': '434a711a-c4da-4bf2-b90d-b3ad301a39a6',
  'oYr4XUWX0L0': '9f67d96f-2b03-457d-96fb-4c0ab317cdaa', 'orfVgoLqSU8': 'fb6d93e7-29a4-4f65-95c4-4ecb8c4ba234', 'rz1T_OR53qc': '43367620-79f5-460d-b88a-11aca01ea7c8',
  'sVJpaWpUE5c': '73efabff-9b43-4b6a-aec7-bd27dc55b4be', 'snzXiwCor6g': '8cce1154-d9d0-4665-a3cb-9fb57b8e60d6', 'tBC75XEEQlE': 'bc94b116-6705-43f7-af16-30ee234742e2',
  'u5Vk2-z5mnE': 'ee0e804e-a40b-4ee4-9b35-9e7bf3577f89', 'wA2iKXuOPnc': '80195d6c-0ca9-4f24-82d5-759fa66c2385', 'wFdRIRDbc1g': '751c3294-8625-4e6c-a27f-3465fdb662d1',
  'xe3WyVyelRM': '5750e816-7b37-4b42-93a9-beab6e910c37', 'xuYFkBq357c': 'c4ffc4cd-c158-4949-b56a-3df9fa1472dc', 'yAzFPC36jOg': '7d5aa07e-1775-4cba-bfcd-4f189c2c7de6' };
const SV_WATCHED = 90; // % played that counts as watched (the server decides; this is only for the screen)
// The lectures in course order: { id, ch, title, chip, sub, secs, mod } (built from `chapters` the first time it's asked).
let LECTURES_ = null;
function lcList(){
  if(LECTURES_) return LECTURES_;
  if(typeof chapters === 'undefined') return [];
  LECTURES_ = [];
  chapters.forEach(c => (c.lectures || []).forEach(l => {
    const id = typeof hmYtId === 'function' ? hmYtId(l.url) : '';
    if(!LECTURE_SECS[id]) return;
    const part = /^Part/i.test(l.label) ? l.label : /Pearls/i.test(l.label) ? 'Pearls' : '';
    const mod = (typeof modules !== 'undefined' ? modules : []).find(m => c.n >= m.range[0] && c.n <= m.range[1]);
    LECTURES_.push({ id, ch: c.n, secs: LECTURE_SECS[id], mod: mod ? mod.num : 0,
      title: `Chapter ${c.n}: ${c.name}${part ? ` (${part})` : ''}`,
      chip: part || 'Lecture', // (the buttons only ever show one chapter's: "Lecture" / "Pearls" / "Part 2")
      sub: part === 'Pearls' ? 'Chapter Pearls' : 'Lecture' });
  }));
  return LECTURES_;
}
// Any video by YouTube id (skills or lecture), in the shape the player uses.
function vidOf(id){
  const s = SKILL_VIDEOS.find(x => x.id === id);
  if(s) return { id, secs: s.secs, title: s.title, chip: s.title, sub: `Chapter ${s.ch} skills video` };
  return lcList().find(x => x.id === id) || null;
}
const lcCounts = () => { const l = lcList(); return { done: l.filter(v => svState(v.id).done).length, total: l.length }; };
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
      <div class="sv-row-r">${st.done ? `<span class="sv-watched">Watched</span><button type="button" class="hm-btn ghost" onclick="svOpenFromLib('${v.id}')">Rewatch</button>`
        : `<button type="button" class="hm-btn" onclick="svOpenFromLib('${v.id}')">${part ? 'Continue' : 'Watch'}</button>`}</div></div>`;
  }).join('');
  box.innerHTML = `<section class="sv-lib ${svOpenLib ? 'open' : ''}">
    <button type="button" class="hm-mod-head" aria-expanded="${svOpenLib}" onclick="svToggleLib()">
      <span class="hm-num sv-num"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="15" height="14" rx="2"/><path d="M17 10l5-3v10l-5-3"/></svg></span>
      <span class="hm-mod-t"><b>Skills Video Library</b></span>
      ${tracked ? `<span class="hm-mod-sum"><span>${c.done} of ${c.total} watched</span><span class="hm-bar"><i style="width:${Math.round(c.done / c.total * 100)}%"></i></span></span>` : ''}
      <svg class="hm-caret" viewBox="0 0 24 24" aria-hidden="true" style="${svOpenLib ? 'transform:rotate(180deg)' : ''}"><path d="M6 9l6 6 6-6"/></svg><svg class="hm-lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg></button>
    <div ${svOpenLib ? '' : 'hidden'}>${rows}</div></section>`;
  lcPaint();
  if(typeof qzPaintProgress_ === 'function' && tracked) qzPaintProgress_();
}
// Lecture buttons on the chapter rows ([data-lc], index.html hmLinks_): a check once watched, "n%" while part-way.
function lcPaint(){
  const tracked = svTracked();
  document.querySelectorAll('[data-lc]').forEach(el => {
    const st = tracked ? svState(el.dataset.lc) : { pct: 0, done: false };
    el.classList.toggle('lc-done', !!st.done);
    const pc = el.querySelector('.lc-pct'); if(pc) pc.textContent = !st.done && st.pct > 0 ? st.pct + '%' : '';
  });
}
// The progress card's Skills videos box: scroll down to the library and open it if it's folded (remembered, like its header).
function svJumpToLib(){
  if(!svOpenLib) svToggleLib();
  const box = document.getElementById('svLibrary'); if(box) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function svToggleLib(){ if(document.body.classList.contains('fc-gate') && typeof fcNeedFirst_ === 'function'){ fcNeedFirst_(); return; } svOpenLib = !svOpenLib; try { localStorage.setItem('svLibOpen', svOpenLib ? '1' : '0'); } catch(e){} svPaint(); }

/* ---------- The player (pop-up) ---------- */
// SVP: { list: [ids], id, kind: 'yt' | 'bunny', player, t / tAt (Bunny: last reported second, and when), ranges: [[a, b]…]
// (this visit, not yet saved), last, timer, sinceSave, next (autoplay timer) }
let SVP = null;
function svOpenChapter(n){
  const list = SKILL_VIDEOS.filter(v => v.ch === n).map(v => v.id);
  if(!list.length) return;
  svOpen(list.find(id => !svState(id).done) || list[0], list, { auto: true });
}
// From the Skills Video Library: all 19 as one scrollable row of buttons under the video, no autoplay.
function svOpenFromLib(id){ svOpen(id, SKILL_VIDEOS.map(v => v.id), { scroll: true }); }
// A chapter's Lecture button: just that lecture. A chapter with more than one (Pearls, Parts 1-3) gets its parts as
// buttons under the player, and the next part plays on its own (never into another chapter).
// Ch 34 (OB) and Ch 38 (MCIM): the chapter's Note pops up the first time (OK, I understand → the lecture), then never
// again on this device. The Note button on the chapter still opens it any time.
function svOpenLecture(id){
  const v = lcList().find(x => x.id === id);
  if(!v) return;
  const go = () => svOpen(id, lcList().filter(x => x.ch === v.ch).map(x => x.id), { auto: true });
  const key = typeof CHAPTER_INFO_KEYS !== 'undefined' ? CHAPTER_INFO_KEYS[v.ch] : null;
  let seen = true;
  try { seen = !key || localStorage.getItem('lcNoteOk_' + v.ch) === '1'; } catch(e){}
  if(seen) return go();
  showInfoModal(key, () => { try { localStorage.setItem('lcNoteOk_' + v.ch, '1'); } catch(e){} go(); });
}
// list: the buttons under the player (none if just one); opts.auto: the next one plays when one ends; opts.scroll: one
// sideways-scrolling row (the library's 19).
function svOpen(id, list, opts = {}){
  if(SVP) svClose();
  if(!vidOf(id)) return;
  SVP = { list: list || [id], id, auto: !!opts.auto, ranges: [], last: null, sinceSave: 0, timer: null, player: null, kind: null, playing: false, t: 0 };
  const ov = document.createElement('div');
  ov.className = 'sv-overlay';
  ov.id = 'svOverlay';
  ov.innerHTML = `<div class="sv-box" role="dialog" aria-modal="true" aria-labelledby="svTitle">
      <div class="sv-head"><b id="svTitle"></b><button type="button" class="sv-x" onclick="svClose()" aria-label="Close">×</button></div>
      <div class="sv-player" id="svPlayerBox"></div>
      <div class="sv-foot"><div class="sv-prog" id="svProg"></div><div class="sv-list${opts.scroll ? ' scroll' : ''}" id="svList"></div>
</div></div>`;
  ov.addEventListener('click', e => { if(e.target === ov) svClose(); });
  document.body.appendChild(ov);
  document.addEventListener('keydown', svKey_);
  svStart_(id);
}
function svKey_(e){ if(e.key === 'Escape') svClose(); }
// The player scripts, once each: YouTube's iframe API, and Player.js for Bunny's player.
function svLoadApi_(then){
  if(window.YT && window.YT.Player) return then();
  (window.svApiWaiting = window.svApiWaiting || []).push(then);
  if(document.getElementById('svApi')) return;
  const prev = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => { if(prev) prev(); (window.svApiWaiting || []).splice(0).forEach(f => f()); };
  const s = document.createElement('script'); s.id = 'svApi'; s.src = 'https://www.youtube.com/iframe_api';
  document.head.appendChild(s);
}
function svLoadBunnyApi_(then){
  if(window.playerjs) return then();
  (window.svBunnyWaiting = window.svBunnyWaiting || []).push(then);
  if(document.getElementById('svBunnyApi')) return;
  const s = document.createElement('script'); s.id = 'svBunnyApi'; s.src = 'https://assets.mediadelivery.net/playerjs/player-0.1.0.min.js'; // (a fixed version, not "latest", with its tamper check)
  s.integrity = 'sha384-FzNVGZdy6ImmE/3LFewUFSxAVlmjM0wP4aKlUJYalPvzGkIEva94s2WZgmeQPVvC'; s.crossOrigin = 'anonymous';
  s.onload = () => (window.svBunnyWaiting || []).splice(0).forEach(f => f());
  document.head.appendChild(s);
}
function svDropPlayer_(){
  if(!SVP) return;
  clearTimeout(SVP.next);
  try{ if(SVP.kind === 'yt' && SVP.player && SVP.player.destroy) SVP.player.destroy(); }catch(e){}
  try{ if(SVP.kind === 'bunny' && SVP.player && SVP.player.off) ['play', 'pause', 'ended', 'timeupdate'].forEach(ev => SVP.player.off(ev)); }catch(e){}
  SVP.player = null; SVP.playing = false; SVP.t = 0; SVP.tAt = 0; SVP.hooked = false; SVP.paused = null;
  const box = document.getElementById('svPlayerBox'); if(box) box.innerHTML = '';
}
function svStart_(id){
  if(!SVP) return;
  svDropPlayer_();
  SVP.id = id; SVP.ranges = []; SVP.last = null; SVP.sinceSave = 0;
  const v = vidOf(id), box = document.getElementById('svPlayerBox');
  document.getElementById('svTitle').innerHTML = `${svEsc(v.title)}<small>${svEsc(v.sub)}</small>`;
  svPaintFoot_();
  if(BUNNY[id]){
    SVP.kind = 'bunny';
    box.innerHTML = `<iframe id="svBunny" src="https://player.mediadelivery.net/embed/${BUNNY_LIB}/${BUNNY[id]}?autoplay=true&preload=true&rememberPosition=true"
      title="${svEsc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    svLoadBunnyApi_(() => {
      if(!SVP || SVP.id !== id) return;
      const p = new playerjs.Player(document.getElementById('svBunny'));
      SVP.player = p;
      // (Bunny's player drops listeners added before it's ready, and it autoplays, so the tick hooks them once
      // p.isReady (svHookBunny_) and also asks it each second where it is and whether it's paused.)
    });
  }else{
    SVP.kind = 'yt';
    box.innerHTML = '<div id="svPlayerEl"></div>';
    svLoadApi_(() => {
      if(!SVP || SVP.id !== id) return;
      SVP.player = new YT.Player('svPlayerEl', { videoId: id, playerVars: { rel: 0, modestbranding: 1, playsinline: 1, autoplay: 1 },
        events: { onStateChange: svState_ } });
    });
  }
  clearInterval(SVP.timer);
  SVP.timer = setInterval(svTick_, 1000);
}
// After one ends: the next in the list that isn't watched yet (else simply the next), a moment later.
function svNext_(){
  if(!SVP || !SVP.auto || SVP.list.length < 2) return;
  const at = SVP.list.indexOf(SVP.id), rest = SVP.list.slice(at + 1);
  const go = rest.find(x => !svState(x).done) || rest[0];
  if(!go) return;
  clearTimeout(SVP.next);
  SVP.next = setTimeout(() => { if(SVP && SVP.id === SVP.list[at]) svStart_(go); }, 1500);
}
function svPaintFoot_(){
  if(!SVP) return;
  const st = svState(SVP.id), prog = document.getElementById('svProg'), list = document.getElementById('svList');
  if(prog) prog.innerHTML = ''; // (Dec 22: no watched % / bar under the player; the chapter rows and progress card show it)
  if(list) list.innerHTML = SVP.list.length < 2 ? '' : SVP.list.map(id => { const v = vidOf(id);
    return `<button type="button" class="sv-chip ${id === SVP.id ? 'on' : ''} ${svState(id).done ? 'done' : ''}" onclick="svSwitch('${id}')" title="${svEsc(v.title)}">${svEsc(v.chip)}</button>`; }).join('');
  // (the library's one long row: bring the playing one into view)
  const on = list && list.classList.contains('scroll') && list.querySelector('.sv-chip.on');
  if(on) list.scrollLeft = on.offsetLeft - (list.clientWidth - on.offsetWidth) / 2;
}
function svSwitch(id){ if(!SVP || id === SVP.id) return; svSave_(); svStart_(id); }
// Every second while it's playing and this tab is showing: the stretch since the last second counts (a jump means
// they skipped, which doesn't). Up to 2× speed counts.
function svTick_(){
  if(!SVP || !SVP.player) return;
  let playing = false, t = null;
  if(SVP.kind === 'yt'){
    if(!SVP.player.getPlayerState) return;
    playing = SVP.player.getPlayerState() === 1;
    if(playing) t = SVP.player.getCurrentTime();
  }else{
    const p = SVP.player;
    if(!p.isReady) return;
    if(!SVP.hooked) svHookBunny_(p);
    p.getCurrentTime(v => { if(SVP && SVP.player === p){ SVP.t = Number(v) || 0; SVP.tAt = Date.now(); } });
    p.getPaused(v => { if(SVP && SVP.player === p) SVP.paused = !!v; });
    playing = SVP.paused === false && !!SVP.tAt && Date.now() - SVP.tAt < 2500; t = SVP.t;
  }
  playing = playing && !document.hidden;
  if(!playing) t = null;
  if(playing && SVP.last != null && t > SVP.last && t - SVP.last <= 2.6) { svAdd_(SVP.last, t); SVP.sinceSave++; }
  SVP.last = t;
  if(SVP.sinceSave >= 15) svSave_();
}
function svHookBunny_(p){
  SVP.hooked = true;
  p.on('timeupdate', d => { if(SVP && SVP.player === p && d){ SVP.t = Number(d.seconds) || 0; SVP.tAt = Date.now(); } });
  p.on('pause', () => { if(SVP && SVP.player === p){ SVP.paused = true; svSave_(); } });
  p.on('play', () => { if(SVP && SVP.player === p) SVP.paused = false; });
  p.on('ended', () => { if(SVP && SVP.player === p){ SVP.paused = true; svSave_(); svNext_(); } });
}
function svAdd_(a, b){
  const r = SVP.ranges; r.push([a, b]); r.sort((x, y) => x[0] - y[0]);
  const out = [];
  r.forEach(x => { const l = out[out.length - 1]; if(l && x[0] <= l[1] + 1) l[1] = Math.max(l[1], x[1]); else out.push([x[0], x[1]]); });
  SVP.ranges = out;
}
function svState_(e){ if(e.data === 2 || e.data === 0) svSave_(); if(e.data === 0) svNext_(); } // (YouTube paused / ended: save now)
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
  svDropPlayer_();
  SVP = null;
  const ov = document.getElementById('svOverlay'); if(ov) ov.remove();
  document.removeEventListener('keydown', svKey_);
}
// Leaving the tab: save what's played so far.
document.addEventListener('visibilitychange', () => { if(document.hidden && SVP) svSave_(); });
document.addEventListener('DOMContentLoaded', svPaint);
