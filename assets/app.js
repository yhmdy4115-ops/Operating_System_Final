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
    var frame = vp.querySelector('.vp-frame');
    var video = vp.querySelector('video');
    var embed = vp.querySelector('.vp-embed');
    var ifr = embed && embed.querySelector('iframe');
    var hint = vp.querySelector('.vp-hint');
    var parts = [];
    try { parts = JSON.parse(vp.getAttribute('data-parts') || '[]'); } catch (e) { parts = []; }
    var cur = -1;

    function fallback(i) {
      if (!ifr || !embed) return;
      embed.hidden = false;
      if (video) video.hidden = true;
      ifr.setAttribute('src', 'https://drive.google.com/file/d/' + parts[i].id + '/preview');
      if (hint) hint.hidden = false;
    }

    function play(i) {
      if (!parts.length || !video || i >= parts.length) return;
      cur = i;
      frame.hidden = false;
      if (embed) embed.hidden = true;
      video.hidden = false;
      if (hint) hint.hidden = true;
      video.src = 'https://drive.usercontent.google.com/download?id=' + parts[cur].id + '&export=download&confirm=t';
      var pr = video.play();
      if (pr && pr.catch) pr.catch(function () {});
    }

    if (video) {
      video.addEventListener('ended', function () { play(cur + 1); });
      video.addEventListener('error', function () { if (cur >= 0) fallback(cur); });
    }
    if (full) full.addEventListener('click', function () {
      full.setAttribute('aria-pressed', 'true');
      if (!parts.length && video && !video.getAttribute('src')) {
        frame.hidden = false;
        video.load();
        var pr2 = video.play();
        if (pr2 && pr2.catch) pr2.catch(function () {});
        return;
      }
      play(0);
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
  var I18N = window.OS_I18N || {};
  var EN_SKIP = { SCRIPT: 1, STYLE: 1, SVG: 1, NOSCRIPT: 1 };

  var COMMON = {
    'الصفحات': 'Pages',
    'المحاضرات': 'Lectures',
    'في الصفحة دي': 'On this page',
    'الرئيسية': 'Home',
    'فتح الفولدر كله': 'Open folder',
    'افتح الكل': 'Expand all',
    'اقفل الكل': 'Collapse all',
    'اضغط على أي عقدة تفتحها': 'Tap any node to open it',
    'تم': 'Done',
    'تحميل': 'Download',
    'فتح': 'Open',
    'بحث في المحتوى': 'Search',
    'المصدر:': 'Source:',
    'في الفولدر': 'in the folder',
    'ملف المراجعة': 'Revision file',
    'المنهج': 'Curriculum',
    'مراجعة الفاينل': 'Final revision',
    'مراجعة الميدتيرم': 'Midterm revision'
  };

  function dict() {
    var p = (document.body && document.body.getAttribute('data-page')) || 'index';
    var page = I18N[p] || {}, out = {}, k;
    for (k in COMMON) out[k] = COMMON[k];
    for (k in page) out[k] = page[k];
    return out;
  }

  function walkText(on, d) {
    var nodes = [], n;
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    while ((n = walker.nextNode())) {
      var par = n.parentNode;
      if (!par || EN_SKIP[par.nodeName]) continue;
      if (!n.nodeValue || !n.nodeValue.trim()) continue;
      nodes.push(n);
    }
    nodes.forEach(function (node) {
      if (node.__ar === undefined) node.__ar = node.nodeValue;
      var src = node.__ar, t = src.trim();
      if (!on) { node.nodeValue = src; return; }
      var en = d[t];
      if (en === undefined) { node.nodeValue = src; return; }
      var i = src.indexOf(t);
      node.nodeValue = src.slice(0, i) + en + src.slice(i + t.length);
    });
  }

  function walkAttrs(on, d) {
    ['placeholder', 'title', 'aria-label', 'alt'].forEach(function (attr) {
      $$('[' + attr + ']').forEach(function (el) {
        var key = '__a_' + attr;
        if (el[key] === undefined) el[key] = el.getAttribute(attr);
        var src = el[key];
        if (src === null) return;
        if (!on) { el.setAttribute(attr, src); return; }
        var en = d[src.trim()];
        if (en !== undefined) el.setAttribute(attr, en);
      });
    });
  }

  function chromeLabels(on) {
    var t = document.documentElement.getAttribute('data-theme') === 'light';
    if (themeBtn) {
      themeBtn.setAttribute('aria-label', on ? (t ? 'Switch to dark mode' : 'Switch to light mode') : (t ? 'الوضع الغامق' : 'الوضع الفاتح'));
      themeBtn.setAttribute('title', on ? (t ? 'Switch to dark mode' : 'Switch to light mode') : (t ? 'الوضع الغامق' : 'الوضع الفاتح'));
    }
    if (menuBtn) menuBtn.setAttribute('aria-label', on ? 'Menu' : 'القائمة');
    var sb = $('#searchBtn');
    if (sb) sb.setAttribute('aria-label', on ? 'Search the content' : 'بحث في المحتوى');
    if (enBtn) {
      enBtn.textContent = on ? 'عربي' : 'EN';
      enBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      enBtn.setAttribute('aria-label', on ? 'التبديل للعربي' : 'Switch the site to English');
    }
  }

  function applyEn(on) {
    var d = dict();
    document.documentElement.classList.toggle('lang-en', on);
    document.documentElement.setAttribute('data-lang', on ? 'en' : 'ar');
    writeJSON(LS_EN, on);
    walkText(on, d);
    walkAttrs(on, d);
    chromeLabels(on);
    var si = $('#searchInput');
    if (si) si.placeholder = on ? 'Search the pages…' : 'دوّر في محتوى الصفحات… (Belady، safe sequence، LRU)';
  }

  writeJSON(LS_EN, false);
  document.documentElement.classList.remove('lang-en', 'pre-en');
  document.documentElement.setAttribute('data-lang', 'ar');
  if (enBtn) enBtn.addEventListener('click', function () {
    applyEn(!document.documentElement.classList.contains('lang-en'));
  });

  /* ---------------- MCQs: nothing is revealed until an option is tapped ---------------- */
  var qs = $$('.q');
  var answered = 0, correct = 0;
  var scoreEl = $('#qScore');
  var LETTER = 'ABCDEFGH';

  function paintScore() {
    if (!scoreEl) return;
    scoreEl.innerHTML = '<b>' + correct + '</b> / ' + qs.length + ' صح';
  }

  function optLabel(o) {
    var parts = o.querySelectorAll('span'), out = '';
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].className !== 'ltr') out += ' ' + parts[i].textContent;
    }
    return out.replace(/\s+/g, ' ').trim();
  }

  function stateLine(afterEl) {
    var el = document.createElement('p');
    el.className = 'qstate';
    el.hidden = true;
    el.setAttribute('aria-live', 'polite');
    afterEl.parentNode.insertBefore(el, afterEl.nextSibling);
    return el;
  }

  function paintState(el, ok, ansIdx, ansText, pickIdx, pickText) {
    el.hidden = false;
    el.className = 'qstate ' + (ok ? 'ok' : 'no');
    el.textContent = '';
    var b = document.createElement('b');
    b.textContent = ok ? 'صح ✓' : 'غلط ✕';
    el.appendChild(b);
    var sub = document.createElement('span');
    sub.className = 'sub';
    if (ok) {
      sub.textContent = 'ده الاختيار الصح';
    } else {
      sub.textContent = 'انت اخترت ' + LETTER.charAt(pickIdx) +
        (pickText ? ' · ' + pickText : '') + ' — الإجابة الصح ' +
        LETTER.charAt(ansIdx) + (ansText ? ' · ' + ansText : '');
    }
    el.appendChild(sub);
  }

  /* quiz blocks (buttons): a pick marks right/wrong, shows the explanation, and can be changed */
  qs.forEach(function (q) {
    var ans = parseInt(q.getAttribute('data-a'), 10);
    var opts = $$('.opt', q);
    var box = $('.qa', q);
    if (!opts.length) return;
    var state = stateLine(opts[opts.length - 1].parentNode);
    var first = true;
    function pick(i) {
      opts.forEach(function (o, j) {
        o.classList.remove('right', 'wrong');
        if (j === ans) o.classList.add('right');
        if (j === i && i !== ans) o.classList.add('wrong');
        o.setAttribute('aria-pressed', j === i ? 'true' : 'false');
      });
      q.classList.add('answered');
      if (box) box.classList.add('show');
      paintState(state, i === ans, ans, optLabel(opts[ans]), i, optLabel(opts[i]));
      if (first) { answered++; if (i === ans) correct++; first = false; paintScore(); }
    }
    opts.forEach(function (o, i) { o.addEventListener('click', function () { pick(i); }); });
  });
  paintScore();

  /* question cards (details): the answer and the reason stay hidden until an option is tapped */
  $$('details.qa-box[data-mcq]').forEach(function (box) {
    var opts = $$('.opt', box);
    var ans = -1;
    opts.forEach(function (o, i) { if (o.classList.contains('right')) ans = i; });
    if (ans < 0 || !opts.length) return;
    var state = stateLine(opts[opts.length - 1].parentNode);
    function pick(i) {
      box.classList.add('revealed');
      opts.forEach(function (o, j) {
        o.classList.remove('wrong');
        if (j === i && i !== ans) o.classList.add('wrong');
        o.setAttribute('aria-pressed', j === i ? 'true' : 'false');
      });
      paintState(state, i === ans, ans, optLabel(opts[ans]), i, optLabel(opts[i]));
    }
    opts.forEach(function (o, i) {
      o.setAttribute('role', 'button');
      o.setAttribute('tabindex', '0');
      o.addEventListener('click', function () { pick(i); });
      o.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(i); }
      });
    });
  });

  var revealAll = $('#revealAll');
  if (revealAll) revealAll.addEventListener('click', function () {
    qs.forEach(function (q) {
      var ans = parseInt(q.getAttribute('data-a'), 10);
      $$('.opt', q).forEach(function (o, j) {
        o.classList.remove('wrong');
        if (j === ans) o.classList.add('right');
      });
      var box = $('.qa', q);
      if (box) box.classList.add('show');
    });
    $$('details.qa-box[data-mcq]').forEach(function (b) { b.classList.add('revealed'); });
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

/* term video cards: nothing loads until the poster is tapped, and playback opens full width in a lightbox */
(function () {
  var lb = null, cur = null, curV = null;
  function ensureLb() {
    if (lb) return lb;
    lb = document.createElement('div'); lb.className = 'tv-lb'; lb.hidden = true;
    var x = document.createElement('button');
    x.type = 'button'; x.className = 'tv-lb-x'; x.textContent = '\u2715';
    x.setAttribute('aria-label', '\u0627\u0642\u0641\u0644 \u0627\u0644\u0641\u064a\u062f\u064a\u0648');
    x.addEventListener('click', close);
    var hint = document.createElement('div'); hint.className = 'tv-lb-hint';
    hint.textContent = '\u0644\u0641 \u0627\u0644\u0645\u0648\u0628\u0627\u064a\u0644 \u0628\u0627\u0644\u0639\u0631\u0636 \u0639\u0634\u0627\u0646 \u0627\u0644\u0641\u064a\u062f\u064a\u0648 \u064a\u0628\u0642\u0649 \u0623\u0643\u0628\u0631';
    lb.appendChild(hint);
    lb.appendChild(x);
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && lb && !lb.hidden) close(); });
    document.body.appendChild(lb);
    return lb;
  }
  function open(box) {
    ensureLb();
    var v = box.querySelector('.tv-video');
    if (!v.getAttribute('src')) v.setAttribute('src', box.getAttribute('data-src'));
    v.hidden = false; v.muted = false; v.controls = true;
    try { v.currentTime = 0; } catch (e) {}
    lb.appendChild(v);
    lb.hidden = false;
    cur = box;
    var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
    curV = v;
    v.onended = function () {
      var ctl = box.querySelector('.tv-ctl');
      close();
      if (ctl) ctl.hidden = false;
    };
  }
  function close() {
    var box = cur, v = curV; if (!box || !v) return;
    v.pause(); v.onended = null;
    v.removeAttribute('src');
    try { v.load(); } catch (e) {}
    v.hidden = true;
    var ctl = box.querySelector('.tv-ctl');
    box.insertBefore(v, ctl);
    box.querySelector('.tv-card').hidden = false;
    lb.hidden = true;
    cur = null; curV = null;
  }
  function wire() {
    Array.prototype.forEach.call(document.querySelectorAll('.termvid[data-src]'), function (box) {
      var card = box.querySelector('.tv-card');
      var ctl = box.querySelector('.tv-ctl');
      if (!card) return;
      var replay = box.querySelector('.tv-replay');
      var shut = box.querySelector('.tv-close');
      card.addEventListener('click', function () { open(box); });
      if (replay) replay.addEventListener('click', function () { open(box); });
      if (shut) shut.addEventListener('click', function () { if (ctl) ctl.hidden = true; });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();
})();
