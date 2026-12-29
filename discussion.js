/* =========================================================
   DISCUSSION BOARD (Student Portal → Resources → Discussion Board; Phase 4)
   One board per class, current (Active, full access) students only. Posts and replies are live right away; anonymous
   shows "Anonymous classmate" to classmates (Bella and Nick always see the real name in Admin). Photos are shrunk here
   before they're sent. Tag an instructor / Report email Bella and Nick right away (the quiz server + Admin script).
   Server: the Cloud Function (QZ_FN_URL through quizzes.js qzPost_): discList, discThread, discPost, discReply, discFlag,
   discDelete, discPhoto. The Resources panel (#discPanel: the 4 newest posts) shows once the quiz status says this class gets portal features
   (discAfterStatus, called by quizzes.js qzLoad). New replies: how many replies each opened post had is kept in this
   browser (localStorage elevateDiscSeen:<email>); more now = new.
   ========================================================= */
const DISC = { threads: null, open: null, topic: 'all', view: 'list', busy: false, photos: {} };
const DISC_TOPIC_NAMES = { general: 'General', aw: 'Academy Week' };
// The board's note (from the JB Learning discussion board, with Tag an instructor added): top of the board.
const DISC_NOTE = 'This is a space for students to connect with classmates, ask questions to one another, share study tips, and form study groups. Participation is optional and this space is student-led. This space isn’t monitored regularly by instructors. If you need an instructor, use <b>Tag an instructor</b> on your post, come to a review session, or email us.';
const discTopicName = t => DISC_TOPIC_NAMES[t] || (/^m\d$/.test(t) ? 'Module ' + t.slice(1) : t);
const discEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const discSeenKey = () => 'elevateDiscSeen:' + String(siteEmail || '').toLowerCase();
function discSeen(){ try{ return JSON.parse(localStorage.getItem(discSeenKey()) || '{}'); }catch(e){ return {}; } }
function discMarkSeen(id, n){ try{ const s = discSeen(); s[id] = n; localStorage.setItem(discSeenKey(), JSON.stringify(s)); }catch(e){} }
const discNew = t => { const s = discSeen(); return s[t.id] != null && t.replies > s[t.id] ? t.replies - s[t.id] : 0; };
function discAgo(ms){
  const m = Math.round((Date.now() - ms) / 60000);
  if(m < 1) return 'just now'; if(m < 60) return m + ' min ago';
  const h = Math.round(m / 60); if(h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago');
  const d = Math.round(h / 24); if(d < 7) return d + (d === 1 ? ' day ago' : ' days ago');
  return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
const discText = s => discEsc(s).replace(/\n/g, '<br>');

/* ---------- The Resources panel: the sections (Module 1–5, General, Academy Week); a row opens the board on it ---------- */
// (Dec 28: the board's list is asked for at the same time as the scores, discEarly, instead of after them; this then just
// shows it. The quiz server turns the list down for classes without the board, and then the panel stays hidden.)
let discListP = null;
function discEarly(){ discListP = siteAccess === 'full' ? qzPost_({ type: 'discList' }).catch(() => null) : null; }
async function discAfterStatus(){
  const panel = document.getElementById('discPanel'), wrap = document.getElementById('rsPanels');
  if(!panel) return;
  const on = QZ && !QZ.off && !QZ.failed && siteAccess === 'full';
  panel.style.display = on ? '' : 'none';
  if(wrap) wrap.classList.toggle('solo', !on);
  if(!on) return;
  const early = discListP; discListP = null;
  try{ DISC.threads = ((early && await early) || await qzPost_({ type: 'discList' })).threads || []; }catch(err){ console.error('discList:', err); return; }
  discCardLine();
}
function discCardLine(){
  const el = document.getElementById('discPanelList'); if(!el || !DISC.threads) return;
  const mods = (typeof modules !== 'undefined' ? modules : []);
  const secs = mods.map(m => ({ t: 'm' + m.num, name: 'Module ' + m.num, sub: m.name })).concat([{ t: 'general', name: 'General', sub: 'Anything else' }, { t: 'aw', name: 'Academy Week', sub: 'Prep, study groups, questions' }]);
  el.innerHTML = '<div class="disc-secs">' + secs.map(x => {
    const list = DISC.threads.filter(t => t.topic === x.t), n = list.reduce((a, t) => a + discNew(t), 0), last = list.length ? Math.max(...list.map(t => t.lastAt || 0)) : 0;
    return `<button type="button" class="disc-sec" onclick="discOpen('topic', '${x.t}')"><span class="disc-sec-t"><b>${discEsc(x.name)}</b><span>${discEsc(x.sub)}</span></span>
      <span class="disc-sec-n">${n ? `<b class="disc-sec-new">${n} new</b>` : ''}<span>${list.length} post${list.length === 1 ? '' : 's'}${last ? ' · ' + discAgo(last) : ''}</span></span></button>`;
  }).join('') + '</div>';
}

/* ---------- The board (full screen, over the portal) ---------- */
function discOpen(view, id){
  DISC.view = 'list'; DISC.open = null;
  let w = document.getElementById('discWrap');
  if(!w){ w = document.createElement('div'); w.id = 'discWrap'; w.className = 'disc-wrap'; document.body.appendChild(w); w.addEventListener('click', discClick); }
  w.style.display = 'flex'; document.body.classList.add('disc-on');
  if(view === 'thread' && id) return discOpenThread(id);
  if(view === 'topic' && id) DISC.topic = id;
  else if(view === 'new' || !view) DISC.topic = 'all';
  if(view === 'new'){ DISC.view = 'new'; discDraw(); discChapters(); return; }
  discDraw(); discLoad();
}
function discClose(){ const w = document.getElementById('discWrap'); if(w) w.style.display = 'none'; document.body.classList.remove('disc-on'); discCardLine(); qzPost_({ type: 'discList' }).then(r => { DISC.threads = r.threads || []; discCardLine(); }).catch(() => {}); }
async function discLoad(){
  try{ DISC.threads = (await qzPost_({ type: 'discList' })).threads || []; }catch(err){ DISC.err = err.message; }
  discDraw();
}
function discDraw(){
  const w = document.getElementById('discWrap'); if(!w) return;
  const head = `<div class="disc-top"><button type="button" class="disc-back" data-d="${DISC.view === 'list' ? 'close' : 'list'}">← ${DISC.view === 'list' ? 'Back to Resources' : 'All posts'}</button>
    <b class="disc-title">Discussion Board</b><span class="disc-class">${discEsc(siteCohortName || '')}</span></div>`;
  let body = '';
  if(DISC.view === 'new') body = discNewForm();
  else if(DISC.view === 'thread') body = discThreadView();
  else body = discListView();
  w.innerHTML = `<div class="disc-panel">${head}<div class="disc-body">${body}</div></div>`;
  if(DISC.view === 'thread') discLoadPhotos();
}
function discListView(){
  const topics = ['all', 'm1', 'm2', 'm3', 'm4', 'm5', 'general', 'aw'];
  const bar = `<div class="disc-bar"><div class="disc-topics">${topics.map(t => `<button type="button" class="disc-tb ${DISC.topic === t ? 'on' : ''}" data-d="topic" data-t="${t}">${t === 'all' ? 'All' : /^m\d$/.test(t) ? `<span class="disc-tf">${discTopicName(t)}</span><span class="disc-ts">Mod ${t.slice(1)}</span>` : discTopicName(t)}</button>`).join('')}</div>
    <button type="button" class="disc-btn orange" data-d="new">New post</button></div>`;
  const note = `<div class="disc-note">${DISC_NOTE}</div>`;
  if(DISC.threads === null) return note + bar + '<p class="disc-muted">Loading…</p>';
  const list = DISC.threads.filter(t => DISC.topic === 'all' || t.topic === DISC.topic);
  if(!list.length) return note + bar + `<p class="disc-muted">${DISC.err ? discEsc(DISC.err) : 'No posts here yet. Ask a question or start a conversation with your classmates.'}</p>`;
  return note + bar + `<div class="disc-list">${list.map(t => { const n = discNew(t);
    return `<button type="button" class="disc-item" data-d="thread" data-id="${t.id}">
      <span class="disc-item-t">${n ? '<i class="disc-dot" aria-label="new replies"></i>' : ''}${discEsc(t.title)}</span>
      <span class="disc-item-x">${discEsc(t.excerpt)}${t.excerpt.length >= 160 ? '…' : ''}</span>
      <span class="disc-meta">${discEsc(t.by)}${t.instructor ? ' · Instructor' : ''} · ${discTopicName(t.topic)}${t.chapter ? ' · Ch ' + t.chapter : ''} · ${t.replies} repl${t.replies === 1 ? 'y' : 'ies'}${n ? ` <b>(${n} new)</b>` : ''} · ${discAgo(t.lastAt)}</span></button>`; }).join('')}</div>`;
}
function discNewForm(){
  const mods = (typeof modules !== 'undefined' ? modules : []);
  const topicOpts = mods.map(m => `<option value="m${m.num}">Module ${m.num}: ${discEsc(m.name)}</option>`).join('') + '<option value="general">General</option><option value="aw">Academy Week</option>';
  return `<div class="disc-form"><h3>New post</h3>
    <label>Title<input id="discT" maxlength="150" placeholder="What's your question or topic?"></label>
    <div class="disc-row2"><label>Topic<select id="discTopic" onchange="discChapters()">${topicOpts}</select></label>
      <label><span>Chapter <span class="disc-muted">(optional)</span></span><select id="discCh"></select></label></div>
    <label>Post<textarea id="discB" rows="4" maxlength="4000"></textarea></label>
    <p class="disc-err" id="discErr" hidden></p>
    <div class="disc-foot"><label class="disc-file">Add a photo <span class="disc-muted">(optional)</span><input type="file" id="discPh" accept="image/*"></label>
      <span class="disc-checks"><label class="disc-check"><input type="checkbox" id="discAnon"> Post anonymously <span class="disc-muted">(instructors can still see who posted)</span></label>
      <label class="disc-check"><input type="checkbox" id="discTagNow"> Tag an instructor <span class="disc-muted">(Bella and Nick get an email)</span></label></span>
      <div class="disc-btns"><button type="button" class="disc-btn ghost" data-d="list">Cancel</button><button type="button" class="disc-btn" data-d="post" ${DISC.busy ? 'disabled' : ''}>${DISC.busy ? 'Posting…' : 'Post'}</button></div></div></div>`;
}
function discChapters(){
  const ts = document.getElementById('discTopic');
  if(ts && !ts.dataset.set){ ts.dataset.set = '1'; if(DISC.topic && DISC.topic !== 'all') ts.value = DISC.topic; } // (started from a section: that topic)
  const sel = document.getElementById('discCh'), t = (ts || {}).value || '';
  if(!sel) return;
  const mod = (typeof modules !== 'undefined' ? modules : []).find(m => 'm' + m.num === t);
  let html = '<option value="">None</option>';
  if(mod) for(let n = mod.range[0]; n <= mod.range[1]; n++) html += `<option value="${n}">Chapter ${n}</option>`;
  sel.innerHTML = html; sel.disabled = !mod;
}
function discThreadView(){
  const o = DISC.open;
  if(!o) return '<p class="disc-muted">Loading…</p>';
  if(o.err) return `<p class="disc-err">${discEsc(o.err)}</p>`;
  const t = o.thread;
  const who = x => `<span class="disc-by ${x.instructor ? 'ins' : ''}">${discEsc(x.by)}${x.instructor ? ' <span class="disc-ins">Instructor</span>' : ''}</span>`;
  const photo = id => id ? `<div class="disc-photo" data-photo="${id}">${DISC.photos[id] ? `<img src="${DISC.photos[id]}" alt="Attached photo">` : '<span class="disc-muted">Loading photo…</span>'}</div>` : '';
  const acts = (x, rid) => x.instructor ? '' : `<span class="disc-acts">${x.mine ? `<button type="button" class="disc-link" data-d="del" data-r="${rid || ''}">Delete</button>` : `<button type="button" class="disc-link" data-d="report" data-r="${rid || ''}">Report</button>`}</span>`;
  // Tag an instructor / Delete sit top right of the post. "Instructor tagged ✓" stays until Bella or Nick replies (server).
  const tagged = t.tagged || DISC.tagged === t.id;
  return `<article class="disc-post"><div class="disc-post-head"><h2>${discEsc(t.title)}</h2>
      <div class="disc-post-acts">${tagged ? '<button type="button" class="disc-btn ghost small" disabled>Instructor tagged ✓</button>' : '<button type="button" class="disc-btn ghost small" data-d="tag">Tag an instructor</button>'}${acts(t)}</div></div>
      <div class="disc-meta">${who(t)} · ${discTopicName(t.topic)}${t.chapter ? ' · Chapter ' + t.chapter : ''} · ${discAgo(t.at)}</div>
      <div class="disc-text">${discText(t.body)}</div>${photo(t.photo)}</article>
    <div class="disc-replies"><h3>${o.replies.length} repl${o.replies.length === 1 ? 'y' : 'ies'}</h3>
      ${o.replies.map(r => `<div class="disc-reply ${r.instructor ? 'ins' : ''}"><div class="disc-meta">${who(r)} · ${discAgo(r.at)}</div>
        ${r.removed ? '<p class="disc-muted">This reply was removed.</p>' : `<div class="disc-text">${discText(r.body)}</div>${photo(r.photo)}${acts(r, r.id)}`}</div>`).join('')}</div>
    <div class="disc-form disc-replyform"><label>Reply<textarea id="discR" rows="3" maxlength="4000"></textarea></label>
      <p class="disc-err" id="discErr" hidden></p>
      <div class="disc-rrow"><label class="disc-btn ghost small disc-addph">Add photo<input type="file" id="discRPh" accept="image/*" onchange="discPhName(this)"></label><span class="disc-phname" id="discRPhName"></span>
        <label class="disc-check"><input type="checkbox" id="discRAnon"> Reply anonymously</label>
        <button type="button" class="disc-btn" data-d="reply" ${DISC.busy ? 'disabled' : ''}>${DISC.busy ? 'Posting…' : 'Post reply'}</button></div></div>`;
}
// The reply row's Add photo: the chosen file's name beside it.
function discPhName(inp){
  const el = document.getElementById('discRPhName'); if(el) el.textContent = inp.files && inp.files[0] ? inp.files[0].name : '';
}
async function discOpenThread(id){
  DISC.view = 'thread'; DISC.open = null; discDraw();
  try{
    const r = await qzPost_({ type: 'discThread', id });
    DISC.open = r; discMarkSeen(id, r.thread.replies);
  }catch(err){ DISC.open = { err: err.message }; }
  discDraw();
  const p = document.querySelector('.disc-body'); if(p) p.scrollTop = 0;
}
async function discLoadPhotos(){
  for(const el of document.querySelectorAll('[data-photo]')){
    const id = el.dataset.photo; if(DISC.photos[id]) continue;
    try{ DISC.photos[id] = (await qzPost_({ type: 'discPhoto', id })).data; el.innerHTML = `<img src="${DISC.photos[id]}" alt="Attached photo">`; }
    catch(err){ el.innerHTML = '<span class="disc-muted">Couldn’t load the photo.</span>'; }
  }
}
// A photo, shrunk to at most 1400 px on its longest side, as a JPEG data URL (small enough to send and save).
function discPhotoData(input){
  const f = input && input.files && input.files[0];
  if(!f) return Promise.resolve(null);
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => { const k = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      let q = 0.82, d = c.toDataURL('image/jpeg', q); while(d.length > 850e3 && q > 0.4){ q -= 0.12; d = c.toDataURL('image/jpeg', q); } res(d); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('That photo couldn’t be read. Try a JPG or PNG.')); };
    img.src = url;
  });
}
function discShowErr(msg){ const e = document.getElementById('discErr'); if(e){ e.textContent = msg; e.hidden = false; } }
async function discClick(e){
  const b = e.target.closest('[data-d]'); if(!b) return;
  const d = b.dataset.d;
  if(d === 'close') return discClose();
  if(d === 'list'){ DISC.view = 'list'; DISC.open = null; discDraw(); return discLoad(); }
  if(d === 'topic'){ DISC.topic = b.dataset.t; return discDraw(); }
  if(d === 'new'){ DISC.view = 'new'; discDraw(); discChapters(); return; }
  if(d === 'thread') return discOpenThread(b.dataset.id);
  if(d === 'post'){
    const title = document.getElementById('discT').value.trim(), body = document.getElementById('discB').value.trim();
    if(!title || !body) return discShowErr(QZ_ERRORS.discEmpty);
    const keep = { title, body, topic: document.getElementById('discTopic').value, ch: document.getElementById('discCh').value, anon: document.getElementById('discAnon').checked };
    DISC.busy = true; b.disabled = true; b.textContent = 'Posting…';
    try{
      const photo = await discPhotoData(document.getElementById('discPh'));
      const r = await qzPost_({ type: 'discPost', title, body, topic: keep.topic, chapter: keep.ch ? Number(keep.ch) : null, anon: keep.anon, photo });
      if(document.getElementById('discTagNow').checked){ try{ await qzPost_({ type: 'discFlag', kind: 'tag', thread: r.id }); DISC.tagged = r.id; }catch(err){ console.error('discFlag:', err); } }
      DISC.busy = false; DISC.threads = null; return discOpenThread(r.id);
    }catch(err){ DISC.busy = false; b.disabled = false; b.textContent = 'Post'; return discShowErr(err.message); }
  }
  if(d === 'reply'){
    const body = document.getElementById('discR').value.trim(), ph = document.getElementById('discRPh');
    if(!body && !(ph.files && ph.files[0])) return discShowErr('Please write a reply first.');
    DISC.busy = true; b.disabled = true; b.textContent = 'Posting…';
    try{
      const photo = await discPhotoData(ph);
      await qzPost_({ type: 'discReply', thread: DISC.open.thread.id, body, anon: document.getElementById('discRAnon').checked, photo });
      DISC.busy = false; return discOpenThread(DISC.open.thread.id);
    }catch(err){ DISC.busy = false; b.disabled = false; b.textContent = 'Post reply'; return discShowErr(err.message); }
  }
  if(d === 'tag' || d === 'report'){
    const ask = d === 'tag' ? 'Tag an instructor on this post? Bella and Nick will get an email and take a look.'
      : 'Report this to Elevate EMS staff? They’ll get an email and review it. The person who posted it won’t know who reported it.';
    if(!confirm(ask)) return;
    try{ await qzPost_({ type: 'discFlag', kind: d, thread: DISC.open.thread.id, reply: b.dataset.r || null }); b.textContent = d === 'tag' ? 'Instructor tagged ✓' : 'Reported ✓'; b.disabled = true; if(d === 'tag' && !b.dataset.r && DISC.open && DISC.open.thread) DISC.open.thread.tagged = true; }
    catch(err){ alert(err.message); }
    return;
  }
  if(d === 'del'){
    if(!confirm(b.dataset.r ? 'Delete your reply?' : 'Delete your post? Its replies go with it.')) return;
    try{
      await qzPost_({ type: 'discDelete', thread: DISC.open.thread.id, reply: b.dataset.r || null });
      if(b.dataset.r) return discOpenThread(DISC.open.thread.id);
      DISC.view = 'list'; DISC.open = null; DISC.threads = null; discDraw(); return discLoad();
    }catch(err){ alert(err.message); }
  }
}
document.addEventListener('keydown', e => { if(e.key === 'Escape' && document.body.classList.contains('disc-on') && !e.target.closest('textarea,input')) discClose(); });
