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
// Jan 2027: NEW_PAYMENTS = true sends the payment + textbook buttons to the Stripe checkout (pay.html) instead of the
// Tally forms. Stays false until go-live day (the checkout is in Stripe's test mode until then).
const NEW_PAYMENTS = false;
const BOOK_US_URL = NEW_PAYMENTS ? 'pay.html?book=1' : 'https://tally.so/r/gDQJQJ';
const BOOK_PUB_URL = 'https://www.psglearning.com/catalog/productdetails/9781284325232';
const PAYMENT_URL = NEW_PAYMENTS ? 'pay.html' : 'https://tally.so/r/RGZ8A9';
const VAOEMS_URL = 'https://vdhems.vdh.virginia.gov/emsapps/f?p=400:LOGIN_DESKTOP::::::';
const JBL_URL = 'https://www2.jblearning.com//my-account/login';
const STEPS_IMG = 'steps-to-become-an-emt.jpg';

const REFUND_HTML = '<p>If you withdraw within one week of the course start date, you are eligible for a refund minus the deposit.</p>'
  + '<p>No refunds will be issued after that period.</p>'
  + '<p>The digital textbook remains non-refundable once purchased on behalf of the student.</p>';

// The FAQs (from the website's Student Resources page, Dec 2026; Student Portal + JB Learning reworded to match the syllabus).
const STUDENT_FAQS = [
  ['What are the steps to become an EMT?',
    '<p>To earn your EMT certification, you’ll complete three main steps:</p>'
    + '<p><b>Step 1: Pass the Course</b><br>You must finish all online coursework, meet all deadlines, score at least 80% on your final exam and at least 80% in the course overall, and pass your Academy Week skills sign-offs.</p>'
    + '<p><b>Step 2: Pass the Psychomotor (Skills) Exam</b><br>On the last day of Academy Week, you’ll take the VAOEMS psychomotor exam, where you must pass one Medical scenario and one Trauma scenario. You must pass both to move on to Step 3.</p>'
    + '<p><b>Step 3: Pass the NREMT Cognitive Exam</b><br>Once you’ve completed the course and passed your psychomotor exam, you’ll be eligible to self-schedule your NREMT written (cognitive) exam at a Pearson VUE testing site. Our course prepares you for this exam!</p>'
    , 'steps'],
  ['What do I use this Student Portal for?',
    '<p>Before orientation, this portal is where you’ll complete your Getting Started checklist (tuition, textbook, and VAOEMS) and find answers to common questions. Once your orientation begins, it becomes your online classroom (Learning Management System), where you’ll:</p>'
    + '<ul><li>Watch pre-recorded lectures and PowerPoint presentations, and use the study guides</li><li>View and review the required skills demonstration videos</li>'
    + '<li>Submit assignments and paperwork (e.g., patient contacts)</li><li>Take quizzes and module exams, and view your course grade</li></ul>'
    + '<p>You’ll log in regularly, so you might benefit from adding it to your phone’s home screen as a mobile app. <button type="button" class="st-link" onclick="showInfoModal(\'addToHomeScreen\')">How to add it to your home screen</button></p>'],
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
  ['How long is orientation?',
    '<p>We schedule 4 hours for orientation because we have to report the maximum time it could take to the VAOEMS. It usually runs about 2.5 hours, but the timing truly depends on how many questions students ask during the meeting. You must attend the entire session. If you can\u2019t make it, please contact our staff as soon as possible to schedule a custom orientation (a $100 fee applies).</p>'],
  ['What if I don’t already have a CPR certification?',
    '<p>No problem! You don’t need a CPR certification to enroll or begin the course, but a valid BLS CPR certification is required to graduate. If you don’t already have one, Elevate EMS offers two in-person options:</p>'
    + '<ul><li><b>Full CPR course</b>, held earlier in the program. Choose this if you plan to schedule clinical shifts through Elevate EMS, since a valid CPR certification is required before we can schedule shifts with our partner sites.</li>'
    + '<li><b>Skills check-off during Academy Week</b>, a condensed option for students who don’t need certification earlier. It requires completing an online AHA training module ($37, paid directly to the AHA) before you arrive, to minimize disruptions to the week’s activities.</li></ul>'
    + '<p>Either option is open to any student, and you can choose or change your option up to 2 weeks before your chosen check-off date.</p>'],
  ['Do I need to buy the textbook myself?',
    '<p>Yes, unless purchased with your enrollment, as the textbook is not included in your tuition. You’ll need to purchase:</p>'
    + '<p><a href="' + BOOK_PUB_URL + '" target="_blank" rel="noopener">' + BOOK_TITLE + ' <b>Advantage Access</b></a> - Jones &amp; Bartlett Learning (Public Safety Group)</p>'
    + '<p>You can either purchase your book from the distributer for ~ $270 or at a discounted rate for $250 through Elevate EMS (<a href="' + BOOK_US_URL + '" target="_blank" rel="noopener">here</a>).</p>'
    + '<p>Your access code to join the online course will be provided before orientation.</p>'
    + '<p>Please note that you cannot begin any coursework until you purchase your book.</p>'],
  ['What are patient contacts and how do I complete them?',
    '<p>You’re required to complete 10 patient contacts as part of the course. At least 5 must be real patient interactions before Academy Week. These can be done through an ambulance company, ER, clinic, or rescue squad. If you need help arranging clinical opportunities, you’ll submit a Clinical Request form in the Student Portal to schedule with one of our clinical partners.</p>'],
  ['What is Academy Week?',
    '<p>Academy Week is your in-person skills training and testing week, held in Virginia. It’s a required part of the course and includes:</p>'
    + '<ul><li>Hands-on practice and psychomotor skill check-offs</li><li>Optional CPR certification (if you don’t already have it)</li><li>The NREMT Psychomotor Exam on the final day</li><li>Your final exam will be held the first day of Academy Week</li></ul>'
    + '<p>You must successfully complete Academy Week to become eligible for EMT certification.</p>'],
  ['What happens if I don’t pass a test or skills check-off on the first try?',
    '<p>We’re here to support your success—and we’ve built in structured opportunities for growth and remediation.</p>'
    + '<p><b>Course Quizzes and Exams</b></p><ul><li>Quizzes are open-note and designed to reinforce learning.</li><li>We provide study guides, review materials, and weekly coaching to help you succeed in the course and with your quizzes/exams.</li>'
    + '<li>To pass the class, you must finish with at least an 80% course grade and also obtain at least an 80% on the final exam.</li><li>You are permitted one exam retake, which you can even choose to use on the final exam if needed!</li></ul>'
    + '<p><b>Psychomotor (Skills) Testing at Academy Week</b></p><ul><li>You’ll have up to three attempts per skill station.</li><li>Most retests, if needed, happen the same day.</li><li>If additional attempts are needed beyond that, a separate retest session can be arranged for an additional fee.</li></ul>'
    + '<p><b>NREMT Cognitive Exam</b></p><ul><li>Your first NREMT attempt is included with tuition.</li><li>If you don’t pass on the first try, you can retake it (up to three times per testing cycle).</li><li>We offer free remediation and guidance through your first three attempts.</li><li>If more retests are needed, formal remediation is available for an additional fee.</li></ul>'],
];

const stEsc_ = s => (typeof escapeHtml_ === 'function' ? escapeHtml_(s) : String(s == null ? '' : s));
const ST_ICONS = {
  cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/></svg>',
  chev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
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
  const act = kind => kind === 'steps' ? '<button type="button" class="rs-btn small ghost st-faq-act" onclick="event.preventDefault(); event.stopPropagation(); stepsOpen()">View the steps graphic</button>' : '';
  return '<div class="st-faqs">' + STUDENT_FAQS.map(([q, a, kind]) => `<details class="st-faq"${onOpen ? ` ontoggle="if(this.open) ${onOpen}"` : ''}><summary><span class="st-q">${q}</span>${act(kind)}</summary><div class="st-faq-a">${a}</div></details>`).join('') + '</div>';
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
  const act = document.getElementById('resPopAct');
  if(act) act.innerHTML = `<button type="button" class="rs-btn small" onclick="triggerFileDownload_('${STEPS_IMG}', 'Steps to Become an EMT.jpg', 'image/jpeg')">Download</button>`;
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
  el.innerHTML = `<section class="rs-panel st-info-faq" aria-label="FAQs"><div class="rs-panel-head"><span class="hm-tile-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8 1c0 1.7-2.4 2.1-2.4 3.7M12 17.2h.01"/></svg></span><b>FAQs</b></div>${faqHtml_()}</section>`;
}

// The shared pop-up (#resPop) sits inside the Resources tab; moved to the page itself so it also opens from Getting
// Started (its colors come along: starting.css .rs-pop).
(function(){ const move = () => { const p = document.getElementById('resPop'); if(p && p.parentElement !== document.body) document.body.appendChild(p); };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', move); else move(); })();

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
  // (Dec 28: shown at once: the last copy on this device, else the orientation from the sign-in with the checklist loading)
  const ck = 'elevGS:' + siteEmail + '|' + siteCohort;
  if(!stInfo){ try{ const c = JSON.parse(localStorage.getItem(ck) || 'null'); if(c && c.orientAt) { stInfo = c; stAnswers = Object.assign({}, c.answers || {}); } }catch(e){} }
  if(!stInfo && siteOrientAt) stInfo = { orientAt: siteOrientAt, orientText: siteOrientText, loading: true, answers: {} };
  if(stInfo) stPaint_(); else el.innerHTML = '<p class="rs-panel-empty">Loading…</p>';
  try{
    const res = await fetch(APPS_SCRIPT_URL + '?action=getGettingStarted&cohort=' + encodeURIComponent(siteCohort) + '&email=' + encodeURIComponent(siteEmail));
    const data = await res.json();
    if(typeof siteLoginGeneration === 'number' && gen !== siteLoginGeneration) return; // (someone else signed in meanwhile)
    if(data.status === 'error') throw new Error(data.message);
    stInfo = data; stAnswers = Object.assign({}, data.answers || {});
    try{ localStorage.setItem(ck, JSON.stringify(data)); }catch(e){}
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
  const wait = at - Date.now() + 5e3 + Math.floor(Math.random() * 55e3); // (a random 0-55 s more, so a whole class doesn't arrive in the same second)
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
  const done = label => `<span class="st-done">${label || 'Done'}</span>`;
  const btn = (label, fn, ghost) => `<button type="button" class="rs-btn small${ghost ? ' ghost' : ''}" onclick="${fn}">${label}</button>`;
  // 1 Tuition
  const payStatus = t && t.paidInFull ? 'Paid in full' : d.pay ? 'Next payment paid' : t && t.next ? `<span class="st-desk">Next payment </span>$${Number(t.next.amount).toLocaleString('en-US')} due ${stEsc_(t.next.due)}` : 'Due by 11:59 PM the night before orientation';
  // 2 Textbook
  const bookStatus = i.bookUs ? 'Bought through Elevate EMS' : a.pub ? 'Bought elsewhere' : `13th edition with the ${BOOK_PACKAGE}`;
  // 3 VAOEMS
  // (Dec 28: one Yes | No switch on the right; neither side filled until they answer, tap the other side to switch, the same side again to clear)
  let vaStatus;
  if(a.vaoems === 'yes' && a.vaoemsOk) vaStatus = 'You confirmed you can log in';
  else if(a.vaoems === 'yes') vaStatus = 'Please confirm you can log in before orientation. <button type="button" class="st-link" onclick="stVaPop()">Confirm login</button>';
  else if(a.vaoems === 'no') vaStatus = 'Don’t create an account beforehand. We’ll walk you through it during orientation.';
  else vaStatus = 'Have you ever had a VAOEMS login (from a prior EMT class or an agency)?';
  const seg = v => `<button type="button" class="${a.vaoems === v ? 'on' : ''}" aria-pressed="${a.vaoems === v}" onclick="stSet('vaoems', '${a.vaoems === v ? '' : v}')">${v === 'yes' ? 'Yes' : 'No'}</button>`;
  const vaAct = `<div class="st-seg" role="group" aria-label="Have you ever had a VAOEMS login?">${seg('yes')}${seg('no')}</div>`;
  // (Dec 28, phones: no buttons; the whole row opens its pop-up, with a › on the right. Desktop keeps the buttons.)
  const row = (on, num, title, status, act, markFn, tapFn) => `<li class="st-item ${on ? 'done' : ''}" onclick="if(stPhone_()) ${tapFn}">
      <button type="button" class="st-mark ${on ? 'on' : ''}" ${markFn ? `onclick="${markFn}" aria-label="${title.replace(/<span class="st-phone">(?:<span[^>]*>[^<]*<\/span>)?[^<]*<\/span>/g, '').replace(/<[^>]+>/g, '')}"` : 'tabindex="-1" aria-hidden="true"'}>${on ? ST_ICONS.check : ''}</button>
      <div class="st-main"><b>${num ? num + '. ' : ''}${title}</b></div>
      <div class="st-act">${act}</div>${status ? `<span class="st-status">${status}</span>` : ''}<span class="st-chev" aria-hidden="true">${ST_ICONS.chev}</span></li>`; // (Dec 28: the description runs under the button too)
  el.innerHTML = `
    <section class="st-hero ${i.orientAt ? '' : 'no-date'}">
      ${i.orientAt ? `<div class="st-date">${stTile_(i.orientAt)}<p class="st-count-down">${stEsc_(stTime_(i))}</p></div>` : ''}
      <div class="st-hero-t">
        <div class="st-hero-top"><h2>Welcome to Elevate EMS!</h2>${i.orientAt ? `<button type="button" class="rs-btn small st-cal-btn" onclick="stCalendar()">${ST_ICONS.cal} Add to calendar</button>` : ''}</div>
        ${i.orientAt ? `<p class="st-when">Your orientation is <b>${stCountdown_(i.orientAt)}</b></p>` : '<p class="st-when">Your orientation date will show here once it’s set.</p>'}
        <p class="st-sub">Full Student Portal access opens during orientation. Until then, here’s how to get ready.${i.orientAt ? ' <button type="button" class="st-link st-phone" onclick="stCalendar()">Add to calendar</button>' : ''}</p>
      </div>
    </section>
    <section class="rs-panel st-check">
      <div class="rs-panel-head"><b>Before orientation</b><span class="st-count">${i.loading ? 'Loading…' : n + ' of 3 done'}</span></div>
      <ol class="st-list">
        ${row(d.pay, 1, 'Tuition payment', payStatus, d.pay ? done(t && t.paidInFull ? 'Paid' : 'Done') : btn('Pay', 'stPayPop()'), 'stPayPop()', 'stPayPop()')}
        ${row(d.book, 2, 'Buy your textbook', bookStatus, d.book ? done() : btn('Buy', 'stBookPop()'), 'stBookPop()', 'stBookPop()')}
        ${row(d.va, 3, 'VAOEMS account', vaStatus, vaAct, a.vaoems === 'yes' ? 'stVaPop()' : '', 'stVaPop()')}
      </ol>
      <div class="st-opt"><ol class="st-list">
        ${row(!!a.home, '', '<span class="st-desk"><span class="st-opt-h">Optional:</span> Add the portal to your home screen as an app (phone and/or tablet)</span><span class="st-phone"><span class="st-opt-h">Optional:</span> Add app to home screen</span>',
          '<span class="st-phone">Available on phone and/or tablet</span>', btn('How', "showInfoModal('addToHomeScreen')", true), `stSet('home', ${!a.home})`, 'stHomePop()')}
      </ol></div>
    </section>
    <section class="rs-panel st-faq-panel"><div class="rs-panel-head"><b>FAQs</b></div>${faqHtml_()}</section>
    <p class="st-closing">Please don’t hesitate to reach out if you need anything throughout this process.<br>We look forward to having a great course!</p>`;
}
// The orientation date as a calendar page (month, day, weekday), and how far away it is.
function stTile_(at){
  const d = new Date(at), f = o => d.toLocaleDateString('en-US', o);
  return `<div class="st-tile" aria-hidden="true"><span class="st-tile-m">${f({ month: 'short' })}</span><span class="st-tile-d">${d.getDate()}</span><span class="st-tile-w">${f({ weekday: 'short' })}</span></div>`;
}
function stCountdown_(at){
  const day = x => { const d = new Date(x); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const n = Math.round((day(at) - day(Date.now())) / 864e5);
  return n <= 0 ? 'today' : n === 1 ? 'tomorrow' : 'in ' + n + ' days';
}
// Add to calendar (Dec 29): their orientation as a calendar event (.ics), 4 hours. No Meet link (shared only once they've paid).
function stCalendar(){
  const at = (stInfo || {}).orientAt; if(!at) return;
  const f = ms => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Elevate EMS//Student Portal//EN', 'BEGIN:VEVENT',
    'UID:orientation-' + at + '@elevateemsacademy.com', 'DTSTAMP:' + f(Date.now()), 'DTSTART:' + f(at), 'DTEND:' + f(at + 4 * 36e5),
    'SUMMARY:Elevate EMS Orientation', 'DESCRIPTION:Your Elevate EMS orientation (virtual). Full Student Portal access opens at the start. Portal: https://student.elevateemsacademy.com',
    'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:Elevate EMS Orientation', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const a = document.createElement('a'); a.href = url; a.download = 'Elevate EMS Orientation.ics';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60e3);
}
// The time under the date tile (Dec 28): from the orientation text ("… at 6:30 PM"), else from the start time (Eastern).
function stTime_(i){
  const m = String(i.orientText || '').match(/ at (.+)$/);
  return m ? m[1] : new Date(i.orientAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
}
// Tuition: the amount and due date, the Payment Portal, and the refund policy.
function stPayPop(){
  const t = (stInfo || {}).tuition, refund = '<div class="rs-refund-sec"><h4>Refund policy</h4>' + REFUND_HTML + '</div>';
  if(t && t.paidInFull){ resOpenPop_('Tuition', '<p class="st-ok">You’ve paid your tuition in full. Thank you!</p>' + refund, '', ''); return; }
  const line = (label, x) => x ? `<div class="rs-inst"><span>${label}</span><b>$${Number(x.amount).toLocaleString('en-US')}</b><span class="rs-inst-d">${x.due ? (x.extended ? 'extended to ' : 'due ') + stEsc_(x.due) : ''}</span>${x.paid ? '<span class="rs-paid">Paid</span>' : ''}</div>` : '';
  const top = t ? `<div class="rs-insts">${line('Next payment', t.next)}${line('Final payment', t.final)}</div>` : '<p>Your next tuition payment is due by 11:59 PM the night before orientation.</p>';
  resOpenPop_('Tuition Payment', top + refund, 'Payment Portal', PAYMENT_URL);
}
// Textbook: the version, the two ways to buy it, and "bought it elsewhere".
function stBookPop(){
  const i = stInfo || {}, a = stAnswers;
  const tick = i.bookUs ? '<p class="st-ok">You bought your textbook through Elevate EMS. You’re all set.</p>'
    : `<p>This checks off on its own if you bought your textbook through Elevate EMS. Bought it somewhere else?</p>
      <label class="st-tick"><input type="checkbox" ${a.pub ? 'checked' : ''} onchange="stSet('pub', this.checked)"> <span>I bought the 13th edition EMT book with an unredeemed Advantage Access code elsewhere (ex. directly through the publisher)</span></label>`;
  resOpenPop_('Buy your textbook', bookButtonsHtml_() + '<div class="rs-book-sec">' + tick + '</div>', '', '');
}
// VAOEMS: the Yes | No question (phones answer it here), then for Yes: confirm the login works.
function stVaPop(){
  const a = stAnswers;
  const seg = v => `<button type="button" class="${a.vaoems === v ? 'on' : ''}" aria-pressed="${a.vaoems === v}" onclick="stSet('vaoems', '${a.vaoems === v ? '' : v}')">${v === 'yes' ? 'Yes' : 'No'}</button>`;
  const more = a.vaoems === 'yes' ? `<p>Please make sure you can log in before orientation, so we can register you with the class during the meeting. If you’ve forgotten your login or are locked out, you must resolve that beforehand.</p>
    <label class="st-tick"><input type="checkbox" ${a.vaoemsOk ? 'checked' : ''} onchange="stSet('vaoemsOk', this.checked)"> <span>I confirmed I can log in</span></label>`
    : a.vaoems === 'no' ? '<p>Don’t create an account beforehand. We’ll walk you through it during orientation.</p>' : '';
  resOpenPop_('VAOEMS account', `<div class="st-va-q"><p>Have you ever had a VAOEMS login (from a prior EMT class or an agency)?</p><div class="st-seg" role="group" aria-label="Have you ever had a VAOEMS login?">${seg('yes')}${seg('no')}</div></div>${more}`,
    a.vaoems === 'yes' ? 'Open VAOEMS' : '', VAOEMS_URL);
}
// Home screen (phones): the instructions, and a tick for "I added it".
function stHomePop(){
  const info = typeof ASSIGNMENT_INFO === 'object' && ASSIGNMENT_INFO.addToHomeScreen;
  resOpenPop_('Add to your home screen', (info ? info.body : '') + `<label class="st-tick"><input type="checkbox" ${stAnswers.home ? 'checked' : ''} onchange="stSet('home', this.checked)"> <span>I added it to my home screen</span></label>`, '', '');
}
const stPhone_ = () => window.matchMedia('(max-width:700px)').matches;
// A tick or answer: shown at once, saved a moment later (Code.gs gsSave_).
function stSet(key, val){
  if(stAnswers[key] === val) return;
  stAnswers[key] = val;
  if(key === 'vaoems' && val !== 'yes') stAnswers.vaoemsOk = false;
  stPaint_();
  const pop = document.getElementById('resPop'); // (the VAOEMS pop-up open: shown again with the new answer)
  if(key === 'vaoems' && pop && pop.style.display === 'flex') stVaPop();
  clearTimeout(stSaveT);
  stSaveT = setTimeout(() => sitePost_({ type: 'gsSave', cohort: siteCohort, email: siteEmail, answers: stAnswers }).catch(err => console.error('gsSave error:', err)), 600);
}
