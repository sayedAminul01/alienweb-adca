/*
 * AlienWeb ADCA quiz engine.
 *
 * Each test page embeds its own question set as JSON in a
 * <script type="application/json" id="quiz-data"> tag, so the questions are
 * present in the HTML source (crawlable, no fetch required) and the page works
 * with no network access after load.
 */
(function () {
  'use strict';

  /* ---------- theme (shared with alienweb.in behaviour) ---------- */
  var root = document.documentElement;
  var THEME_KEY = 'alienweb-theme';
  try {
    var saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') root.setAttribute('data-theme', saved);
  } catch (e) {}

  function currentTheme() {
    return root.getAttribute('data-theme') ||
      (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }

  document.addEventListener('DOMContentLoaded', function () {
    var toggle = document.querySelector('[data-theme-toggle]');
    if (toggle) {
      toggle.addEventListener('click', function () {
        var next = currentTheme() === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
      });
    }

    var dataTag = document.getElementById('quiz-data');
    var shell = document.getElementById('quiz');
    if (!dataTag || !shell) return;

    var config, pool;
    try {
      config = JSON.parse(dataTag.textContent);
      pool = config.questions || [];
    } catch (e) {
      shell.innerHTML = '<p>Sorry — this test could not be loaded.</p>';
      return;
    }
    if (!pool.length) return;

    var LIMIT = config.limit || pool.length;
    var SECONDS_PER_Q = config.secondsPerQuestion || 60;

    var questions = [];   // the run's questions, in order
    var answers = [];     // chosen index per question, null = unanswered
    var idx = 0;
    var timerId = null;
    var remaining = 0;

    function shuffle(arr) {
      var a = arr.slice();
      for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = a[i]; a[i] = a[j]; a[j] = t;
      }
      return a;
    }

    function esc(s) {
      return String(s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }

    function fmtTime(s) {
      var m = Math.floor(s / 60);
      var r = s % 60;
      return m + ':' + (r < 10 ? '0' : '') + r;
    }

    /* ---------- screens ---------- */

    function renderIntro() {
      shell.innerHTML =
        '<div class="result">' +
          '<p class="eyebrow">' + esc(config.label || 'Practice test') + '</p>' +
          '<h2 style="margin:0 0 10px">' + esc(config.title || 'Start the test') + '</h2>' +
          '<p style="max-width:46ch;margin:0 auto 20px">' +
            LIMIT + ' questions · ' + Math.round(LIMIT * SECONDS_PER_Q / 60) + ' minutes · ' +
            'instant scoring with answers at the end.' +
          '</p>' +
          '<button class="btn btn-primary btn-lg" id="start">Start test</button>' +
        '</div>';
      document.getElementById('start').addEventListener('click', start);
    }

    function start() {
      questions = shuffle(pool).slice(0, LIMIT);
      answers = new Array(questions.length).fill(null);
      idx = 0;
      remaining = questions.length * SECONDS_PER_Q;
      startTimer();
      renderQuestion();
    }

    function startTimer() {
      if (timerId) clearInterval(timerId);
      timerId = setInterval(function () {
        remaining--;
        var el = document.getElementById('timer');
        if (el) {
          el.textContent = fmtTime(Math.max(0, remaining));
          if (remaining <= 60) el.classList.add('low');
        }
        if (remaining <= 0) { clearInterval(timerId); finish(); }
      }, 1000);
    }

    function renderQuestion() {
      var q = questions[idx];
      var chosen = answers[idx];
      var pct = (idx / questions.length) * 100;

      var opts = q.o.map(function (opt, i) {
        var cls = 'option' + (chosen === i ? ' selected' : '');
        return '<li><button type="button" class="' + cls + '" data-i="' + i + '">' +
                 '<span class="key">' + 'ABCD'.charAt(i) + '</span>' +
                 '<span>' + esc(opt) + '</span>' +
               '</button></li>';
      }).join('');

      shell.innerHTML =
        '<div class="quiz-top">' +
          '<span class="quiz-count">Question ' + (idx + 1) + ' of ' + questions.length + '</span>' +
          '<span class="quiz-timer" id="timer">' + fmtTime(Math.max(0, remaining)) + '</span>' +
        '</div>' +
        '<div class="progress"><i style="width:' + pct + '%"></i></div>' +
        '<p class="q-text">' + esc(q.q) + '</p>' +
        '<ul class="options">' + opts + '</ul>' +
        '<div class="quiz-actions">' +
          (idx > 0 ? '<button class="btn btn-secondary" id="prev">← Previous</button>' : '') +
          '<span class="spacer"></span>' +
          '<button class="btn btn-primary" id="next">' +
            (idx === questions.length - 1 ? 'Finish test' : 'Next →') +
          '</button>' +
        '</div>';

      Array.prototype.forEach.call(shell.querySelectorAll('.option'), function (btn) {
        btn.addEventListener('click', function () {
          answers[idx] = parseInt(btn.getAttribute('data-i'), 10);
          renderQuestion();
        });
      });
      var prev = document.getElementById('prev');
      if (prev) prev.addEventListener('click', function () { idx--; renderQuestion(); });
      document.getElementById('next').addEventListener('click', function () {
        if (idx === questions.length - 1) finish();
        else { idx++; renderQuestion(); }
      });
    }

    function finish() {
      if (timerId) clearInterval(timerId);
      var correct = 0, wrong = 0, skipped = 0;
      questions.forEach(function (q, i) {
        if (answers[i] === null) skipped++;
        else if (answers[i] === q.a) correct++;
        else wrong++;
      });
      var pct = Math.round((correct / questions.length) * 100);
      var verdict = pct >= 80 ? 'Excellent — you are exam ready.'
                  : pct >= 60 ? 'Good. Revise the ones you missed.'
                  : pct >= 40 ? 'Keep practising — you are getting there.'
                  : 'Go through the topic notes and try again.';

      var review = questions.map(function (q, i) {
        var got = answers[i];
        var ok = got === q.a;
        return '<div class="review-item ' + (ok ? 'ok' : 'bad') + '">' +
                 '<p class="rq">' + (i + 1) + '. ' + esc(q.q) + '</p>' +
                 '<p class="ra"><span class="tag">Correct:</span> ' + esc(q.o[q.a]) + '</p>' +
                 (ok ? '' : '<p class="ra"><span class="tag">You chose:</span> ' +
                    (got === null ? '<em>skipped</em>' : esc(q.o[got])) + '</p>') +
               '</div>';
      }).join('');

      shell.innerHTML =
        '<div class="result">' +
          '<div class="score">' + pct + '%</div>' +
          '<div class="outof">' + correct + ' of ' + questions.length + ' correct</div>' +
          '<p class="verdict">' + verdict + '</p>' +
          '<div class="result-bars">' +
            '<div><b style="color:var(--ok)">' + correct + '</b><span>Correct</span></div>' +
            '<div><b style="color:var(--bad)">' + wrong + '</b><span>Wrong</span></div>' +
            '<div><b>' + skipped + '</b><span>Skipped</span></div>' +
          '</div>' +
          '<button class="btn btn-primary" id="again">Try again</button>' +
        '</div>' +
        '<div class="review"><h3>Answer review</h3>' + review + '</div>';

      document.getElementById('again').addEventListener('click', renderIntro);
      shell.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    renderIntro();
  });
})();
