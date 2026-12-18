/*
 * Generates the static adca.alienweb.in site from the two question banks:
 * questions.json (ADCA) and pgdca-questions.json (PGDCA).
 *
 * Every test page ships two copies of its questions. The interactive quiz reads
 * the JSON blob; the full question list is also rendered as static HTML. The
 * static list matters — the queries this site targets ("adca online test 100
 * question and answer") are explicitly looking for the answers, so they need to
 * be in the markup rather than only appearing after a click.
 *
 * On top of that each test page carries Practice Problem structured data
 * (Quiz > hasPart > Question), which is what makes a quiz page eligible for
 * Google's education rich result.
 */
const fs = require('fs');
const path = require('path');

const OUT = __dirname;
const SITE = 'https://adca.alienweb.in';
const PUB = 'ca-pub-3056427584192481';
const TODAY = new Date().toISOString().slice(0, 10);

const INSTITUTE = 'Alien Institute of Computer';
const WA = '919365489154';
const EMAIL = 'hellowsupprt@gmail.com';
const CERT_MIN = 50;
const CERT_DISCOUNT = 40;

/* Ads are switched OFF (December 2026). AdSense limited ad serving on the whole account after
 * very high click rates on this student site (about 3%, where 0.5-1.5% is normal), including
 * the ad shown right after a test result. Turn back on only after the limit is lifted, and
 * never next to quiz buttons or results. */
const ADS = false;

/* Ad units. Slot ids come from the AdSense account; the format decides how the
 * unit renders, so keep them paired. */
const AD = {
  top:     { slot: '2758594113', attrs: ' data-ad-format="auto" data-full-width-responsive="true"' },
  article: { slot: '6348651733', attrs: ' data-ad-format="auto" data-full-width-responsive="true"' },
  result:  { slot: '9380407125', attrs: ' data-ad-format="auto" data-full-width-responsive="true"' },
  midlist: { slot: '6345574896', attrs: ' data-ad-format="auto" data-full-width-responsive="true"' },
  infeed:  { slot: '1695705833', attrs: ' data-ad-format="fluid" data-ad-layout-key="-6t+ed+2i-1n-4w"' },
  bottom:  { slot: '1256722131', attrs: ' data-ad-format="autorelaxed"' },
};

/* ---------- courses ---------- */

const COURSES = [
  {
    id: 'adca',
    name: 'ADCA',
    full: 'Advanced Diploma in Computer Application',
    data: JSON.parse(fs.readFileSync(path.join(OUT, 'questions.json'), 'utf8')),
    // The ADCA mock tests were already submitted to Google under these paths.
    // They must not move.
    testSlug: n => `adca-online-test-${n}-questions`,
    blurb: 'ADCA covers computer fundamentals, the MS Office suite, accounting with Tally, basic database concepts and internet skills.',
    intro: 'ADCA — Advanced Diploma in Computer Application — is a one-year computer course widely taught across India. It covers computer fundamentals, the MS Office suite (Word, Excel, PowerPoint), accounting with Tally, basic database and internet concepts, and in most syllabuses some hardware and troubleshooting.',
    subjects: 'computer fundamentals, MS Office, Tally, DBMS and Linux',
  },
  {
    id: 'pgdca',
    name: 'PGDCA',
    full: 'Post Graduate Diploma in Computer Applications',
    data: JSON.parse(fs.readFileSync(path.join(OUT, 'pgdca-questions.json'), 'utf8')),
    testSlug: n => `pgdca-online-test-${n}-questions`,
    blurb: 'PGDCA goes further than ADCA into programming, data structures, databases, networking and software engineering.',
    intro: 'PGDCA — Post Graduate Diploma in Computer Applications — is a one-year postgraduate diploma taken after a bachelor\u2019s degree. It goes well beyond basic office skills into C and C++ programming, data structures, database management with SQL, operating systems, computer networks, web technology and software engineering.',
    subjects: 'C programming, data structures, SQL, operating systems and networking',
  },
];

/*
 * Test lengths. The 20-question size exists because Search Console shows
 * "adca online test 20 questions" drawing ~233 impressions a quarter with no
 * page on the site to answer it.
 */
const MOCK_SIZES = [
  { n: 100, pri: '1.0', kind: 'Full mock test' },
  { n: 50,  pri: '0.9', kind: 'Practice test' },
  { n: 30,  pri: '0.9', kind: 'Quick test' },
  { n: 20,  pri: '0.8', kind: 'Short test' },
];

// Search traffic includes year-qualified queries ("adca online test 2026"), and
// a year in the title also signals freshness in the result.
const YEAR = new Date().getFullYear();

/* ---------- helpers ---------- */

// "C++ and OOP" would otherwise slug to "c-and-oop" and lose the term people
// actually search for.
const SLUG_OVERRIDE = { 'C++ and OOP': 'cpp-and-oop' };

function slugify(s) {
  if (SLUG_OVERRIDE[s]) return SLUG_OVERRIDE[s];
  return s.toLowerCase().replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// JSON-LD sits inside a <script> element, so any "<" in the data has to be
// escaped or a stray "</script>" in a question would close the block early.
function ld(obj) {
  return `<script type="application/ld+json">\n${JSON.stringify(obj, null, 1).replace(/</g, '\\u003c')}\n</script>`;
}
const topicSlug = t => slugify(t.topic);
const topicUrl = t => `/topic/${topicSlug(t)}-mcq-test.html`;

function writePage(rel, html) {
  const p = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, html, 'utf8');
}

/* ---------- shared chrome ---------- */

function head(o) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.desc)}">
<link rel="canonical" href="${o.url}">
<meta name="theme-color" content="#1F8181">
<meta name="robots" content="${o.robots || 'index, follow, max-image-preview:large, max-snippet:-1'}">
<meta name="author" content="${INSTITUTE}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.desc)}">
<meta property="og:url" content="${o.url}">
<meta property="og:site_name" content="AlienWeb Computer Tests">
<meta property="og:locale" content="en_IN">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(o.title)}">
<meta name="twitter:description" content="${esc(o.desc)}">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Source+Serif+4:wght@600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/style.css">
${o.schema || ''}
${ADS ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${PUB}" crossorigin="anonymous"></script>` : ''}
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
  <div class="container nav-container">
    <a href="/" class="logo"><span class="mark">A</span><span class="word">AlienWeb Tests</span></a>
    <nav class="main-nav">
      <a href="/">All tests</a>
      <a href="/adca/">ADCA</a>
      <a href="/pgdca/">PGDCA</a>
      <a href="/certificate.html">Certificate</a>
      <a href="https://alienweb.in/">AlienWeb</a>
    </nav>
    <div class="header-actions">
      <button class="icon-btn theme-toggle" data-theme-toggle aria-label="Toggle dark mode">
        <svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.8A9 9 0 1111.2 3 7 7 0 0021 12.8z"/></svg>
        <svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
      </button>
    </div>
  </div>
</header>
<main id="main">`;
}

function ad(key) {
  if (!ADS) return '';
  const a = AD[key];
  return `<div class="ad-slot">
  <div class="ad-label">Advertisement</div>
  <ins class="adsbygoogle" style="display:block" data-ad-client="${PUB}" data-ad-slot="${a.slot}"${a.attrs}></ins>
  <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
</div>`;
}

// The result ad is cloned in by quiz.js only once a student finishes a test, so
// the slot is never requested on a page view that never reaches a result.
function resultAdTemplate() {
  if (!ADS) return '';
  const a = AD.result;
  return `<template id="result-ad-tpl">
  <div class="ad-label">Advertisement</div>
  <ins class="adsbygoogle" style="display:block" data-ad-client="${PUB}" data-ad-slot="${a.slot}"${a.attrs}></ins>
</template>`;
}

function foot() {
  const links = c => c.data.topics.slice(0, 5)
    .map(t => `<li><a href="${topicUrl(t)}">${esc(t.topic)}</a></li>`).join('');
  return `</main>
<footer class="site-footer">
  <div class="container">
    <div class="foot-grid">
      <div>
        <a href="/" class="logo"><span class="mark">A</span><span class="word">AlienWeb Tests</span></a>
        <p style="font-size:.86rem;max-width:34ch">Free ADCA and PGDCA online tests — no signup, instant results with answers.</p>
        <p style="font-size:.8rem;color:var(--text-faint)">${INSTITUTE}<br>Chauliabari, Bajali, Assam 781318, India<br>
          <a href="https://wa.me/${WA}" target="_blank" rel="noopener">+91 93654 89154</a></p>
      </div>
      <div>
        <h4>ADCA topics</h4>
        <ul>${links(COURSES[0])}</ul>
      </div>
      <div>
        <h4>PGDCA topics</h4>
        <ul>${links(COURSES[1])}</ul>
      </div>
    </div>
    <div class="foot-bottom">
      <span>&copy; <span id="yr"></span> AlienWeb &mdash; ${INSTITUTE}</span>
      <span><a href="/certificate.html">Certificate</a> &middot; <a href="https://alienweb.in/">alienweb.in</a> &middot; <a href="https://computer.alienweb.in/">Courses</a></span>
    </div>
  </div>
</footer>
<script>document.getElementById('yr').textContent=new Date().getFullYear()</script>
<script src="/assets/quiz.js"></script>
</body>
</html>`;
}

/* ---------- static, crawlable Q&A block ---------- */

/*
 * On long lists a single ad is dropped in partway down — those pages run to
 * thousands of words, so without it everything below the fold is unmonetised.
 * Short topic lists get no mid-list ad at all.
 */
function qaBlock(questions) {
  const midAt = questions.length >= 25 ? Math.floor(questions.length / 2) : -1;
  const items = questions.map((q, n) => {
    const opts = q.o.map((o, i) =>
      `<li${i === q.a ? ' class="is-ans"' : ''}>${'ABCD'.charAt(i)}. ${esc(o)}</li>`).join('');
    const block = `<div class="qa-item">
  <p class="qa-q">${n + 1}. ${esc(q.q)}</p>
  <ul class="qa-opts">${opts}</ul>
  <p class="qa-ans">Answer: <b>${esc(q.o[q.a])}</b></p>
</div>`;
    return n === midAt ? ad('midlist') + '\n' + block : block;
  });
  return `<div class="qa-list">` + items.join('\n') + `</div>`;
}

/* ---------- structured data ---------- */

const ORG = {
  '@type': 'EducationalOrganization',
  name: INSTITUTE,
  url: 'https://computer.alienweb.in/',
  email: EMAIL,
  telephone: '+' + WA,
  address: {
    '@type': 'PostalAddress', streetAddress: 'Chauliabari', addressLocality: 'Bajali',
    addressRegion: 'Assam', postalCode: '781318', addressCountry: 'IN',
  },
};

/*
 * Google's Practice Problem rich result. Each question needs the full option
 * set: the correct one as acceptedAnswer, the rest as suggestedAnswer.
 */
function quizSchema(o) {
  return {
    '@context': 'https://schema.org/',
    '@type': 'Quiz',
    name: o.title,
    url: o.url,
    educationalLevel: 'Diploma',
    assesses: o.assesses,
    about: { '@type': 'Thing', name: o.about },
    educationalAlignment: {
      '@type': 'AlignmentObject',
      alignmentType: 'educationalSubject',
      targetName: o.about,
    },
    numberOfQuestions: o.questions.length,
    provider: ORG,
    hasPart: o.questions.map(q => ({
      '@context': 'https://schema.org/',
      '@type': 'Question',
      eduQuestionType: 'Multiple choice',
      learningResourceType: 'Practice problem',
      name: q.q,
      text: q.q,
      acceptedAnswer: { '@type': 'Answer', position: q.a, text: q.o[q.a] },
      suggestedAnswer: q.o.map((t, i) => ({ '@type': 'Answer', position: i, text: t }))
        .filter((_, i) => i !== q.a),
    })),
  };
}

function faqSchema(pairs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: pairs.map(([q, a]) => ({
      '@type': 'Question', name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
}

function crumbs(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem', position: i + 1, name: it[0], item: SITE + it[1],
    })),
  };
}

function faqHtml(pairs, open) {
  return `<div class="faq">` + pairs.map(([q, a], i) =>
    `<details${i === 0 && open ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`
  ).join('\n') + `</div>`;
}

/* ---------- the certificate offer, shown on every test page ---------- */

function certPanel(course) {
  return `<div class="cert-panel">
  <span class="cert-badge">${CERT_DISCOUNT}% off</span>
  <h2>Score ${CERT_MIN}% or more? Get a certificate at ${CERT_DISCOUNT}% off</h2>
  <p>Finish any ${course.name} test on this site with a score of ${CERT_MIN}% or above and you can claim a
    course certificate from <b>${INSTITUTE}</b> at a ${CERT_DISCOUNT}% discount. Your score appears on the
    result screen with a WhatsApp button that carries it across for you.</p>
  <a class="btn btn-wa" href="https://wa.me/${WA}?text=${encodeURIComponent(
    `Hello ${INSTITUTE}, I want to know about the ${course.name} certificate at ${CERT_DISCOUNT}% discount.`)}" target="_blank" rel="noopener">Ask about the certificate</a>
</div>`;
}

/* ---------- page builders ---------- */

const urls = [];
const push = (loc, pri) => urls.push({ loc, pri });

function mockTests(course) {
  const pages = MOCK_SIZES.map(m => Object.assign({}, m, { slug: course.testSlug(m.n) }));

  for (const m of pages) {
    // Spread the sample across topics so a mock test is not dominated by one
    // subject, then keep a stable slice so the static list matches the page.
    const perTopic = Math.ceil(m.n / course.data.topics.length);
    let picked = [];
    course.data.topics.forEach(t => { picked = picked.concat(t.questions.slice(0, perTopic)); });
    picked = picked.slice(0, m.n);

    const url = `${SITE}/test/${m.slug}.html`;
    push(url, m.pri);

    const title = `${course.name} Online Test ${YEAR} — ${m.n} Questions with Answers`;
    const desc = `Free ${course.name} online test with ${m.n} questions and answers. Covers ${course.subjects}. Instant score, full answer review, no signup.`;
    const certTest = `${course.name} Online Test — ${m.n} Questions`;

    const faqs = [
      [`Is this ${course.name} online test free?`,
       `Yes. Every test on this site is free, needs no signup, and can be retaken as often as you like.`],
      [`How many questions does this ${course.name} test have?`,
       `This test has ${m.n} questions drawn from across the ${course.name} syllabus. There are also ${pages.filter(x => x.n !== m.n).map(x => x.n).join(' and ')} question versions.`],
      [`Do I get the correct answers?`,
       `Yes. After finishing you get a full review showing every question, the correct answer, and what you chose. All ${m.n} questions are also listed with answers below the test.`],
      [`Can I get a certificate for this test?`,
       `Students who score ${CERT_MIN}% or more can claim a certificate from ${INSTITUTE} at ${CERT_DISCOUNT}% off. A WhatsApp button appears on your result screen once you qualify.`],
      [`Are these the actual exam questions?`,
       `No — these are practice questions written to match the ${course.name} syllabus and question style. They are for revision, not a leaked paper.`],
    ];

    const schema = [
      ld(quizSchema({ title, url, about: `${course.name} (${course.full})`,
        assesses: course.subjects, questions: picked })),
      ld(crumbs([['All tests', '/'], [course.name, `/${course.id}/`], [`${m.n} Questions`, `/test/${m.slug}.html`]])),
      ld(faqSchema(faqs)),
    ].join('\n');

    writePage(`test/${m.slug}.html`, head({ title, desc, url, schema }) + `
  <div class="container narrow">
    <p class="breadcrumbs"><a href="/">All tests</a> / <a href="/${course.id}/">${course.name}</a> / ${m.n} Questions</p>
    <div class="hero" style="text-align:left;padding-bottom:8px">
      <span class="eyebrow">${m.kind}</span>
      <h1 style="max-width:none;margin:0 0 14px">${course.name} Online Test — ${m.n} Questions with Answers</h1>
      <p class="lede" style="margin:0">Practise ${m.n} real ${course.name} exam-style MCQs covering ${course.subjects}. You get an instant score and a full answer review at the end — free, and no signup.</p>
    </div>
    ${ad('top')}
    <div class="quiz-shell" id="quiz"></div>
    ${resultAdTemplate()}
    <script type="application/json" id="quiz-data">${JSON.stringify({
      label: `${course.name} mock test`, title: `${m.n}-question ${course.name} test`,
      certTest, limit: m.n, secondsPerQuestion: 45,
      questions: picked.map(q => ({ q: q.q, o: q.o, a: q.a })),
    })}</script>

    ${certPanel(course)}

    <div class="prose">
      <h2>About this ${course.name} test</h2>
      <p>${esc(course.blurb)} This ${m.n}-question test pulls from all of those areas, in the multiple-choice format used in the actual paper.</p>
      <p>Each attempt reshuffles the questions, so you can retake it as many times as you like. Nothing is stored and nothing is sent anywhere — the whole test runs in your browser.</p>
      <h2>How to use it</h2>
      <ol>
        <li>Press <strong>Start test</strong> — the timer allows about 45 seconds per question.</li>
        <li>Pick an answer, then move on. You can go back and change answers before finishing.</li>
        <li>At the end you get your score plus every question with the correct answer.</li>
        <li>Score ${CERT_MIN}% or more and a WhatsApp button appears to claim your ${CERT_DISCOUNT}% certificate discount.</li>
      </ol>
    </div>
    ${ad('article')}

    <h2 id="answers">All ${m.n} questions with answers</h2>
    <p>The full question set below, with the correct answer marked — useful for revision without taking the timed test.</p>
    ${qaBlock(picked)}

    <div class="section">
      <h2>Frequently asked questions</h2>
      ${faqHtml(faqs, true)}
    </div>
    ${ad('infeed')}

    <div class="section">
      <h2>More ${course.name} tests</h2>
      <div class="card-grid">
        ${pages.filter(x => x.slug !== m.slug).map(x =>
          `<a class="test-card" href="/test/${x.slug}.html"><span class="badge">${x.kind}</span><h3>${x.n} Questions</h3><p>${course.name} practice test with answers and instant scoring.</p><span class="meta">${x.n} MCQs</span></a>`).join('\n        ')}
        <a class="test-card" href="/${course.id}/"><span class="badge">By subject</span><h3>${course.name} topic tests</h3><p>Practise one subject at a time.</p><span class="meta">${course.data.topics.length} topics</span></a>
      </div>
    </div>
    ${ad('bottom')}
  </div>
` + foot());
  }
  return pages;
}

function topicTests(course) {
  for (const t of course.data.topics) {
    const slug = topicSlug(t);
    const url = `${SITE}${topicUrl(t)}`;
    push(url, '0.8');
    const n = t.questions.length;
    const limit = Math.min(n, 25);
    const title = `${esc(t.topic)} MCQ Test with Answers — ${course.name}`;
    const desc = `Free ${t.topic} MCQ online test with ${n} questions and answers from the ${course.name} syllabus. Instant scoring and full answer review, no signup.`;

    const faqs = [
      [`How many ${t.topic} questions are in this test?`,
       `This page has ${n} ${t.topic} MCQs with answers. Each attempt picks ${limit} of them at random.`],
      [`Is the ${t.topic} test free?`,
       `Yes — it is free, needs no signup, and you can retake it as many times as you like.`],
      [`Can I get a certificate for this test?`,
       `Score ${CERT_MIN}% or more and you can claim a certificate from ${INSTITUTE} at ${CERT_DISCOUNT}% off. The WhatsApp button appears on your result screen.`],
    ];

    const schema = [
      ld(quizSchema({ title, url, about: t.topic, assesses: t.topic, questions: t.questions })),
      ld(crumbs([['All tests', '/'], [course.name, `/${course.id}/`], [t.topic, topicUrl(t)]])),
      ld(faqSchema(faqs)),
    ].join('\n');

    const others = course.data.topics.filter(x => x.topic !== t.topic).slice(0, 5);

    writePage(`topic/${slug}-mcq-test.html`, head({ title, desc, url, schema }) + `
  <div class="container narrow">
    <p class="breadcrumbs"><a href="/">All tests</a> / <a href="/${course.id}/">${course.name}</a> / ${esc(t.topic)}</p>
    <div class="hero" style="text-align:left;padding-bottom:8px">
      <span class="eyebrow">${course.name} topic test</span>
      <h1 style="max-width:none;margin:0 0 14px">${esc(t.topic)} MCQ Test</h1>
      <p class="lede" style="margin:0">${n} ${esc(t.topic)} multiple-choice questions with answers, from the ${course.name} syllabus. Instant score, full answer review, free and no signup.</p>
    </div>
    ${ad('top')}
    <div class="quiz-shell" id="quiz"></div>
    ${resultAdTemplate()}
    <script type="application/json" id="quiz-data">${JSON.stringify({
      label: `${course.name} · ${t.topic}`, title: `${t.topic} test`,
      certTest: `${t.topic} MCQ Test (${course.name})`,
      limit, secondsPerQuestion: 45,
      questions: t.questions.map(q => ({ q: q.q, o: q.o, a: q.a })),
    })}</script>
    <p style="text-align:center;font-size:.88rem;color:var(--text-faint)">Each attempt picks ${limit} questions at random from the ${n} in this topic.</p>

    ${certPanel(course)}
    ${ad('article')}

    <h2 id="answers">All ${n} ${esc(t.topic)} questions with answers</h2>
    ${qaBlock(t.questions)}

    <div class="section">
      <h2>Frequently asked questions</h2>
      ${faqHtml(faqs, true)}
    </div>
    ${ad('infeed')}

    <div class="section">
      <h2>More ${course.name} topic tests</h2>
      <div class="card-grid">
        ${others.map(x =>
          `<a class="test-card" href="${topicUrl(x)}"><span class="badge">${esc(x.category)}</span><h3>${esc(x.topic)}</h3><p>${x.questions.length} MCQs with answers.</p><span class="meta">${x.questions.length} questions</span></a>`).join('\n        ')}
        <a class="test-card" href="/test/${course.testSlug(100)}.html"><span class="badge">Mock test</span><h3>${course.name} full test</h3><p>100 mixed ${course.name} questions with instant scoring.</p><span class="meta">100 MCQs</span></a>
      </div>
    </div>
    ${ad('bottom')}
  </div>
` + foot());
  }
}

function courseHub(course, mocks) {
  const url = `${SITE}/${course.id}/`;
  push(url, '0.9');
  const total = course.data.topics.reduce((a, t) => a + t.questions.length, 0);
  const title = `${course.name} Online Test — Free Mock Tests & MCQs with Answers`;
  const desc = `Free ${course.name} online test series: ${total} MCQs with answers. 100, 50 and 30 question mock tests plus ${course.data.topics.length} topic tests on ${course.subjects}.`;

  const faqs = [
    [`What is the ${course.name} course?`, course.intro],
    [`How many ${course.name} questions are on this site?`,
     `There are ${total} ${course.name} MCQs with answers across ${course.data.topics.length} topics, plus 100, 50 and 30 question mock tests.`],
    [`Is there a ${course.name} certificate?`,
     `Score ${CERT_MIN}% or more on any test and you can claim a certificate from ${INSTITUTE} at ${CERT_DISCOUNT}% off.`],
  ];

  const schema = [
    ld({
      '@context': 'https://schema.org', '@type': 'Course',
      name: `${course.name} — ${course.full}`, description: desc, url,
      provider: ORG,
      educationalLevel: 'Diploma',
      hasCourseInstance: {
        '@type': 'CourseInstance', courseMode: 'online',
        courseWorkload: 'PT1H',
        instructor: { '@type': 'Organization', name: INSTITUTE },
      },
    }),
    ld(crumbs([['All tests', '/'], [course.name, `/${course.id}/`]])),
    ld(faqSchema(faqs)),
  ].join('\n');

  writePage(`${course.id}/index.html`, head({ title, desc, url, schema }) + `
  <div class="container">
    <p class="breadcrumbs"><a href="/">All tests</a> / ${course.name}</p>
    <div class="hero">
      <span class="eyebrow">Free · no signup · instant answers</span>
      <h1>${course.name} Online Test with Answers</h1>
      <p class="lede">Practise ${total} real ${course.name} MCQs — full mock tests and topic-wise practice. Every test scores instantly and shows the correct answer for every question.</p>
      <div class="hero-actions">
        <a class="btn btn-primary btn-lg" href="/test/${course.testSlug(100)}.html">Start 100-question test</a>
        <a class="btn btn-secondary btn-lg" href="#topics">Practise by topic</a>
      </div>
      <div class="stat-row">
        <div class="stat"><b>${total}</b><span>Questions</span></div>
        <div class="stat"><b>${course.data.topics.length}</b><span>Topics</span></div>
        <div class="stat"><b>${CERT_DISCOUNT}%</b><span>Cert. discount</span></div>
      </div>
    </div>
    ${ad('top')}

    <div class="section">
      <div class="section-head">
        <h2>${course.name} mock tests</h2>
        <p>Mixed questions from across the ${course.name} syllabus, timed like the real paper.</p>
      </div>
      <div class="card-grid">
        ${mocks.map(m =>
          `<a class="test-card" href="/test/${m.slug}.html"><span class="badge">${m.kind}</span><h3>${course.name} Test — ${m.n} Questions</h3><p>${m.n} mixed MCQs with instant scoring and a full answer review.</p><span class="meta">&asymp; ${Math.round(m.n * 45 / 60)} min</span></a>`).join('\n        ')}
      </div>
    </div>

    <div class="section" id="topics">
      <div class="section-head">
        <h2>${course.name} topic tests</h2>
        <p>Weak on one subject? Drill it on its own.</p>
      </div>
      <div class="card-grid">
        ${course.data.topics.map(t =>
          `<a class="test-card" href="${topicUrl(t)}"><span class="badge">${esc(t.category)}</span><h3>${esc(t.topic)}</h3><p>${t.questions.length} ${esc(t.topic)} MCQs with answers.</p><span class="meta">${t.questions.length} questions</span></a>`).join('\n        ')}
      </div>
    </div>
    ${ad('article')}

    ${certPanel(course)}

    <div class="container narrow prose" style="padding:0">
      <h2>What is the ${course.name} course?</h2>
      <p>${esc(course.intro)}</p>
      <p>Assessment is usually multiple-choice, which is why practising MCQs is the most efficient way to prepare. These tests are built from the question bank used at ${INSTITUTE} in Bajali, Assam.</p>

      <h2>Frequently asked questions</h2>
      ${faqHtml(faqs, true)}
    </div>
    ${ad('bottom')}
  </div>
` + foot());
}

/* ---------- build ---------- */

const built = COURSES.map(c => ({ course: c, mocks: mockTests(c) }));
built.forEach(b => topicTests(b.course));
built.forEach(b => courseHub(b.course, b.mocks));

/* --- home --- */
{
  const url = SITE + '/';
  push(url, '1.0');
  const totals = COURSES.map(c => c.data.topics.reduce((a, t) => a + t.questions.length, 0));
  const grand = totals.reduce((a, b) => a + b, 0);
  const title = 'ADCA & PGDCA Online Test — Free MCQs with Answers';
  const desc = `Free ADCA and PGDCA online test series: ${grand} computer course MCQs with answers. Mock tests plus topic tests on Tally, MS Office, C programming, SQL, networking and more.`;

  const faqs = [
    ['Are these tests free?', 'Yes. Every test is free, needs no signup, and can be retaken as often as you like.'],
    ['What is the difference between ADCA and PGDCA?',
     'ADCA is a one-year diploma covering computer fundamentals, MS Office and Tally. PGDCA is a postgraduate diploma taken after a degree and goes further into programming, data structures, databases and networking.'],
    ['Do I get the correct answers?',
     'Yes. After finishing you get a full review showing every question, the correct answer, and what you chose. Every page also lists all its questions with answers.'],
    ['Can I get a certificate?',
     `Score ${CERT_MIN}% or more on any test and you can claim a certificate from ${INSTITUTE} at ${CERT_DISCOUNT}% off, straight from your result screen on WhatsApp.`],
  ];

  const schema = [
    ld({
      '@context': 'https://schema.org', '@type': 'WebSite',
      name: 'AlienWeb Computer Tests', url, description: desc, publisher: ORG,
    }),
    ld(faqSchema(faqs)),
  ].join('\n');

  writePage('index.html', head({ title, desc, url, schema }) + `
  <div class="container">
    <div class="hero">
      <span class="eyebrow">Free · no signup · instant answers</span>
      <h1>ADCA &amp; PGDCA Online Tests with Answers</h1>
      <p class="lede">${grand} real computer course MCQs — full mock tests and topic-wise practice for both diplomas. Every test scores instantly and shows the correct answer for every question.</p>
      <div class="hero-actions">
        <a class="btn btn-primary btn-lg" href="/adca/">ADCA tests</a>
        <a class="btn btn-secondary btn-lg" href="/pgdca/">PGDCA tests</a>
      </div>
      <div class="stat-row">
        <div class="stat"><b>${grand}</b><span>Questions</span></div>
        <div class="stat"><b>${COURSES.reduce((a, c) => a + c.data.topics.length, 0)}</b><span>Topics</span></div>
        <div class="stat"><b>${CERT_DISCOUNT}%</b><span>Cert. discount</span></div>
      </div>
    </div>
    ${ad('top')}
${COURSES.map((c, i) => `
    <div class="section">
      <div class="section-head">
        <h2>${c.name} — ${c.full}</h2>
        <p>${esc(c.blurb)} ${totals[i]} questions across ${c.data.topics.length} topics.</p>
      </div>
      <div class="card-grid">
        ${MOCK_SIZES.map(m =>
          `<a class="test-card" href="/test/${c.testSlug(m.n)}.html"><span class="badge">${m.kind}</span><h3>${c.name} Test — ${m.n} Questions</h3><p>${m.n} mixed MCQs with instant scoring and a full answer review.</p><span class="meta">&asymp; ${Math.round(m.n * 45 / 60)} min</span></a>`).join('\n        ')}
        <a class="test-card" href="/${c.id}/"><span class="badge">All ${c.name}</span><h3>${c.name} topic tests</h3><p>Practise one subject at a time — ${c.data.topics.slice(0, 3).map(t => esc(t.topic)).join(', ')} and more.</p><span class="meta">${c.data.topics.length} topics</span></a>
      </div>
    </div>`).join('\n')}
    ${ad('article')}

    <div class="section">
      <div class="section-head">
        <h2>All topic tests</h2>
        <p>Every subject from both syllabuses, with answers.</p>
      </div>
      <div class="card-grid">
        ${COURSES.flatMap(c => c.data.topics.map(t =>
          `<a class="test-card" href="${topicUrl(t)}"><span class="badge">${c.name}</span><h3>${esc(t.topic)}</h3><p>${t.questions.length} MCQs with answers.</p><span class="meta">${t.questions.length} questions</span></a>`)).join('\n        ')}
      </div>
    </div>
    ${ad('infeed')}

    <div class="container narrow prose" style="padding:0">
      <h2>Frequently asked questions</h2>
      ${faqHtml(faqs, true)}
    </div>
    ${ad('bottom')}
  </div>
` + foot());
}

/* --- certificate page --- */
{
  const url = SITE + '/certificate.html';
  push(url, '0.7');
  const title = `ADCA & PGDCA Certificate at ${CERT_DISCOUNT}% Off — Bajali, Assam`;
  const desc = `Score ${CERT_MIN}% or more on any free ADCA or PGDCA test on this site and claim a course certificate from ${INSTITUTE}, Bajali, Assam at ${CERT_DISCOUNT}% off.`;

  const faqs = [
    ['How do I qualify for the discount?',
     `Take any ADCA or PGDCA test on this site and score ${CERT_MIN}% or more. A WhatsApp button appears on your result screen with your score already filled in.`],
    ['Which tests count?',
     'Any test on this site — the 100, 50 and 30 question mock tests, and every topic test for both courses.'],
    ['Can I retake a test to reach the pass mark?',
     'Yes. Tests can be retaken as many times as you like, and the questions are reshuffled each time.'],
    ['How do I receive the certificate?',
     `Message us on WhatsApp with your result and ${INSTITUTE} will confirm the details and the discounted fee.`],
  ];

  const schema = [
    ld(crumbs([['All tests', '/'], ['Certificate', '/certificate.html']])),
    ld(faqSchema(faqs)),
  ].join('\n');

  writePage('certificate.html', head({ title, desc, url, schema }) + `
  <div class="container narrow">
    <p class="breadcrumbs"><a href="/">All tests</a> / Certificate</p>
    <div class="hero" style="text-align:left">
      <span class="eyebrow">${CERT_DISCOUNT}% student discount</span>
      <h1 style="max-width:none">Get your computer course certificate at ${CERT_DISCOUNT}% off</h1>
      <p class="lede" style="margin-left:0">Score ${CERT_MIN}% or more on any free test on this site and ${INSTITUTE} will issue your ADCA or PGDCA course certificate at a ${CERT_DISCOUNT}% discount.</p>
    </div>
    ${ad('top')}

    <div class="prose">
      <h2>How it works</h2>
      <ol>
        <li><strong>Pick a test.</strong> Any <a href="/adca/">ADCA</a> or <a href="/pgdca/">PGDCA</a> test counts — mock tests and topic tests alike.</li>
        <li><strong>Score ${CERT_MIN}% or more.</strong> You can retake a test as often as you like; questions reshuffle each attempt.</li>
        <li><strong>Press the WhatsApp button.</strong> It appears on your result screen with your score already written in.</li>
        <li><strong>We confirm the details.</strong> ${INSTITUTE} replies with the certificate details and the discounted fee.</li>
      </ol>

      <h2>Where we are</h2>
      <p>${INSTITUTE}<br>Chauliabari, Bajali, Assam 781318, India<br>
        WhatsApp: <a href="https://wa.me/${WA}" target="_blank" rel="noopener">+91 93654 89154</a><br>
        Email: <a href="mailto:${EMAIL}">${EMAIL}</a></p>
    </div>

    <div class="cert-panel">
      <span class="cert-badge">${CERT_DISCOUNT}% off</span>
      <h2>Ready to start?</h2>
      <p>Take the 100-question test, or message us first if you have a question about the certificate.</p>
      <div class="cert-actions">
        <a class="btn btn-primary" href="/test/${COURSES[0].testSlug(100)}.html">Start ADCA test</a>
        <a class="btn btn-secondary" href="/test/${COURSES[1].testSlug(100)}.html">Start PGDCA test</a>
        <a class="btn btn-wa" href="https://wa.me/${WA}?text=${encodeURIComponent(
          `Hello ${INSTITUTE}, I want to know about the certificate at ${CERT_DISCOUNT}% discount.`)}" target="_blank" rel="noopener">Ask on WhatsApp</a>
      </div>
    </div>
    ${ad('article')}

    <div class="section">
      <h2>Frequently asked questions</h2>
      ${faqHtml(faqs, true)}
    </div>
    ${ad('bottom')}
  </div>
` + foot());
}

/* --- 404 --- */
writePage('404.html', head({
  title: 'Page not found — AlienWeb Tests', desc: 'That page does not exist.',
  url: SITE + '/404.html', robots: 'noindex, follow',
}) + `
  <div class="container narrow" style="text-align:center;padding:70px 20px">
    <div style="font-family:var(--font-serif);font-size:4.5rem;font-weight:700;color:var(--accent);line-height:1">404</div>
    <h1>We couldn't find that test.</h1>
    <p>It may have moved or never existed.</p>
    <a class="btn btn-primary" href="/">Back to all tests</a>
  </div>
` + foot());

/* --- sitemap, robots, and the rest --- */
fs.writeFileSync(path.join(OUT, 'sitemap.xml'),
`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${u.loc}</loc><lastmod>${TODAY}</lastmod><changefreq>weekly</changefreq><priority>${u.pri}</priority></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
fs.writeFileSync(path.join(OUT, 'CNAME'), 'adca.alienweb.in\n');
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
fs.writeFileSync(path.join(OUT, 'ads.txt'), 'google.com, pub-3056427584192481, DIRECT, f08c47fec0942fa0\n');
fs.writeFileSync(path.join(OUT, 'assets', 'favicon.svg'),
`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#1F8181"/><text x="32" y="43" font-family="Georgia,serif" font-size="30" font-weight="700" fill="#fff" text-anchor="middle">A</text></svg>\n`);

console.log('pages in sitemap:', urls.length, '(+404)');
COURSES.forEach(c => console.log(' ', c.name.padEnd(6),
  c.data.topics.reduce((a, t) => a + t.questions.length, 0), 'questions in', c.data.topics.length, 'topics'));
