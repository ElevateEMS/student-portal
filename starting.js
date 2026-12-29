/* =========================================================
   GETTING STARTED (Dec 28 2026) + the shared student info (FAQs, textbook, refund policy, quick links).
   Before a student's orientation starts, the portal script signs them in with access "starting" and the page shows only
   #tab-starting: their orientation, a checklist (tuition, textbook, VAOEMS) with three optional items, the FAQs and the
   quick links. At the start of their orientation the page signs them in again and the full portal opens on its own.
   The same FAQs, VAOEMS link and Steps graphic are on the full portal's Resources page (#rsInfo), and the textbook
   buttons + refund policy are in the JB Learning / Tuition pop-ups (index.html resOpenJbl / resOpenTuition).
   The checklist's own ticks are saved on the student's record (Code.gs gsSave_) for the Admin app's Getting Started
   column; tuition and "bought through us" come from the roster.
   ========================================================= */

// The textbook package: one place, so a change (Advantage → Essentials) is one edit here.
const BOOK_TITLE = 'Emergency Care and Transportation of the Sick and Injured (13th ed.)';
const BOOK_PACKAGE = 'Advantage Package';
const BOOK_US_URL = 'https://tally.so/r/gDQJQJ';
const BOOK_PUB_URL = 'https://www.psglearning.com/catalog/productdetails/9781284325232';
const PAYMENT_URL = 'https://tally.so/r/RGZ8A9';
const VAOEMS_URL = 'https://vdhems.vdh.virginia.gov/emsapps/f?p=400:LOGIN_DESKTOP::::::';
const JBL_URL = 'https://www2.jblearning.com//my-account/login';
const STEPS_IMG = 'steps-to-become-an-emt.jpg';

const REFUND_HTML = '<p>If you withdraw within one week of the course start date, you are eligible for a refund minus the deposit.</p>'
  + '<p>No refunds will be issued after that period.</p>'
  + '<p>The digital textbook remains non-refundable once purchased on behalf of the student.</p>';

// The FAQs (from the website's Student Resources page, Dec 2026; Student Portal + JB Learning reworded to match the syllabus).
const STUDENT_FAQS = [
  ['What do I use the Student Portal for?',
    '<p>The Elevate EMS Student Portal is your online classroom (Learning Management System). This is where you’ll:</p>'
    + '<ul><li>Watch pre-recorded lectures and PowerPoint presentations, and use the study guides</li><li>View and review the required skills demonstration videos</li>'
    + '<li>Submit assignments and paperwork (e.g., patient contacts)</li><li>Take quizzes and module exams, and view your course grade</li></ul>'
    + '<p>You’ll log in regularly, so you might benefit from bookmarking the page to your phone’s home screen (similar to an app).</p>'
    + '<p>Before orientation, the portal shows your Getting Started page. Your full course opens at the start of your orientation.</p>'],
  ['What do I use JB Learning for?',
    '<p>JB Learning (Navigate) is where you’ll access your digital textbook and audiobook, and Navigate TestPrep (the NREMT practice exam system).</p>'],
  ['What do I need to do before orientation?',
    '<ul><li>Respond to the welcome email so that we can verify communications with you.</li>'
    + '<li>Please be sure to purchase your book before orientation, as you will not be able to begin any coursework until you’ve done so. Your digital textbook (if purchased through us), course access code for JB Learning, and orientation meeting link will all be provided before orientation.</li>'
    + '<li>If you have not already done so, your next tuition payment is due 11:59pm the night before orientation.</li>'
    + '<li>Make sure you have a camera to use (laptop, iPad, phone) for the orientation meeting so that we can verify your attendance in accordance with VAOEMS policies.</li>'
    + '<li>During orientation we will be enrolling you in your VAOEMS account - please do NOT attempt to enroll on your own ahead of time. However, if you <em>already</em> have a VAOEMS account (from a prior EMT class or agency affiliation), please confirm your login information before orientation. If you forgot your login information or are locked out, you <em>must</em> resolve this before orientation.</li>'
    + '<li>We walk you through everything else! You’ve got this.</li></ul>'],
  ['What happens during orientation?',
    '<p>Orientation is a mandatory virtual session held on the course start date. During this session, we will:</p>'
    + '<ul><li>Review course expectations</li><li>Collect required paperwork</li><li>Walk you through how to join the course on JB Learning</li><li>Show you how to navigate the Student Portal and JB Learning</li></ul>'
    + '<p>You will not be allowed to begin the course until this session is completed and all required documents are submitted.</p>'],
  ['What if I don’t already have a CPR certification?',
    '<p><b>No problem at all!</b> You do not need your CPR certification to enroll or begin the classroom portion of the course. However, a valid BLS CPR certification is a mandatory requirement to graduate.</p>'
    + '<p>To make this as easy as possible, Elevate EMS will host two separate in-person skills check-off days depending on your timeline:</p>'
    + '<ul><li><b>Option 1 (For early ride-alongs):</b> We will host <b>one dedicated CPR day during the program</b> for students who want to get certified early so they can start their clinical ride-alongs right away.</li>'
    + '<li><b>Option 2 (During Academy Week):</b> We will host <b>one dedicated CPR day during Academy Week</b> for students who do not need the certification prior to that point.</li></ul>'
    + '<p>If you plan to get certified through us, you just need to coordinate with us in advance and ensure you complete the required online training modules <em>before</em> your scheduled in-person check-off day.</p>'
    + '<p><b>Important Deadline Note:</b> If you plan on completing your ride-alongs through an Elevate EMS agency connection, <b>you must successfully obtain your CPR certification before scheduling your first ride-along shift.</b> Otherwise, you must have it completed by the final day of the program.</p>'],
  ['Do I need to buy the textbook myself?',
    '<p>Yes, unless purchased with your enrollment, as the textbook is not included in your tuition. You’ll need to purchase:</p>'
    + '<p><a href="' + BOOK_PUB_URL + '" target="_blank" rel="noopener">' + BOOK_TITLE + ' <b>Advantage Access</b></a> - Jones &amp; Bartlett Learning (Public Safety Group)</p>'
    + '<p>You can either purchase your book from the distributer for ~ $270 or at a discounted rate for $250 through Elevate EMS (<a href="' + BOOK_US_URL + '" target="_blank" rel="noopener">here</a>).</p>'
    + '<p>Your access code to join the online course will be provided before orientation.</p>'
    + '<p>Please note that you cannot begin any coursework until you purchase your book.</p>'],
  ['What are patient contacts and how do I complete them?',
    '<p>You’re required to complete 10 patient contacts as part of the course. At least 5 must be real patient interactions before Academy Week. These can be done through an ambulance company, ER, clinic, or rescue squad. If you need help arranging clinical opportunities, let us know early to allow time for scheduling with LifeCare Medical Transports.</p>'],
  ['What is Academy Week?',
    '<p>Academy Week is your in-person skills training and testing week, held in Virginia. It’s a required part of the course and includes:</p>'
    + '<ul><li>Hands-on practice and psychomotor skill check-offs</li><li>Optional CPR certification (if you don’t already have it)</li><li>The NREMT Psychomotor Exam on the final day</li><li>Your final exam will be held the first day of Academy Week</li></ul>'
    + '<p>You must successfully complete Academy Week to become eligible for EMT certification.</p>'],
  ['What are the steps to become a certified EMT?',
    '<p>To earn your EMT certification, you’ll complete three main steps:</p>'
    + '<p><b>Step 1: Pass the Course</b><br>You must finish all online coursework, meet all deadlines, and score at least 80% on your final exam to pass the course.</p>'
    + '<p><b>Step 2: Pass the Psychomotor (Skills) Exam</b><br>During Academy Week, you’ll complete hands-on skill testing in both Medical and Trauma scenarios. You must pass all required skills to move on to Step 3.</p>'
    + '<p><b>Step 3: Pass the NREMT Cognitive Exam</b><br>Once you’ve completed the course and passed your psychomotor exam, you’ll be eligible to self-schedule your NREMT written exam (cognitive exam) through the National Registry of EMTs. Our course/exams prepare you for this!</p>'
    + '<p>Your first NREMT attempt is covered by VAOEMS.</p>'],
  ['What happens if I don’t pass a test or skills check-off on the first try?',
    '<p>We’re here to support your success—and we’ve built in structured opportunities for growth and remediation.</p>'
    + '<p><b>Course Quizzes and Exams</b></p><ul><li>Quizzes are open-note and designed to reinforce learning.</li><li>We provide study guides, review materials, and weekly coaching to help you succeed in the course and with your quizzes/exams.</li>'
    + '<li>To pass the class, you must finish with at least an 80% course grade and also obtain at least an 80% on the final exam.</li><li>You are permitted one exam retake, which you can even choose to use on the final exam if needed!</li></ul>'
    + '<p><b>Psychomotor (Skills) Testing at Academy Week</b></p><ul><li>You’ll have up to three attempts per skill station.</li><li>Most retests, if needed, happen the same day.</li><li>If additional attempts are needed beyond that, a separate retest session can be arranged for a small fee.</li></ul>'
    + '<p><b>NREMT Cognitive Exam</b></p><ul><li>Your first NREMT attempt is included with tuition.</li><li>If you don’t pass on the first try, you can retake it (up to three times per testing cycle).</li><li>We offer free remediation and guidance through your first three attempts.</li><li>If more retests are needed, formal remediation is available for an additional fee.</li></ul>'],
];

const stEsc_ = s => (typeof escapeHtml_ === 'function' ? escapeHtml_(s) : String(s == null ? '' : s));
const ST_ICONS = {
  book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 5.5c3-1.3 6.3-1.3 9.5.5v14c-3.2-1.8-6.5-1.8-9.5-.5zM21.5 5.5c-3-1.3-6.3-1.3-9.5.5v14c3.2-1.8 6.5-1.8 9.5-.5z"/></svg>',
  steps: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4v-4h4v-4h4V8h4"/><path d="M4 4v16"/></svg>',
  id: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16c.6-1.7 1.8-2.5 3.2-2.5s2.6.8 3.2 2.5M14.5 10h4M14.5 13h3"/></svg>',
  video: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="6" width="13" height="12" rx="2"/><path d="M15.5 10l6-3.5v11l-6-3.5"/></svg>',
  go: '<svg class="hm-tile-go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2L18.5 8"/></svg>',
};

/* ---- Shared pieces ---- */
// The FAQs as tap-to-open rows (each in a <details>, so nothing else is needed to open / close them).
function faqHtml_(onOpen){
  return '<div class="st-faqs">' + STUDENT_FAQS.map(([q, a]) => `<details class="st-faq"${onOpen ? ` ontoggle="if(this.open) ${onOpen}"` : ''}><summary>${q}</summary><div class="st-faq-a">${a}</div></details>`).join('') + '</div>';
}
// "Need the textbook?": the version reminder and the two buttons (ours first).
function bookButtonsHtml_(){
  return `<p class="st-book-note">Make sure you get <b>${BOOK_TITLE}</b> with the <b>${BOOK_PACKAGE}</b>. Other versions won’t work with our course.</p>
    <div class="st-btns"><a class="rs-btn" href="${BOOK_US_URL}" target="_blank" rel="noopener">Buy through Elevate EMS</a>
    <a class="rs-btn ghost" href="${BOOK_PUB_URL}" target="_blank" rel="noopener">Buy from JB Learning</a></div>`;
}
function stepsOpen(){
  if(typeof resOpenPop_ !== 'function') { window.open(STEPS_IMG, '_blank'); return; }
  resOpenPop_('Steps to Become an EMT', `<img class="st-steps-img" src="${STEPS_IMG}" alt="Steps to obtain your Virginia EMT and NREMT: 1 pass the class (watch lectures, take quizzes and exams, review all skills), patient contacts (attend ride alongs, obtain 10 patient contacts, fill out and upload required paperwork), Academy Week (attend, review and practice, get signed off on all skills); 2 psychomotor exam (pass a medical and a trauma patient scenario); 3 NREMT exam (schedule with Pearson Vue and pass).">`, '', '');
}
function vaoemsOpen(){
  if(typeof resOpenPop_ !== 'function') { window.open(VAOEMS_URL, '_blank'); return; }
  resOpenPop_('VAOEMS', '<p>Please verify your login information if you’ve <em>ever</em> had a VAOEMS account (from a prior EMT class or agency affiliation). Otherwise, we’ll help you create an account during orientation, so please don’t create one beforehand.</p>', 'Open VAOEMS', VAOEMS_URL);
}
function faqPopOpen(){ if(typeof resOpenPop_ === 'function') resOpenPop_('FAQs', faqHtml_(), '', ''); }

/* ---- The full portal's Resources page: FAQs + quick links (#rsInfo) ---- */
function rsInfoPaint(){
  const el = document.getElementById('rsInfo'); if(!el || el.dataset.done) return;
  el.dataset.done = '1';
  el.innerHTML = `<section class="rs-panel st-info-faq" aria-label="FAQs"><div class="rs-panel-head"><span class="hm-tile-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8 1c0 1.7-2.4 2.1-2.4 3.7M12 17.2h.01"/></svg></span><b>FAQs</b></div>${faqHtml_()}</section>
    <section class="rs-panel st-info-links" aria-label="Quick Links"><div class="rs-panel-head"><span class="hm-tile-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/></svg></span><b>Quick Links</b></div>
      <button type="button" class="hm-tile rs-card" onclick="stepsOpen()"><span class="hm-tile-ic">${ST_ICONS.steps}</span><span class="hm-tile-t"><b>Steps to Become an EMT</b></span>${ST_ICONS.go}</button>
      <button type="button" class="hm-tile rs-card" onclick="vaoemsOpen()"><span class="hm-tile-ic">${ST_ICONS.id}</span><span class="hm-tile-t"><b>VAOEMS</b><span>Verify your login if you’ve ever had an account</span></span>${ST_ICONS.go}</button>
    </section>`;
}

/* ---- Getting Started ---- */
let stInfo = null, stAnswers = {}, stSaveT = null, stSwitchT = null, stLoading = false;
function showStartingPage_(){
  document.querySelectorAll('.app-tab').forEach(t => t.classList.remove('active'));
  document.getElementById('tab-starting').classList.add('active');
  ['navBtnLinks', 'navBtnAssignments', 'navBtnRideAlong'].forEach(id => { const b = document.getElementById(id); if(b) b.style.display = 'none'; });
  const lb = document.getElementById('limitedBanner'); if(lb) lb.style.display = 'none';
  if(typeof showLogoutOnlyNav_ === 'function') showLogoutOnlyNav_(true);
  window.scrollTo({ top: 0 });
}
async function loadGettingStarted(){
  const el = document.getElementById('stBody'); if(!el || stLoading) return;
  stLoading = true;
  const gen = typeof siteLoginGeneration === 'number' ? siteLoginGeneration : 0;
  if(!stInfo) el.innerHTML = '<p class="rs-panel-empty">Loading…</p>';
  try{
    const res = await fetch(APPS_SCRIPT_URL + '?action=getGettingStarted&cohort=' + encodeURIComponent(siteCohort) + '&email=' + encodeURIComponent(siteEmail));
    const data = await res.json();
    if(typeof siteLoginGeneration === 'number' && gen !== siteLoginGeneration) return; // (someone else signed in meanwhile)
    if(data.status === 'error') throw new Error(data.message);
    stInfo = data; stAnswers = Object.assign({}, data.answers || {});
    stPaint_();
    stScheduleSwitch_(data.orientAt);
  }catch(err){
    console.error('loadGettingStarted error:', err);
    if(!stInfo) el.innerHTML = '<p class="rs-panel-empty">We couldn’t load this right now. Please refresh the page in a moment.</p>';
  }finally{ stLoading = false; }
}
// At the start of their orientation: sign in again, and the full portal opens (checked again each minute, in case the
// computer slept through it).
function stScheduleSwitch_(at){
  clearTimeout(stSwitchT); clearInterval(window.stSwitchI);
  if(!at) return;
  const go = () => { if(siteAccess !== 'starting' || !siteLoginToken) return; clearInterval(window.stSwitchI);
    sitePost_({ type: 'resumeSession', token: siteLoginToken, email: siteEmail }).then(d => { siteApplySession_(d); if(siteAccess !== 'starting') enterAppShell(); else stScheduleSwitch_(at + 60e3); }).catch(() => {}); };
  const wait = at - Date.now() + 5e3;
  if(wait <= 0) { go(); return; }
  stSwitchT = setTimeout(go, Math.min(wait, 2147483000));
  window.stSwitchI = setInterval(() => { if(Date.now() >= at + 5e3) go(); }, 60e3);
}
const stDone_ = () => {
  const t = (stInfo || {}).tuition, a = stAnswers;
  return { pay: !!(t && (t.paidInFull || (t.next && t.next.paid))), book: !!((stInfo || {}).bookUs || a.pub),
    va: a.vaoems === 'no' || (a.vaoems === 'yes' && !!a.vaoemsOk) };
};
function stPaint_(){
  const el = document.getElementById('stBody'); if(!el || !stInfo) return;
  const i = stInfo, a = stAnswers, d = stDone_(), n = [d.pay, d.book, d.va].filter(Boolean).length, t = i.tuition;
  const first = typeof siteFirstName_ === 'function' ? siteFirstName_(siteName) : '';
  const mark = on => `<span class="st-mark ${on ? 'on' : ''}">${on ? ST_ICONS.check : ''}</span>`;
  const box = (key, label, on) => `<label class="st-tick"><input type="checkbox" ${on ? 'checked' : ''} onchange="stSet('${key}', this.checked)"> <span>${label}</span></label>`;
  // 1 Tuition
  let pay;
  if(t && t.paidInFull) pay = '<p class="st-ok">You’ve paid your tuition in full. Thank you!</p>';
  else if(d.pay) pay = '<p class="st-ok">Your next payment is in. Thank you!</p>';
  else pay = `<p>${t && t.next ? `Your next payment (<b>$${Number(t.next.amount).toLocaleString('en-US')}</b>) is due <b>${stEsc_(t.next.due)}</b>.` : 'Your next tuition payment is due by 11:59 PM the night before orientation.'}</p>
    <div class="st-btns"><a class="rs-btn" href="${PAYMENT_URL}" target="_blank" rel="noopener">Payment Portal</a></div>`;
  pay += `<details class="st-mini"><summary>Refund policy</summary><div>${REFUND_HTML}</div></details>`;
  // 2 Textbook
  const book = i.bookUs ? '<p class="st-ok">You bought your textbook through Elevate EMS. Your access will be provided before orientation.</p>'
    : bookButtonsHtml_() + box('pub', 'I bought it from the publisher', a.pub);
  // 3 VAOEMS
  const pick = (v, label) => `<button type="button" class="st-pick ${a.vaoems === v ? 'on' : ''}" onclick="stSet('vaoems', '${v}')">${label}</button>`;
  let va = `<p>Have you ever had a VAOEMS login (from a prior EMT class or an agency)?</p><div class="st-picks">${pick('yes', 'Yes')}${pick('no', 'No')}</div>`;
  if(a.vaoems === 'yes') va += `<p>Please confirm you can log in before orientation, so we can register you with the class during orientation. If you forgot your login or are locked out, you must resolve this before orientation.</p>
    <div class="st-btns"><a class="rs-btn ghost" href="${VAOEMS_URL}" target="_blank" rel="noopener">Open VAOEMS</a></div>${box('vaoemsOk', 'I confirmed I can log in', a.vaoemsOk)}`;
  if(a.vaoems === 'no') va += '<p class="st-ok">Great. Please don’t create an account beforehand. We’ll walk you through it during orientation.</p>';
  const item = (on, num, title, body) => `<li class="st-item ${on ? 'done' : ''}"><div class="st-item-h">${mark(on)}<b>${num}. ${title}</b></div><div class="st-item-b">${body}</div></li>`;
  el.innerHTML = `
    <section class="st-hero">
      <h2>Welcome to Elevate EMS${first ? ', ' + stEsc_(first) : ''}!</h2>
      ${i.orientText ? `<p class="st-when">Your orientation: <b>${stEsc_(i.orientText)}</b></p>` : '<p class="st-when">Your orientation date will show here once it’s set.</p>'}
      ${i.meet ? `<div class="st-btns"><a class="rs-btn" href="${stEsc_(i.meet)}" target="_blank" rel="noopener">${ST_ICONS.video} Google Meet link</a></div>` : ''}
      <p class="st-sub">Your full Student Portal opens at the start of your orientation${i.orientText ? ' on ' + stEsc_(i.orientText) : ''}. Until then, here’s what to do to get ready.</p>
    </section>
    <section class="rs-panel st-check">
      <div class="rs-panel-head"><b>Before your orientation</b><span class="st-count">${n} of 3 done</span></div>
      <ol class="st-list">${item(d.pay, 1, 'Tuition payment', pay)}${item(d.book, 2, 'Buy your textbook', book)}${item(d.va, 3, 'VAOEMS account', va)}</ol>
      <div class="st-opt"><b>Also helpful</b> <span class="muted">(optional)</span>
        ${box('faq', 'Read the FAQs below', a.faq)}
        ${box('camera', 'Have a camera ready for orientation (laptop, iPad, or phone) so we can verify your attendance', a.camera)}
        ${i.orientAt ? `<label class="st-tick"><input type="checkbox" ${a.cal ? 'checked' : ''} onchange="stSet('cal', this.checked)"> <span><button type="button" class="st-link" onclick="stCalendar()">Add orientation to my calendar</button></span></label>` : ''}
      </div>
    </section>
    <section class="rs-panel st-faq-panel"><div class="rs-panel-head"><b>FAQs</b></div>${faqHtml_("stSet('faq', true)")}</section>
    <section class="rs-panel st-links"><div class="rs-panel-head"><b>Quick Links</b></div>
      <button type="button" class="hm-tile rs-card" onclick="stepsOpen()"><span class="hm-tile-ic">${ST_ICONS.steps}</span><span class="hm-tile-t"><b>Steps to Become an EMT</b></span>${ST_ICONS.go}</button>
      <button type="button" class="hm-tile rs-card" onclick="vaoemsOpen()"><span class="hm-tile-ic">${ST_ICONS.id}</span><span class="hm-tile-t"><b>VAOEMS</b><span>Verify your login if you’ve ever had an account</span></span>${ST_ICONS.go}</button>
      <a class="hm-tile rs-card" href="${JBL_URL}" target="_blank" rel="noopener"><span class="hm-tile-ic">${ST_ICONS.book}</span><span class="hm-tile-t"><b>JB Learning</b><span>Your digital textbook</span></span>${ST_ICONS.go}</a>
    </section>`;
}
// A tick or answer: shown at once, saved a moment later (Code.gs gsSave_).
function stSet(key, val){
  if(stAnswers[key] === val) return;
  stAnswers[key] = val;
  if(key === 'vaoems' && val === 'no') stAnswers.vaoemsOk = false;
  if(key !== 'faq') stPaint_(); // (the FAQ tick: no repaint, so the question they opened stays open)
  else { const cb = document.querySelector('#stBody .st-opt input[onchange*="\'faq\'"]'); if(cb) cb.checked = !!val; }
  clearTimeout(stSaveT);
  stSaveT = setTimeout(() => sitePost_({ type: 'gsSave', cohort: siteCohort, email: siteEmail, answers: stAnswers }).catch(err => console.error('gsSave error:', err)), 600);
}
// "Add orientation to my calendar": a calendar file (iPhone / Mac open it in Calendar), 2 hours long, with the Meet link.
function stCalendar(){
  const i = stInfo || {}; if(!i.orientAt) return;
  const z = ms => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Elevate EMS//Student Portal//EN', 'BEGIN:VEVENT', 'UID:orientation-' + i.orientAt + '@elevateemsacademy.com',
    'DTSTAMP:' + z(Date.now()), 'DTSTART:' + z(i.orientAt), 'DTEND:' + z(i.orientAt + 2 * 3600e3), 'SUMMARY:Elevate EMS EMT Orientation (Google Meet)',
    'DESCRIPTION:Mandatory virtual orientation. Have a camera ready.' + (i.meet ? '\\nJoin: ' + i.meet : ''), i.meet ? 'URL:' + i.meet : '', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const link = document.createElement('a'); link.href = url; link.download = 'Elevate EMS Orientation.ics'; document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30e3);
  stSet('cal', true);
}
