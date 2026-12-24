/* ==========================================================================
   OS Final - app behaviour
   sidebar drawer · content search · progress · MCQs · english mode
   ========================================================================== */
(function () {
  'use strict';

  var LS_MARKS = 'osfinal.v1.marks';
  var LS_EN = 'osfinal.v1.en';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------------- storage ---------------- */
  function readJSON(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  /* ---------------- sidebar ---------------- */
  var sidebar = $('#sidebar'), scrim = $('#scrim'), menuBtn = $('#menuBtn');

  function setDrawer(open) {
    if (!sidebar) return;
    sidebar.classList.toggle('open', open);
    document.body.classList.toggle('drawer-open', open);
    if (scrim) scrim.classList.toggle('on', open);
    if (menuBtn) menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.style.overflow = open && window.innerWidth < 981 ? 'hidden' : '';
  }
  if (menuBtn) menuBtn.addEventListener('click', function () {
    setDrawer(!sidebar.classList.contains('open'));
  });
  if (scrim) scrim.addEventListener('click', function () { setDrawer(false); });
  $$('#sidebar a').forEach(function (a) {
    a.addEventListener('click', function () { if (window.innerWidth < 981) setDrawer(false); });
  });

  /* ---------------- search ---------------- */
  var searchWrap = $('#searchWrap'), searchInput = $('#searchInput'),
      searchResults = $('#searchResults'), searchBtn = $('#searchBtn');

  function norm(s) {
    return (s || '')
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')      // tashkeel + tatweel
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/ة/g, 'ه')
      .toLowerCase();
  }
  function esc(s) {
    return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function markHits(text, tokens) {
    var out = esc(text);
    tokens.forEach(function (t) {
      if (t.length < 2) return;
      var re = new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
      out = out.replace(re, '<mark>$1</mark>');
    });
    return out;
  }

  var INDEX = (window.SITE_INDEX || []).map(function (item) {
    return {
      f: item.f, t: item.t, id: item.id, page: item.page,
      ntxt: norm(item.t), nbody: norm(item.txt), txt: item.txt
    };
  });

  function runSearch(q) {
    var tokens = norm(q).split(/\s+/).filter(function (t) { return t.length > 0; });
    if (!tokens.length) { searchResults.innerHTML = ''; return; }

    var hits = [];
    INDEX.forEach(function (item) {
      var score = 0, ok = true;
      tokens.forEach(function (t) {
        var inTitle = item.ntxt.indexOf(t) > -1;
        var bodyCount = item.nbody.split(t).length - 1;
        if (!inTitle && bodyCount === 0) { ok = false; return; }
        score += bodyCount + (inTitle ? 6 : 0);
      });
      if (!ok) return;
      hits.push({ item: item, score: score });
    });

    hits.sort(function (a, b) { return b.score - a.score; });
    hits = hits.slice(0, 14);

    if (!hits.length) {
      searchResults.innerHTML = '<div class="sr-empty">مفيش نتايج لـ «' + esc(q) + '». جرّب كلمة أقصر، أو بالإنجليزي زي <b>Belady</b> أو <b>LRU</b>.</div>';
      return;
    }

    var groups = {};
    hits.forEach(function (h) {
      (groups[h.item.page] = groups[h.item.page] || []).push(h);
    });

    var html = '';
    Object.keys(groups).forEach(function (page) {
      html += '<div class="sr-group"><h4><span class="dot"></span>' + esc(page) + '</h4>';
      groups[page].forEach(function (h) {
        var body = h.item.txt;
        var pos = -1;
        var low = norm(body);
        tokens.forEach(function (t) {
          var p = low.indexOf(t);
          if (p > -1 && (pos === -1 || p < pos)) pos = p;
        });
        var start = Math.max(0, pos - 60);
        var snip = (start > 0 ? '…' : '') + body.slice(start, start + 165) +
                   (body.length > start + 165 ? '…' : '');
        html += '<a class="sr-item" href="' + h.item.f + '#' + h.item.id + '">' +
                '<b>' + esc(h.item.t) + '</b>' +
                '<span>' + markHits(snip, tokens) + '</span></a>';
      });
      html += '</div>';
    });
    searchResults.innerHTML = html;
  }

  function openSearch(open) {
    if (!searchWrap) return;
    searchWrap.classList.toggle('open', open);
    if (open) {
      searchInput.focus();
      searchInput.select();
    }
  }
  if (searchBtn) searchBtn.addEventListener('click', function () {
    openSearch(!searchWrap.classList.contains('open'));
  });
  if (searchInput) {
    var tmr;
    searchInput.addEventListener('input', function () {
      clearTimeout(tmr);
      var v = searchInput.value;
      tmr = setTimeout(function () { runSearch(v); }, 90);
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { openSearch(false); setDrawer(false); }
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); openSearch(true); }
    if (e.key === '/' && document.activeElement.tagName !== 'INPUT' &&
        document.activeElement.tagName !== 'TEXTAREA') {
      e.preventDefault(); openSearch(true);
    }
  });
  document.addEventListener('click', function (e) {
    if (!searchWrap || !searchWrap.classList.contains('open')) return;
    if (searchWrap.contains(e.target) || (searchBtn && searchBtn.contains(e.target))) return;
    openSearch(false);
  });

  /* ---------------- progress marks ---------------- */
  var marks = readJSON(LS_MARKS, {});
  var ALL = window.SITE_SECTIONS || [];

  function paintProgress() {
    var done = ALL.filter(function (id) { return !!marks[id]; }).length;
    var pct = ALL.length ? Math.round(done / ALL.length * 100) : 0;
    $$('.prog-pill').forEach(function (el) {
      var num = el.querySelector('.pv');
      if (num) num.textContent = pct + '%';
      var ring = el.querySelector('.ring');
      if (ring) ring.style.setProperty('--p', pct);
    });
    $$('[data-pagebar]').forEach(function (bar) {
      var pageIds = ALL.filter(function (id) { return id.indexOf(bar.getAttribute('data-pagebar') + '#') === 0; });
      var d = pageIds.filter(function (id) { return !!marks[id]; }).length;
      var p = pageIds.length ? Math.round(d / pageIds.length * 100) : 0;
      bar.querySelector('i').style.width = p + '%';
      var lbl = bar.parentNode.querySelector('[data-pagelabel]');
      if (lbl) lbl.textContent = p + '%';
    });
  }

  $$('.mark').forEach(function (btn) {
    var id = btn.getAttribute('data-mark');
    btn.setAttribute('aria-pressed', marks[id] ? 'true' : 'false');
    var sec = btn.closest('.sec');
    if (sec) sec.classList.toggle('done', !!marks[id]);
    btn.addEventListener('click', function () {
      var on = !marks[id];
      if (on) marks[id] = 1; else delete marks[id];
      writeJSON(LS_MARKS, marks);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (sec) sec.classList.toggle('done', on);
      paintProgress();
    });
  });
  paintProgress();

  /* ---------------- lecture video player ---------------- */
  $$('.vplayer').forEach(function (vp) {
    var full = vp.querySelector('.vp-full');
    var parts = vp.querySelector('.vp-parts');
    var frame = vp.querySelector('.vp-frame');
    var ifr = frame && frame.querySelector('iframe');
    var list = vp.querySelector('.vp-parts-list');
    var hint = vp.querySelector('.vp-hint');
    if (full && frame && ifr) full.addEventListener('click', function () {
      if (!ifr.getAttribute('src')) ifr.setAttribute('src', vp.getAttribute('data-src'));
      frame.hidden = false;
      if (hint) hint.hidden = false;
      full.setAttribute('aria-pressed', 'true');
    });
    if (parts && list) parts.addEventListener('click', function () {
      var open = list.hidden;
      list.hidden = !open;
      parts.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });

  /* ---------------- collapsible sidebar ---------------- */
  var LS_SIDE = 'osfinal.v1.side';
  var sideBtn = $('#sideBtn'), sideHandle = $('#sideHandle');

  function applySide(hidden) {
    document.documentElement.classList.toggle('side-hidden', hidden);
    try { localStorage.setItem(LS_SIDE, hidden ? 'true' : 'false'); } catch (e) {}
    if (sideBtn) {
      sideBtn.setAttribute('aria-pressed', hidden ? 'true' : 'false');
      sideBtn.setAttribute('aria-label', hidden ? 'إظهار القائمة' : 'إخفاء القائمة');
      sideBtn.setAttribute('title', hidden ? 'إظهار القائمة' : 'إخفاء القائمة');
    }
  }

  applySide(document.documentElement.classList.contains('side-hidden'));
  if (sideBtn) sideBtn.addEventListener('click', function () {
    applySide(!document.documentElement.classList.contains('side-hidden'));
  });
  if (sideHandle) sideHandle.addEventListener('click', function () { applySide(false); });

  /* ---------------- theme (light / dark) ---------------- */
  var LS_THEME = 'osfinal.v1.theme';
  var themeBtn = $('#themeBtn');

  function applyTheme(mode) {
    var light = mode === 'light';
    document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark');
    writeJSON(LS_THEME, light ? 'light' : 'dark');
    if (themeBtn) {
      themeBtn.setAttribute('aria-pressed', light ? 'true' : 'false');
      themeBtn.setAttribute('aria-label', light ? 'الوضع الغامق' : 'الوضع الفاتح');
      themeBtn.setAttribute('title', light ? 'الوضع الغامق' : 'الوضع الفاتح');
    }
  }

  var storedTheme = readJSON(LS_THEME, null);
  applyTheme(storedTheme === 'light' ? 'light' : 'dark');

  if (themeBtn) themeBtn.addEventListener('click', function () {
    var light = document.documentElement.getAttribute('data-theme') === 'light';
    applyTheme(light ? 'dark' : 'light');
  });

  /* ---------------- english mode ---------------- */
  var enBtn = $('#enBtn');
  var DICT = {
    'الصفحات': 'Pages',
    'المحاضرات': 'Lectures',
    'في الصفحة دي': 'On this page',
    'الرئيسية': 'Home',
    'فتح الفولدر كله': 'Open folder',
    'افتح الكل': 'Expand all',
    'اقفل الكل': 'Collapse all',
    'اضغط على أي عقدة تفتحها': 'Tap any node to open it',
    'كل جزء بيتنزّل لوحده، تشوفه على الموبايل في أي وقت من غير إنترنت.': 'Each clip downloads on its own and plays offline.',
    'تم': 'Done',
    'تحميل': 'Download',
    'فتح': 'Open',
    'بحث في المحتوى': 'Search',
    'شرح بالعامية': 'Colloquial explanation',
    'المصدر:': 'Source:',
    'في الفولدر': 'in the folder',
    'ملف المراجعة': 'Revision file',
    'الصفحة الرئيسية': 'Home',
    'المنهج': 'Curriculum',
    'ملف المراجعة والفيديوهات': 'Revision file and videos',
    'بنك الـ MCQ': 'MCQ bank',
    'خطة ليلة الامتحان': 'Exam-eve plan',
    'خريطة المراجعة': 'Revision map',
    'الملف ده إيه': 'What this file is',
    'الورقة شكلها إيه': 'What the paper looks like',
    'خريطة الامتحان': 'Exam map',
    'ابدأ من هنا': 'Start here',
    'إزاي تستخدم الموقع': 'How to use the site',
    'قبل ما تعتمد على أي حاجة هنا': 'Before you rely on anything here',
    'المنهج · إيه اللي في الفاينل': 'Curriculum · what is in the final'
  };

  function swapText(el, on) {
    for (var i = 0; i < el.childNodes.length; i++) {
      var node = el.childNodes[i];
      if (node.nodeType !== 3) continue;
      var txt = node.nodeValue.trim();
      if (!txt) continue;
      if (!node.__ar) node.__ar = txt;
      var en = DICT[node.__ar];
      if (!en) continue;
      node.nodeValue = on ? en : node.__ar;
    }
  }

  function applyEn(on) {
    document.documentElement.classList.toggle('pre-en', on);
    document.body.classList.toggle('en-only', on);
    writeJSON(LS_EN, on);
    if (enBtn) {
      enBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      enBtn.setAttribute('aria-label', on ? 'التبديل للعربي' : 'إخفاء الشرح العربي');
    }
    var targets = $$('.gl, .nav-link .nm, .mark, .dl-btn, .open-btn, .mm-btn, .mm-hint, .vhint, #searchBtn, .chip, .nav-sub a, .sr-foot, .side-foot');
    targets.forEach(function (el) { swapText(el, on); });
    var si = $('#searchInput');
    if (si) si.placeholder = on ? 'Search the pages…' : 'دوّر في محتوى الصفحات… (Belady، safe sequence، LRU)';
  }

  applyEn(document.documentElement.classList.contains('pre-en'));
  if (enBtn) enBtn.addEventListener('click', function () {
    applyEn(!document.documentElement.classList.contains('pre-en'));
  });

  /* ---------------- MCQs ---------------- */
  var qs = $$('.q');
  var answered = 0, correct = 0;
  var scoreEl = $('#qScore');

  function paintScore() {
    if (!scoreEl) return;
    scoreEl.innerHTML = '<b>' + correct + '</b> / ' + qs.length + ' صح';
  }

  qs.forEach(function (q) {
    var ans = parseInt(q.getAttribute('data-a'), 10);
    var opts = $$('.opt', q);
    var box = $('.qa', q);
    opts.forEach(function (opt, i) {
      opt.addEventListener('click', function () {
        if (q.dataset.done) return;
        q.dataset.done = '1';
        q.classList.add('answered');
        answered++;
        if (i === ans) correct++;
        opts.forEach(function (o, j) {
          o.disabled = true;
          if (j === ans) o.classList.add('right');
          else if (j === i) o.classList.add('wrong');
        });
        if (box) box.classList.add('show');
        paintScore();
      });
    });
  });
  paintScore();

  var revealAll = $('#revealAll');
  if (revealAll) revealAll.addEventListener('click', function () {
    qs.forEach(function (q) {
      var ans = parseInt(q.getAttribute('data-a'), 10);
      $$('.opt', q).forEach(function (o, j) {
        o.disabled = true;
        if (j === ans) o.classList.add('right');
      });
      var box = $('.qa', q);
      if (box) box.classList.add('show');
    });
    $$('details.qa-box').forEach(function (d) { d.open = true; });
    if (scoreEl) scoreEl.innerHTML = '<b>' + correct + '</b> / ' + qs.length + ' صح';
    revealAll.disabled = true;
    revealAll.textContent = 'كل الإجابات ظاهرة';
  });

  /* ---------------- scroll spy ---------------- */
  var subs = $$('.nav-sub a');
  if (subs.length && 'IntersectionObserver' in window) {
    var map = {};
    subs.forEach(function (a) { map[a.getAttribute('href').split('#')[1]] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var a = map[en.target.id];
        if (!a) return;
        subs.forEach(function (x) { x.classList.remove('on'); });
        a.classList.add('on');
      });
    }, { rootMargin: '-72px 0px -68% 0px', threshold: 0 });
    $$('.sec[id]').forEach(function (s) { spy.observe(s); });
  }

  /* ---------------- back to top ---------------- */
  var totop = $('#toTop');
  if (totop) {
    window.addEventListener('scroll', function () {
      totop.classList.toggle('on', window.scrollY > 620);
    }, { passive: true });
    totop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ---------------- keep table headers honest on resize ---------------- */
  window.addEventListener('resize', function () {
    if (window.innerWidth >= 981) setDrawer(false);
  });
})();

/* ==================== mind map: open / close all ==================== */
(function () {
  var btns = Array.prototype.slice.call(document.querySelectorAll('.mm-btn'));
  if (!btns.length) return;
  btns.forEach(function (b) {
    b.addEventListener('click', function () {
      var open = b.getAttribute('data-mm') === 'open';
      var map = b.closest('.mm');
      if (!map) return;
      Array.prototype.slice.call(map.querySelectorAll('details.mm-node')).forEach(function (d, i) {
        d.open = open && i < 1 ? true : open;
      });
    });
  });
})();

/* ==================== table scroll hints ==================== */
(function () {
  var wraps = Array.prototype.slice.call(document.querySelectorAll('.tbl-wrap'));
  if (!wraps.length) return;

  function sync() {
    wraps.forEach(function (w) {
      var wide = w.scrollWidth > w.clientWidth + 2;
      var hint = w.previousElementSibling;
      var isHint = hint && hint.classList && hint.classList.contains('scroll-hint');
      if (wide && !isHint) {
        var d = document.createElement('div');
        d.className = 'scroll-hint on';
        d.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 12h16"/><path d="m8 8-4 4 4 4"/><path d="m16 8 4 4-4 4"/></svg>' +
                      'الجدول أوسع من الشاشة، اسحبه أفقيًا';
        w.parentNode.insertBefore(d, w);
      } else if (!wide && isHint) {
        hint.remove();
      }
    });
  }
  sync();
  var t;
  window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(sync, 180); });
})();
