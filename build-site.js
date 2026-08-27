/*
 * Generates the static adca.alienweb.in site from questions.json.
 *
 * Every test page ships two things: the interactive quiz (JS) and the full
 * question list rendered as static HTML. The static list matters — the
 * queries this site targets ("adca online test 100 question and answer") are
 * explicitly looking for the answers, so they need to be in the markup rather
 * than only appearing after a click.
 */
const fs = require('fs');
const path = require('path');

const OUT = __dirname;
const DATA = JSON.parse(fs.readFileSync(path.join(OUT, 'questions.json'), 'utf8'));
const SITE = 'https://adca.alienweb.in';
const PUB = 'ca-pub-3056427584192481';
const TODAY = '2026-08-27';

const AD_TOP = '2758594113';
const AD_ARTICLE = '6348651733';
const AD_BOTTOM = '1256722131';

const all = DATA.topics.flatMap(t => t.questions.map(q => Object.assign({ topic: t.topic }, q)));

function slugify(s) {
  return s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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
<meta name="robots" content="index, follow">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.desc)}">
<meta property="og:url" content="${o.url}">
<meta property="og:site_name" content="AlienWeb ADCA">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Source+Serif+4:wght@600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/style.css">
${o.schema || ''}
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${PUB}" crossorigin="anonymous"></script>
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
  <div class="container nav-container">
    <a href="/" class="logo"><span class="mark">A</span> AlienWeb ADCA</a>
    <nav class="main-nav">
      <a href="/">All tests</a>
      <a href="/test/adca-online-test-100-questions.html">100 Questions</a>
      <a href="/test/adca-online-test-30-questions.html">30 Questions</a>
      <a href="/#topics">Topic tests</a>
      <a href="https://alienweb.in/" >AlienWeb</a>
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

function ad(slot, extra) {
  return `<div class="ad-slot">
  <div class="ad-label">Advertisement</div>
  <ins class="adsbygoogle" style="display:block" data-ad-client="${PUB}" data-ad-slot="${slot}"${extra || ' data-ad-format="auto" data-full-width-responsive="true"'}></ins>
  <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
</div>`;
}

function foot(topicLinks) {
  return `</main>
<footer class="site-footer">
  <div class="container">
    <div class="foot-grid">
      <div>
        <a href="/" class="logo"><span class="mark">A</span> AlienWeb ADCA</a>
        <p style="font-size:.86rem;max-width:34ch">Free ADCA online tests and computer course MCQs — no signup, instant results with answers.</p>
        <p style="font-size:.8rem;color:var(--text-faint)">Alien Institute of Computer<br>Chauliabari, Bajali, Assam 781318, India</p>
      </div>
      <div>
        <h4>Mock tests</h4>
        <ul>
          <li><a href="/test/adca-online-test-100-questions.html">100 Questions</a></li>
          <li><a href="/test/adca-online-test-50-questions.html">50 Questions</a></li>
          <li><a href="/test/adca-online-test-30-questions.html">30 Questions</a></li>
        </ul>
      </div>
      <div>
        <h4>Popular topics</h4>
        <ul>${topicLinks}</ul>
      </div>
    </div>
    <div class="foot-bottom">
      <span>© <span id="yr"></span> AlienWeb — Alien Institute of Computer</span>
      <span><a href="https://alienweb.in/">alienweb.in</a> · <a href="https://computer.alienweb.in/">Courses</a></span>
    </div>
  </div>
</footer>
<script>document.getElementById('yr').textContent=new Date().getFullYear()</script>
<script src="/assets/quiz.js"></script>
</body>
</html>`;
}

/* ---------- static, crawlable Q&A block ---------- */

function qaBlock(questions) {
  return `<div class="qa-list">` + questions.map(q => {
    const opts = q.o.map((o, i) =>
      `<li${i === q.a ? ' class="is-ans"' : ''}>${'ABCD'.charAt(i)}. ${esc(o)}</li>`).join('');
    return `<div class="qa-item">
  <p class="qa-q">${esc(q.q)}</p>
  <ul class="qa-opts">${opts}</ul>
  <p class="qa-ans">Answer: <b>${esc(q.o[q.a])}</b></p>
</div>`;
  }).join('\n') + `</div>`;
}

/* ---------- page builders ---------- */

function writePage(rel, html) {
  const p = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, html, 'utf8');
}

const topicSlug = t => slugify(t.topic);
const topTopics = DATA.topics.slice(0, 6);
const topicLinks = topTopics.map(t =>
  `<li><a href="/topic/${topicSlug(t)}-mcq-test.html">${esc(t.topic)}</a></li>`).join('');

const urls = [];

/* --- mock tests --- */
const MOCKS = [
  { n: 100, slug: 'adca-online-test-100-questions',
    title: 'ADCA Online Test — 100 Questions with Answers (Free Mock Test)',
    desc: 'Free ADCA online test with 100 questions and answers. Covers computer fundamentals, MS Office, Tally, DBMS and Linux. Instant score, full answer review, no signup.' },
  { n: 50, slug: 'adca-online-test-50-questions',
    title: 'ADCA Online Test — 50 Questions with Answers (Free Practice)',
    desc: 'Free 50-question ADCA online practice test with answers. Mixed computer course MCQs with instant results and a full answer review.' },
  { n: 30, slug: 'adca-online-test-30-questions',
    title: 'ADCA Online Test — 30 Questions with Answers (Quick Test)',
    desc: 'Quick 30-question ADCA online test with answers. Practise computer fundamentals, MS Word, Excel and Tally MCQs with instant scoring.' },
];

for (const m of MOCKS) {
  // Spread the sample across topics so a mock test is not dominated by one
  // subject, then keep a stable slice so the static list matches the page.
  const perTopic = Math.ceil(m.n / DATA.topics.length);
  let picked = [];
  DATA.topics.forEach(t => { picked = picked.concat(t.questions.slice(0, perTopic).map(q => Object.assign({ topic: t.topic }, q))); });
  picked = picked.slice(0, m.n);

  const url = `${SITE}/test/${m.slug}.html`;
  urls.push({ loc: url, pri: m.n === 100 ? '1.0' : '0.9' });

  const schema = `<script type="application/ld+json">
${JSON.stringify({
  '@context': 'https://schema.org', '@type': 'Quiz',
  name: m.title, url, educationalLevel: 'Diploma',
  about: { '@type': 'Thing', name: 'ADCA (Advanced Diploma in Computer Application)' },
  numberOfQuestions: m.n,
  provider: { '@type': 'EducationalOrganization', name: 'Alien Institute of Computer', url: 'https://computer.alienweb.in/' }
}, null, 1)}
</script>
<script type="application/ld+json">
${JSON.stringify({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'ADCA Tests', item: SITE + '/' },
    { '@type': 'ListItem', position: 2, name: m.n + ' Questions', item: url }
  ]
}, null, 1)}
</script>`;

  writePage(`test/${m.slug}.html`, head({ title: m.title, desc: m.desc, url, schema }) + `
  <div class="container narrow">
    <p class="breadcrumbs"><a href="/">ADCA Tests</a> / ${m.n} Questions</p>
    <div class="hero" style="text-align:left;padding-bottom:8px">
      <span class="eyebrow">Free mock test</span>
      <h1 style="max-width:none;margin:0 0 14px">ADCA Online Test — ${m.n} Questions with Answers</h1>
      <p class="lede" style="margin:0">Practise ${m.n} real ADCA exam-style MCQs covering computer fundamentals, MS Office, Tally, DBMS and more. You get an instant score and a full answer review at the end — free, and no signup.</p>
    </div>
    ${ad(AD_TOP)}
    <div class="quiz-shell" id="quiz"></div>
    <script type="application/json" id="quiz-data">${JSON.stringify({
      label: 'ADCA mock test', title: `${m.n}-question ADCA test`,
      limit: m.n, secondsPerQuestion: 45, questions: picked.map(q => ({ q: q.q, o: q.o, a: q.a }))
    })}</script>

    <div class="prose">
      <h2>About this ADCA test</h2>
      <p>ADCA (Advanced Diploma in Computer Application) covers computer fundamentals, the MS Office suite, accounting with Tally, basic database concepts and internet skills. This ${m.n}-question test pulls from all of those areas, in the multiple-choice format used in the actual paper.</p>
      <p>Each attempt reshuffles the questions, so you can retake it as many times as you like. Nothing is stored and nothing is sent anywhere — the whole test runs in your browser.</p>
      <h2>How to use it</h2>
      <ol>
        <li>Press <strong>Start test</strong> — the timer allows about 45 seconds per question.</li>
        <li>Pick an answer, then move on. You can go back and change answers before finishing.</li>
        <li>At the end you get your score plus every question with the correct answer marked.</li>
      </ol>
    </div>
    ${ad(AD_ARTICLE)}

    <h2 id="answers">All ${m.n} questions with answers</h2>
    <p>The full question set below, with the correct answer marked — useful for revision without taking the timed test.</p>
    ${qaBlock(picked)}
    ${ad(AD_BOTTOM, ' data-ad-format="autorelaxed"')}

    <div class="section">
      <h2>Other ADCA tests</h2>
      <div class="card-grid">
        ${MOCKS.filter(x => x.slug !== m.slug).map(x =>
          `<a class="test-card" href="/test/${x.slug}.html"><span class="badge">Mock test</span><h3>${x.n} Questions</h3><p>ADCA practice test with answers and instant scoring.</p><span class="meta">${x.n} MCQs</span></a>`).join('\n        ')}
        <a class="test-card" href="/#topics"><span class="badge">By subject</span><h3>Topic-wise tests</h3><p>Practise one subject at a time — Tally, MS Word, Excel, DBMS, Linux and more.</p><span class="meta">${DATA.topics.length} topics</span></a>
      </div>
    </div>
  </div>
` + foot(topicLinks));
}

/* --- topic tests --- */
for (const t of DATA.topics) {
  const slug = topicSlug(t);
  const url = `${SITE}/topic/${slug}-mcq-test.html`;
  urls.push({ loc: url, pri: '0.8' });
  const n = t.questions.length;
  const title = `${t.topic} MCQ Test — ${n} Questions with Answers | ADCA`;
  const desc = `Free ${t.topic} MCQ online test with ${n} questions and answers. Practise ADCA and computer course questions with instant scoring and full answer review.`;

  const schema = `<script type="application/ld+json">
${JSON.stringify({
  '@context': 'https://schema.org', '@type': 'Quiz', name: title, url,
  about: { '@type': 'Thing', name: t.topic }, numberOfQuestions: n,
  provider: { '@type': 'EducationalOrganization', name: 'Alien Institute of Computer', url: 'https://computer.alienweb.in/' }
}, null, 1)}
</script>`;

  writePage(`topic/${slug}-mcq-test.html`, head({ title, desc, url, schema }) + `
  <div class="container narrow">
    <p class="breadcrumbs"><a href="/">ADCA Tests</a> / <a href="/#topics">Topics</a> / ${esc(t.topic)}</p>
    <div class="hero" style="text-align:left;padding-bottom:8px">
      <span class="eyebrow">Topic test</span>
      <h1 style="max-width:none;margin:0 0 14px">${esc(t.topic)} MCQ Test</h1>
      <p class="lede" style="margin:0">${n} ${esc(t.topic)} multiple-choice questions with answers, taken from the ADCA computer course syllabus. Instant score, full answer review, free and no signup.</p>
    </div>
    ${ad(AD_TOP)}
    <div class="quiz-shell" id="quiz"></div>
    <script type="application/json" id="quiz-data">${JSON.stringify({
      label: t.topic, title: `${esc(t.topic)} test`,
      limit: Math.min(n, 25), secondsPerQuestion: 45,
      questions: t.questions.map(q => ({ q: q.q, o: q.o, a: q.a }))
    })}</script>
    <p style="text-align:center;font-size:.88rem;color:var(--text-faint)">Each attempt picks ${Math.min(n, 25)} questions at random from the ${n} in this topic.</p>
    ${ad(AD_ARTICLE)}

    <h2 id="answers">All ${n} ${esc(t.topic)} questions with answers</h2>
    ${qaBlock(t.questions)}
    ${ad(AD_BOTTOM, ' data-ad-format="autorelaxed"')}

    <div class="section">
      <h2>More topic tests</h2>
      <div class="card-grid">
        ${DATA.topics.filter(x => x.topic !== t.topic).slice(0, 5).map(x =>
          `<a class="test-card" href="/topic/${topicSlug(x)}-mcq-test.html"><span class="badge">${esc(x.category)}</span><h3>${esc(x.topic)}</h3><p>${x.questions.length} MCQs with answers.</p><span class="meta">${x.questions.length} questions</span></a>`).join('\n        ')}
      </div>
    </div>
  </div>
` + foot(topicLinks));
}

/* --- home --- */
{
  const url = SITE + '/';
  urls.push({ loc: url, pri: '1.0' });
  const title = 'ADCA Online Test — Free Mock Tests & MCQs with Answers';
  const desc = `Free ADCA online test series: ${all.length}+ computer course MCQs with answers. 100, 50 and 30 question mock tests plus topic tests on Tally, MS Word, Excel, DBMS and Linux.`;

  const schema = `<script type="application/ld+json">
${JSON.stringify({
  '@context': 'https://schema.org', '@type': 'WebSite',
  name: 'AlienWeb ADCA Tests', url, description: desc,
  publisher: { '@type': 'EducationalOrganization', name: 'Alien Institute of Computer',
    url: 'https://computer.alienweb.in/',
    address: { '@type': 'PostalAddress', streetAddress: 'Chauliabari', addressLocality: 'Bajali',
      addressRegion: 'Assam', postalCode: '781318', addressCountry: 'IN' } }
}, null, 1)}
</script>`;

  writePage('index.html', head({ title, desc, url, schema }) + `
  <div class="container">
    <div class="hero">
      <span class="eyebrow">Free · no signup · instant answers</span>
      <h1>ADCA Online Test with Answers</h1>
      <p class="lede">Practise ${all.length} real ADCA computer course MCQs — full mock tests and topic-wise practice. Every test scores instantly and shows you the correct answer for every question.</p>
      <div class="hero-actions">
        <a class="btn btn-primary btn-lg" href="/test/adca-online-test-100-questions.html">Start 100-question test</a>
        <a class="btn btn-secondary btn-lg" href="#topics">Practise by topic</a>
      </div>
      <div class="stat-row">
        <div class="stat"><b>${all.length}</b><span>Questions</span></div>
        <div class="stat"><b>${DATA.topics.length}</b><span>Topics</span></div>
        <div class="stat"><b>Free</b><span>Always</span></div>
      </div>
    </div>
    ${ad(AD_TOP)}

    <div class="section">
      <div class="section-head">
        <h2>Full mock tests</h2>
        <p>Mixed questions from across the ADCA syllabus, timed like the real paper.</p>
      </div>
      <div class="card-grid">
        ${MOCKS.map(m =>
          `<a class="test-card" href="/test/${m.slug}.html"><span class="badge">Mock test</span><h3>ADCA Test — ${m.n} Questions</h3><p>${m.n} mixed MCQs with instant scoring and a full answer review.</p><span class="meta">≈ ${Math.round(m.n * 45 / 60)} min</span></a>`).join('\n        ')}
      </div>
    </div>

    <div class="section" id="topics">
      <div class="section-head">
        <h2>Topic-wise tests</h2>
        <p>Weak on one subject? Drill it on its own.</p>
      </div>
      <div class="card-grid">
        ${DATA.topics.map(t =>
          `<a class="test-card" href="/topic/${topicSlug(t)}-mcq-test.html"><span class="badge">${esc(t.category)}</span><h3>${esc(t.topic)}</h3><p>${t.questions.length} ${esc(t.topic)} MCQs with answers.</p><span class="meta">${t.questions.length} questions</span></a>`).join('\n        ')}
      </div>
    </div>
    ${ad(AD_ARTICLE)}

    <div class="container narrow prose" style="padding:0">
      <h2>What is the ADCA course?</h2>
      <p>ADCA — Advanced Diploma in Computer Application — is a one-year computer course widely taught across India. It covers computer fundamentals, the MS Office suite (Word, Excel, PowerPoint), accounting with Tally, basic database and internet concepts, and in most syllabuses some hardware and troubleshooting.</p>
      <p>Assessment is usually multiple-choice, which is why practising MCQs is the most efficient way to prepare. These tests are built from the question bank used at Alien Institute of Computer in Bajali, Assam.</p>

      <h2>Frequently asked questions</h2>
      <div class="faq">
        <details open><summary>Is this ADCA online test free?</summary><p>Yes. Every test on this site is free, needs no signup, and can be retaken as often as you like.</p></details>
        <details><summary>How many questions are in the ADCA test?</summary><p>The full mock test has 100 questions. There are also 50 and 30 question versions, plus topic-wise tests ranging from ${Math.min(...DATA.topics.map(t => t.questions.length))} to ${Math.max(...DATA.topics.map(t => t.questions.length))} questions.</p></details>
        <details><summary>Do I get the correct answers?</summary><p>Yes. After finishing you get a full review showing every question, the correct answer, and what you chose. Each page also lists all its questions with answers below the test.</p></details>
        <details><summary>Are these the actual exam questions?</summary><p>No — these are practice questions written to match the ADCA syllabus and question style. They are for revision, not a leaked paper.</p></details>
      </div>
    </div>
    ${ad(AD_BOTTOM, ' data-ad-format="autorelaxed"')}
  </div>
` + foot(topicLinks));
}

/* --- 404 --- */
writePage('404.html', head({
  title: 'Page not found — AlienWeb ADCA', desc: 'That page does not exist.', url: SITE + '/404.html'
}).replace('<meta name="robots" content="index, follow">', '<meta name="robots" content="noindex, follow">') + `
  <div class="container narrow" style="text-align:center;padding:70px 20px">
    <div style="font-family:var(--font-serif);font-size:4.5rem;font-weight:700;color:var(--accent);line-height:1">404</div>
    <h1>We couldn't find that test.</h1>
    <p>It may have moved or never existed.</p>
    <a class="btn btn-primary" href="/">Back to all ADCA tests</a>
  </div>
` + foot(topicLinks));

/* --- sitemap, robots, CNAME --- */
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

console.log('pages:', urls.length + 1, '(incl. 404)');
console.log('questions published:', all.length);
console.log('topics:', DATA.topics.length);
