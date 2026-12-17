/* ==========================================================================
   Bilingual Switcher (EN / 中文), Copy-to-Clipboard, Lightbox & Article Filter
   ========================================================================== */
(function () {
  'use strict';

  var STORAGE_KEY = 'jojo_site_lang';
  var BRAND_TEXT = { en: 'Jojo', zh: '一只粥' };
  var BANNER_TEXT = { en: "Jojo's Blog", zh: '一只粥的blog' };
  var NAV_MAP = {
    '/': { en: 'Home', zh: '首页' },
    '/projects/': { en: 'Projects', zh: '项目' },
    '/articles/': { en: 'Writing', zh: '文章' },
    '/about/': { en: 'About', zh: '关于' }
  };
  var activeTyped = null;

  function normalizePath(href) {
    if (!href) return '/';
    try {
      var u = new URL(href, window.location.origin);
      var p = u.pathname;
      if (p !== '/' && !p.endsWith('/')) p += '/';
      return p;
    } catch (e) {
      return href;
    }
  }

  function getInitialLang() {
    try {
      var params = new URLSearchParams(window.location.search);
      var qp = params.get('lang');
      if (qp === 'en' || qp === 'zh') {
        localStorage.setItem(STORAGE_KEY, qp);
        return qp;
      }
      var saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'zh') return saved;
    } catch (e) {
      // ignore storage errors
    }
    return 'en';
  }

  var currentLang = getInitialLang();
  var activeFilter = { type: 'all', val: '__all__' };

  function showToast(msg) {
    var toast = document.getElementById('jojo-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'jojo-toast';
      toast.className = 'jojo-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.add('is-visible');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () {
      toast.classList.remove('is-visible');
    }, 2400);
  }

  function updateNavbar(lang) {
    var brandStrong = document.querySelector('#navbar .navbar-brand strong');
    if (brandStrong) {
      brandStrong.textContent = BRAND_TEXT[lang] || BRAND_TEXT.en;
    }

    var currentPath = normalizePath(window.location.pathname);
    var links = document.querySelectorAll('#navbarSupportedContent .navbar-nav .nav-link');
    links.forEach(function (link) {
      var href = link.getAttribute('href');
      if (!href || href.indexOf('javascript:') === 0) return;
      var norm = normalizePath(href);
      var labelDef = NAV_MAP[norm];
      if (labelDef) {
        var span = link.querySelector('span');
        if (span) span.textContent = labelDef[lang] || labelDef.en;
      }
      if (norm === currentPath || (norm === '/articles/' && (currentPath === '/archives/' || currentPath === '/tags/' || currentPath === '/categories/'))) {
        link.classList.add('is-current-route');
      } else {
        link.classList.remove('is-current-route');
      }
    });

    var toggleLabel = document.getElementById('lang-toggle-label');
    if (toggleLabel) {
      toggleLabel.textContent = lang === 'en' ? '中文' : 'EN';
    }
  }

  function updateArticlesStatus() {
    var statusEl = document.getElementById('jojo-articles-showing');
    if (!statusEl) return;
    var total = parseInt(statusEl.getAttribute('data-total') || '0', 10);
    var visible = document.querySelectorAll('#jojo-articles-app .jojo-article-row:not(.is-hidden)').length;
    if (activeFilter.type === 'all') {
      statusEl.textContent = currentLang === 'zh'
        ? '显示全部 ' + total + ' 篇文章'
        : 'Showing all ' + total + ' posts';
    } else {
      var prefix = activeFilter.type === 'tag' ? '#' : '';
      statusEl.textContent = currentLang === 'zh'
        ? '筛选 ' + prefix + activeFilter.val + '：共 ' + visible + ' / ' + total + ' 篇'
        : 'Filtered by ' + prefix + activeFilter.val + ': ' + visible + ' of ' + total + ' posts';
    }
  }

  function escapeHtmlInline(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderInlineLinks(str) {
    var raw = String(str == null ? '' : str);
    var regex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g;
    var out = '';
    var lastIdx = 0;
    var m;
    while ((m = regex.exec(raw)) !== null) {
      out += escapeHtmlInline(raw.slice(lastIdx, m.index));
      var label = escapeHtmlInline(m[1]);
      var url = escapeHtmlInline(m[2]);
      var extra = /^https?:\/\//.test(m[2]) ? ' target="_blank" rel="noopener noreferrer"' : '';
      out += '<a class="jojo-inline-link" href="' + url + '"' + extra + '>' + label + '</a>';
      lastIdx = regex.lastIndex;
    }
    out += escapeHtmlInline(raw.slice(lastIdx));
    return out;
  }

  function updateBannerSubtitle(lang) {
    var subtitle = document.getElementById('subtitle');
    if (!subtitle) return;
    var origText = subtitle.getAttribute('data-typed-text') || '';
    var isSiteBanner = origText === BANNER_TEXT.zh || origText === BANNER_TEXT.en || subtitle.getAttribute('data-jojo-banner') === '1';
    if (!isSiteBanner) return;

    var targetText = BANNER_TEXT[lang] || BANNER_TEXT.en;
    if (activeTyped && typeof activeTyped.destroy === 'function') {
      try { activeTyped.destroy(); } catch (e) {}
      activeTyped = null;
    }

    // Replace node once to cleanly detach Fluid's initial Typed instance so it cannot overwrite text
    var parent = subtitle.parentNode;
    if (parent) {
      parent.querySelectorAll('.typed-cursor').forEach(function (c) { c.remove(); });
      var fresh = document.createElement('span');
      fresh.id = 'subtitle';
      fresh.setAttribute('data-typed-text', targetText);
      fresh.setAttribute('data-jojo-banner', '1');
      parent.replaceChild(fresh, subtitle);
      subtitle = fresh;
    }

    if (typeof window.Typed === 'function') {
      var cfg = (window.CONFIG && window.CONFIG.typing) || {};
      activeTyped = new window.Typed('#subtitle', {
        strings: ['  ', targetText],
        cursorChar: cfg.cursorChar || '_',
        typeSpeed: cfg.typeSpeed || 70,
        loop: false
      });
    } else {
      subtitle.textContent = targetText;
    }
  }

  function applyLanguage(lang) {
    currentLang = lang === 'zh' ? 'zh' : 'en';
    document.documentElement.setAttribute('data-jojo-lang', currentLang);
    try {
      localStorage.setItem(STORAGE_KEY, currentLang);
    } catch (e) {
      // ignore
    }

    var nodes = document.querySelectorAll('.bi-text');
    nodes.forEach(function (el) {
      var text = el.getAttribute('data-' + currentLang);
      if (text != null && text !== '') {
        if (text.indexOf('](') !== -1) {
          el.innerHTML = renderInlineLinks(text);
        } else {
          el.textContent = text;
        }
      }
    });

    updateNavbar(currentLang);
    updateBannerSubtitle(currentLang);
    updateArticlesStatus();
  }

  function mountLangToggle() {
    var navList = document.querySelector('#navbarSupportedContent .navbar-nav');
    if (!navList || document.getElementById('lang-toggle-btn')) return;

    var li = document.createElement('li');
    li.className = 'nav-item';
    li.id = 'lang-toggle-btn';
    li.innerHTML = '<a class="nav-link" href="javascript:;" role="button" aria-label="Switch language"><span id="lang-toggle-label">中文</span></a>';

    li.addEventListener('click', function (e) {
      e.preventDefault();
      applyLanguage(currentLang === 'en' ? 'zh' : 'en');
    });

    var searchBtn = document.getElementById('search-btn');
    if (searchBtn && searchBtn.parentNode === navList) {
      navList.insertBefore(li, searchBtn);
    } else {
      navList.appendChild(li);
    }
  }

  function bindCopyAndToast() {
    document.addEventListener('click', function (e) {
      var copyBtn = e.target.closest('.jojo-copy-btn');
      if (copyBtn) {
        var val = copyBtn.getAttribute('data-copy') || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(val).then(function () {
            showToast((currentLang === 'zh' ? '已复制：' : 'Copied: ') + val);
          }).catch(function () {
            showToast(val);
          });
        } else {
          var ta = document.createElement('textarea');
          ta.value = val;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); } catch (err) {}
          document.body.removeChild(ta);
          showToast((currentLang === 'zh' ? '已复制：' : 'Copied: ') + val);
        }
        return;
      }

      var toastBtn = e.target.closest('.jojo-toast-btn');
      if (toastBtn) {
        var msg = toastBtn.getAttribute('data-msg-' + currentLang) || toastBtn.getAttribute('data-msg-en') || '';
        if (msg) showToast(msg);
      }
    });
  }

  function bindLightbox() {
    var modal = null;
    function ensureModal() {
      if (modal) return modal;
      modal = document.createElement('div');
      modal.className = 'jojo-lightbox';
      modal.innerHTML = '<button type="button" class="jojo-lightbox-close" aria-label="Close">×</button><img src="" alt="" /><div class="jojo-lightbox-cap"></div>';
      document.body.appendChild(modal);

      modal.addEventListener('click', function (e) {
        if (e.target === modal || e.target.classList.contains('jojo-lightbox-close')) {
          modal.classList.remove('is-open');
        }
      });

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && modal.classList.contains('is-open')) {
          modal.classList.remove('is-open');
        }
      });
      return modal;
    }

    document.addEventListener('click', function (e) {
      var trigger = e.target.closest('.jojo-lightbox-trigger');
      if (!trigger) return;
      var src = trigger.getAttribute('data-src');
      if (!src) return;
      var m = ensureModal();
      m.querySelector('img').src = src;
      var cap = trigger.getAttribute('data-caption-' + currentLang) || trigger.getAttribute('data-caption-en') || '';
      m.querySelector('.jojo-lightbox-cap').textContent = cap;
      m.classList.add('is-open');
    });
  }

  function bindArticlesFilter() {
    var app = document.getElementById('jojo-articles-app');
    if (!app) return;

    function runFilter(type, val) {
      activeFilter = { type: type, val: val };

      // Sync active state on top pills
      app.querySelectorAll('.jojo-filter-pill').forEach(function (btn) {
        var match = btn.getAttribute('data-filter-type') === type && btn.getAttribute('data-filter-val') === val;
        btn.classList.toggle('is-active', match);
      });

      // Filter rows and hide empty year sections
      app.querySelectorAll('.jojo-year-group').forEach(function (group) {
        var visibleInYear = 0;
        group.querySelectorAll('.jojo-article-row').forEach(function (row) {
          var show = false;
          if (type === 'all') {
            show = true;
          } else if (type === 'tag') {
            var tags = (row.getAttribute('data-tags') || '').split('||').filter(Boolean);
            show = tags.indexOf(val) !== -1;
          } else if (type === 'cat') {
            var cats = (row.getAttribute('data-cats') || '').split('||').filter(Boolean);
            show = cats.indexOf(val) !== -1;
          }
          row.classList.toggle('is-hidden', !show);
          if (show) visibleInYear++;
        });
        group.classList.toggle('is-hidden', visibleInYear === 0);
        var countEl = group.querySelector('.jojo-year-count');
        if (countEl) countEl.textContent = String(visibleInYear);
      });

      updateArticlesStatus();
    }

    app.addEventListener('click', function (e) {
      var btn = e.target.closest('.jojo-filter-pill, .jojo-inline-tag');
      if (!btn) return;
      var type = btn.getAttribute('data-filter-type');
      var val = btn.getAttribute('data-filter-val');
      if (!type || !val) return;
      if (type !== 'all' && activeFilter.type === type && activeFilter.val === val) {
        runFilter('all', '__all__');
      } else {
        runFilter(type, val);
      }
    });

    runFilter('all', '__all__');
  }

  function bindVideoModal() {
    var modal = null;
    function ensureVideoModal() {
      if (modal) return modal;
      modal = document.createElement('div');
      modal.className = 'jojo-lightbox jojo-video-modal';
      modal.innerHTML =
        '<button type="button" class="jojo-lightbox-close" aria-label="Close">×</button>' +
        '<div class="jojo-video-frame"><video controls playsinline preload="metadata"></video></div>' +
        '<div class="jojo-lightbox-cap"></div>';
      document.body.appendChild(modal);

      function closeVideo() {
        var v = modal.querySelector('video');
        if (v) {
          v.pause();
          v.removeAttribute('src');
          v.load();
        }
        modal.classList.remove('is-open');
      }

      modal.addEventListener('click', function (e) {
        if (e.target === modal || e.target.classList.contains('jojo-lightbox-close')) {
          closeVideo();
        }
      });

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && modal.classList.contains('is-open')) {
          closeVideo();
        }
      });
      return modal;
    }

    document.addEventListener('click', function (e) {
      var trigger = e.target.closest('.jojo-video-trigger');
      if (!trigger) return;
      var src = trigger.getAttribute('data-video');
      if (!src) return;
      var m = ensureVideoModal();
      var v = m.querySelector('video');
      v.src = src;
      var cap = trigger.getAttribute('data-caption-' + currentLang) || trigger.getAttribute('data-caption-en') || '';
      m.querySelector('.jojo-lightbox-cap').textContent = cap;
      m.classList.add('is-open');
      v.play().catch(function () {});
    });
  }

  function bindAwardRack() {
    var racks = document.querySelectorAll('.jojo-award-rack');
    racks.forEach(function (rack) {
      var cards = rack.querySelectorAll('.jojo-award');
      if (!cards.length) return;
      function activate(target) {
        cards.forEach(function (c) {
          c.classList.toggle('is-expanded', c === target);
        });
      }
      cards.forEach(function (card) {
        card.addEventListener('mouseenter', function () {
          activate(card);
        });
        card.addEventListener('focusin', function () {
          activate(card);
        });
      });
    });
  }

  function init() {
    mountLangToggle();
    bindCopyAndToast();
    bindLightbox();
    bindVideoModal();
    bindAwardRack();
    bindArticlesFilter();
    applyLanguage(currentLang);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
