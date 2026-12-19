/* =========================================================
   QUIZZES, MODULE EXAMS, GRADES & NREMT PRACTICE (Student Portal)
   Uses exam-player.js (the quiz / exam screen) and practice.js (Study Mode + NREMT Simulation). Neither one ever
   gets answer keys: questions come from the server only when Start is pressed, and the server grades.

   Where things show:
     Course Content → each chapter row: the quiz cell (div[data-qzc="01"…"38"]) + the line under its title
                      (div[data-qzm]); Chapter 12 also the Pharmacology Quiz row (div[data-qz="pharm"])
                    → each module header's "X of N quizzes" ([data-hm-sum]) and its exam row ([data-qze])
                    → the progress card (#hmProgress) and the NREMT Practice tile (#practiceCard)
     Assignments    → Grades card at the top (#qzGradesCard, "View all grades" pop-up)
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
   Exam activity (events): leaving the exam screen and coming back, sent with the answers at Submit.
   ========================================================= */
let QZ = null; // the last quizStatus answer
const QZ_FN_URL = 'https://us-central1-academy-week-5k7tx.cloudfunctions.net/portal';
const QZ_ERRORS = {
  off: 'Quizzes aren’t open in the portal yet.',
  missing: 'That quiz isn’t available.',
  expired: 'That try has expired. Please start the quiz again.',
  alreadySubmitted: 'That try was already turned in.',
  notYet: 'That isn’t open yet.',
  pass: 'Please sign in again.',
  cap: 'You’ve reached today’s practice limit (300 questions). It resets at midnight.',
  sessionEnded: 'This practice session ended because a newer one was started (one at a time). Start a new one from NREMT Practice.',
  noReview: 'That one can’t be reviewed.',
  closed: 'This one is closed: its deadline has passed.',
  notOpen: 'This exam isn’t open yet.',
  openElsewhere: 'This exam is already open on another device. You can only take it on one device. If that wasn’t you, or your other device is stuck, contact Elevate EMS staff.',
  noRetake: 'You’ve already taken this exam. A retake has to be unlocked by your instructor.',
  limited: 'Quizzes and exams are paused while your portal access is limited.',
};
const qzEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function qzPost_(body, again){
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
  if(data.status === 'error') throw new Error(qzErrText_(data.message));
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
async function qzLoad(){
  const myGeneration = siteLoginGeneration;
  try{
    const data = await qzPost_({ type: 'quizStatus' });
    if(myGeneration !== siteLoginGeneration) return;
    QZ = data;
  }catch(err){
    console.error('qzLoad error:', err);
    if(!QZ) QZ = { quizzes: {}, exams: {}, failed: true };
  }
  qzPaint();
}
// Limited: Assignments only (no quizzes). Former: scores to look at, nothing to start.
const qzCanTake = () => siteAccess !== 'limited' && siteAccess !== 'resources';
const qzPct = p => p == null ? '' : Math.round(p) + '%';

function qzPaint(){
  // Quizzes off (classes before 2027, or no quiz pass): no progress card, quiz cells, Grades card, readiness quiz, exam
  // rows or NREMT Practice; Module 1 opens. (They start hidden in the page; shown only once quizzes are on.)
  const off = !QZ || !!QZ.off || !!QZ.failed;
  [document.getElementById('qzGradesCard'), document.querySelector('[data-qz-card="ride"]'), document.getElementById('practiceCard'), document.getElementById('hmProgress')]
    .forEach(el => { if(el) el.style.display = off ? 'none' : ''; });
  qzPaintPracticeTile_(off);
  document.querySelectorAll('.hm-exam').forEach(el => { el.style.display = off ? 'none' : ''; });
  if(off){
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
  if(typeof svPaint === 'function') svPaint();
}

/* ---------- Course Content rows (Dec 2026 layout: index.html renderChapters, home.css) ---------- */
// Their next chapter: the first one whose quiz isn't taken (and hasn't closed). null = all taken.
function qzNextChapter_(){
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
  const took = q.best != null, can = !q.closed && qzCanTake();
  if(!took && q.closed) return '<span class="qz-grade miss"><span class="qz-grade-l">Grade</span><b>0%</b><span class="qz-grade-l qz-grade-x">missed</span></span>';
  const tone = !took ? '' : (q.passMark ? q.best >= q.passMark : q.best >= 80) ? 'ok' : 'low';
  return (took ? `<span class="qz-grade ${tone}"><span class="qz-grade-l">Grade</span><b>${qzPct(q.best)}</b></span>` : '')
    + (can ? `<button type="button" class="hm-btn ${took ? 'ghost' : isNext ? 'go' : ''}" onclick="qzStartQuiz('${key}')">${took ? 'Retake' : 'Start quiz'}</button>` : '');
}
// The line under a chapter's title: quiz done (attempts), Next up, or its own deadline when it isn't the class's usual
// lock date (a custom schedule or an extension).
function qzMeta_(key, isNext){
  const q = QZ.quizzes[key];
  if(!q) return '';
  const own = q.dueText && (q.extended || q.dueText !== QZ.lockText) ? `<span class="due">${q.extended ? 'Extended to' : 'Due'} ${qzEsc(q.dueText)}</span>` : '';
  if(q.best != null) return `Quiz complete · ${q.tries} ${q.tries === 1 ? 'attempt' : 'attempts'}`;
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
  // Module headers: "3 of 7 quizzes" + bar, or "All quizzes done". Exam rows: Phase 3 Step 4 (until then, when it opens).
  (typeof modules !== 'undefined' ? modules : []).forEach(mod => {
    const keys = []; for(let n = mod.range[0]; n <= Math.min(mod.range[1], 38); n++) if(QZ.quizzes[String(n).padStart(2, '0')]) keys.push(String(n).padStart(2, '0'));
    const done = keys.filter(k => QZ.quizzes[k].best != null).length, all = keys.length && done === keys.length;
    const sum = document.querySelector(`[data-hm-sum="${mod.num}"]`);
    if(sum) sum.innerHTML = keys.length ? `<span class="${all ? 'ok' : ''}">${all ? 'All quizzes done' : `${done} of ${keys.length} quizzes`}</span><span class="hm-bar"><i style="width:${Math.round(done / keys.length * 100)}%"></i></span>` : '';
    const ex = document.querySelector(`[data-qze="${mod.num}"]`), e = (QZ.exams || {})[mod.num];
    if(ex) ex.innerHTML = e ? qzExamRow_(String(mod.num)) : `Opens after Chapter ${Math.min(mod.range[1], 38)}`;
  });
  if(typeof hmAutoOpen === 'function'){
    const m = next ? (modules.find(x => next >= x.range[0] && next <= x.range[1]) || {}).num : modules.length;
    hmAutoOpen(m || 1);
  }
  qzPaintProgress_();
}
// The peach progress card: coursework lock date, chapter quizzes, module exams, skills videos (skills.js counts).
function qzPaintProgress_(){
  const set = (id, v) => { const el = document.getElementById(id); if(el) el.innerHTML = v; };
  const bar = (id, a, b) => { const el = document.getElementById(id); if(el) el.style.width = (b ? Math.round(a / b * 100) : 0) + '%'; };
  const lock = String(QZ.lockText || '');
  const at = lock.indexOf(' at ');
  set('hmLock', lock ? (at > 0 ? `<b>${qzEsc(lock.slice(0, at))}</b> at ${qzEsc(lock.slice(at + 4))}` : `<b>${qzEsc(lock)}</b>`) : '<b>TBD</b>');
  const ch = Object.keys(QZ.quizzes).filter(k => /^\d+$/.test(k)), qd = ch.filter(k => QZ.quizzes[k].best != null).length;
  set('hmQz', qd); set('hmQzT', ch.length); bar('hmQzBar', qd, ch.length);
  const ed = Object.values(QZ.exams || {}).filter(e => e.score != null).length;
  set('hmEx', ed); bar('hmExBar', ed, 5);
  const sv = typeof svCounts === 'function' ? svCounts() : { done: 0, total: 19 };
  set('hmSv', sv.done); set('hmSvT', sv.total); bar('hmSvBar', sv.done, sv.total);
}
// NREMT Practice tile: hidden for classes without quizzes; "Coming soon" until the server says practice is ready.
function qzPaintPracticeTile_(off){
  const card = document.getElementById('practiceCard');
  if(!card) return;
  const ready = !off && QZ && QZ.practice === true;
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
  const tries = took ? `<span class="qz-sub">${q.tries} ${q.tries === 1 ? 'attempt' : 'attempts'}</span>` : '';
  // (Its date only when it isn't the class's usual one, which the progress card already shows.)
  const own = q.dueText && (q.extended || q.dueText !== QZ.lockText);
  const tag = q.passMark ? (pass ? '<span class="qz-tag ok">✓ Passed</span>' : `<span class="qz-tag">${q.passMark}% to pass</span>`) : '';
  const btn = q.closed || !qzCanTake() ? '' : `<button type="button" class="qz-btn" onclick="qzStartQuiz('${key}')">${took ? 'Retake' : 'Start quiz'}</button>`;
  return `<div class="qz-row ${took ? 'taken' : ''}"><span class="qz-ic" aria-hidden="true">${QZ_PAPER}</span>
    <span class="qz-main"><b>${qzEsc(q.title)}</b>${tag}<span class="qz-line">${tries}${q.closed ? '<span class="qz-sub">Closed</span>' : own ? qzDue_(q) : ''}</span></span>${grade}${btn}</div>`;
}

// A test paper (a quiz row's icon; same drawing as the module exam rows').
const QZ_PAPER = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#c2611a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 11l2 2 4-4M9 17h6"/></svg>';
const qzDue_ = x => `<span class="qz-due">${x.extended ? 'Extended to' : 'Due'} ${qzEsc(x.dueText)}</span>`;
function qzExamRow_(m){
  const e = QZ && QZ.exams && QZ.exams[m];
  if(!e) return QZ ? '' : '<div class="qz-row qz-exam qz-wait">Loading exam…</div>';
  const meta = `${e.count} questions · ${e.minutes / 60} hour${e.minutes === 60 ? '' : 's'}`;
  let line = '', btn = '';
  const can = qzCanTake();
  if(e.state === 'notOpen') line = `<span class="qz-sub">Opens ${qzEsc(e.opensText)}</span>`;
  else if(e.state === 'open'){ line = qzDue_(e); if(can) btn = `<button type="button" class="qz-btn" onclick="qzStartExam('${m}')">Start exam</button>`; }
  else if(e.state === 'closed') line = '<span class="qz-sub">Closed · not taken · counts as 0</span>';
  else if(e.state === 'retake'){ line = `<span class="qz-score">${qzPct(e.score)}</span><span class="qz-tag ok">Retake unlocked</span>`; if(can) btn = `<button type="button" class="qz-btn" onclick="qzStartExam('${m}')">Start retake</button>`; }
  else line = `<span class="qz-score">${qzPct(e.score)}</span>${e.retake === 'used' ? '<span class="qz-sub">Retake taken · higher score counts</span>' : ''}`;
  return `<div class="qz-row qz-exam ${e.state === 'done' || e.state === 'retake' ? 'taken' : ''}"><span class="qz-ic" aria-hidden="true">🎓</span>
    <span class="qz-main"><b>${qzEsc(e.title)}</b><span class="qz-meta">${meta}</span><span class="qz-line">${line}</span></span>${btn}</div>`;
}

/* ---------- Grades (Assignments page) ---------- */
// Coursework so far = quizzes (average of each quiz's best score) and module exams (average), weighted 20 / 50,
// counting what they've taken plus anything locked and never taken (0). The final exam (30%) is added after Academy Week.
function qzGrade_(){
  const chq = Object.entries(QZ.quizzes || {}).filter(([k]) => /^\d+$/.test(k)).map(([, q]) => q);
  const qs = chq.filter(q => q.best != null || q.closed).map(q => q.best != null ? q.best : 0);
  const es = Object.values(QZ.exams || {}).filter(e => e.score != null || e.state === 'closed').map(e => e.score != null ? e.score : 0);
  const missed = chq.filter(q => q.best == null && q.closed).length + Object.values(QZ.exams || {}).filter(e => e.score == null && e.state === 'closed').length;
  const w = Object.assign({ quizzes: 20, exams: 50, final: 30 }, QZ.weights || {});
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  let sum = 0, weight = 0;
  if(qs.length){ sum += avg(qs) * w.quizzes; weight += w.quizzes; }
  if(es.length){ sum += avg(es) * w.exams; weight += w.exams; }
  return { pct: weight ? Math.round(sum / weight) : null, quizzes: chq.filter(q => q.best != null).length, exams: Object.values(QZ.exams || {}).filter(e => e.score != null).length, missed, w,
    quizTotal: Object.keys(QZ.quizzes || {}).filter(k => /^\d+$/.test(k)).length, examTotal: Object.keys(QZ.exams || {}).length };
}
function qzPaintGrades_(){
  const card = document.getElementById('qzGradesCard');
  if(!card || !QZ) return;
  if(QZ.failed){ card.querySelector('.qzg-body').innerHTML = '<p class="qz-sub">Couldn’t load your grades right now. Try again later.</p>'; return; }
  const g = qzGrade_(), other = ['pharm', 'ride'].map(k => QZ.quizzes[k]).filter(Boolean);
  card.querySelector('.qzg-body').innerHTML = `
    <div class="qzg-top"><div class="qzg-big ${g.pct == null ? 'none' : g.pct >= 80 ? 'ok' : 'low'}">${g.pct == null ? '–' : g.pct + '%'}</div>
      <div><div class="qzg-label">Coursework so far</div>
        <div class="qz-sub">${g.pct == null ? 'Shows up after your first quiz or exam.' : 'Based on what you’ve taken so far. Missed work counts as 0.'}</div>
        ${g.missed ? `<div class="qz-sub qzg-missed">${g.missed} missed (closed, never taken)</div>` : ''}</div></div>
    <div class="qzg-counts"><span><b>${g.quizzes}</b> of ${g.quizTotal} quizzes</span>${g.examTotal ? `<span><b>${g.exams}</b> of ${g.examTotal} exams</span>` : ''}
      ${other.map(q => `<span>${qzEsc(q.title.replace(/ Quiz$/, ''))} ${q.passMark && q.best != null && q.best >= q.passMark ? '<b class="ok">✓</b>' : '<span class="qz-sub">not passed yet</span>'}</span>`).join('')}</div>
    <div class="qzg-weights">Quizzes ${g.w.quizzes}% · Module exams ${g.w.exams}% · Final exam ${g.w.final}% (at Academy Week)</div>
    <button type="button" class="ai-btn" onclick="qzOpenGrades()">View all grades</button>`;
}
function qzOpenGrades(){
  if(!QZ) return;
  const mods = (typeof modules !== 'undefined' ? modules : []);
  const cell = q => q.best == null ? (q.closed ? '<b class="qzg-zero">0%</b> <span class="qz-sub">missed</span>' : `<span class="qz-sub">${q.dueText ? (q.extended ? 'extended to ' : 'due ') + qzEsc(q.dueText) : '–'}</span>`)
    : `<b>${qzPct(q.best)}</b> <span class="qz-sub">${q.tries} ${q.tries === 1 ? 'attempt' : 'attempts'}</span>`;
  const examCell = e => e.score != null ? `<b>${qzPct(e.score)}</b>${e.retake === 'used' ? ' <span class="qz-sub">retake taken</span>' : e.state === 'retake' ? ' <span class="qz-sub">retake unlocked</span>' : ''}`
    : e.state === 'closed' ? '<b class="qzg-zero">0%</b> <span class="qz-sub">missed</span>'
    : `<span class="qz-sub">${e.state === 'notOpen' ? 'Opens ' + qzEsc(e.opensText) : (e.extended ? 'Extended to ' : 'Due ') + qzEsc(e.dueText)}</span>`;
  const g = qzGrade_();
  const html = mods.map(mod => {
    const rows = [];
    for(let n = mod.range[0]; n <= mod.range[1]; n++){
      const k = String(n).padStart(2, '0'), q = QZ.quizzes[k];
      if(q) rows.push(`<tr><td>${qzEsc(q.title)}</td><td>${cell(q)}</td></tr>`);
      if(n === 12 && QZ.quizzes.pharm) rows.push(`<tr class="qzg-req"><td>${qzEsc(QZ.quizzes.pharm.title)} <span class="qz-sub">(required · ${QZ.quizzes.pharm.passMark}% to pass)</span></td><td>${cell(QZ.quizzes.pharm)}</td></tr>`);
    }
    const e = QZ.exams[mod.num];
    if(e) rows.push(`<tr class="qzg-exam"><td>${qzEsc(e.title)}</td><td>${examCell(e)}</td></tr>`);
    return `<h4>Module ${mod.num}: ${qzEsc(mod.name)}</h4><table class="qzg-table">${rows.join('')}</table>`;
  }).join('');
  const ride = QZ.quizzes.ride;
  document.getElementById('qzGradesList').innerHTML =
    `<p class="qzg-sum">Coursework so far: <b>${g.pct == null ? '–' : g.pct + '%'}</b> <span class="qz-sub">· quizzes ${g.w.quizzes}%, module exams ${g.w.exams}%, final exam ${g.w.final}% after Academy Week</span></p>`
    + html
    + (ride ? `<h4>Before clinical shifts</h4><table class="qzg-table"><tr class="qzg-req"><td>${qzEsc(ride.title)} <span class="qz-sub">(required · ${ride.passMark}% to pass)</span></td><td>${ride.best == null && ride.closed ? '<span class="qz-sub">Not taken (closed)</span>' : cell(ride)}</td></tr></table>` : '')
    + '<p class="qz-sub" style="margin-top:12px;">Quizzes count your best score. Anything that closes without being taken counts as 0. Pharmacology and Clinical Readiness are pass/fail requirements: they don’t count toward your course grade.</p>';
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
  card.querySelector('.ai-due').textContent = passed || !q.dueText ? '' : q.closed ? 'Closed: ask your instructor if you still need to take it' : (q.extended ? 'Extended to ' : 'Due ') + q.dueText;
  card.querySelector('[data-qz-ride-line]').innerHTML = q.best != null
    ? `Grade: <b>${qzPct(q.best)}</b> · ${q.tries} ${q.tries === 1 ? 'attempt' : 'attempts'} · ${q.passMark}% to pass` : `${q.passMark}% to pass. You can retake it as many times as you need.`;
  const btn = card.querySelector('[data-qz-ride-btn]');
  btn.style.display = q.closed || passed ? 'none' : ''; // (pass / fail: once passed, nothing more to do)
  btn.disabled = !qzCanTake();
  btn.textContent = q.best != null ? 'Retake Quiz' : 'Start Quiz';
  card.querySelector('[data-qz-ride-note]').style.display = qzCanTake() ? 'none' : '';
}

/* ---------- Taking a quiz / exam ---------- */
function qzStartQuiz(key){
  const q = QZ && QZ.quizzes[key];
  if(!q || typeof ExamPlayer === 'undefined') return;
  let attempt = null;
  qzLock_(true);
  ExamPlayer.open({
    title: q.title, kind: 'quiz', limitMin: 0, count: q.count, passMark: q.passMark || null, intro: q.intro || '',
    load: async () => { const r = await qzPost_({ type: 'quizStart', quiz: key }); attempt = r.attempt; return r.questions; },
    onSubmit: (answers, meta) => qzPost_({ type: 'quizSubmit', attempt, answers, seconds: meta.seconds, timeUp: meta.timeUp }),
    onClose: () => { qzLock_(false); qzLoad(); },
  });
}
// Exams: leaving the exam screen is recorded (switching apps or tabs, minimizing, another window) with how long they
// were gone; the list goes with the answers.
let qzEvents = null, qzAwayAt = 0;
function qzAway_(){ if(!qzEvents || qzAwayAt) return; qzAwayAt = Date.now(); qzEvents.push({ at: new Date().toISOString(), what: 'left' }); }
function qzBack_(){ if(!qzEvents || !qzAwayAt) return; qzEvents.push({ at: new Date().toISOString(), what: 'back', secs: Math.round((Date.now() - qzAwayAt) / 1000) }); qzAwayAt = 0; }
document.addEventListener('visibilitychange', () => document.hidden ? qzAway_() : qzBack_());
window.addEventListener('blur', qzAway_);
window.addEventListener('focus', qzBack_);

function qzStartExam(m){
  const e = QZ && QZ.exams[m];
  if(!e || typeof ExamPlayer === 'undefined') return;
  let attempt = null;
  qzLock_(true);
  ExamPlayer.open({
    title: e.title, kind: 'exam', limitMin: e.minutes, count: e.count, intro: e.intro || '',
    load: async () => { const r = await qzPost_({ type: 'examStart', module: m }); attempt = r.attempt; qzEvents = []; qzAwayAt = 0; return r.questions; },
    onSubmit: (answers, meta) => { qzBack_(); const events = qzEvents || []; qzEvents = null;
      return qzPost_({ type: 'quizSubmit', attempt, answers, seconds: meta.seconds, timeUp: meta.timeUp, events }); },
    onClose: () => { qzEvents = null; qzLock_(false); qzLoad(); },
  });
}
// While a quiz or exam is open: no copying the questions, no right-click menu (My Notes still works normally).
function qzLock_(on){ document.body.classList.toggle('qz-lock', on); }
['copy', 'cut', 'contextmenu'].forEach(t => document.addEventListener(t, e => {
  if(document.body.classList.contains('qz-lock') && !(e.target.closest && e.target.closest('textarea'))) e.preventDefault();
}, true));

/* ---------- NREMT Practice (Course Content card) ---------- */
async function qzOpenPractice(){
  if(typeof Practice === 'undefined') return;
  const card = document.getElementById('practiceCard');
  if(card) card.disabled = true;
  try{
    const data = await qzPost_({ type: 'practiceHome' });
    Practice.open({ cats: data.cats, modules: data.modules, attempts: data.attempts,
      onStudy: qzStudy_, onSim: qzSim_, onReview: qzPracReview_, onClose: () => qzWatermark_(false) });
    qzWatermark_(true);
  }catch(err){ alert('Couldn’t open NREMT Practice: ' + err.message); }
  if(card) card.disabled = !(QZ && QZ.practice === true);
}
async function qzPracBack_(){
  try{ const d = await qzPost_({ type: 'practiceHome' }); Practice.refresh({ cats: d.cats, modules: d.modules, attempts: d.attempts }); }
  catch(err){ console.error('practiceHome error:', err); }
}
async function qzStudy_(settings){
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

/* ---------- Watermark (every NREMT Practice screen): their name and email, faint, tiled over everything ---------- */
function qzWatermark_(on){
  let el = document.getElementById('qzWatermark');
  if(!on){ if(el) el.remove(); return; }
  if(el) return;
  const who = [typeof siteName === 'string' ? siteName : '', typeof siteEmail === 'string' ? siteEmail : ''].filter(Boolean).join(' · ');
  const text = who.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="220"><text x="210" y="110" text-anchor="middle" transform="rotate(-24 210 110)" `
    + `font-family="Arial, sans-serif" font-size="15" fill="#02273D" fill-opacity="0.09">${text}</text></svg>`;
  el = document.createElement('div');
  el.id = 'qzWatermark';
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483000;background-image:url("data:image/svg+xml;charset=utf-8,'
    + encodeURIComponent(svg) + '");background-repeat:repeat;';
  document.body.appendChild(el);
}
