# adca.alienweb.in — ADCA Online Test

Free ADCA (Advanced Diploma in Computer Application) mock tests and topic-wise
MCQ practice, built from the Alien Institute of Computer question bank.
Static HTML + vanilla JS, no build server, deployed to GitHub Pages.

## Why this exists

Search Console showed that five of the domain's top six queries were ADCA test
searches (~2,900 impressions in three months) while `adca.alienweb.in` returned
404 and no ADCA landing page existed anywhere on the site. This is the page
that demand was looking for.

## Structure

```
questions.json          1,236 normalised questions across 16 topics
raw/                    the original quiz files scraped from computer.alienweb.in
build-questions.js      normalises raw/ -> questions.json
build-site.js           generates all pages + sitemap from questions.json
assets/style.css        design system (shares alienweb.in tokens)
assets/quiz.js          quiz engine: timer, navigation, scoring, answer review
index.html              hub page
test/*.html             100 / 50 / 30 question mock tests
topic/*.html            one page per topic (Tally, MS Word, DBMS, ...)
```

## Regenerating

```bash
node build-questions.js   # raw/ -> questions.json
node build-site.js        # questions.json -> pages + sitemap.xml
```

Both are idempotent — rerun after editing `raw/` or the templates.

## Design note: questions are in the HTML

Each test page embeds its questions twice on purpose:

1. In `<script type="application/json" id="quiz-data">` for the interactive test.
2. As a static, visible "all questions with answers" list.

The second one matters. The target queries are explicitly *"…100 question and
answer"* — people want the answers on the page, and Google needs them in the
markup rather than only after a click.

## Adding questions

Drop a new file in `raw/` using either shape:

```js
const anything = [
  { question: "…", options: ["a","b","c","d"], correct: 1 },        // index
  { question: "…", options: ["a","b","c","d"], correctAnswer: "b" } // or text
];
```

`build-questions.js` evaluates each file in a sandbox, finds every
question-shaped array, normalises both answer formats, and de-duplicates by
question text. Add a `META` entry for the filename to set its topic label.

## Deployment

Pushes to `main` publish via GitHub Pages. `CNAME` pins `adca.alienweb.in`,
which is a proxied Cloudflare CNAME to `sayedaminul01.github.io`.
