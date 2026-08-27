/*
 * Normalises the quiz files scraped from computer.alienweb.in into a single
 * questions.json. The source files are plain `const X = [ ... ]` data
 * declarations in several slightly different shapes:
 *
 *   { question, options, correct }         <- adca day_N files
 *   { question, options, correctAnswer }   <- topic + set files
 *
 * Each file is evaluated in an isolated vm context and every array of
 * question-shaped objects it declares is collected, so we do not have to
 * hand-maintain a list of variable names.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAW = path.join(__dirname, 'raw');

// filename -> { topic, category }. Topic is the user-facing label.
const META = {
  cFundametal_ii:   ['Computer Fundamentals', 'fundamentals'],
  cGeneration:      ['Computer Generations', 'fundamentals'],
  computerComponents:['Computer Components', 'fundamentals'],
  computerMemory:   ['Computer Memory', 'fundamentals'],
  softwareHardware: ['Software & Hardware', 'fundamentals'],
  inputOutput:      ['Input & Output Devices', 'fundamentals'],
  msWord:           ['MS Word', 'office'],
  msExcel:          ['MS Excel', 'office'],
  shortcutKeys:     ['Shortcut Keys', 'office'],
  tally:            ['Tally', 'accounting'],
  dbms:             ['DBMS', 'technical'],
  linux:            ['Linux', 'technical'],
  webbrowser:       ['Web & Internet', 'technical'],
  photoshp:         ['Photoshop', 'design'],
};

function loadArrays(file) {
  const src = fs.readFileSync(file, 'utf8');
  const sandbox = { module: {}, exports: {}, document: undefined, window: undefined };
  const ctx = vm.createContext(sandbox);
  try {
    // `const` declarations are block-scoped and won't land on the sandbox, so
    // strip the keyword to make them implicit globals we can read back.
    vm.runInContext(src.replace(/^\s*(const|let|var)\s+/gm, 'var '), ctx, { timeout: 5000 });
  } catch (e) {
    // Some files also contain DOM code after the data; the data is declared
    // first, so a later ReferenceError still leaves the arrays populated.
  }
  const out = [];
  for (const key of Object.keys(sandbox)) {
    const val = sandbox[key];
    if (Array.isArray(val) && val.length && val[0] && typeof val[0] === 'object'
        && 'question' in val[0] && Array.isArray(val[0].options)) {
      out.push(val);
    }
  }
  return out;
}

function normalise(q) {
  const options = q.options.map(o => String(o).trim()).filter(Boolean);
  const question = String(q.question).trim();
  if (!question || options.length < 2) return null;

  let answer = typeof q.correct === 'number' ? q.correct
             : typeof q.correctAnswer === 'number' ? q.correctAnswer
             : typeof q.answer === 'number' ? q.answer : null;

  // Two source files store the answer as the option *text* rather than its
  // index, so resolve those back to a position in the options array.
  if (answer === null) {
    const asText = q.correctAnswer ?? q.answer ?? q.correct;
    if (typeof asText === 'string') {
      const needle = asText.trim().toLowerCase();
      const idx = options.findIndex(o => o.toLowerCase() === needle);
      if (idx !== -1) answer = idx;
    }
  }

  if (typeof answer !== 'number') return null;
  if (answer < 0 || answer >= options.length) return null;   // drop broken keys
  return { q: question, o: options, a: answer };
}

const bank = {};
let dropped = 0, seen = new Set(), dupes = 0;

for (const file of fs.readdirSync(RAW).filter(f => f.endsWith('.js'))) {
  const stem = file.replace(/\.js$/, '');
  let topic, category;
  if (stem.startsWith('topic_')) {
    const key = stem.slice(6);
    [topic, category] = META[key] || [key, 'technical'];
  } else if (/^day_\d+$/.test(stem)) {
    [topic, category] = ['ADCA Course Test', 'adca'];
  } else if (stem.startsWith('gen_level')) {
    [topic, category] = ['Computer Generations', 'fundamentals'];
  } else if (stem.startsWith('tallylv_')) {
    [topic, category] = ['Tally', 'accounting'];
  } else if (stem === 'set_welcome') {
    [topic, category] = ['Computer Fundamentals', 'fundamentals'];
  } else if (stem === 'set_troubleshooting') {
    [topic, category] = ['Troubleshooting', 'technical'];
  } else if (stem === 'set_finaltest') {
    [topic, category] = ['ADCA Course Test', 'adca'];
  } else {
    [topic, category] = [stem, 'technical'];
  }

  for (const arr of loadArrays(path.join(RAW, file))) {
    for (const raw of arr) {
      const n = normalise(raw);
      if (!n) { dropped++; continue; }
      const key = n.q.toLowerCase().replace(/\s+/g, ' ');
      if (seen.has(key)) { dupes++; continue; }
      seen.add(key);
      bank[topic] = bank[topic] || { topic, category, questions: [] };
      bank[topic].questions.push(n);
    }
  }
}

const topics = Object.values(bank).sort((a, b) => b.questions.length - a.questions.length);
const total = topics.reduce((s, t) => s + t.questions.length, 0);

fs.writeFileSync(path.join(__dirname, 'questions.json'), JSON.stringify({ topics }, null, 0));

// A question with fewer than four options usually means the scrape lost one —
// and the lost option is sometimes the correct one, which silently ships a wrong
// answer key. Surface these rather than letting them through unnoticed.
const short = [];
topics.forEach(t => t.questions.forEach((q, i) => {
  if (q.o.length !== 4) short.push(`  ${t.topic}[${i}] has ${q.o.length} options: ${q.q}`);
}));

console.log('topics:', topics.length);
console.log('total questions:', total);
console.log('duplicates removed:', dupes);
console.log('dropped (bad/missing answer key):', dropped);
if (short.length) {
  console.log('');
  console.log('REVIEW — questions without exactly 4 options:');
  short.forEach(s => console.log(s));
}
console.log('');
for (const t of topics) console.log(String(t.questions.length).padStart(4), ' ', t.topic, '(' + t.category + ')');
