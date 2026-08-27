/*
 * Merges the per-topic PGDCA files in pgdca-raw/ into pgdca-questions.json.
 *
 * Unlike the ADCA bank — which was normalised out of scraped quiz scripts —
 * these are authored directly in the final shape, so this script's real job is
 * validation: catch a malformed option list or an answer index pointing past
 * the end of the options before it reaches a student.
 */
const fs = require('fs');
const path = require('path');

const RAW = path.join(__dirname, 'pgdca-raw');
const OUT = path.join(__dirname, 'pgdca-questions.json');

// Order matters: it drives the topic ordering on the site and which topics the
// mock tests draw from first, so keep the heaviest syllabus areas at the top.
const ORDER = [
  'c-programming',
  'cpp-oop',
  'data-structures',
  'sql-rdbms',
  'operating-systems',
  'computer-networks',
  'web-technology',
  'python-programming',
  'computer-organisation',
  'software-engineering',
  'cyber-security',
  'system-analysis-design',
  'multimedia-digital-design',
];

const problems = [];
const seen = new Map();
const topics = [];
let dropped = 0;

for (const name of ORDER) {
  const file = path.join(RAW, name + '.json');
  if (!fs.existsSync(file)) { problems.push(`missing file: ${name}.json`); continue; }

  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const kept = [];

  data.questions.forEach((q, i) => {
    const where = `${name}[${i}]`;
    if (typeof q.q !== 'string' || !q.q.trim()) { problems.push(`${where}: empty question`); return; }
    if (!Array.isArray(q.o) || q.o.length !== 4) { problems.push(`${where}: expected 4 options, got ${q.o && q.o.length}`); return; }
    if (q.o.some(o => typeof o !== 'string' || !o.trim())) { problems.push(`${where}: blank option`); return; }
    if (!Number.isInteger(q.a) || q.a < 0 || q.a > 3) { problems.push(`${where}: answer index ${q.a} out of range`); return; }
    // Compared case-sensitively on purpose: questions about case sensitivity
    // legitimately offer options that differ only in capitalisation
    // ("true" / "True" / "TRUE").
    if (new Set(q.o.map(o => o.trim())).size !== 4) { problems.push(`${where}: duplicate options`); return; }

    // A question repeated across topics would show up twice in a mock test.
    const key = q.q.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (seen.has(key)) { dropped++; return; }
    seen.set(key, where);

    kept.push({ q: q.q.trim(), o: q.o.map(o => o.trim()), a: q.a });
  });

  topics.push({ topic: data.topic, category: data.category, questions: kept });
}

if (problems.length) {
  console.error('VALIDATION FAILED:');
  problems.forEach(p => console.error('  ' + p));
  process.exit(1);
}

topics.sort((a, b) => b.questions.length - a.questions.length);
fs.writeFileSync(OUT, JSON.stringify({ topics }, null, 1));

const total = topics.reduce((a, t) => a + t.questions.length, 0);
topics.forEach(t => console.log(String(t.questions.length).padStart(4), '|', t.category.padEnd(12), '|', t.topic));
console.log('---');
console.log('topics:', topics.length, ' questions:', total, ' duplicates dropped:', dropped);
