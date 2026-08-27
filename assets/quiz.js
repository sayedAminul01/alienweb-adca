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

  /* Certificate offer shown on the result screen. CERT_MIN is the pass mark
   * that unlocks it; below that the student is nudged to retake instead. */
  var CERT_MIN = 50;
  var CERT_DISCOUNT = 40;
  var WA_NUMBER = '919365489154';
  var SITE_NAME = 'adca.alienweb.in';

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
        certBlock(pct, correct) +
        '<div class="result-ad" id="result-ad"></div>' +
        '<div class="review"><h3>Answer review</h3>' + review + '</div>';

      document.getElementById('again').addEventListener('click', renderIntro);
      mountResultAd();
      shell.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    /* ---------- certificate offer ---------- */

    /*
     * Students who score 50% or more are offered the discounted certificate
     * from Alien Institute of Computer. The WhatsApp message is prefilled with
     * the score so the institute can see the result without asking for it —
     * but the score is only ever put into a link the student chooses to open,
     * never sent anywhere on its own.
     */
    function certBlock(pct, correct) {
      if (pct < CERT_MIN) {
        return '<div class="retry-note">' +
                 '<p>Score ' + CERT_MIN + '% or above to unlock ' + CERT_DISCOUNT +
                 '% off a certificate from Alien Institute of Computer. ' +
                 'Review your answers below and try again.</p>' +
               '</div>';
      }

      var testName = config.certTest || config.title || 'online test';
      var msg = 'Hello Alien Institute of Computer,\n\n' +
                'I have completed the ' + testName + ' on ' + SITE_NAME + '.\n' +
                'My score: ' + pct + '% (' + correct + ' of ' + questions.length + ' correct)\n' +
                'Date: ' + new Date().toLocaleDateString('en-GB') + '\n\n' +
                'I would like to claim the ' + CERT_DISCOUNT +
                '% discount on the course certificate. Please share the details.';

      return '<div class="cert-cta">' +
               '<span class="cert-badge">' + CERT_DISCOUNT + '% off unlocked</span>' +
               '<h3>You qualify for a certificate at ' + CERT_DISCOUNT + '% off</h3>' +
               '<p>You scored <b>' + pct + '%</b>. Students who score ' + CERT_MIN +
                 '% or more can claim a course certificate from ' +
                 '<b>Alien Institute of Computer</b> at ' + CERT_DISCOUNT +
                 '% off. Send us your result on WhatsApp and we will take it from there.</p>' +
               '<a class="btn btn-wa btn-lg" href="https://wa.me/' + WA_NUMBER +
                 '?text=' + encodeURIComponent(msg) + '" target="_blank" rel="noopener">' +
                 '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.2-1.7-.9-2-1-.3-.1-.5-.2-.7.1s-.7 1-.9 1.2c-.2.2-.3.2-.6.1a8 8 0 0 1-2.4-1.5 9 9 0 0 1-1.7-2.1c-.2-.3 0-.5.1-.6l.5-.6.3-.5v-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.2.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.7-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3z"/><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z"/></svg>' +
                 'Contact on WhatsApp' +
               '</a>' +
               '<p class="cert-note">Opens WhatsApp with your score filled in. Nothing is sent until you press send.</p>' +
             '</div>';
    }

    /*
     * The result ad markup lives in the page (so the slot id stays with the
     * rest of the page's ad configuration) and is cloned in only once a result
     * actually exists — an ad slot that is never revealed is never requested.
     */
    function mountResultAd() {
      var tpl = document.getElementById('result-ad-tpl');
      var host = document.getElementById('result-ad');
      if (!tpl || !host) return;
      host.appendChild(tpl.content.cloneNode(true));
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch (e) {}
    }

    renderIntro();
  });
})();
