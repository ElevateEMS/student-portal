/* =========================================================
   QUIZZES, MODULE EXAMS, GRADES & NREMT PRACTICE (Student Portal)
   Uses exam-player.js (the quiz / exam screen) and practice.js (Study Mode + NREMT Simulation). Neither one ever
   gets answer keys: questions come from the server only when Start is pressed, and the server grades.

   Where things show:
     Course Content → each chapter row: the quiz cell (div[data-qzc="01"…"38"]) + the line under its title
                      (div[data-qzm]); Chapter 12 also the Pharmacology Quiz row (div[data-qz="pharm"])
                    → each module header's "X of N quizzes" ([data-hm-sum]) and its exam row ([data-qze])
                    → the progress card (#hmProgress) and the NREMT Practice tile (#practiceCard)
     Assignments    → the grades bar at the top (#qzGradesCard, "View all grades" pop-up)
                    → Clinical Readiness Quiz card (data-type="quiz", data-qz-card="ride")

   Server: the Cloud Function (QZ_FN_URL; "Elevate EMS Admin/Cloud Functions/functions/index.js"), POST { pass, type, … }.
   pass = the quiz pass the Student Hub script gives at sign-in (siteQzPass; only classes that get quizzes have one: no
   pass = no quizzes). A pass lasts 1 hour: index.html gets a fresh one 5 minutes before (siteQzSchedule_); if a call
   still says "pass" (a computer that was asleep), the page asks the script for a fresh one and tries once more.
     quizStatus → { quizzes: { key: { title, best, tries, passMark, dueText, closed, extended, intro, count } }, practice,
                    exams: { "1": { title, count, minutes, state: notOpen|open|done|retake|closed, opensText, dueText,
                                    extended, score, tries, retake: none|unlocked|used, intro } },
                    weights: { quizzes: 20, exams: 50, final: 30 } }
       keys: "01"…"38" (chapter quizzes, Ch 39 has none), "pharm", "ride". best/score = % or null.
       Deadlines (Admin: Course Details → Deadlines, cohorts/{key}.qzDeadlines): Standard = all coursework (chapter quizzes,
       Pharmacology, Clinical Readiness and the module exams) locks 24 h before Academy Week starts; Custom = each one's
       own date (blank = standard; Clinical Readiness = key "ride"). One student's extension (students/{sid}.qzExt)
       wins: extended: true. closed = its deadline has passed.
     quizStart { quiz } / examStart { module } → { attempt, questions }   (errors: closed, notOpen, openElsewhere,
                    noRetake, limited — shown on the start page)
     quizSubmit { attempt, answers, seconds, timeUp, events } → { score, total, pct, passed, review }  (exams: no review)
     practiceHome → { cats, modules, attempts }      practiceStudy { settings } → { session, questions, label }
     practiceCheck { session, id, value } → { ok, right, ref }     practiceSim → { session, questions }
     practiceSimAnswer { session, id, value } → { stop }           practiceFinish { session, answers, meta } → result
     practiceReview { index } → { mode, questions, answers, result }
   Module exams (Phase 3 Step 4): laptops and iPads only (phones can't start one); the module evaluation first (required,
   anonymous); full screen; examStart { module, device } (device = a random id kept in this browser: an exam stays on the
   device that started it) → questions + saved answers + the server's clock; examSave every minute and when the tab is
   hidden; quizSubmit { exam: true, device, times, events, input }. Exam activity (see EXAM SECURITY below) goes with
   the saves and the answers; the server decides what's a flag. Students only see their score.
   ========================================================= */
let QZ = null; // the last quizStatus answer
const QZ_FN_URL = 'https://us-central1-academy-week-5k7tx.cloudfunctions.net/portal';
const QZ_ERRORS = {
  off: 'Quizzes aren’t open in the portal yet.',
  missing: 'That quiz isn’t available.',
  expired: 'That try has expired. Please start the quiz again.',
  alreadySubmitted: 'That try was already turned in.',
  notYet: 'That isn’t open yet.',
  slow: 'You’re going a little fast. Please wait a minute and try again.',
  pass: 'Please sign in again.',
  cap: 'You’ve reached today’s practice limit (300 questions). It resets at midnight.',
  sessionEnded: 'This practice session ended because a newer one was started (one at a time). Start a new one from NREMT Practice.',
  noReview: 'That one can’t be reviewed.',
  closed: 'This one is closed: its deadline has passed.',
  notOpen: 'This exam isn’t open yet.',
  openElsewhere: 'This exam is already open on another device. You can only take it on one device. If that wasn’t you, or your other device is stuck, contact Elevate EMS staff.',
  noRetake: 'You’ve already taken this exam. A retake has to be unlocked by your instructor.',
  evalFirst: 'Please fill out the module evaluation first.',
  evalEmpty: 'Please answer the first two questions.',
  device: 'This browser can’t start the exam. Please try another browser (Chrome or Safari).',
  limited: 'Quizzes and exams are paused while your portal access is limited.',
  released: 'This exam was moved to another device. Please continue it there.',
  discOff: 'The discussion board is for current students.',
  discEmpty: 'Please add a title and write your post.',
  photo: 'That photo couldn’t be used. Try a smaller JPG or PNG.',
  notYours: 'You can only delete your own posts.',
  moveAsk: 'This exam is open on another device. Use “Continue here” on Course Content to move it to this device.',
  preview: 'Preview only \u2014 quizzes can\u2019t be taken here. Nothing in a staff preview is saved.',
  moveUsed: 'This exam has already been moved to another device once. Continue it on the device you’re using now, or contact Elevate EMS staff.',
};
const qzEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Admin Login preview of a real class (sitePreview, index.html): everything shows, but nothing can be taken or saved.
// The Cloud Function says no too (a preview pass only reads); this just answers first.
const QZ_PREVIEW_READS = ['quizStatus', 'practiceHome', 'discList', 'discThread', 'discPhoto'];
const qzPreview_ = () => typeof sitePreview !== 'undefined' && !!sitePreview;
function qzPreviewStop_(){
  if(!qzPreview_()) return false;
  qxNotice_('Preview only', QZ_ERRORS.preview);
  const o = document.getElementById('qxEval'); if(o) o.style.zIndex = '10001'; // (above NREMT Practice's screen)
  return true;
}
async function qzPost_(body, again){
  if(qzPreview_() && !QZ_PREVIEW_READS.includes(body.type)){ const e = new Error(QZ_ERRORS.preview); e.code = 'preview'; throw e; }
  if(!siteQzPass){
    if(body.type === 'quizStatus') return { off: true, quizzes: {}, exams: {} }; // (a class without quizzes, or staff preview)
    throw new Error(QZ_ERRORS.off);
  }
  const res = await fetch(QZ_FN_URL, { method: 'POST', body: JSON.stringify(Object.assign({ pass: siteQzPass }, body)) });
  const data = await res.json();
  if(data.status === 'error' && data.message === 'pass' && !again && siteLoginToken){
    // The quiz pass ran out (12 hours): a fresh one from the script, then once more.
    siteApplySession_(await sitePost_({ type: 'resumeSession', token: siteLoginToken, email: siteEmail }));
    return qzPost_(body, true);
  }
  if(data.status === 'error'){ const e = new Error(qzErrText_(data.message)); e.code = data.message; throw e; }
  return data;
}
// The server's code word → what the student reads (practice's cap words carry how many questions are left today).
function qzErrText_(m){
  const left = String(m || '').match(/^cap(Sim|Left):(\d+)$/);
  if(left && left[1] === 'Sim') return `A simulation uses 120 questions, and you have ${left[2]} of today’s 300 left. Try Study Mode, or come back tomorrow (it resets at midnight).`;
  if(left) return `You have ${left[2]} practice questions left today (out of 300). Pick ${left[2]} or fewer, or come back tomorrow.`;
  return QZ_ERRORS[m] || m || 'Something went wrong. Please try again.';
}

// After sign-in (and after every quiz / exam): load the student's scores and fill every row, the Grades card and the
// Clinical Readiness card.
// The last answer is kept in this browser (QZ_CACHE_KEY, with their email and class), so a reload draws the progress
// card, tiles, grades and exam rows right away instead of the page without them; the fresh answer replaces it a moment
// later. While the saved copy shows (body.qz-stale), Start / Retake / Resume buttons are greyed out. Logging out (or a
// sign-in that didn't work) clears it: siteClearLogin in index.html. Classes without quizzes never get one.
const QZ_CACHE_KEY = 'elevateQzCache';
function qzFromCache(){
  let c = null;
  try{ c = JSON.parse(localStorage.getItem(QZ_CACHE_KEY) || 'null'); }catch(e){ c = null; }
  if(!c || !c.data || c.email !== siteEmail || c.cohort !== siteCohort) return;
  QZ = c.data; QZ.cached = true;
  document.body.classList.add('qz-stale');
  qzPaint();
}
let qzLastLoad = 0;
let qzRetry = 0; // (Dec 28: a failed load is tried again after 3 s, 6 s, 9 s before giving up)
async function qzLoad(){
  const myGeneration = siteLoginGeneration;
  qzLastLoad = Date.now();
  try{
    const data = await qzPost_({ type: 'quizStatus', device: qxDevice_() }); // (device: the server notes a portal opened elsewhere during an exam)
    if(myGeneration !== siteLoginGeneration) return;
    QZ = data; qzRetry = 0;
    document.body.classList.remove('qz-stale');
    if(typeof discAfterStatus === 'function') discAfterStatus(); // (the Resources page's Discussion Board card)
    try{
      if(data.off) localStorage.removeItem(QZ_CACHE_KEY);
      else localStorage.setItem(QZ_CACHE_KEY, JSON.stringify({ email: siteEmail, cohort: siteCohort, at: Date.now(), data }));
    }catch(e){}
  }catch(err){
    console.error('qzLoad error:', err);
    if(qzRetry < 3 && myGeneration === siteLoginGeneration){
      qzRetry++;
      setTimeout(() => { if(myGeneration === siteLoginGeneration) qzLoad(); }, 3000 * qzRetry);
      return; // (the placeholders / saved copy stay up meanwhile)
    }
    if(!QZ) QZ = { quizzes: {}, exams: {}, failed: true };
  }
  qzPaint();
}
// Limited: Assignments only (no quizzes). Former: scores to look at, nothing to start.
const qzCanTake = () => siteAccess !== 'limited' && siteAccess !== 'resources';
// (Dec 29) Former: chapter quizzes again for practice only (never the Syllabus / Clinical Readiness Quiz or an exam; the
// quiz server keeps practice tries out of their grade).
const qzPrac = key => siteAccess === 'resources' && key !== 'syl' && key !== 'ride';
const qzPracBtn_ = (key, cls) => `<button type="button" class="${cls}" onclick="qzStartQuiz('${key}')">Practice</button>`;
const qzPct = p => p == null ? '' : Math.round(p) + '%';

// First sign-in on a device (nothing saved yet, Dec 23): the progress card, the module headers' quiz counts and the exam
// rows show as soft placeholders until the quiz server answers, so nothing pops in. Classes from 2027 on (and custom
// ones) only: older classes have no quizzes, so they'd show a card that then goes away.
function qzLoadingShow_(){
  if(QZ) return; // (a saved copy is already drawn)
  // (Dec 28) The NREMT Practice tile holds its place (Full and Former: every class has practice), soft, until the answer.
  if(siteAccess === 'full' || siteAccess === 'resources'){ const pc = document.getElementById('practiceCard'); if(pc){ pc.style.display = ''; pc.classList.add('hm-wait'); } }
  const y = (String(siteCohort || '').match(/\b(20\d\d)\b/) || [])[1];
  if(y && +y < 2027) return;
  document.body.classList.add('qz-loading');
  const p = document.getElementById('hmProgress'); if(p) p.style.display = siteAccess === 'resources' ? 'none' : ''; // (Former: no progress card)
  document.querySelectorAll('.hm-exam').forEach(el => { el.style.display = ''; });
}
function qzPaint(){
  document.body.classList.remove('qz-loading');
  { const pc = document.getElementById('practiceCard'); if(pc) pc.classList.remove('hm-wait'); }
  // Quizzes off (classes before 2027, or no quiz pass): no progress card, quiz cells, Grades card, readiness quiz or exam
  // rows; Module 1 opens. (They start hidden in the page; shown only once quizzes are on.) NREMT Practice shows whenever
  // the server says practice is on: older classes get a practice-only pass (QZ.off + QZ.practice).
  const off = !QZ || !!QZ.off || !!QZ.failed;
  [document.querySelector('[data-qz-card="ride"]'), document.getElementById('hmProgress')]
    .forEach(el => { if(el) el.style.display = off || siteAccess === 'resources' ? 'none' : ''; }); // (Former: neither, Dec 29)
  { const gb = document.getElementById('qzGradesCard'); if(gb) gb.classList.toggle('agb-off', off); } // (the grades bar keeps its Assignments count)
  const pc = document.getElementById('practiceCard'); if(pc) pc.style.display = QZ && !QZ.failed && QZ.practice === true ? '' : 'none';
  qzPaintPracticeTile_(off);
  document.querySelectorAll('.hm-exam').forEach(el => { el.style.display = off ? 'none' : ''; });
  qzPaintSheet_();
  if(off){
    qzPaintSyl_(); // (no quizzes: no Syllabus Quiz gate)
    document.querySelectorAll('[data-qz],[data-qz-exam],[data-qzc],[data-qzm],[data-hm-sum],[data-qze]').forEach(el => { el.innerHTML = ''; });
    document.querySelectorAll('.hm-row').forEach(r => r.classList.remove('done', 'is-next'));
    if(typeof hmAutoOpen === 'function') hmAutoOpen(1);
    if(typeof svPaint === 'function') svPaint();
    return;
  }
  document.querySelectorAll('[data-qz]').forEach(el => { el.innerHTML = qzQuizRow_(el.dataset.qz); });
  document.querySelectorAll('[data-qz-exam]').forEach(el => { el.innerHTML = qzExamRow_(el.dataset.qzExam); });
  qzPaintHome_();
  qzPaintGrades_();
  qzPaintRide_();
  qzPaintSyl_();
  if(typeof svPaint === 'function') svPaint();
}

/* ---------- Patient Assessment Skill Sheet (Dec 21; Academy Week, before Test Prep) ----------
   Downloading it is the assignment: sheetDownload_ saves the file and tells the server (skillSheet), which keeps the first
   download's date (QZ.sheet.at; Admin: "Downloaded 1/5/27"). Only for classes with portal quizzes (2027+). */
function qzPaintSheet_(){
  const card = document.querySelector('[data-qz-card="sheet"]');
  if(!card) return;
  const on = !!QZ && !QZ.off && !QZ.failed;
  card.style.display = on ? '' : 'none';
  if(!on) return;
  const at = QZ.sheet && QZ.sheet.at, label = card.querySelector('[data-status-label]'), when = card.querySelector('[data-sheet-when]');
  label.textContent = at ? 'Downloaded' : 'Not Downloaded';
  label.className = 'ai-status ' + (at ? 'done' : 'pending');
  when.style.display = at ? '' : 'none';
  when.textContent = at ? 'Downloaded ' + new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + '. You can download it again anytime.' : '';
}
async function sheetDownload_(){
  triggerFileDownload_('forms/Assessment_Skill_Sheet.pdf', 'Patient Assessment Skill Sheet.pdf');
  if(!QZ || QZ.off || (QZ.sheet && QZ.sheet.at)) return;
  try{ const r = await qzPost_({ type: 'skillSheet' }); QZ.sheet = r.sheet || null; qzPaintSheet_(); }
  catch(err){ console.error('skillSheet error:', err); }
}

/* ---------- Course Content rows (Dec 2026 layout: index.html renderChapters, home.css) ---------- */
// Their next chapter: the first one whose quiz isn't taken (and hasn't closed). null = all taken.
function qzNextChapter_(){
  if(siteAccess === 'resources') return null; // (Former: no "Next up" in a finished course, Dec 29)
  for(let n = 1; n <= 38; n++){
    const q = QZ.quizzes[String(n).padStart(2, '0')];
    if(q && q.best == null && !q.closed) return n;
  }
  return null;
}
// The quiz cell on the right of a chapter row: their grade + Retake, or Start quiz (orange on the next-up row).
function qzCell_(key, isNext){
  const q = QZ.quizzes[key];
  if(!q) return '';
  const took = q.best != null, can = (!q.closed && qzCanTake()) || qzPrac(key);
  if(!took && q.closed) return '<span class="qz-grade miss"><span class="qz-grade-l">Grade</span><b>0%</b><span class="qz-grade-l qz-grade-x">missed</span></span>' + (qzPrac(key) ? qzPracBtn_(key, 'hm-btn') : '');
  const tone = !took ? '' : (q.passMark ? q.best >= q.passMark : q.best >= 80) ? 'ok' : 'low';
  if(took) return qzRedo_(key, `<span class="qz-grade ${tone}"><span class="qz-grade-l">Grade</span><b>${qzPct(q.best)}</b></span>`, can, q.best);
  if(qzPrac(key)) return qzPracBtn_(key, 'hm-btn'); // (Former: Practice, Dec 29)
  return can ? `<button type="button" class="hm-btn ${isNext ? 'go' : ''}" onclick="qzStartQuiz('${key}')">Start quiz</button>` : '';
}
// The line under a chapter's title: quiz done (attempts), Next up, or its own deadline when it isn't the class's usual
// lock date (a custom schedule or an extension).
function qzMeta_(key, isNext){
  const q = QZ.quizzes[key];
  if(!q) return '';
  const own = q.dueText && (q.extended || q.dueText !== QZ.lockText) ? `<span class="due">${q.extended ? 'Extended to' : 'Due'} ${qzEsc(q.dueText)}</span>` : '';
  if(q.best != null) return q.tries ? `Quiz complete · ${q.tries} ${q.tries === 1 ? 'attempt' : 'attempts'}` : 'Grade set by your instructor';
  if(q.closed) return 'Closed';
  return [isNext ? '<span class="nx">Next up</span>' : '', own].filter(Boolean).join(' · ');
}
function qzPaintHome_(){
  const next = qzNextChapter_();
  document.querySelectorAll('.hm-row').forEach(r => {
    const n = Number(r.dataset.ch), key = String(n).padStart(2, '0'), q = QZ.quizzes[key];
    r.classList.toggle('done', !!(q && q.best != null));
    r.classList.toggle('is-next', n === next);
  });
  document.querySelectorAll('[data-qzc]').forEach(el => { el.innerHTML = qzCell_(el.dataset.qzc, Number(el.dataset.qzc) === next); });
  document.querySelectorAll('[data-qzm]').forEach(el => { el.innerHTML = qzMeta_(el.dataset.qzm, Number(el.dataset.qzm) === next); });
  // Module headers: Not started → In progress → Exam remaining → Module complete (words, not counts: the header already
  // has the module number and chapter range; the bar shows how far), with one bar: the quizzes,
  // then (past a thin divider line) a short exam section that fills once it's taken.
  (typeof modules !== 'undefined' ? modules : []).forEach(mod => {
    const keys = []; for(let n = mod.range[0]; n <= Math.min(mod.range[1], 38); n++){
      if(QZ.quizzes[String(n).padStart(2, '0')]) keys.push(String(n).padStart(2, '0'));
      if(n === 12 && QZ.quizzes.pharm) keys.push('pharm'); // (the Pharmacology Quiz is one of Module 2's quizzes)
    }
    const done = keys.filter(k => QZ.quizzes[k].best != null).length, all = keys.length && done === keys.length;
    const ex = document.querySelector(`[data-qze="${mod.num}"]`), e = (QZ.exams || {})[mod.num];
    const exDone = !!(e && e.score != null && !e.inProgress), complete = all && (!e || exDone);
    const label = complete ? 'Module complete' : all ? 'Exam remaining' : done || exDone ? 'In progress' : 'Not started';
    // One gold → orange gradient across the whole bar (like the progress card): each fill shows its own stretch of it.
    const total = keys.length + (e ? 1 : 0), qw = keys.length ? done / keys.length : 0;
    const fill = (w, from, units) => { if(!w) return 'width:0%'; const s = total / (units * w), at = from / total;
      return `width:${Math.round(w * 100)}%;background-size:${(s * 100).toFixed(2)}% 100%;background-position:${s > 1 ? (s * at / (s - 1) * 100).toFixed(2) : 0}% 0`; };
    const bars = `<span class="hm-bar" style="flex:${keys.length}"><i style="${fill(qw, 0, keys.length)}"></i></span>`
      + (e ? `<span class="hm-bar" style="flex:1"><i style="${fill(exDone ? 1 : 0, keys.length, 1)}"></i></span>` : '');
    const sum = document.querySelector(`[data-hm-sum="${mod.num}"]`);
    if(sum) sum.innerHTML = keys.length ? `<span>${label}</span><span class="hm-mod-bars">${bars}</span>` : '';
    if(ex) ex.innerHTML = e ? qzExamRow_(String(mod.num)) : `Opens after Chapter ${Math.min(mod.range[1], 38)}`;
  });
  if(typeof hmAutoOpen === 'function'){
    const m = next ? (modules.find(x => next >= x.range[0] && next <= x.range[1]) || {}).num : modules.length;
    hmAutoOpen(m || 1);
  }
  qzPaintProgress_();
}
// The peach progress card: coursework lock date, chapter quizzes, module exams, lectures + skills videos (skills.js counts).
function qzPaintProgress_(){
  const set = (id, v) => { const el = document.getElementById(id); if(el) el.innerHTML = v; };
  const bar = (id, a, b) => { const el = document.getElementById(id); if(!el) return; const p = b ? Math.round(a / b * 100) : 0;
    el.style.width = p + '%'; el.style.setProperty('--p', Math.max(p, 1)); }; // (--p: the gradient spans the whole bar, home.css)
  // Standard class: "All coursework due" + the lock date. Custom schedule: "Upcoming coursework due" + the next deadline
  // they still owe (tap = the Deadlines pop-up); "Final deadline" once nothing is left.
  const next = QZ.custom ? qzNextDeadline_() : null;
  const lock = String(next ? next.dueText : QZ.lockText || '');
  const at = lock.indexOf(' at ');
  set('hmLockL', !QZ.custom ? 'All coursework due' : next ? 'Upcoming coursework due' : 'Final deadline');
  if(typeof cdPaint_ === 'function') cdPaint_(); // (the Resources page's Course Details shows the same date)
  set('hmLock', lock ? (at > 0 ? `<b>${qzEsc(lock.slice(0, at))}</b> at ${qzEsc(lock.slice(at + 4))}` : `<b>${qzEsc(lock)}</b>`) : '<b>TBD</b>');
  const box = document.getElementById('hmLockBox');
  if(box){
    box.classList.toggle('hm-stat-go', !!QZ.custom);
    if(QZ.custom){ box.setAttribute('role', 'button'); box.tabIndex = 0; box.title = 'See every deadline'; box.onclick = qzOpenDeadlines;
      box.onkeydown = e => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); qzOpenDeadlines(); } }; }
    else { box.removeAttribute('role'); box.removeAttribute('tabindex'); box.removeAttribute('title'); box.onclick = null; box.onkeydown = null; }
  }
  const ch = Object.keys(QZ.quizzes).filter(k => qzIsQuiz_(k)), qd = ch.filter(k => QZ.quizzes[k].best != null).length;
  const ed = Object.values(QZ.exams || {}).filter(e => e.score != null).length;
  const sv = typeof svCounts === 'function' ? svCounts() : { done: 0, total: 19 };
  const lc = typeof lcCounts === 'function' ? lcCounts() : { done: 0, total: 44 };
  set('hmLc', lc.done); set('hmLcT', lc.total); bar('hmLcBar', lc.done, lc.total); // (Lectures: Course Content only)
  // The same three on Course Content (hm…) and the Assignments grades bar (agb…).
  ['hm', 'agb'].forEach(p => {
    set(p + 'Qz', qd); set(p + 'QzT', ch.length); bar(p + 'QzBar', qd, ch.length);
    set(p + 'Ex', ed); bar(p + 'ExBar', ed, 5);
    set(p + 'Sv', sv.done); set(p + 'SvT', sv.total); bar(p + 'SvBar', sv.done, sv.total);
  });
  if(typeof ccPreClin === 'function') ccPreClin(); // (Documentation: Modules 1-2 and the Chapter 10 videos)
}
// NREMT Practice tile: hidden for classes without quizzes; "Coming soon" until the server says practice is ready.
function qzPaintPracticeTile_(off){
  const card = document.getElementById('practiceCard');
  if(!card) return;
  const ready = !!QZ && !QZ.failed && QZ.practice === true; // (also for an older class's practice-only pass)
  card.disabled = !ready;
  const soon = document.getElementById('practiceSoon'), go = document.getElementById('practiceGo');
  if(soon) soon.style.display = ready ? 'none' : '';
  if(go) go.style.display = ready ? '' : 'none';
}

function qzQuizRow_(key){
  const q = QZ && QZ.quizzes && QZ.quizzes[key];
  if(!q) return QZ ? '' : '<div class="qz-row qz-wait">Loading quiz…</div>';
  const took = q.best != null, pass = q.passMark ? (took && q.best >= q.passMark) : null, missed = !took && q.closed;
  // The grade (their best try) big on the right, by the button: green / amber (80%, or the quiz's own pass mark), rose when missed.
  const tone = missed ? 'miss' : !took ? '' : (q.passMark ? pass : q.best >= 80) ? 'ok' : 'low';
  const grade = took || missed ? `<span class="qz-grade ${tone}"><span class="qz-grade-l">Grade</span><b>${took ? qzPct(q.best) : '0%'}</b>${missed ? '<span class="qz-grade-l qz-grade-x">missed</span>' : ''}</span>` : '';
  const tries = took ? `<span class="qz-sub">${q.tries ? `${q.tries} ${q.tries === 1 ? 'attempt' : 'attempts'}` : 'Grade set by your instructor'}</span>` : '';
  // (Its date only when it isn't the class's usual one, which the progress card already shows.)
  const own = q.dueText && (q.extended || q.dueText !== QZ.lockText);
  const tag = q.passMark ? (pass ? '<span class="qz-tag ok">✓ Passed</span>' : `<span class="qz-tag">${q.passMark}% to pass</span>`) : '';
  const can = (!q.closed && qzCanTake()) || qzPrac(key);
  const btn = !took && can ? (qzPrac(key) ? qzPracBtn_(key, 'qz-btn') : `<button type="button" class="qz-btn" onclick="qzStartQuiz('${key}')">Start quiz</button>`) : '';
  const right = took ? qzRedo_(key, grade, (can && !pass) || qzPrac(key), q.best) : grade; // (passed a pass / fail quiz: done, nothing to redo)
  return `<div class="qz-row ${took ? 'taken' : ''}"><span class="qz-ic" aria-hidden="true">${QZ_PAPER}</span>
    <span class="qz-main"><b>${qzEsc(q.title)}</b>${tag}<span class="qz-line">${tries}${q.closed ? '<span class="qz-sub">Closed</span>' : own ? qzDue_(q) : ''}</span></span>${right}${btn}</div>`;
}

// A taken quiz: the grade and a small redo arrow are one button (click either one to take it again; it opens the quiz's
// start page first). can = false: just the grade.
const QZ_REDO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.6 13.6A6.6 6.6 0 1 0 12.2 7" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M12.6 2.9V11.3L7.1 7.1Z" fill="currentColor"/></svg>';
function qzRedo_(key, grade, can, best){
  if(!can) return grade;
  const t = qzPrac(key) ? 'Retake for practice' : 'Retake quiz';
  return `<button type="button" class="qz-redo" onclick="qzStartQuiz('${key}')" title="${t}" aria-label="${t}, grade ${qzPct(best)}">${grade}<span class="qz-redo-ic">${QZ_REDO}</span></button>`;
}
// A test paper (a quiz row's icon; same drawing as the module exam rows').
const QZ_PAPER = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#c2611a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 11l2 2 4-4M9 17h6"/></svg>';
const qzDue_ = x => `<span class="qz-due">${x.extended ? 'Extended to' : 'Due'} ${qzEsc(x.dueText)}</span>`;
function qzExamRow_(m){
  const e = QZ && QZ.exams && QZ.exams[m];
  if(!e) return QZ ? '' : '<div class="qz-row qz-exam qz-wait">Loading exam…</div>';
  const meta = `${e.count} questions · ${e.minutes / 60} hour${e.minutes === 60 ? '' : 's'}`;
  let line = '', btn = '';
  const can = qzCanTake(), own = e.dueText && (e.extended || e.dueText !== QZ.lockText); // (its date only when it isn't the class's usual one)
  if(e.state === 'notOpen') line = `<span class="qz-sub">Opens ${qzEsc(e.opensText)}</span>`;
  else if(e.inProgress && e.elsewhere){ // (open on another device: they can move it here once; after that, staff)
    line = `<span class="qz-due">In progress on another device · ${Math.max(1, Math.round((e.secondsLeft || 0) / 60))} min left</span>`
      + (e.canMove ? '' : '<span class="qz-sub">Continue it on the device you’re using for it. If that device isn’t working, contact Elevate EMS staff.</span>');
    if(can && e.canMove) btn = `<button type="button" class="qz-btn" onclick="qzStartExam('${m}')">Continue here</button>`;
  }
  else if(e.inProgress){ line = `<span class="qz-due">In progress · ${Math.max(1, Math.round((e.secondsLeft || 0) / 60))} min left</span>`; if(can) btn = `<button type="button" class="qz-btn" onclick="qzStartExam('${m}')">Resume exam</button>`; }
  else if(e.state === 'open'){ line = own ? qzDue_(e) : ''; if(can) btn = `<button type="button" class="qz-btn" onclick="qzStartExam('${m}')">Start exam</button>`; }
  else if(e.state === 'closed') line = '<span class="qz-sub">Closed · not taken</span>';
  else if(e.state === 'retake'){ line = '<span class="qz-tag ok">Retake unlocked</span>'; if(can) btn = `<button type="button" class="qz-btn" onclick="qzStartExam('${m}')">Start retake</button>`; }
  else line = e.retake === 'used' ? '<span class="qz-sub">Retake taken · higher score counts</span>' : e.score != null && !e.tries ? '<span class="qz-sub">Grade set by your instructor</span>' : '';
  // The grade big on the right, by the button (like the quiz rows): green 80%+, amber below, rose when missed.
  const took = e.score != null && !e.inProgress, missed = e.state === 'closed' && e.score == null;
  const grade = took || missed ? `<span class="qz-grade ${missed ? 'miss' : e.score >= 80 ? 'ok' : 'low'}"><span class="qz-grade-l">Grade</span><b>${took ? qzPct(e.score) : '0%'}</b>${missed ? '<span class="qz-grade-l qz-grade-x">missed</span>' : ''}</span>` : '';
  return `<div class="qz-row qz-exam ${e.state === 'done' || e.state === 'retake' ? 'taken' : ''}">
    <span class="qz-main"><b>${qzEsc(e.title)}</b><span class="qz-meta">${meta}</span><span class="qz-line">${line}</span></span>${grade}${btn}</div>`;
}

/* ---------- Grades (Assignments page) ---------- */
// Coursework so far = quizzes (average of each quiz's best score) and module exams (average), weighted 20 / 50,
// counting what they've taken plus anything locked and never taken (0). The final exam (30%) is added after Academy Week.
const qzIsQuiz_ = k => /^\d+$/.test(k) || k === 'pharm'; // (the 39 quizzes: Chapters 1-38 + Pharmacology; Clinical Readiness is an assignment)
function qzGrade_(){
  const chq = Object.entries(QZ.quizzes || {}).filter(([k]) => qzIsQuiz_(k)).map(([, q]) => q);
  const qs = chq.filter(q => q.best != null || q.closed).map(q => q.best != null ? q.best : 0);
  const es = Object.values(QZ.exams || {}).filter(e => e.score != null || e.state === 'closed').map(e => e.score != null ? e.score : 0);
  const missed = chq.filter(q => q.best == null && q.closed).length + Object.values(QZ.exams || {}).filter(e => e.score == null && e.state === 'closed').length;
  const w = Object.assign({ quizzes: 20, exams: 50, final: 30 }, QZ.weights || {});
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  let sum = 0, weight = 0;
  if(qs.length){ sum += avg(qs) * w.quizzes; weight += w.quizzes; }
  if(es.length){ sum += avg(es) * w.exams; weight += w.exams; }
  // exact: one decimal, worked out the way the server does (the Admin app's pre-final grade), for the All grades pop-up.
  const r1 = x => Math.round(x * 10) / 10, qa = qs.length ? r1(avg(qs)) : null, ea = es.length ? r1(avg(es)) : null;
  const exact = qa == null && ea == null ? null : ea == null ? qa : qa == null ? ea : r1((w.quizzes * qa + w.exams * ea) / (w.quizzes + w.exams));
  return { pct: weight ? Math.round(sum / weight) : null, exact, quizzes: chq.filter(q => q.best != null).length, exams: Object.values(QZ.exams || {}).filter(e => e.score != null).length, missed, w,
    quizTotal: Object.keys(QZ.quizzes || {}).filter(k => qzIsQuiz_(k)).length, examTotal: Object.keys(QZ.exams || {}).length };
}
// The grades bar at the top of Assignments (index.html #qzGradesCard, assignments.css): the Course Grade box (tap = All
// grades). Quizzes / exams / skills videos are qzPaintProgress_'s (the same as Course Content); Assignments is index.html's.
// The Course Grade box: a whole number, but never rounded up to the passing 80 (79.6 shows 79%; the pop-up has 79.6%).
const qzBoxPct_ = x => x == null ? null : Math.round(x) >= 80 && x < 80 ? 79 : Math.round(x);
const qzPct1_ = x => x == null ? '–' : (Math.round(x * 10) / 10) + '%'; // (one decimal when it has one, like the Admin app)
function qzPaintGrades_(){
  if(!document.getElementById('qzGradesCard') || !QZ || QZ.failed) return;
  const g = qzGrade_();
  // Once the final exam is in: the course grade with the final under it. Before: the grade so far (and any missed).
  const fin = !!(QZ.course && QZ.course.course != null), pct = qzBoxPct_(fin ? QZ.course.course : g.exact);
  const big = document.getElementById('agbGrade');
  big.textContent = pct == null ? '–' : pct + '%';
  big.className = 'agb-big ' + (pct == null ? 'none' : pct >= 80 ? 'ok' : 'low');
  const sub = document.getElementById('agbSub');
  sub.textContent = fin ? (QZ.course.final != null ? 'Final exam ' + qzPct(QZ.course.final) : '') : g.missed ? g.missed + ' missed' : '';
  sub.className = 'agb-sub' + (!fin && g.missed ? ' miss' : '');
  sub.hidden = !sub.textContent;
}
function qzOpenGrades(){
  if(!QZ) return;
  const mods = (typeof modules !== 'undefined' ? modules : []);
  // Percentages only: the score, 0% when it closed without being taken, – when it hasn't been taken yet.
  const pctCell = (v, closed) => v != null ? `<b>${qzPct(v)}</b>` : closed ? '<b class="qzg-zero">0%</b>' : '<span class="qz-sub">–</span>';
  const cell = q => pctCell(q.best, q.closed);
  const examCell = e => pctCell(e.score, e.state === 'closed');
  const g = qzGrade_();
  const html = mods.map(mod => {
    const rows = [];
    for(let n = mod.range[0]; n <= mod.range[1]; n++){
      const k = String(n).padStart(2, '0'), q = QZ.quizzes[k];
      if(q) rows.push(`<tr><td>${qzEsc(q.title)}</td><td>${cell(q)}</td></tr>`);
      if(n === 12 && QZ.quizzes.pharm) rows.push(`<tr><td>${qzEsc(QZ.quizzes.pharm.title)} ${QZ.quizzes.pharm.passMark ? `<span class="qz-sub">(${QZ.quizzes.pharm.passMark}% to pass)</span>` : ''}</td><td>${cell(QZ.quizzes.pharm)}</td></tr>`);
    }
    const e = QZ.exams[mod.num];
    if(e) rows.push(`<tr class="qzg-exam"><td>${qzEsc(e.title)}</td><td>${examCell(e)}</td></tr>`);
    return `<h4>Module ${mod.num}: ${qzEsc(mod.name)}</h4><table class="qzg-table">${rows.join('')}</table>`;
  }).join('');
  // The exact grade (one decimal, the same number as the Admin app), and the final exam once it's typed in after Academy Week.
  const fin = QZ.course && QZ.course.course != null, cur = fin ? QZ.course.course : g.exact, final = QZ.course ? QZ.course.final : null;
  // Top: "Course Grade: 86.4%" (the header line), the grade breakdown under it, then what it takes to pass.
  document.getElementById('qzGradesHead').innerHTML = `Course Grade: <span class="qzg-g">${qzPct1_(cur)}</span>`;
  document.getElementById('qzGradesList').innerHTML =
    `<p class="qzg-sum"><b>Grade breakdown:</b> quizzes ${g.w.quizzes}% · module exams ${g.w.exams}% · final exam ${g.w.final}% (during Academy Week)</p>`
    + `<p class="qzg-pass"><b>To pass the course:</b> 80% or higher overall, <b>and</b> 80% or higher on the final exam.</p>`
    + html
    + `<h4>Final Exam</h4><table class="qzg-table"><tr class="qzg-exam"><td>Final Exam <span class="qz-sub">(taken during Academy Week · 80% to pass)</span></td><td>${final != null ? `<b>${qzPct1_(final)}</b>` : '<span class="qz-sub">–</span>'}</td></tr></table>`
    + '<p class="qz-sub" style="margin-top:12px;">Quizzes count your best score. Anything that closes without being taken counts as 0. The Pharmacology Quiz is one of your quizzes and also needs 80% to pass.</p>';
  document.getElementById('qzGradesModal').style.display = 'flex';
}
function qzCloseGrades(){ document.getElementById('qzGradesModal').style.display = 'none'; }

/* ---------- Clinical Readiness Quiz card (Assignments page) ---------- */
function qzPaintRide_(){
  const card = document.querySelector('[data-qz-card="ride"]');
  const q = QZ && QZ.quizzes && QZ.quizzes.ride;
  if(!card || !q) return;
  const passed = q.best != null && q.best >= q.passMark;
  const label = card.querySelector('[data-status-label]');
  label.textContent = passed ? 'Passed' : 'Not Passed';
  label.className = 'ai-status ' + (passed ? 'done' : 'pending');
  const wasDone = card.classList.contains('ai-done');
  card.classList.toggle('ai-done', passed);
  if(passed && !wasDone) setAssignmentCollapsed_(card, true); else if(!passed) setAssignmentCollapsed_(card, false);
  card.querySelector('.ai-due').textContent = passed ? '' : q.closed ? 'Closed: ask your instructor if you still need to take it' : 'Required before your first clinical shift.'; // (it closes with the rest of the coursework)
  card.querySelector('[data-qz-ride-line]').innerHTML = q.best != null
    ? `Grade: <b>${qzPct(q.best)}</b> · ${q.tries ? `${q.tries} ${q.tries === 1 ? 'attempt' : 'attempts'}` : 'set by your instructor'} · ${q.passMark}% to pass` : `${q.passMark}% to pass. You can retake it as many times as you need.`;
  const btn = card.querySelector('[data-qz-ride-btn]');
  btn.style.display = q.closed || passed ? 'none' : ''; // (pass / fail: once passed, nothing more to do)
  btn.disabled = !qzCanTake();
  btn.textContent = q.best != null ? 'Retake Quiz' : 'Start Quiz';
  card.querySelector('[data-qz-ride-note]').style.display = qzCanTake() ? 'none' : '';
}


/* ---------- Syllabus Quiz (Dec 21; 2027+ classes, key "syl") ----------
   First in Getting Started. 100% to pass, 2 attempts (only submitted ones count); after both it's locked until staff reopen it
   (Admin: Gradebook / First Class Assignments → Reopen). Until it's passed: body.syl-gate (the other Getting Started
   items say to do this first). The course itself (modules, Skills Video Library, Study Resources, Flashcards, NREMT
   Practice) stays locked until every First Class Assignment is in: body.fc-gate (index.html fcPaint_). Before: (Home's modules, Study
   Resources, Flashcards and NREMT Practice closed; the other Getting Started items say to do this first). The quiz has a
   Syllabus button (the class's syllabus over the quiz, as often as they like); its review shows what they missed and the
   syllabus section, never the right answer. */
const SYL_EMAILS = 'gbrown@elevateemsacademy.com,nbrown@elevateemsacademy.com';
const sylQ_ = () => (QZ && !QZ.off && !QZ.failed && QZ.quizzes && QZ.quizzes.syl) || null;
const sylPassed_ = q => !!q && (q.passed || (q.best != null && q.best >= (q.passMark || 100)));
function qzPaintSyl_(){
  const card = document.querySelector('[data-qz-card="syl"]'), q = sylQ_();
  document.body.classList.toggle('syl-gate', !!q && !sylPassed_(q) && !sitePreview && siteAccess !== 'resources'); // (Former: no gate, Dec 29)
  if(typeof fcPaint_ === 'function') fcPaint_();
  if(!card) return;
  card.style.display = q ? '' : 'none';
  if(!q) return;
  const passed = sylPassed_(q), locked = !passed && !!q.locked, left = q.left == null ? 2 : q.left, allowed = q.allowed || 2, used = q.used || 0;
  const label = card.querySelector('[data-status-label]');
  label.textContent = passed ? 'Passed' : locked ? 'Locked' : 'Not Passed';
  label.className = 'ai-status ' + (passed ? 'done' : locked ? 'flag' : 'pending');
  const wasDone = card.classList.contains('ai-done');
  card.classList.toggle('ai-done', passed);
  if(passed && !wasDone) setAssignmentCollapsed_(card, true); else if(!passed) setAssignmentCollapsed_(card, false);
  const fcp = (document.getElementById('fcpDue') || {}).textContent || '';
  card.querySelector('[data-qz-syl-due]').textContent = passed ? '' : (fcp && !/not set/i.test(fcp) ? fcp.replace(/\.$/, '') : 'Due Day 1') + ' · Do this first';
  card.querySelector('[data-qz-syl-line]').innerHTML = passed ? `Grade: <b>${qzPct(q.best)}</b> · ${q.tries} ${q.tries === 1 ? 'attempt' : 'attempts'}`
    : used ? `Last score: <b>${q.best != null ? qzPct(q.best) : '–'}</b> · ${used} of ${allowed} attempts used` : '';
  const btn = card.querySelector('[data-qz-syl-btn]');
  btn.style.display = passed || locked ? 'none' : '';
  btn.disabled = !qzCanTake();
  btn.textContent = used ? 'Try Again (' + left + ' left)' : 'Start Quiz';
  const lock = card.querySelector('[data-qz-syl-lock]');
  lock.style.display = locked ? '' : 'none';
  lock.innerHTML = locked ? sylLockHtml_() : '';
}
const sylLockHtml_ = () => '<b>Syllabus Quiz locked.</b> You’ve used both attempts without passing. Please review the syllabus, then email us to unlock your quiz. In your email, briefly explain what kept you from passing.'
  + '<div class="cc-msgbtns" style="justify-content:flex-start; margin-top:10px;"><button type="button" class="cc-btn ghost" onclick="sylShowDoc_()">Review the Syllabus</button><button type="button" class="cc-btn" onclick="sylEmail_()">Email Us</button></div>';
function sylEmail_(){
  const subj = 'Syllabus Quiz unlock request: ' + (siteName || '') + (siteCohortName ? ' (' + siteCohortName + ')' : '');
  location.href = 'mailto:' + SYL_EMAILS + '?subject=' + encodeURIComponent(subj);
}
// The class's syllabus, over anything (the quiz too).
function sylShowDoc_(){
  const v = document.getElementById('resDocViewer');
  if(v && v.parentNode !== document.body) document.body.appendChild(v);
  if(v) v.style.zIndex = '10001';
  viewCohortDocument('syllabus', 'Course Syllabus');
}
// A small message pop-up (the start one, do-this-first, locked).
function sylPop_(html){
  let ov = document.getElementById('sylPop');
  if(!ov){
    ov = document.createElement('div'); ov.id = 'sylPop'; ov.className = 'ai-modal-overlay cc-msgpop';
    ov.addEventListener('click', e => { if(e.target === ov) sylPopClose_(); });
    document.body.appendChild(ov);
  }
  ov.innerHTML = '<div class="ai-modal cc-msgbox" role="dialog" aria-modal="true">' + html + '</div>';
  ov.style.display = 'flex'; document.body.style.overflow = 'hidden';
}
function sylPopClose_(){ const ov = document.getElementById('sylPop'); if(ov) ov.style.display = 'none'; document.body.style.overflow = ''; }
// Start: the rules first, every attempt.
function sylAsk_(){
  const q = sylQ_(); if(!q) return;
  if(sylPassed_(q)) return;
  if(q.locked){ sylPop_('<h3>Syllabus Quiz</h3><p>' + sylLockHtml_() + '</p><div class="cc-msgbtns"><button type="button" class="cc-btn ghost" onclick="sylPopClose_()">Close</button></div>'); return; }
  const n = (q.used || 0) + 1, allowed = q.allowed || 2;
  sylPop_('<h3>Syllabus Quiz</h3><p>You must score <b>100%</b> to pass, and you have <b>' + allowed + ' attempts</b> to do so. This quiz, along with your other first-day requirements, must be completed on <b>Day 1</b> in order to proceed into the course.</p>'
    + '<p>Use the <b>Syllabus</b> button in the quiz to look things up as often as you like.</p><p class="qz-sub">Attempt ' + n + ' of ' + allowed + '. An attempt counts once you submit it.</p>'
    + '<div class="cc-msgbtns"><button type="button" class="cc-btn ghost" onclick="sylPopClose_()">Not yet</button><button type="button" class="cc-btn" onclick="sylPopClose_(); qzStartSyl_()">Start</button></div>');
}
function qzStartSyl_(){
  const q = sylQ_();
  if(!q || typeof ExamPlayer === 'undefined') return;
  if(qzPreviewStop_()) return;
  let attempt = null;
  qzLock_(true);
  ExamPlayer.open({
    title: q.title, kind: 'quiz', limitMin: 0, count: q.count, passMark: q.passMark || 100, intro: q.intro || '', syllabus: sylShowDoc_,
    load: async () => { const r = await qzPost_({ type: 'quizStart', quiz: 'syl' }); attempt = r.attempt; return r.questions; },
    onSubmit: (answers, meta) => qzPost_({ type: 'quizSubmit', attempt, answers, seconds: meta.seconds, timeUp: meta.timeUp }),
    onClose: () => { qzLock_(false); qzLoad(); },
  });
}
// Another first-day item (or Course Content) before the quiz is passed.
function sylNeedFirst_(){
  const q = sylQ_();
  sylPop_('<h3>Complete the Syllabus Quiz first</h3><p>The Syllabus Quiz is the first thing to complete in the portal. Your other First Class Assignments open once you pass it, and your course opens once they\u2019re all in.</p>'
    + '<div class="cc-msgbtns"><button type="button" class="cc-btn ghost" onclick="sylPopClose_()">Close</button><button type="button" class="cc-btn" onclick="sylPopClose_(); sylGo_()">' + (q && q.locked ? 'See what to do' : 'Take the Syllabus Quiz') + '</button></div>');
}
// A locked module / the Skills Video Library tapped: the Syllabus Quiz first, then whatever First Class Assignments are left.
function fcNeedFirst_(){
  if(document.body.classList.contains('syl-gate')){ sylNeedFirst_(); return; }
  const left = typeof fcMissing_ === 'function' ? fcMissing_().map(r => asTitle_(r._card)) : [];
  sylPop_('<h3>Finish your First Class Assignments first</h3><p>Your course opens once all of your First Class Assignments are in.'
    + (left.length ? ' Still needed:</p><ul>' + left.map(t => '<li>' + escapeHtml_(t) + '</li>').join('') + '</ul>' : '</p>')
    + '<div class="cc-msgbtns"><button type="button" class="cc-btn ghost" onclick="sylPopClose_()">Close</button><button type="button" class="cc-btn" onclick="sylPopClose_(); showAppTab(\'assignments\')">Go to Assignments</button></div>');
}
function sylGo_(){
  showAppTab('assignments');
  setTimeout(() => { const c = document.querySelector('[data-qz-card="syl"]'); if(c && typeof asOpen === 'function') asOpen(c); }, 200);
}

/* ---------- Taking a quiz / exam ---------- */
function qzStartQuiz(key){
  const q = QZ && QZ.quizzes[key];
  if(!q || typeof ExamPlayer === 'undefined') return;
  if(qzPreviewStop_()) return;
  let attempt = null;
  qzLock_(true);
  ExamPlayer.open({
    title: q.title + (qzPrac(key) ? ' (practice)' : ''), kind: 'quiz', limitMin: 0, count: q.count, passMark: qzPrac(key) ? null : (q.passMark || null),
    intro: qzPrac(key) ? 'Practice only: this won’t change your grade. You’ll see which questions you missed and the right answers when you finish.' : (q.intro || ''),
    load: async () => { const r = await qzPost_({ type: 'quizStart', quiz: key }); attempt = r.attempt; return r.questions; },
    onSubmit: (answers, meta) => qzPost_({ type: 'quizSubmit', attempt, answers, seconds: meta.seconds, timeUp: meta.timeUp, practice: qzPrac(key) || undefined }),
    onClose: () => { qzLock_(false); qzLoad(); },
  });
}
/* ---------- EXAM SECURITY (module exams only; quizzes and practice have none of this) ----------
   Recorded while an exam is on screen (QX.on), sent with every autosave and with the answers: leaving the exam screen
   for a second or more (another tab / app / window: left + back with the seconds away), leaving full screen (fsExit:
   the questions are covered until they go back), copy / paste / right-click tries (all blocked), screenshot keys
   (⌘+Shift on a Mac, Windows+Shift, Print Screen: the screen goes blank for a moment), the window made small or split
   (small), and clicks or key presses that didn't come from a real person (untrusted). input = counts of mouse moves,
   touches, key presses and clicks (none at all = a flag). The server decides what's a flag; the student never sees one. */
const QX = { on: false, events: [], input: null, awayAt: 0, fsOutAt: 0, fsBroken: false, fsPending: false, noFsLater: false, attempt: null, module: null, saveT: null, small: false, blankT: null };
const QX_SAVE_MS = 30e3;
function qxEvent_(t, extra){
  if(!QX.on || QX.events.length >= 380) return;
  QX.events.push(Object.assign({ t, at: Date.now() }, extra || {}));
}
function qxAway_(){ if(QX.on && !QX.awayAt) QX.awayAt = Date.now(); }
function qxBack_(){
  if(!QX.awayAt) return;
  const secs = (Date.now() - QX.awayAt) / 1000; QX.awayAt = 0;
  if(QX.on && secs >= 1){ QX.events.push({ t: 'left', at: Date.now() - Math.round(secs * 1000) }); qxEvent_('back', { s: Math.round(secs) }); }
}
document.addEventListener('visibilitychange', () => {
  if(document.hidden){ qxAway_(); qxSave_(); return; }
  qxBack_();
  if(QX.on){ qxSave_(); return; } // (back on the exam: a save right away also finds out if it was released)
  // Back on a portal tab (not in an exam): fresh scores, at most once a minute. This is also how the server sees a
  // portal opened on another device while an exam is open.
  if(siteQzPass && !(typeof ExamPlayer !== 'undefined' && ExamPlayer.isOpen()) && Date.now() - qzLastLoad > 60e3) qzLoad();
});
window.addEventListener('blur', qxAway_);
window.addEventListener('focus', qxBack_);
// Real input (counted) vs. made-up input from a script or automation tool (isTrusted false).
['pointermove', 'touchstart', 'keydown', 'click', 'change', 'pointerdown'].forEach(t => document.addEventListener(t, e => {
  if(!QX.on || !QX.input) return;
  if(!e.isTrusted){ QX.input.untrusted++; if(QX.input.untrusted === 1) qxEvent_('untrusted'); return; }
  if(t === 'pointermove'){ if(e.pointerType !== 'touch') QX.input.moves++; }
  else if(t === 'touchstart') QX.input.touches++;
  else if(t === 'keydown') QX.input.keys++;
  else if(t === 'click') QX.input.clicks++;
}, { capture: true, passive: true }));
// Screenshot keys: blank the screen right away, record it.
document.addEventListener('keydown', e => {
  if(!QX.on) return;
  if((e.metaKey && e.shiftKey) || e.key === 'PrintScreen'){ qxBlank_(); qxEvent_('shot'); }
}, true);
document.addEventListener('keyup', e => {
  if(!QX.on) return;
  if(e.key === 'PrintScreen'){ qxBlank_(); qxEvent_('shot'); return; }
  if(document.body.classList.contains('qx-blank')) qxBlank_(); // (clears 2 seconds after they let go)
}, true);
// The exam blurs where it is (nothing behind it shows) with a note on top, until 2 seconds after the keys are let go.
function qxBlank_(){
  document.body.classList.add('qx-blank');
  if(!document.getElementById('qxShot')){
    const n = document.createElement('div'); n.id = 'qxShot';
    n.innerHTML = '<div class="qx-shot-card">Screenshots aren’t allowed during the exam.</div>';
    document.body.appendChild(n);
  }
  clearTimeout(QX.blankT);
  QX.blankT = setTimeout(() => { document.body.classList.remove('qx-blank'); const n = document.getElementById('qxShot'); if(n) n.remove(); }, 2000);
}
// Full screen (Safari on iPad / older Macs: the webkit names).
const qxFsEl_ = () => document.fullscreenElement || document.webkitFullscreenElement || null;
// A browser that can't or won't go full screen (some iPads): recorded once (noFs), and the exam goes on without it.
function qxFsGo_(){
  const el = document.documentElement, go = el.requestFullscreen || el.webkitRequestFullscreen;
  const broken = () => { QX.fsBroken = true; QX.fsOutAt = 0; qxCover_(false); if(QX.on && !QX.events.some(e => e.t === 'noFs')) qxEvent_('noFs'); else QX.noFsLater = true; };
  if(!go){ broken(); return false; }
  QX.fsPending = true;
  try{ const r = go.call(el); if(r && r.then) r.then(() => { QX.fsPending = false; }, () => { QX.fsPending = false; broken(); }); else QX.fsPending = false; }
  catch(e){ QX.fsPending = false; broken(); return false; }
  return true;
}
function qxFsLeave_(){ if(!qxFsEl_()) return; const ex = document.exitFullscreen || document.webkitExitFullscreen; try{ const r = ex && ex.call(document); if(r && r.catch) r.catch(() => {}); }catch(e){} }
['fullscreenchange', 'webkitfullscreenchange'].forEach(t => document.addEventListener(t, () => {
  if(!QX.on) return;
  if(QX.fsBroken) return;
  if(qxFsEl_()){ if(QX.fsOutAt) qxEvent_('fsBack', { s: Math.round((Date.now() - QX.fsOutAt) / 1000) }); QX.fsOutAt = 0; qxCover_(false); setTimeout(qxCheckSize_, 800); }
  else { QX.fsOutAt = Date.now(); qxEvent_('fsExit'); qxCover_(true); }
}));
// Out of full screen: the questions are covered until they go back.
function qxCover_(on){
  let c = document.getElementById('qxCover');
  if(!on){ if(c) c.remove(); return; }
  if(c) return;
  c = document.createElement('div');
  c.id = 'qxCover';
  c.innerHTML = `<div class="qx-cover-card"><h2>Your exam is hidden</h2><p>The exam has to stay in full screen. Your timer is still running.</p>
    <button type="button" class="qz-btn" onclick="qxFsGo_()">Back to full screen</button></div>`;
  document.body.appendChild(c);
}
// A small or split window (iPad Split View, a window dragged small): once each time it happens.
function qxCheckSize_(){
  if(!QX.on) return;
  const w = window.innerWidth, h = window.innerHeight, sw = screen.availWidth || screen.width, sh = screen.availHeight || screen.height;
  const small = w < sw * 0.8 || h < sh * 0.7;
  if(small && !QX.small) qxEvent_('small', { d: `${w}×${h} of ${sw}×${sh}` });
  QX.small = small;
}
let qxResizeT = null;
window.addEventListener('resize', () => { clearTimeout(qxResizeT); qxResizeT = setTimeout(qxCheckSize_, 700); });
window.addEventListener('beforeunload', e => { if(QX.on){ qxSave_(); e.preventDefault(); e.returnValue = ''; } });

// The id this browser uses for exams (an exam stays on the device that started it).
function qxDevice_(){
  const make = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/[^A-Za-z0-9_-]/g, '');
  try{ let d = localStorage.getItem('elevateExamDevice'); if(!d){ d = make(); localStorage.setItem('elevateExamDevice', d); } return d; }
  catch(e){ return window.qxTmpDevice || (window.qxTmpDevice = make()); }
}
const qxIsPhone_ = () => /iPhone|iPod/.test(navigator.userAgent) || /Android.+Mobile/.test(navigator.userAgent)
  || (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 600);

// Autosave: answers, seconds per question and activity so far (a closed laptop loses nothing).
async function qxSave_(){
  if(!QX.on || !QX.attempt || typeof ExamPlayer === 'undefined') return;
  const snap = ExamPlayer.snapshot(); if(!snap) return;
  try{ await qzPost_({ type: 'examSave', attempt: QX.attempt, device: qxDevice_(), answers: snap.answers, times: snap.times, events: QX.events, input: QX.input }); }
  catch(err){ if(err.code === 'released' || err.code === 'alreadySubmitted') qxSignOut_(err.code); else console.error('examSave:', err); }
}
// Staff released this exam to another device (or it was turned in somewhere else): this device signs out.
function qxSignOut_(code){
  qxStop_();
  if(typeof ExamPlayer !== 'undefined') ExamPlayer.close();
  qzLock_(false);
  try{ localStorage.removeItem(QZ_CACHE_KEY); }catch(e){}
  forceReturnToLogin();
  siteSetStatus(null, code === 'released' ? 'You were signed out because your exam was moved to another device. Please continue it there.'
    : 'You were signed out because this exam was already turned in on another device.');
}
function qxStop_(){
  QX.on = false; QX.attempt = null; clearInterval(QX.saveT); QX.saveT = null; QX.awayAt = 0; QX.fsOutAt = 0;
  qxCover_(false); document.body.classList.remove('qx-blank'); { const n = document.getElementById('qxShot'); if(n) n.remove(); } qxFsLeave_();
}

function qzStartExam(m){
  const e = QZ && QZ.exams[m];
  if(!e || typeof ExamPlayer === 'undefined') return;
  if(qzPreviewStop_()) return;
  if(qxIsPhone_()){ qxNotice_('Use a laptop or iPad', 'Module exams can’t be taken on a phone. Please open the Student Portal on a laptop, desktop or iPad to take this exam.'); return; }
  if(!e.evalDone && !e.inProgress){ qxEvalOpen_(m); return; }
  if(e.inProgress && e.elsewhere){
    if(e.canMove) qxMoveAsk_(m);
    else qxNotice_('Open on another device', QZ_ERRORS.moveUsed);
    return;
  }
  qxOpenExam_(m);
}
// Moving an exam that's open on another device to this one (once per exam; the other device gets signed out).
function qxMoveAsk_(m){
  qxEvalClose_();
  const o = document.createElement('div');
  o.className = 'ai-modal-overlay qx-eval'; o.id = 'qxEval';
  o.innerHTML = `<div class="ai-modal"><h3>Continue on this device?</h3>
    <p>This exam is open on another device. If you continue here, the other device will be signed out. Your saved answers come with you, and your timer keeps running.</p>
    <p><b>You can only do this once during this exam.</b></p>
    <div class="qx-eval-btns"><button type="button" class="ai-modal-close-btn qx-ghost" onclick="qxEvalClose_()">Not now</button>
      <button type="button" class="qz-btn" onclick="qxEvalClose_(); qxOpenExam_('${m}', true)">Continue here</button></div></div>`;
  document.body.appendChild(o);
}
function qxOpenExam_(m, move){
  const e = QZ.exams[m];
  qzLock_(true);
  ExamPlayer.open({
    title: e.title, kind: 'exam', secure: true, limitMin: e.minutes, count: e.count, intro: e.intro || '',
    beforeStart: () => { QX.events = []; QX.input = { moves: 0, touches: 0, keys: 0, clicks: 0, untrusted: 0 }; QX.small = false; QX.fsBroken = false; QX.noFsLater = false; qxFsGo_(); },
    load: async () => {
      let r;
      try{ r = await qzPost_({ type: 'examStart', module: m, device: qxDevice_(), ua: navigator.userAgent, move: !!move }); }
      catch(err){ qxFsLeave_(); throw err; }
      QX.attempt = r.attempt; QX.module = m; QX.on = true; QX.awayAt = 0;
      if(QX.noFsLater || QX.fsBroken){ QX.noFsLater = false; qxEvent_('noFs'); } // (it said no before the exam loaded)
      else if(!qxFsEl_()) setTimeout(() => { // (still not in full screen: the browser never answered = can't; otherwise cover until they are)
        if(!QX.on || qxFsEl_() || QX.fsBroken) return;
        if(QX.fsPending){ QX.fsBroken = true; qxEvent_('noFs'); } else qxCover_(true);
      }, 2000);
      setTimeout(qxCheckSize_, 1500);
      QX.saveT = setInterval(qxSave_, QX_SAVE_MS);
      return { questions: r.questions, answers: r.answers || {}, secondsLeft: r.secondsLeft };
    },
    onSubmit: async (answers, meta) => {
      qxBack_();
      const body = { type: 'quizSubmit', exam: true, attempt: QX.attempt, device: qxDevice_(), answers, seconds: meta.seconds, timeUp: meta.timeUp,
        times: meta.times, events: QX.events, input: QX.input };
      qxStop_();
      try{ return await qzPost_(body); }
      catch(err){ if(err.code === 'released') setTimeout(() => qxSignOut_('released'), 2500); throw err; } // (shows why, then signs out)
    },
    onClose: () => { qxStop_(); qzLock_(false); qzLoad(); },
  });
}

/* ---------- The module evaluation (required before the first try at a module's exam; anonymous) ---------- */
function qxModName_(m){ const mod = (typeof modules !== 'undefined' ? modules : []).find(x => String(x.num) === String(m)); return mod ? mod.name : ''; }
function qxEvalOpen_(m){
  qxEvalClose_();
  const name = qxModName_(m), o = document.createElement('div');
  o.className = 'ai-modal-overlay qx-eval'; o.id = 'qxEval';
  o.innerHTML = `<div class="ai-modal" role="dialog" aria-labelledby="qxEvalT">
    <h3 id="qxEvalT">Module ${m} Evaluation</h3>
    <p class="qx-eval-intro">Before the Module ${m} Exam${name ? ` (${qzEsc(name)})` : ''}: a few questions about this module. It’s <b>anonymous</b>: your name isn’t saved with your answers. Your feedback helps us improve the course for current and future students. Please be honest and constructive.</p>
    <label>Which Module ${m} presentation did you feel was the strongest? <span class="qx-req">*</span><textarea id="qxEvS" rows="3"></textarea></label>
    <label>Which Module ${m} presentation did you feel was the weakest? And what can be improved about it? <span class="qx-req">*</span><textarea id="qxEvW" rows="3"></textarea></label>
    <label>Any additional comments or feedback you’d like to share? <span class="qz-sub">(optional)</span><textarea id="qxEvO" rows="3"></textarea></label>
    <p class="qx-err" id="qxEvErr" style="display:none;"></p>
    <div class="qx-eval-btns"><button type="button" class="ai-modal-close-btn qx-ghost" onclick="qxEvalClose_()">Not now</button>
      <button type="button" class="qz-btn" id="qxEvGo" onclick="qxEvalSend_('${m}')">Submit and go to the exam</button></div></div>`;
  document.body.appendChild(o);
  setTimeout(() => { const t = document.getElementById('qxEvS'); if(t) t.focus(); }, 50);
}
function qxEvalClose_(){ const o = document.getElementById('qxEval'); if(o) o.remove(); }
async function qxEvalSend_(m){
  const v = id => (document.getElementById(id).value || '').trim();
  const err = document.getElementById('qxEvErr'), btn = document.getElementById('qxEvGo');
  const strong = v('qxEvS'), weak = v('qxEvW'), other = v('qxEvO');
  if(!strong || !weak){ err.textContent = QZ_ERRORS.evalEmpty; err.style.display = ''; return; }
  btn.disabled = true; btn.textContent = 'Sending…'; err.style.display = 'none';
  try{ await qzPost_({ type: 'evalSubmit', module: m, strong, weak, other }); }
  catch(e){ err.textContent = e.message; err.style.display = ''; btn.disabled = false; btn.textContent = 'Submit and go to the exam'; return; }
  if(QZ && QZ.exams[m]) QZ.exams[m].evalDone = true;
  qxEvalClose_();
  qxOpenExam_(m);
}
function qxNotice_(title, text){
  qxEvalClose_();
  const o = document.createElement('div');
  o.className = 'ai-modal-overlay qx-eval'; o.id = 'qxEval';
  o.innerHTML = `<div class="ai-modal"><h3>${qzEsc(title)}</h3><p>${qzEsc(text)}</p><button type="button" class="ai-modal-close-btn" onclick="qxEvalClose_()">OK</button></div>`;
  document.body.appendChild(o);
}
// While a quiz or exam is open: no copying the questions, no right-click menu (My Notes still works normally).
function qzLock_(on){ document.body.classList.toggle('qz-lock', on); }
['copy', 'cut', 'contextmenu', 'paste'].forEach(t => document.addEventListener(t, e => {
  if(!document.body.classList.contains('qz-lock')) return;
  const inNotes = e.target.closest && e.target.closest('textarea');
  if(QX.on && (t === 'paste' || !inNotes)){ e.preventDefault(); qxEvent_(t === 'contextmenu' ? 'menu' : t === 'cut' ? 'copy' : t); return; } // (exams: nothing pasted, even into My Notes)
  if(!inNotes && t !== 'paste') e.preventDefault();
}, true));

/* ---------- NREMT Practice (Course Content card) ---------- */
async function qzOpenPractice(){
  if(typeof Practice === 'undefined') return;
  const card = document.getElementById('practiceCard');
  if(card) card.disabled = true;
  try{
    const data = await qzPost_({ type: 'practiceHome' });
    Practice.open({ cats: data.cats, modules: data.modules, attempts: data.attempts, preview: qzPreview_(),
      onStudy: qzStudy_, onSim: qzSim_, onReview: qzPracReview_, onClose: () => {} });
  }catch(err){ alert('Couldn’t open NREMT Practice: ' + err.message); }
  if(card) card.disabled = !(QZ && QZ.practice === true);
}
async function qzPracBack_(){
  Practice.refresh({}); // (straight to the home page, or Past attempts; the new scores fill in below when they come)
  try{ const d = await qzPost_({ type: 'practiceHome' }); Practice.refresh({ cats: d.cats, modules: d.modules, attempts: d.attempts }); }
  catch(err){ console.error('practiceHome error:', err); }
}
async function qzStudy_(settings){
  if(qzPreviewStop_()) return;
  let r;
  try{ r = await qzPost_({ type: 'practiceStudy', settings }); }catch(err){ alert(err.message); return; }
  if(!r.questions || !r.questions.length){ alert('Nothing to study there.'); return; }
  ExamPlayer.open({
    title: 'Study Mode', kind: 'quiz', mode: 'study', autoStart: true, limitMin: 0, noClock: !settings.timer, questions: r.questions,
    check: (id, value) => qzPost_({ type: 'practiceCheck', session: r.session, id, value }),
    onSubmit: (answers, meta) => qzPost_({ type: 'practiceFinish', session: r.session, answers, meta }),
    onClose: qzPracBack_,
  });
}
async function qzSim_(){
  if(qzPreviewStop_()) return;
  let r;
  try{ r = await qzPost_({ type: 'practiceSim' }); }catch(err){ alert(err.message); return; }
  ExamPlayer.open({
    title: 'NREMT Simulation', kind: 'exam', mode: 'sim', autoStart: true, keepOrder: true, limitMin: 120, questions: r.questions,
    onAnswer: (id, value) => qzPost_({ type: 'practiceSimAnswer', session: r.session, id, value }),
    onSubmit: (answers, meta) => qzPost_({ type: 'practiceFinish', session: r.session, answers, meta }),
    onClose: qzPracBack_,
  });
}
async function qzPracReview_(index){
  let r;
  try{ r = await qzPost_({ type: 'practiceReview', index }); }catch(err){ alert(err.message); return; }
  ExamPlayer.review({ title: r.mode === 'sim' ? 'NREMT Simulation' : 'Study Mode', kind: r.mode === 'sim' ? 'exam' : 'quiz', mode: r.mode,
    questions: r.questions, answers: r.answers, result: r.result, onClose: qzPracBack_ });
}

/* ---------- Deadlines (custom schedules): the Coursework box's next date + the pop-up with every deadline ---------- */
// Every quiz / exam with a deadline: { key, name, at, dueText, extended, done, missed }.
function qzDeadlineItems_(){
  const out = [];
  Object.entries(QZ.quizzes || {}).forEach(([k, q]) => {
    if(q.dueAt == null) return;
    const name = /^\d+$/.test(k) ? `Chapter ${Number(k)}` : k === 'pharm' ? 'Pharmacology quiz' : k === 'ride' ? 'Ride-along quiz' : (q.title || k);
    const ch = /^\d+$/.test(k) && typeof chapters !== 'undefined' ? chapters.find(c => c.n === Number(k)) : null; // (its name: "Medical Terminology")
    out.push({ key: k, kind: 'quiz', n: /^\d+$/.test(k) ? Number(k) : null, name, title: ch ? ch.name : '', at: q.dueAt, dueText: q.dueText, extended: !!q.extended,
      done: q.best != null, missed: q.best == null && !!q.closed });
  });
  Object.entries(QZ.exams || {}).forEach(([m, e]) => {
    if(e.dueAt == null) return;
    out.push({ key: 'exam-' + m, kind: 'exam', n: null, name: `Module ${m} exam`, title: e.title || '', at: e.dueAt, dueText: e.dueText, extended: !!e.extended,
      done: e.score != null && !e.inProgress, missed: e.score == null && e.state === 'closed' });
  });
  return out.sort((a, b) => a.at - b.at || (a.kind === b.kind ? (a.n || 0) - (b.n || 0) : a.kind === 'quiz' ? -1 : 1));
}
// The soonest deadline they still owe (not done, not closed), or null.
function qzNextDeadline_(){
  const now = Date.now();
  return qzDeadlineItems_().find(x => !x.done && !x.missed && x.at > now) || null;
}
function qzOpenDeadlines(){
  let ov = document.getElementById('qzDeadlinePop');
  if(!ov){
    ov = document.createElement('div'); ov.id = 'qzDeadlinePop'; ov.className = 'ai-modal-overlay';
    ov.onclick = e => { if(e.target === ov) qzCloseDeadlines(); };
    document.body.appendChild(ov);
    document.addEventListener('keydown', e => { if(e.key === 'Escape' && ov.style.display !== 'none') qzCloseDeadlines(); });
  }
  const groups = [];
  qzDeadlineItems_().forEach(x => { const g = groups[groups.length - 1]; if(g && g.at === x.at) g.items.push(x); else groups.push({ at: x.at, dueText: x.dueText, items: [x] }); });
  const now = Date.now(), next = qzNextDeadline_();
  const row = x => `<li class="qd-i ${x.done ? 'done' : x.missed ? 'miss' : ''}"><span>${qzEsc(x.name)}${x.title && x.kind === 'quiz' && x.n ? `<small>${qzEsc(x.title)}</small>` : ''}</span>`
    + `${x.done ? '<b class="qd-ok">Done ✓</b>' : x.missed ? '<b class="qd-miss">Missed</b>' : x.extended ? '<b class="qd-ext">Extended</b>' : ''}</li>`;
  ov.innerHTML = `<div class="ai-modal qd-box" role="dialog" aria-modal="true" aria-labelledby="qdTitle">
    <div class="qd-head"><h3 id="qdTitle">Deadlines</h3><button type="button" class="qd-x" onclick="qzCloseDeadlines()" aria-label="Close">&times;</button></div>
    ${groups.length ? groups.map(g => `<section class="qd-g ${g.items.every(x => x.done || x.missed) ? 'past' : ''} ${next && g.at === next.at ? 'next' : ''}">
      <div class="qd-date">${qzEsc(g.dueText)}${next && g.at === next.at ? '<span class="qd-next">Up next</span>' : ''}</div><ul>${g.items.map(row).join('')}</ul></section>`).join('')
      : '<p class="qd-none">No deadlines are set yet.</p>'}</div>`;
  ov.style.display = 'flex'; document.body.style.overflow = 'hidden';
  const nx = ov.querySelector('.qd-g.next'); if(nx) nx.scrollIntoView({ block: 'center' });
}
function qzCloseDeadlines(){ const ov = document.getElementById('qzDeadlinePop'); if(ov) ov.style.display = 'none'; document.body.style.overflow = ''; }
