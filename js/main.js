/* ============================================================
   Dimitris Gkrezios — Portfolio, IDE edition
   Tabs · command palette · themes · terminal · zen · easter eggs
   ============================================================ */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isMac = /Mac|iPhone|iPad/.test(navigator.platform || '');
  var MOD_LABEL = isMac ? '⌘' : 'Ctrl+';

  /* ---------- tiny persistent store ---------- */
  var store = {
    get: function (k, fallback) {
      try {
        var v = localStorage.getItem('pf.' + k);
        return v == null ? fallback : JSON.parse(v);
      } catch (e) { return fallback; }
    },
    set: function (k, v) {
      try { localStorage.setItem('pf.' + k, JSON.stringify(v)); } catch (e) {}
    }
  };

  /* ---------- file registry (from the DOM) ---------- */
  var FILES = {};            // name -> { el, lang, kind, icon }
  var FILE_ORDER = [];
  var ICON_BY_KIND = { /* filled per file from its tree glyph */ };

  $$('.file').forEach(function (sec) {
    var name = sec.dataset.file;
    FILES[name] = { el: sec, lang: sec.dataset.lang || '', kind: sec.dataset.kind || 'code' };
    FILE_ORDER.push(name);
  });

  // borrow each file's icon classes from the explorer tree (fallback by extension)
  function iconFor(name) {
    if (/\.md$/.test(name)) return ['fic-md', 'M↓'];
    if (/\.tsx?$/.test(name)) return ['fic-ts', 'TS'];
    if (/\.json$/.test(name)) return ['fic-json', '{}'];
    if (/\.sh$/.test(name)) return ['fic-sh', '$_'];
    if (/\.env$/.test(name) || name === '.env') return ['fic-env', '⚙'];
    return ['fic-md', '··'];
  }

  /* ---------- elements ---------- */
  var els = {
    body: document.body,
    winTitle: $('#winTitle'),
    tabs: $('#tabs'),
    crumbs: $('#crumbs'),
    editorBody: $('#editorBody'),
    emptyState: $('#emptyState'),
    sidebar: $('#sidebar'),
    scrim: $('#scrim'),
    btnView: $('#btnView'),
    btnRun: $('#btnRun'),
    panel: $('#panel'),
    panelBody: $('#panelBody'),
    sbLang: $('#sbLang'),
    sbLine: $('#sbLine'),
    sbTheme: $('#sbTheme'),
    paletteBackdrop: $('#paletteBackdrop'),
    paletteInput: $('#paletteInput'),
    paletteList: $('#paletteList'),
    zenExit: $('#zenExit'),
    toasts: $('#toasts'),
    actExplorer: $('#actExplorer')
  };

  /* ---------- state ---------- */
  var state = {
    open: [],                                  // open tab order
    active: null,                              // active file name
    views: store.get('views', {}),             // file -> 'preview' | 'source'
    zen: false
  };

  /* ============================================================
     Toasts
     ============================================================ */
  function toast(html, timeout) {
    var t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = '<span class="toast-msg">' + html + '</span>' +
                  '<button class="toast-x" aria-label="Dismiss">✕</button>';
    t.querySelector('.toast-x').addEventListener('click', function () { t.remove(); });
    els.toasts.appendChild(t);
    if (timeout !== 0) {
      setTimeout(function () {
        if (t.parentNode) t.remove();
      }, timeout || 5200);
    }
    while (els.toasts.children.length > 4) els.toasts.firstChild.remove();
  }

  /* ============================================================
     Themes
     ============================================================ */
  var THEMES = [
    { id: 'dark',      label: 'Dark+ (Portfolio)' },
    { id: 'light',     label: 'Light+' },
    { id: 'monokai',   label: 'Monokai' },
    { id: 'synthwave', label: "SynthWave '84" }
  ];

  function themeLabel(id) {
    for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return THEMES[i].label;
    return id;
  }

  function applyTheme(id, persist) {
    els.body.dataset.theme = id;
    els.sbTheme.textContent = themeLabel(id);
    if (persist !== false) store.set('theme', id);
  }

  /* ============================================================
     Tabs / files
     ============================================================ */
  function renderTabs() {
    els.tabs.innerHTML = '';
    state.open.forEach(function (name) {
      var icon = iconFor(name);
      var tab = document.createElement('button');
      tab.className = 'tab' + (name === state.active ? ' is-active' : '');
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(name === state.active));
      tab.dataset.tabFile = name;
      tab.innerHTML =
        '<span class="fic ' + icon[0] + '">' + icon[1] + '</span>' +
        '<span class="tab-name">' + name + '</span>' +
        '<span class="tab-close" role="button" tabindex="0" aria-label="Close ' + name + '">×</span>';

      tab.addEventListener('click', function (e) {
        if (e.target.classList.contains('tab-close')) { closeFile(name); }
        else { activateFile(name); }
      });
      tab.addEventListener('auxclick', function (e) {
        if (e.button === 1) closeFile(name);
      });
      tab.querySelector('.tab-close').addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); closeFile(name); }
      });
      els.tabs.appendChild(tab);
    });
  }

  function viewModeOf(name) {
    return state.views[name] || 'preview';
  }

  function applyViewMode(name) {
    var f = FILES[name];
    if (!f) return;
    f.el.classList.toggle('view-source', f.kind === 'md' && viewModeOf(name) === 'source');
  }

  function updateChrome() {
    var name = state.active;
    var f = name ? FILES[name] : null;

    Object.keys(FILES).forEach(function (n) {
      FILES[n].el.classList.toggle('is-shown', n === name);
    });
    els.emptyState.hidden = !!name;

    $$('.ti').forEach(function (ti) {
      ti.classList.toggle('is-active', ti.dataset.open === name);
    });

    if (name) {
      els.crumbs.innerHTML = 'portfolio <span class="crumb-sep">›</span> ' + name;
      els.winTitle.textContent = name + ' — dimitris_gkrezios — portfolio';
      document.title = name + ' — Dimitris Gkrezios';
      els.sbLang.textContent = f.lang;
      els.sbLine.textContent = 'Ln 1, Col 1';
      if (history.replaceState) history.replaceState(null, '', '#' + name);
    } else {
      els.crumbs.innerHTML = 'portfolio';
      els.winTitle.textContent = 'dimitris_gkrezios — portfolio';
      document.title = 'Dimitris Gkrezios — Software Engineer';
      els.sbLang.textContent = '—';
      if (history.replaceState) history.replaceState(null, '', location.pathname);
    }

    // editor action buttons
    var isMd = !!f && f.kind === 'md';
    var isSh = !!f && f.kind === 'sh';
    els.btnView.hidden = !isMd;
    els.btnRun.hidden = !isSh;
    if (isMd) {
      var src = viewModeOf(name) === 'source';
      els.btnView.textContent = src ? 'view preview' : 'view source';
      els.btnView.setAttribute('aria-pressed', String(src));
    }

    renderTabs();
    saveSession();
  }

  function activateFile(name) {
    if (!FILES[name]) return;
    state.active = name;
    applyViewMode(name);
    updateChrome();
    els.editorBody.scrollTop = 0;
    // scroll active tab into view
    var activeTab = els.tabs.querySelector('.tab.is-active');
    if (activeTab && activeTab.scrollIntoView) {
      activeTab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  var envOpened = false;
  function openFile(name) {
    if (!FILES[name]) return;
    if (state.open.indexOf(name) === -1) state.open.push(name);
    activateFile(name);
    closeDrawer();
    if (name === '.env' && !envOpened) {
      envOpened = true;
      setTimeout(function () {
        toast('⚠ <strong>.env files should never be public.</strong> Relax — this one is a decoy. But I like how you think.');
      }, 350);
    }
  }

  function closeFile(name) {
    var idx = state.open.indexOf(name);
    if (idx === -1) return;
    state.open.splice(idx, 1);
    if (state.active === name) {
      state.active = state.open[Math.min(idx, state.open.length - 1)] || null;
    }
    if (state.active) activateFile(state.active);
    else updateChrome();
  }

  function cycleTab(dir) {
    if (state.open.length < 2) return;
    var idx = state.open.indexOf(state.active);
    var next = (idx + dir + state.open.length) % state.open.length;
    activateFile(state.open[next]);
  }

  function toggleView() {
    var name = state.active;
    if (!name || FILES[name].kind !== 'md') {
      toast('Source/preview toggle works on markdown files — try <em>README.md</em>.');
      return;
    }
    state.views[name] = viewModeOf(name) === 'source' ? 'preview' : 'source';
    store.set('views', state.views);
    applyViewMode(name);
    updateChrome();
  }

  /* ---------- session ---------- */
  var booted = false;
  function saveSession() {
    if (!booted) return;
    store.set('session', { open: state.open, active: state.active });
  }

  function restoreSession() {
    var defaults = { open: ['README.md', 'projects.md', 'skills.json'], active: 'README.md' };
    var s = store.get('session', defaults) || defaults;
    var open = (s.open || []).filter(function (n) { return !!FILES[n]; });
    if (!open.length) open = defaults.open.slice();
    state.open = open;
    state.active = FILES[s.active] && open.indexOf(s.active) !== -1 ? s.active : open[0];

    // deep link via hash wins
    var hash = decodeURIComponent((location.hash || '').slice(1));
    if (FILES[hash]) {
      if (state.open.indexOf(hash) === -1) state.open.push(hash);
      state.active = hash;
    }
    state.open.forEach(applyViewMode);
    activateFile(state.active);
  }

  /* ============================================================
     Sidebar / drawer / activity bar
     ============================================================ */
  function toggleSidebar() {
    if (window.innerWidth <= 900) { toggleDrawer(); return; }
    els.body.classList.toggle('side-collapsed');
    els.actExplorer.classList.toggle('is-active', !els.body.classList.contains('side-collapsed'));
    store.set('sideCollapsed', els.body.classList.contains('side-collapsed'));
  }

  function toggleDrawer() {
    var open = els.body.classList.toggle('drawer-open');
    els.scrim.hidden = !open;
  }
  function closeDrawer() {
    els.body.classList.remove('drawer-open');
    els.scrim.hidden = true;
  }

  /* ============================================================
     Command palette
     ============================================================ */
  var palette = {
    openFlag: false,
    items: [],
    filtered: [],
    sel: 0,
    themeAtOpen: null,
    executed: false,
    prevFocus: null
  };

  function buildPaletteItems() {
    var items = [];
    FILE_ORDER.forEach(function (name) {
      items.push({
        section: 'files',
        label: name,
        hint: FILES[name].lang,
        icon: iconFor(name)[1],
        keywords: 'go open file ' + name,
        run: function () { openFile(name); }
      });
    });

    THEMES.forEach(function (t) {
      items.push({
        section: 'commands',
        kind: 'theme',
        themeId: t.id,
        label: 'Color Theme: ' + t.label,
        hint: els.body.dataset.theme === t.id ? '✓ current' : '',
        icon: '🎨',
        keywords: 'theme color preferences ' + t.id,
        run: function () { applyTheme(t.id); toast('Color theme: <strong>' + t.label + '</strong>'); }
      });
    });

    items.push(
      {
        section: 'commands', label: 'View: Toggle Source / Preview', hint: MOD_LABEL + '⇧V', icon: '⌥',
        keywords: 'view source preview markdown raw toggle',
        run: toggleView
      },
      {
        section: 'commands', label: 'View: Toggle Zen Mode (just the content)', hint: 'esc to exit', icon: '◻',
        keywords: 'view zen normal website plain reader mode',
        run: toggleZen
      },
      {
        section: 'commands', label: 'View: Open Classic Site (regular website)', hint: 'no editor, same content', icon: '🌐',
        keywords: 'view classic simple normal regular plain website recruiter version switch traditional',
        run: function () { location.href = 'classic/index.html'; }
      },
      {
        section: 'commands', label: 'View: Toggle Sidebar', hint: MOD_LABEL + 'B', icon: '◧',
        keywords: 'view sidebar explorer toggle hide',
        run: toggleSidebar
      },
      {
        section: 'commands', label: 'Run: contact.sh', hint: 'opens your mail app', icon: '▶',
        keywords: 'run execute contact email terminal hire',
        run: runContact
      },
      {
        section: 'commands', label: 'Go: Download Résumé (resume.pdf)', hint: 'PDF', icon: '⤓',
        keywords: 'go resume cv download pdf',
        run: function () {
          var a = document.createElement('a');
          a.href = 'assets/resume.pdf';
          a.download = '';
          document.body.appendChild(a); a.click(); a.remove();
          toast('Fetching <strong>resume.pdf</strong>… (if nothing happens, the PDF isn\'t uploaded yet)');
        }
      },
      {
        section: 'commands', label: 'Go: Open GitHub ↗', hint: 'DGc0des', icon: '↗',
        keywords: 'go github code repos',
        run: function () { window.open('https://github.com/DGc0des', '_blank', 'noopener'); }
      },
      {
        section: 'commands', label: 'Go: Open LinkedIn ↗', hint: '', icon: '↗',
        keywords: 'go linkedin profile network',
        run: function () { window.open('https://www.linkedin.com/in/dimitris-gkrezios-16077030a/', '_blank', 'noopener'); }
      },
      {
        section: 'commands', label: 'Go: Email Me', hint: 'dgkrezios@gmail.com', icon: '✉',
        keywords: 'go email contact mail say hello hire',
        run: function () { location.href = 'mailto:dgkrezios@gmail.com?subject=Hello%20Dimitris'; }
      },
      {
        section: 'commands', label: 'Go: Copy Email Address', hint: '', icon: '⧉',
        keywords: 'go copy email clipboard address',
        run: function () {
          var email = 'dgkrezios@gmail.com';
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(email).then(function () {
              toast('Copied <strong>' + email + '</strong> to clipboard ✓');
            }, function () { toast('Couldn\'t copy — the address is <strong>' + email + '</strong>'); });
          } else {
            toast('The address is <strong>' + email + '</strong>');
          }
        }
      },
      {
        section: 'commands', label: 'Help: Keyboard Shortcuts (keybindings.json)', hint: '', icon: '⌨',
        keywords: 'help keyboard shortcuts keys bindings how',
        run: function () { openFile('keybindings.json'); }
      },
      {
        section: 'commands', label: 'Help: About This Site', hint: '', icon: 'ℹ',
        keywords: 'help about site credits how built',
        run: function () {
          toast('Hand-written HTML, CSS and JS. No frameworks, no build step, no dependencies. ' +
                'The editor is the portfolio. <em>(View source — it\'s all there.)</em>', 9000);
        }
      }
    );
    return items;
  }

  function fuzzyMatch(query, text) {
    // returns array of matched indices or null
    var q = query.toLowerCase().replace(/\s+/g, '');
    if (!q) return [];
    var t = text.toLowerCase();
    var idx = [], ti = 0;
    for (var qi = 0; qi < q.length; qi++) {
      var found = t.indexOf(q[qi], ti);
      if (found === -1) return null;
      idx.push(found);
      ti = found + 1;
    }
    return idx;
  }

  function scoreMatch(query, item) {
    var label = item.label.toLowerCase();
    var q = query.toLowerCase().trim();
    if (!q) return 1;
    if (label.indexOf(q) === 0) return 100;
    if (label.indexOf(q) !== -1) return 60;
    var inKeywords = (item.keywords || '').toLowerCase().indexOf(q) !== -1;
    var fuzzy = fuzzyMatch(q, item.label);
    if (fuzzy) return 30;
    if (inKeywords) return 20;
    return 0;
  }

  function highlightLabel(label, query) {
    var idx = fuzzyMatch(query, label);
    if (!idx || !idx.length) return escapeHtml(label);
    var out = '', set = {};
    idx.forEach(function (i) { set[i] = true; });
    for (var i = 0; i < label.length; i++) {
      out += set[i] ? '<b>' + escapeHtml(label[i]) + '</b>' : escapeHtml(label[i]);
    }
    return out;
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function openPalette(prefill) {
    palette.prevFocus = document.activeElement;
    palette.items = buildPaletteItems();
    palette.themeAtOpen = els.body.dataset.theme;
    palette.executed = false;
    palette.openFlag = true;
    els.paletteBackdrop.hidden = false;
    els.paletteInput.value = prefill || '';
    filterPalette();
    els.paletteInput.focus();
    els.paletteInput.select();
  }

  function closePalette(executed) {
    if (!palette.openFlag) return;
    palette.openFlag = false;
    els.paletteBackdrop.hidden = true;
    // revert any theme being previewed but not committed
    if (!executed && els.body.dataset.theme !== palette.themeAtOpen) {
      applyTheme(palette.themeAtOpen, false);
    }
    if (palette.prevFocus && palette.prevFocus.focus) palette.prevFocus.focus();
  }

  function filterPalette() {
    var q = els.paletteInput.value;
    var scored = [];
    palette.items.forEach(function (item) {
      var s = scoreMatch(q, item);
      if (s > 0) scored.push({ item: item, score: s });
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    palette.filtered = scored.map(function (x) { return x.item; });
    palette.sel = 0;
    renderPalette(q);
  }

  function renderPalette(q) {
    els.paletteList.innerHTML = '';
    if (!palette.filtered.length) {
      var empty = document.createElement('li');
      empty.className = 'pi-empty';
      empty.textContent = 'No matching files or commands. (Try "theme", "zen" or "resume".)';
      els.paletteList.appendChild(empty);
      return;
    }
    var lastSection = null;
    palette.filtered.forEach(function (item, i) {
      if (!q && item.section !== lastSection) {
        lastSection = item.section;
        var sec = document.createElement('li');
        sec.className = 'pi-sec';
        sec.setAttribute('role', 'presentation');
        sec.textContent = item.section;
        els.paletteList.appendChild(sec);
      }
      var li = document.createElement('li');
      li.className = 'pi' + (i === palette.sel ? ' is-sel' : '');
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(i === palette.sel));
      li.innerHTML =
        '<span class="pi-icon">' + item.icon + '</span>' +
        '<span class="pi-label">' + highlightLabel(item.label, q) + '</span>' +
        (item.hint ? '<span class="pi-hint">' + escapeHtml(item.hint) + '</span>' : '');
      li.addEventListener('mousemove', function () { setPaletteSel(i, q); });
      li.addEventListener('click', function () { executePaletteItem(item); });
      els.paletteList.appendChild(li);
    });
    previewSelection();
  }

  function setPaletteSel(i, q) {
    if (palette.sel === i) return;
    palette.sel = i;
    var nodes = els.paletteList.querySelectorAll('.pi');
    var visIdx = 0;
    nodes.forEach(function (node) {
      node.classList.toggle('is-sel', visIdx === i);
      node.setAttribute('aria-selected', String(visIdx === i));
      visIdx++;
    });
    previewSelection();
  }

  function previewSelection() {
    // live-preview color themes while arrowing through them, like VS Code
    var item = palette.filtered[palette.sel];
    if (item && item.kind === 'theme') {
      applyTheme(item.themeId, false);
    } else if (els.body.dataset.theme !== palette.themeAtOpen && palette.openFlag) {
      applyTheme(palette.themeAtOpen, false);
    }
  }

  function executePaletteItem(item) {
    palette.executed = true;
    // if a theme was being previewed but a different command was chosen, revert first
    if (item.kind !== 'theme' && els.body.dataset.theme !== palette.themeAtOpen) {
      applyTheme(palette.themeAtOpen, false);
    }
    closePalette(true);
    item.run();
  }

  function paletteKeydown(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      var n = palette.filtered.length;
      if (!n) return;
      var next = (palette.sel + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
      setPaletteSel(next, els.paletteInput.value);
      var selNode = els.paletteList.querySelectorAll('.pi')[next];
      if (selNode && selNode.scrollIntoView) selNode.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      var item = palette.filtered[palette.sel];
      if (item) executePaletteItem(item);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closePalette(false);
    }
  }

  /* ============================================================
     Terminal panel — "running" contact.sh
     ============================================================ */
  var panelTimer = null;

  function openPanel() { els.panel.hidden = false; }
  function closePanel() {
    els.panel.hidden = true;
    els.panelBody.innerHTML = '';
    if (panelTimer) { clearTimeout(panelTimer); panelTimer = null; }
  }

  function runContact() {
    openFile('contact.sh');
    openPanel();
    els.panelBody.innerHTML = '';

    var lines = [
      { text: '$ ./contact.sh', cls: 'pl-cmd' },
      { text: 'Currently looking for internships and junior roles.' },
      { text: 'Got a project in mind, or just want to say hi?' },
      { text: 'My inbox is always open.' },
      { text: '' },
      { text: '→ opening mail client…', cls: 'pl-dim' }
    ];

    var cursor = document.createElement('span');
    cursor.className = 'cursor';
    els.panelBody.appendChild(cursor);

    function addLine(i) {
      if (i >= lines.length) {
        panelTimer = setTimeout(function () {
          location.href = 'mailto:dgkrezios@gmail.com?subject=Hello%20Dimitris';
        }, 700);
        return;
      }
      var div = document.createElement('div');
      if (lines[i].cls) div.className = lines[i].cls;
      div.textContent = lines[i].text || ' ';
      els.panelBody.insertBefore(div, cursor);
      els.panelBody.scrollTop = els.panelBody.scrollHeight;
      panelTimer = setTimeout(function () { addLine(i + 1); }, reduceMotion ? 0 : 200);
    }
    addLine(0);
  }

  /* ============================================================
     Zen mode
     ============================================================ */
  var zenHintShown = false;
  function toggleZen() {
    state.zen = !state.zen;
    els.body.classList.toggle('zen', state.zen);
    els.zenExit.hidden = !state.zen;
    closeDrawer();
    if (state.zen) {
      els.editorBody.scrollTop = 0;
      if (!zenHintShown) {
        zenHintShown = true;
        toast('Zen mode: the whole portfolio as one plain page. Press <kbd>Esc</kbd> to get the editor back.');
      }
    }
  }

  /* ============================================================
     Wiring
     ============================================================ */

  // anything with data-open opens a file (tree items, CTA buttons, …)
  document.addEventListener('click', function (e) {
    var opener = e.target.closest ? e.target.closest('[data-open]') : null;
    if (opener) { openFile(opener.dataset.open); return; }

    var folder = e.target.closest ? e.target.closest('[data-folder]') : null;
    if (folder) {
      folder.setAttribute('aria-expanded', folder.getAttribute('aria-expanded') === 'true' ? 'false' : 'true');
    }
  });

  // explorer root collapse
  $('#treeTitle').addEventListener('click', function () {
    this.setAttribute('aria-expanded', this.getAttribute('aria-expanded') === 'true' ? 'false' : 'true');
  });

  // click a code line → active line + Ln in status bar
  els.editorBody.addEventListener('click', function (e) {
    var ln = e.target.closest ? e.target.closest('.ln') : null;
    if (!ln) return;
    var code = ln.closest('.code');
    if (!code) return;
    var lines = Array.prototype.slice.call(code.querySelectorAll('.ln'));
    lines.forEach(function (l) { l.classList.remove('is-active'); });
    ln.classList.add('is-active');
    els.sbLine.textContent = 'Ln ' + (lines.indexOf(ln) + 1) + ', Col 1';
  });

  // title bar & activity bar
  $('#paletteHint').addEventListener('click', function () { openPalette(); });
  $('#mobileSearchBtn').addEventListener('click', function () { openPalette(); });
  $('#drawerBtn').addEventListener('click', toggleDrawer);
  els.scrim.addEventListener('click', closeDrawer);

  $$('.menu-item').forEach(function (m) {
    m.addEventListener('click', function () { openPalette(m.dataset.pfilter || ''); });
  });

  els.actExplorer.addEventListener('click', toggleSidebar);
  $('#actSearch').addEventListener('click', function () { openPalette(); });
  $('#actGear').addEventListener('click', function () { openPalette('theme'); });
  $('#actGit').addEventListener('click', function () {
    toast('<strong>git:</strong> nothing to commit, working tree clean. (A first, honestly.)');
  });
  $('#actExt').addEventListener('click', function () {
    toast('<strong>Extensions:</strong> none. This site ships zero dependencies — view source, it\'s all handwritten.');
  });

  $('#lightClose').addEventListener('click', function () {
    toast('Nice try. This portfolio doesn\'t close that easily. 😌');
  });

  // editor actions
  els.btnView.addEventListener('click', toggleView);
  els.btnRun.addEventListener('click', runContact);
  $('#btnMore').addEventListener('click', function () { openPalette(); });
  var runHintBtn = $('#runHintBtn');
  if (runHintBtn) runHintBtn.addEventListener('click', runContact);

  // panel
  $('#panelClose').addEventListener('click', closePanel);

  // status bar
  $('#sbHire').addEventListener('click', function () { openFile('contact.sh'); });
  $('#sbBranch').addEventListener('click', function () {
    toast('<strong>⎇ main</strong> — every commit on this branch was reviewed by me, approved by me, and merged by me. Flawless process.');
  });
  $('#sbProblems').addEventListener('click', function () {
    toast('<strong>Problems (0):</strong> none detected. Suspiciously clean. The real bugs are in production, where they belong.');
  });
  els.sbLine.addEventListener('click', function () { openFile('keybindings.json'); });
  els.sbTheme.addEventListener('click', function () { openPalette('theme'); });

  // zen
  els.zenExit.addEventListener('click', toggleZen);

  // palette
  els.paletteInput.addEventListener('input', filterPalette);
  els.paletteInput.addEventListener('keydown', paletteKeydown);
  els.paletteBackdrop.addEventListener('mousedown', function (e) {
    if (e.target === els.paletteBackdrop) closePalette(false);
  });

  // global shortcuts
  window.addEventListener('keydown', function (e) {
    var mod = e.metaKey || e.ctrlKey;

    if (mod && !e.shiftKey && (e.key === 'k' || e.key === 'p')) {
      e.preventDefault();
      palette.openFlag ? closePalette(false) : openPalette();
      return;
    }
    if (mod && e.shiftKey && (e.key === 'p' || e.key === 'P')) {
      e.preventDefault();
      openPalette();
      return;
    }
    if (mod && !e.shiftKey && e.key === 'b') {
      e.preventDefault();
      toggleSidebar();
      return;
    }
    if (mod && e.shiftKey && (e.key === 'v' || e.key === 'V')) {
      e.preventDefault();
      toggleView();
      return;
    }
    if (e.key === 'Escape') {
      if (palette.openFlag) { closePalette(false); return; }
      if (!els.panel.hidden) { closePanel(); return; }
      if (state.zen) { toggleZen(); return; }
      if (els.body.classList.contains('drawer-open')) { closeDrawer(); return; }
      return;
    }

    // [ and ] cycle tabs (when not typing anywhere)
    if (!palette.openFlag && !e.metaKey && !e.ctrlKey && !e.altKey) {
      var tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target.isContentEditable) return;
      if (e.key === ']') { e.preventDefault(); cycleTab(1); }
      if (e.key === '[') { e.preventDefault(); cycleTab(-1); }
    }
  });

  // deep links: react to manual hash edits
  window.addEventListener('hashchange', function () {
    var name = decodeURIComponent((location.hash || '').slice(1));
    if (FILES[name] && name !== state.active) openFile(name);
  });

  /* ============================================================
     Boot
     ============================================================ */
  // platform-correct shortcut labels
  $$('.kbd-mod').forEach(function (el) { el.textContent = MOD_LABEL; });

  applyTheme(store.get('theme', 'dark'), false);
  if (store.get('sideCollapsed', false) && window.innerWidth > 900) {
    els.body.classList.add('side-collapsed');
    els.actExplorer.classList.remove('is-active');
  }

  restoreSession();
  booted = true;
  saveSession();

  // first-visit tip
  if (!store.get('tipShown', false)) {
    setTimeout(function () {
      toast('💡 This site works like a code editor. Press <kbd>' + MOD_LABEL + 'K</kbd> for the command palette — themes, files, shortcuts, everything.', 11000);
      store.set('tipShown', true);
    }, 1800);
  }

  // one-time pointer to the non-editor version, for visitors who'd rather not IDE
  if (!store.get('classicTipShown', false)) {
    setTimeout(function () {
      toast('👋 Not into code editors? There\'s a <a href="classic/index.html">classic version</a> of this site — same content, regular webpage.', 14000);
      store.set('classicTipShown', true);
    }, 3600);
  }

  // for the people who open devtools (hello!)
  try {
    console.log(
      '%c</> Dimitris Gkrezios %c\n\nYou opened the console — we\'d probably get along.\n' +
      'This site is handwritten HTML/CSS/JS. No frameworks, no build step.\n\n' +
      '→ github.com/DGc0des\n→ dgkrezios@gmail.com\n\n' +
      'P.S. Did you check the .env file in the explorer?',
      'font-size:18px;font-weight:bold;color:#4ec9b0;',
      'font-size:12px;color:#9cdcfe;'
    );
  } catch (e) {}
})();
