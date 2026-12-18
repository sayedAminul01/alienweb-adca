/*
 * Applies answer-corrections.json to the ADCA question bank.
 *
 * The scraped source files contain wrong answer keys, so corrections are kept
 * here instead of being typed into questions.json, where the next run of
 * build-questions.js would overwrite them. That script calls apply() itself;
 * `node apply-corrections.js` updates an existing questions.json in place.
 *
 * Each correction is matched by topic and original question text. Running it
 * twice is safe. A correction that matches nothing stops the build.
 */
const fs = require('fs');
const path = require('path');
const FIXES = require('./answer-corrections.json');

function apply(topics) {
  let changed = 0;
  for (const f of FIXES) {
    const t = topics.find(x => x.topic === f.topic);
    const i = t ? t.questions.findIndex(x => x.q === f.question || x.q === f.fixed.q) : -1;
    if (i === -1) throw new Error(`Correction matches no question: ${f.topic} / ${f.question}`);
    if (!f.fixed.o[f.fixed.a]) throw new Error(`Correction has no valid answer: ${f.question}`);
    const next = { q: f.fixed.q, o: f.fixed.o.slice(), a: f.fixed.a };
    if (JSON.stringify(t.questions[i]) !== JSON.stringify(next)) { t.questions[i] = next; changed++; }
  }
  return changed;
}

module.exports = { apply };

if (require.main === module) {
  const file = path.join(__dirname, 'questions.json');
  const bank = JSON.parse(fs.readFileSync(file, 'utf8'));
  const changed = apply(bank.topics);
  fs.writeFileSync(file, JSON.stringify(bank, null, 0));
  console.log(`corrections: ${FIXES.length} listed, ${changed} applied`);
}