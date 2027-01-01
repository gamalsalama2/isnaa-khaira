/* ============================================================
   اصنع خيراً — تسجيل التبرعات والمصروفات (واجهة Cloudflare)
   ============================================================ */
(() => {
  'use strict';

  // ---------- Constants ----------
  const DEFAULT_RULES = [
    { key: 'feeding', label: 'إطعام', percent: 40 },
    { key: 'kitchen', label: 'المطبخ الخيري', percent: 30 },
    { key: 'orphan', label: 'كفالة يتيم', percent: 30 },
  ];

  const CATEGORY_META = {
    split: { label: 'تقسيمة التبرعات', chip: 'التقسيمة', cls: 'c-split' },
    food: { label: 'إطعام ومطبخ', chip: 'إطعام ومطبخ', cls: 'c-food' },
    charity: { label: 'زكاة وصدقات وكفالات', chip: 'زكاة وصدقات', cls: 'c-charity' },
    medical: { label: 'علاج ومستشفيات', chip: 'علاج', cls: 'c-medical' },
    projects: { label: 'مشاريع الخير', chip: 'مشاريع', cls: 'c-projects' },
    relief: { label: 'إغاثة', chip: 'إغاثة', cls: 'c-relief' },
    other: { label: 'أخرى', chip: 'أخرى', cls: 'c-transfer' },
    expense: { label: 'نفقات', cls: 'c-expense' },
  };

  const ITEMS = {
    kitchen: { key: 'kitchen', kind: 'item', label: 'المطبخ الخيري', icon: '🍲', cat: 'food' },
    feeding: { key: 'feeding', kind: 'item', label: 'إطعام', icon: '🍛', cat: 'food' },
    bags: { key: 'bags', kind: 'item', label: 'شنط الخير', icon: '🛍️', cat: 'food' },
    meat: { key: 'meat', kind: 'item', label: 'لحوم الخير', icon: '🥩', cat: 'food' },

    zakat: { key: 'zakat', kind: 'item', label: 'زكاة', icon: '💰', cat: 'charity' },
    sadaqah: { key: 'sadaqah', kind: 'item', label: 'صدقات', icon: '🤲', cat: 'charity' },
    orphan: { key: 'orphan', kind: 'item', label: 'كفالة يتيم', icon: '🧒', cat: 'charity' },
    education: { key: 'education', kind: 'item', label: 'كفالة تعليم', icon: '🎓', cat: 'charity' },
    debt: { key: 'debt', kind: 'item', label: 'سداد دين', icon: '🧾', cat: 'charity' },

    medical: { key: 'medical', kind: 'item', label: 'علاج وعمليات', icon: '🩺', cat: 'medical' },
    samoul: { key: 'samoul', kind: 'item', label: 'مستشفى سامول', icon: '🏥', cat: 'medical' },
    physio: { key: 'physio', kind: 'item', label: 'علاج طبيعي', icon: '🦴', cat: 'medical' },
    charityHospital: { key: 'charityHospital', kind: 'item', label: 'مستشفى خيري', icon: '⛑️', cat: 'medical' },

    water: { key: 'water', kind: 'item', label: 'سقيا الماء', icon: '💧', cat: 'projects' },
    mosque: { key: 'mosque', kind: 'item', label: 'عمارة مساجد', icon: '🕌', cat: 'projects' },
    roof: { key: 'roof', kind: 'item', label: 'تسقيف', icon: '🏠', cat: 'projects' },
    marriage: { key: 'marriage', kind: 'item', label: 'تيسير الزواج', icon: '💍', cat: 'projects' },
    umrah: { key: 'umrah', kind: 'item', label: 'تيسير عمرة', icon: '🕋', cat: 'projects' },

    gaza: { key: 'gaza', kind: 'item', label: 'أهل غزة', icon: '🕊️', cat: 'relief' },
  };

  // بند "نفقات عامة وطوارئ" في شيت Main (عمود T) — بيظهر كطرف في التحويل الداخلي
  const GENERAL_SIDE = { key: 'general', label: 'نفقات عامة وطوارئ' };

  const SPLIT_CARD = {
    key: 'split',
    kind: 'split',
    label: 'مبلغ التقسيمة',
    icon: '🧮',
    sub: 'يتوزع تلقائياً حسب نسب التقسيمة',
    cat: 'split',
  };

  const EXPENSE_CARD = {
    key: 'expenses',
    kind: 'expense',
    label: 'نفقات وطوارئ',
    icon: '🧾',
    sub: 'المبلغ + اسم الحالة أو الملاحظة',
    cat: 'expense',
  };

  const TRANSFER_CARD = {
    key: 'transfer',
    kind: 'transfer',
    label: 'تحويل داخلي',
    icon: '🔁',
    sub: 'من بند لبند — مش بيتحسب في التجميع السنوي',
    cat: 'other',
  };

  const SECTIONS = [
    { cat: 'food', keys: ['kitchen', 'feeding', 'bags', 'meat'] },
    { cat: 'charity', keys: ['zakat', 'sadaqah', 'orphan', 'education', 'debt'] },
    { cat: 'medical', keys: ['medical', 'samoul', 'physio', 'charityHospital'] },
    { cat: 'projects', keys: ['water', 'mosque', 'roof', 'marriage', 'umrah'] },
    { cat: 'relief', keys: ['gaza'] },
    { cat: 'other', keys: ['transfer', 'expenses'] },
  ];

  const LS_DRAFT = 'isnaaKhair.draft.v1';
  const LS_RULES = 'isnaaKhair.rules.v1';
  const LS_HIDDEN = 'isnaaKhair.hidden.v1';
  const SEASONAL_KEYS = new Set(['bags', 'meat']);
  const MANAGEABLE_KEYS = new Set();
  SECTIONS.forEach((sec) => sec.keys.forEach((key) => MANAGEABLE_KEYS.add(key)));

  const FILTER_CATS = ['split', 'food', 'charity', 'medical', 'projects', 'relief', 'other'];

  // كلمات إضافية للبحث (غير الاسم الظاهر)
  const SEARCH_ALIASES = {
    split: 'تقسيمة توزيع',
    kitchen: 'مطبخ اكل',
    feeding: 'اطعام طعام اكل',
    bags: 'شنطة شننط موسمي',
    meat: 'لحمة لحوم موسمي',
    orphan: 'يتامى ايتام',
    debt: 'مديونية دين',
    umrah: 'عمرة',
    mosque: 'مسجد مساجد',
    education: 'تعليم مدرسة',
    marriage: 'زواج',
    gaza: 'غزة فلسطين',
    charityHospital: 'مستشفى خيرى',
    medical: 'مرضى عمليات علاج',
    physio: 'علاج طبيعى',
    expenses: 'مصروفات مصاريف طوارئ',
    transfer: 'تحويل تحويلات داخلي داخلى بين البنود',
  };

  // ---------- Small helpers ----------
  const $ = (selector, root = document) => root.querySelector(selector);

  function span(className, text) {
    const el = document.createElement('span');
    el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  const fmt = (n) =>
    Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

  const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

  let uidCounter = 0;
  function uid() {
    uidCounter += 1;
    return 'e' + Date.now().toString(36) + '_' + uidCounter;
  }

  // بيحوّل الأرقام العربية والفواصل لإنجليزي ويرجّع الرقم أو null
  function toNum(value) {
    let s = String(value == null ? '' : value).trim();
    if (!s) return null;
    s = s
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/٫/g, '.')
      .replace(/[٬,]/g, '');
    if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function addDaysISO(iso, delta) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return todayISO();
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + delta);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  const AR_DATE_FMT = (() => {
    try {
      return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    } catch (err) {
      return null;
    }
  })();

  function arabicDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return iso || '';
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    try {
      return AR_DATE_FMT ? AR_DATE_FMT.format(d) : iso;
    } catch (err) {
      return iso;
    }
  }

  function countPhrase(n) {
    if (n === 1) return 'بند واحد';
    if (n === 2) return 'بندان';
    if (n >= 3 && n <= 10) return `${fmt(n)} بنود`;
    return `${fmt(n)} بند`;
  }

  function rulesForDisplay() {
    return state.rules && state.rules.length ? state.rules : DEFAULT_RULES;
  }

  function cardDef(key) {
    if (key === 'split') return SPLIT_CARD;
    if (key === 'expenses') return EXPENSE_CARD;
    if (key === 'transfer') return TRANSFER_CARD;
    return ITEMS[key];
  }

  // ---------- Internal transfer helpers ----------
  function isTransferSide(key) {
    return key === 'general' || !!ITEMS[key];
  }

  function transferSideLabel(key) {
    if (key === 'general') return GENERAL_SIDE.label;
    return ITEMS[key] ? ITEMS[key].label : String(key || '');
  }

  function fillTransferSelect(select) {
    select.replaceChildren();
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'اختر البند…';
    select.appendChild(placeholder);

    SECTIONS.forEach((sec) => {
      if (sec.cat === 'other') return;
      const group = document.createElement('optgroup');
      group.label = CATEGORY_META[sec.cat].label;
      sec.keys.forEach((key) => {
        if (!ITEMS[key]) return;
        const opt = document.createElement('option');
        opt.value = key;
        opt.textContent = ITEMS[key].label;
        group.appendChild(opt);
      });
      if (group.children.length) select.appendChild(group);
    });

    const generalGroup = document.createElement('optgroup');
    generalGroup.label = 'عام';
    const generalOpt = document.createElement('option');
    generalOpt.value = GENERAL_SIDE.key;
    generalOpt.textContent = GENERAL_SIDE.label;
    generalGroup.appendChild(generalOpt);
    select.appendChild(generalGroup);
  }

  // تطبيع عربي بسيط للبحث: تشكيل/همزات/ى/ة
  function normalizeSearch(value) {
    return String(value == null ? '' : value)
      .replace(/[\u064B-\u0652\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function cardMatchesQuery(key, normalizedQuery) {
    if (!normalizedQuery) return true;
    const def = cardDef(key);
    const hay = normalizeSearch((def ? def.label : '') + ' ' + (SEARCH_ALIASES[key] || ''));
    return normalizedQuery.split(' ').every((part) => hay.includes(part));
  }

  function elNode(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  // ---------- State ----------
  const state = {
    date: todayISO(),
    entries: [],
    seq: 0,
    rules: DEFAULT_RULES.map((r) => ({ ...r })),
    configDraft: null,
    view: 'entry',
    openKey: null,
    hiddenItems: new Set(),
    activeCategory: 'all',
    searchQuery: '',
    summary: null,
    summaryLoading: false,
    summaryError: null,
    yearly: null,
    yearlyLoading: false,
    yearlyError: null,
    loans: null,
    loansLoading: false,
    loansError: null,
    loanSending: false,
    sending: false,
  };

  const refs = new Map();
  const groups = new Map();
  const filterChips = new Map();
  const shareState = { url: null, filename: 'ملخص-اصنع-خيرا.png' };

  class ApiErr extends Error {
    constructor(message, code, status) {
      super(message);
      this.name = 'ApiErr';
      this.code = code || 'error';
      this.status = status || 0;
    }
  }

  // ---------- API ----------
  async function api(path, options = {}) {
    const init = {
      method: options.method || 'GET',
      headers: { accept: 'application/json' },
    };
    if (options.body) {
      init.headers['content-type'] = 'application/json';
      init.body = options.body;
    }
    let res;
    try {
      res = await fetch(path, init);
    } catch (err) {
      throw new ApiErr('تعذر الاتصال بالسيرفر. اتأكد من النت وجرب تاني.', 'network_error', 0);
    }
    let data = null;
    try {
      data = await res.json();
    } catch (err) {
      data = null;
    }
    if (!res.ok || !data || data.ok !== true) {
      throw new ApiErr(
        (data && data.error) || `خطأ في السيرفر (${res.status})`,
        (data && data.code) || 'server_error',
        res.status
      );
    }
    return data;
  }

  // ---------- Toast ----------
  let toastTimer = null;
  function toast(msg, type) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast show' + (type ? ' ' + type : '');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.classList.remove('show'), 2600);
  }

  // ---------- Local storage: draft & rules ----------
  function saveDraft() {
    try {
      localStorage.setItem(
        LS_DRAFT,
        JSON.stringify({ date: state.date, seq: state.seq, entries: state.entries })
      );
    } catch (err) {
      /* التخزين المحلي مش متاح */
    }
  }

  function loadDraft() {
    let raw = null;
    try {
      raw = JSON.parse(localStorage.getItem(LS_DRAFT) || 'null');
    } catch (err) {
      raw = null;
    }
    if (!raw || !Array.isArray(raw.entries)) return;
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw.date || '')) state.date = raw.date;

    const seenIds = new Set();
    const entries = [];
    let maxSeq = 0;

    raw.entries.forEach((e) => {
      if (!e || typeof e !== 'object') return;
      const amount = Number(e.amount);
      if (!Number.isFinite(amount) || round2(amount) === 0) return;
      let entry = null;
      if (e.kind === 'split' && round2(amount) > 0) {
        entry = { kind: 'split', key: 'split', amount: round2(amount) };
      } else if (e.kind === 'item' && ITEMS[e.key] && round2(amount) !== 0) {
        entry = { kind: 'item', key: e.key, amount: round2(amount) };
      } else if (
        e.kind === 'transfer' &&
        isTransferSide(e.from) &&
        isTransferSide(e.to) &&
        e.from !== e.to &&
        round2(amount) > 0
      ) {
        entry = {
          kind: 'transfer',
          key: 'transfer',
          from: e.from,
          to: e.to,
          amount: round2(amount),
          note: String(e.note || '').trim().slice(0, 200),
        };
      } else if (e.kind === 'expense' && round2(amount) !== 0 && String(e.note || '').trim()) {
        entry = {
          kind: 'expense',
          key: 'expenses',
          amount: round2(amount),
          note: String(e.note).trim().slice(0, 200),
        };
      }
      if (!entry) return;
      const seq = Number(e.seq);
      entry.seq = Number.isFinite(seq) && seq > 0 ? Math.floor(seq) : 0;
      entry.id = typeof e.id === 'string' && e.id && !seenIds.has(e.id) ? e.id : uid();
      seenIds.add(entry.id);
      if (entry.seq > maxSeq) maxSeq = entry.seq;
      entries.push(entry);
    });

    let nextSeq = maxSeq;
    entries.forEach((e) => {
      if (!e.seq) e.seq = ++nextSeq;
    });
    entries.sort((a, b) => a.seq - b.seq);
    let last = 0;
    entries.forEach((e) => {
      if (e.seq <= last) e.seq = last + 1;
      last = e.seq;
    });

    state.entries = entries;
    state.seq = last;
  }

  function normalizeRules(list) {
    const seen = new Set();
    const out = [];
    (Array.isArray(list) ? list : []).forEach((r) => {
      if (!r || !ITEMS[r.key] || seen.has(r.key)) return;
      const percent = Number(r.percent);
      seen.add(r.key);
      out.push({
        key: r.key,
        label: ITEMS[r.key].label,
        percent: Number.isFinite(percent) && percent >= 0 ? round2(percent) : 0,
      });
    });
    return out;
  }

  function saveRulesCache() {
    try {
      localStorage.setItem(
        LS_RULES,
        JSON.stringify(state.rules.map((r) => ({ key: r.key, percent: r.percent })))
      );
    } catch (err) {
      /* ignore */
    }
  }

  function loadRulesCache() {
    let raw = null;
    try {
      raw = JSON.parse(localStorage.getItem(LS_RULES) || 'null');
    } catch (err) {
      raw = null;
    }
    const rules = normalizeRules(raw);
    return rules.length ? rules : DEFAULT_RULES.map((r) => ({ ...r }));
  }

  function saveHidden() {
    try {
      localStorage.setItem(LS_HIDDEN, JSON.stringify([...state.hiddenItems]));
    } catch (err) {
      /* التخزين المحلي مش متاح */
    }
  }

  function loadHidden() {
    let raw = null;
    try {
      raw = JSON.parse(localStorage.getItem(LS_HIDDEN) || '[]');
    } catch (err) {
      raw = null;
    }
    if (!Array.isArray(raw)) return;
    raw.forEach((key) => {
      if (MANAGEABLE_KEYS.has(key)) state.hiddenItems.add(key);
    });
  }

  // ---------- Build cards ----------
  function makeGroupHead(cat, text) {
    const el = document.createElement('div');
    el.className = 'section-title c-' + cat;
    const dot = span('s-dot');
    const label = span('s-label', text);
    const line = span('s-line');
    const count = span('s-count', '0');
    el.append(dot, label, line, count);
    return { el, count };
  }

  function makeCard(def) {
    const kind = def.kind;
    const key = def.key;

    const card = document.createElement('article');
    card.className = `item-card c-${def.cat}`;
    card.dataset.key = key;

    const head = document.createElement('button');
    head.type = 'button';
    head.className = 'card-head';
    head.setAttribute('aria-expanded', 'false');
    head.setAttribute('aria-controls', `panel-${key}`);

    const icon = span('card-icon', def.icon);
    icon.setAttribute('aria-hidden', 'true');

    const titleWrap = span('card-title-wrap');
    const title = span('card-title', def.label);
    const sub = span('card-sub', kind === 'item' ? CATEGORY_META[def.cat].label : def.sub);
    titleWrap.append(title, sub);

    const badge = span('card-badge');
    const badgeAmount = document.createElement('b');
    badgeAmount.className = 'badge-amount';
    const badgeCount = span('badge-count');
    badge.append(badgeAmount, badgeCount);

    const chev = span('card-chevron');
    chev.setAttribute('aria-hidden', 'true');
    chev.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';

    head.append(icon, titleWrap, badge, chev);

    const body = document.createElement('div');
    body.className = 'card-body';
    body.id = `panel-${key}`;
    body.inert = true;
    body.setAttribute('aria-hidden', 'true');

    const inner = span('card-body-inner');
    const content = span('card-content');
    const chips = span('chips');
    content.appendChild(chips);

    const ref = {
      key,
      def,
      kind,
      card,
      head,
      body,
      chips,
      badge,
      badgeAmount,
      badgeCount,
      input: null,
      noteInput: null,
      preview: null,
      addBtn: null,
    };

    if (kind === 'expense') {
      const inputs = span('add-row two');

      const amountInput = document.createElement('input');
      amountInput.type = 'text';
      amountInput.inputMode = 'decimal';
      amountInput.autocomplete = 'off';
      amountInput.className = 'amount-input';
      amountInput.placeholder = 'المبلغ';
      amountInput.setAttribute('aria-label', 'مبلغ النفقة');

      const noteInput = document.createElement('input');
      noteInput.type = 'text';
      noteInput.autocomplete = 'off';
      noteInput.className = 'note-input';
      noteInput.placeholder = 'اسم الحالة / الملاحظة';
      noteInput.setAttribute('aria-label', 'اسم الحالة أو الملاحظة');
      noteInput.maxLength = 200;

      inputs.append(amountInput, noteInput);

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'add-btn block';
      addBtn.textContent = 'إضافة النفقة';
      addBtn.addEventListener('click', () => addExpense(key));

      amountInput.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        if (!noteInput.value.trim()) noteInput.focus();
        else addExpense(key);
      });
      noteInput.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        addExpense(key);
      });
      [amountInput, noteInput].forEach((inp) =>
        inp.addEventListener('input', () => inp.classList.remove('invalid'))
      );

      content.append(inputs, addBtn);
      ref.input = amountInput;
      ref.noteInput = noteInput;
      ref.addBtn = addBtn;
    } else if (kind === 'transfer') {
      const route = span('transfer-route');

      const fromWrap = document.createElement('label');
      fromWrap.className = 'transfer-side';
      fromWrap.appendChild(span('transfer-side-label', 'من بند'));
      const fromSel = document.createElement('select');
      fromSel.className = 'transfer-select';
      fromSel.setAttribute('aria-label', 'من بند');
      fillTransferSelect(fromSel);
      fromWrap.appendChild(fromSel);

      const swapBtn = document.createElement('button');
      swapBtn.type = 'button';
      swapBtn.className = 'swap-btn';
      swapBtn.textContent = '⇄';
      swapBtn.title = 'عكس الاتجاه';
      swapBtn.setAttribute('aria-label', 'عكس اتجاه التحويل');

      const toWrap = document.createElement('label');
      toWrap.className = 'transfer-side';
      toWrap.appendChild(span('transfer-side-label', 'إلى بند'));
      const toSel = document.createElement('select');
      toSel.className = 'transfer-select';
      toSel.setAttribute('aria-label', 'إلى بند');
      fillTransferSelect(toSel);
      toWrap.appendChild(toSel);

      route.append(fromWrap, swapBtn, toWrap);

      const inputs = span('add-row two');

      const amountInput = document.createElement('input');
      amountInput.type = 'text';
      amountInput.inputMode = 'decimal';
      amountInput.autocomplete = 'off';
      amountInput.className = 'amount-input';
      amountInput.placeholder = 'مبلغ التحويل';
      amountInput.setAttribute('aria-label', 'مبلغ التحويل الداخلي');

      const noteInput = document.createElement('input');
      noteInput.type = 'text';
      noteInput.autocomplete = 'off';
      noteInput.className = 'note-input';
      noteInput.placeholder = 'ملاحظة (اختياري)';
      noteInput.setAttribute('aria-label', 'ملاحظة التحويل');
      noteInput.maxLength = 200;

      inputs.append(amountInput, noteInput);

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'add-btn block';
      addBtn.textContent = 'إضافة التحويل';
      addBtn.addEventListener('click', () => addTransfer(key));

      swapBtn.addEventListener('click', () => {
        const tmp = fromSel.value;
        fromSel.value = toSel.value;
        toSel.value = tmp;
        fromSel.classList.remove('invalid');
        toSel.classList.remove('invalid');
        updateTransferPreview();
      });
      [fromSel, toSel].forEach((sel) =>
        sel.addEventListener('change', () => {
          sel.classList.remove('invalid');
          updateTransferPreview();
        })
      );
      amountInput.addEventListener('input', () => {
        amountInput.classList.remove('invalid');
        updateTransferPreview();
      });
      amountInput.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        addTransfer(key);
      });
      noteInput.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        addTransfer(key);
      });

      const preview = span('preview transfer-preview');
      content.append(route, inputs, addBtn, preview);
      ref.fromSel = fromSel;
      ref.toSel = toSel;
      ref.input = amountInput;
      ref.noteInput = noteInput;
      ref.addBtn = addBtn;
      ref.preview = preview;
    } else {
      const addRow = span('add-row');

      const input = document.createElement('input');
      input.type = 'text';
      input.inputMode = 'decimal';
      input.autocomplete = 'off';
      input.className = 'amount-input';
      input.placeholder = kind === 'split' ? 'مبلغ التقسيمة (مثال: 10000)' : 'المبلغ بالجنيه';
      input.setAttribute('aria-label', 'مبلغ ' + def.label);

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'add-btn';
      addBtn.textContent = 'إضافة';
      addBtn.addEventListener('click', () => addSimple(key));

      input.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        addSimple(key);
      });
      input.addEventListener('input', () => {
        input.classList.remove('invalid');
        if (kind === 'split') updateSplitPreview();
      });

      addRow.append(input, addBtn);
      content.appendChild(addRow);
      ref.input = input;
      ref.addBtn = addBtn;

      if (kind === 'split') {
        const preview = span('preview');
        content.appendChild(preview);
        ref.preview = preview;
      }
    }

    head.addEventListener('click', () => toggleCard(key));

    inner.appendChild(content);
    body.appendChild(inner);
    card.append(head, body);

    refs.set(key, ref);
    if (kind === 'transfer') updateTransferPreview();
    return card;
  }

  function buildCards() {
    const list = $('#cardsList');
    list.replaceChildren();
    refs.clear();
    groups.clear();

    const defs = [{ cat: 'split', keys: ['split'] }].concat(SECTIONS);
    defs.forEach((sec) => {
      const groupEl = span('card-group c-' + sec.cat);
      const head = makeGroupHead(sec.cat, CATEGORY_META[sec.cat].label);
      const grid = span('cards-grid');
      const cards = new Map();

      sec.keys.forEach((key) => {
        const def = cardDef(key);
        const card = makeCard(def);
        cards.set(key, card);
        grid.appendChild(card);
      });

      groupEl.append(head.el, grid);
      list.appendChild(groupEl);
      groups.set(sec.cat, {
        cat: sec.cat,
        keys: sec.keys.slice(),
        groupEl,
        countEl: head.count,
        grid,
        cards,
      });
    });
  }

  // ---------- Filter chips + search + hidden items ----------
  function buildFilterBar() {
    const bar = $('#filterBar');
    if (!bar) return;
    bar.replaceChildren();
    filterChips.clear();

    const list = [{ cat: 'all', label: 'الكل' }].concat(
      FILTER_CATS.map((cat) => ({ cat, label: CATEGORY_META[cat].chip }))
    );

    list.forEach((item) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'filter-chip' + (item.cat === 'all' ? '' : ' c-' + item.cat);
      chip.dataset.cat = item.cat;
      chip.setAttribute('role', 'tab');
      chip.setAttribute('aria-selected', item.cat === 'all' ? 'true' : 'false');
      chip.append(span('chip-label', item.label), span('chip-count', '0'));
      chip.addEventListener('click', () => setActiveCategory(item.cat));
      bar.appendChild(chip);
      filterChips.set(item.cat, chip);
    });
  }

  function setActiveCategory(cat) {
    if (cat !== 'all' && !FILTER_CATS.includes(cat)) cat = 'all';
    state.activeCategory = cat;
    applyFilters();
    const chip = filterChips.get(cat);
    if (chip && typeof chip.scrollIntoView === 'function') {
      chip.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    }
  }

  function applyFilters() {
    const query = normalizeSearch(state.searchQuery);
    const cat = state.activeCategory;
    const matchCounts = {};
    FILTER_CATS.forEach((c) => {
      matchCounts[c] = 0;
    });
    let totalVisible = 0;

    groups.forEach((group) => {
      let visible = 0;
      const shown = [];
      group.keys.forEach((key) => {
        const card = group.cards.get(key);
        const hidden = state.hiddenItems.has(key);
        const searchOk = cardMatchesQuery(key, query);
        const catOk = cat === 'all' || cat === group.cat;
        const show = !hidden && searchOk && catOk;
        card.classList.toggle('filtered-out', !show);
        if (!hidden && searchOk) matchCounts[group.cat] += 1;
        if (show) {
          visible += 1;
          shown.push(key);
        }
      });

      group.keys.forEach((key) => {
        const card = group.cards.get(key);
        if (card.classList.contains('filtered-out')) {
          card.classList.remove('wide');
        } else {
          card.classList.toggle('wide', key === 'split' || visible === 1);
        }
      });

      group.groupEl.classList.toggle('hidden', visible === 0);
      group.countEl.textContent = String(visible);
      totalVisible += visible;
    });

    // لو الكارت المفتوح اتخفى بالبحث/التصنيف/الإخفاء نقفله
    if (state.openKey) {
      const ref = refs.get(state.openKey);
      if (!ref || ref.card.classList.contains('filtered-out') || !ref.card.offsetParent) {
        toggleCard(state.openKey, false);
      }
    }

    let allMatches = 0;
    FILTER_CATS.forEach((c) => {
      allMatches += matchCounts[c];
    });
    filterChips.forEach((chip, c) => {
      const n = c === 'all' ? allMatches : matchCounts[c] || 0;
      const countEl = chip.querySelector('.chip-count');
      if (countEl) countEl.textContent = String(n);
      const active = c === cat;
      chip.classList.toggle('active', active);
      chip.setAttribute('aria-selected', active ? 'true' : 'false');
      chip.disabled = !active && n === 0;
    });

    const empty = $('#cardsEmpty');
    if (empty) {
      const isEmpty = totalVisible === 0;
      empty.classList.toggle('hidden', !isEmpty);
      if (isEmpty) {
        const text = $('#cardsEmptyText');
        const hiddenCount = state.hiddenItems.size;
        if (text) {
          if (state.searchQuery.trim() && cat !== 'all' && allMatches > 0) {
            text.textContent = `البحث «${state.searchQuery.trim()}» ليه نتائج في تصنيف تاني. غيّر التصنيف أو اضغط «عرض كل البنود».`;
          } else if (state.searchQuery.trim()) {
            text.textContent = `مفيش بند ظاهر بالبحث «${state.searchQuery.trim()}».`;
          } else if (cat !== 'all') {
            text.textContent = 'مفيش بنود ظاهرة في التصنيف ده.';
          } else if (hiddenCount > 0) {
            text.textContent = 'كل البنود مخفية دلوقتي. اضغط الزر تحت لإظهارها تاني.';
          } else {
            text.textContent = 'مفيش بنود ظاهرة.';
          }
        }
        const resetBtn = $('#btnResetFilters');
        if (resetBtn) {
          resetBtn.textContent = hiddenCount > 0 ? 'إظهار كل البنود' : 'عرض كل البنود';
        }
      }
    }
  }

  function resetFilters() {
    state.searchQuery = '';
    state.activeCategory = 'all';
    const input = $('#itemSearch');
    if (input) input.value = '';
    const clear = $('#itemSearchClear');
    if (clear) clear.classList.add('hidden');

    if (state.hiddenItems.size) {
      state.hiddenItems.clear();
      saveHidden();
      if (!$('#manageOverlay').classList.contains('hidden')) renderManageList();
      updateHiddenUI();
    }
    applyFilters();
  }

  // ---------- Card interactions ----------
  function toggleCard(key, forceOpen) {
    const opening = forceOpen !== undefined ? forceOpen : state.openKey !== key;
    state.openKey = opening ? key : null;

    refs.forEach((ref, k) => {
      const isOpen = k === state.openKey;
      ref.card.classList.toggle('open', isOpen);
      ref.head.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      ref.body.inert = !isOpen;
      if (isOpen) ref.body.removeAttribute('aria-hidden');
      else ref.body.setAttribute('aria-hidden', 'true');
    });

    if (opening) {
      const ref = refs.get(key);
      if (!ref) return;
      ref.card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      // التحويل الداخلي: منفتحش كيبورد الأرقام تلقائياً — المستخدم يختار «من بند» و«إلى بند» الأول
      if (key === 'transfer') return;
      window.setTimeout(() => {
        if (state.openKey === key && ref.input) ref.input.focus({ preventScroll: true });
      }, 210);
    }
  }

  function markInvalid(input) {
    input.classList.remove('invalid');
    void input.offsetWidth; // restart animation
    input.classList.add('invalid');
    input.focus({ preventScroll: true });
  }

  function addSimple(key) {
    const ref = refs.get(key);
    if (!ref) return;
    const amount = toNum(ref.input.value);
    if (amount === null) {
      markInvalid(ref.input);
      toast('اكتب مبلغ صحيح بالأرقام', 'error');
      return;
    }
    if (key === 'split' && amount <= 0) {
      markInvalid(ref.input);
      toast('مبلغ التقسيمة لازم يكون أكبر من صفر', 'error');
      return;
    }
    if (amount === 0) {
      markInvalid(ref.input);
      toast('المبلغ لازم يكون غير صفر', 'error');
      return;
    }

    state.entries.push({
      id: uid(),
      seq: ++state.seq,
      kind: key === 'split' ? 'split' : 'item',
      key,
      amount: round2(amount),
    });

    ref.input.value = '';
    ref.input.classList.remove('invalid');

    saveDraft();
    updateBars();
    updateCard(key, true);
    if (key === 'split') updateSplitPreview();

    ref.input.focus({ preventScroll: true });
  }

  function addExpense(key) {
    const ref = refs.get(key);
    if (!ref) return;
    const amount = toNum(ref.input.value);
    const note = ref.noteInput.value.trim();

    const badAmount = amount === null || amount === 0;
    const badNote = !note;

    if (badAmount) markInvalid(ref.input);
    if (badNote) {
      ref.noteInput.classList.remove('invalid');
      void ref.noteInput.offsetWidth;
      ref.noteInput.classList.add('invalid');
    }
    if (badAmount || badNote) {
      toast(
        badAmount ? 'اكتب مبلغ صحيح للنفقة' : 'اكتب اسم الحالة أو الملاحظة',
        'error'
      );
      (badAmount ? ref.input : ref.noteInput).focus({ preventScroll: true });
      return;
    }

    state.entries.push({
      id: uid(),
      seq: ++state.seq,
      kind: 'expense',
      key,
      amount: round2(amount),
      note: note.slice(0, 200),
    });

    ref.input.value = '';
    ref.noteInput.value = '';
    ref.input.classList.remove('invalid');
    ref.noteInput.classList.remove('invalid');

    saveDraft();
    updateBars();
    updateCard(key, true);

    ref.input.focus({ preventScroll: true });
  }

  function addTransfer(key) {
    const ref = refs.get(key);
    if (!ref) return;
    const from = ref.fromSel.value;
    const to = ref.toSel.value;
    const amount = toNum(ref.input.value);

    const badFrom = !isTransferSide(from);
    const badTo = !isTransferSide(to);
    if (badFrom) markInvalid(ref.fromSel);
    if (badTo) markInvalid(ref.toSel);
    if (badFrom || badTo) {
      toast('اختار البند اللي هتاخد منه والبند اللي هتحوّل له', 'error');
      return;
    }
    if (from === to) {
      markInvalid(ref.toSel);
      toast('لازم يكون بند المصدر مختلف عن بند الوجهة', 'error');
      return;
    }
    if (amount === null || amount <= 0) {
      markInvalid(ref.input);
      toast('اكتب مبلغ تحويل صحيح أكبر من صفر', 'error');
      return;
    }

    state.entries.push({
      id: uid(),
      seq: ++state.seq,
      kind: 'transfer',
      key,
      from,
      to,
      amount: round2(amount),
      note: ref.noteInput.value.trim().slice(0, 200),
    });

    ref.input.value = '';
    ref.noteInput.value = '';
    ref.input.classList.remove('invalid');
    ref.noteInput.classList.remove('invalid');

    saveDraft();
    updateBars();
    updateCard(key, true);
    updateTransferPreview();

    // نقفل الكيبورد بعد إضافة التحويل عشان الأطراف والملاحظة يفضلوا ظاهرين
    ref.input.blur();
  }

  function removeEntry(entryId) {
    const idx = state.entries.findIndex((e) => e.id === entryId);
    if (idx === -1) return;
    const removed = state.entries.splice(idx, 1)[0];
    saveDraft();
    updateBars();
    updateCard(removed.key, false);
    if (removed.key === 'split') updateSplitPreview();
    toast('تم حذف البند');
  }

  function clearEntries() {
    state.entries = [];
    state.seq = 0;
    saveDraft();
    renderAll();
  }

  // ---------- Manage items (hide / show) ----------
  function itemRowStateText(key) {
    const hidden = state.hiddenItems.has(key);
    if (!hidden) return 'ظاهر في شاشة التسجيل';
    const count = state.entries.filter((e) => e.key === key).length;
    return count ? `مخفي • لسه ليه ${fmt(count)} في المسودة` : 'مخفي من شاشة التسجيل';
  }

  function renderManageList() {
    const box = $('#manageList');
    if (!box) return;
    box.replaceChildren();

    SECTIONS.forEach((sec) => {
      const wrap = span('manage-group c-' + sec.cat);
      wrap.appendChild(elNode('div', 'manage-group-title', CATEGORY_META[sec.cat].label));
      const list = span('manage-items');

      sec.keys.forEach((key) => {
        const def = cardDef(key);
        const hidden = state.hiddenItems.has(key);
        const row = document.createElement('label');
        row.className = 'manage-row' + (hidden ? ' is-hidden' : '');
        row.dataset.key = key;

        const ico = span('manage-ico', def.icon);
        ico.setAttribute('aria-hidden', 'true');

        const info = span('manage-info');
        const name = span('manage-name', def.label);
        if (SEASONAL_KEYS.has(key)) name.appendChild(span('manage-tag', 'موسمي'));
        const stateEl = span('manage-state', itemRowStateText(key));
        info.append(name, stateEl);

        const sw = span('switch');
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = !hidden;
        cb.setAttribute('aria-label', (hidden ? 'إظهار ' : 'إخفاء ') + def.label);
        cb.addEventListener('change', () => {
          setItemHidden(key, !cb.checked);
          row.classList.toggle('is-hidden', !cb.checked);
          stateEl.textContent = itemRowStateText(key);
          cb.setAttribute('aria-label', (cb.checked ? 'إخفاء ' : 'إظهار ') + def.label);
        });
        sw.append(cb, span('switch-track'));

        row.append(ico, info, sw);
        list.appendChild(row);
      });

      wrap.appendChild(list);
      box.appendChild(wrap);
    });
  }

  function setItemHidden(key, hidden) {
    if (!MANAGEABLE_KEYS.has(key)) return;
    if (hidden) state.hiddenItems.add(key);
    else state.hiddenItems.delete(key);
    saveHidden();
    updateHiddenUI();
    applyFilters();
  }

  function updateHiddenUI() {
    const count = state.hiddenItems.size;
    const badge = $('#hiddenCountBadge');
    if (badge) {
      badge.textContent = String(count);
      badge.classList.toggle('hidden', count === 0);
    }
    const summary = $('#manageHiddenSummary');
    if (summary) {
      summary.textContent = count
        ? `مخفي ${fmt(count)} من ${fmt(MANAGEABLE_KEYS.size)} بند`
        : 'كل البنود ظاهرة';
    }
    const showAll = $('#btnShowAllItems');
    if (showAll) showAll.disabled = count === 0;

    document.querySelectorAll('#manageList .manage-row').forEach((row) => {
      const stateEl = row.querySelector('.manage-state');
      if (stateEl) stateEl.textContent = itemRowStateText(row.dataset.key);
    });
  }

  function openManage() {
    renderManageList();
    updateHiddenUI();
    $('#manageOverlay').classList.remove('hidden');
    document.body.classList.add('has-dialog');
    window.setTimeout(() => {
      const sheet = $('#manageSheet');
      if (sheet) sheet.focus({ preventScroll: true });
    }, 30);
  }

  function closeManage() {
    $('#manageOverlay').classList.add('hidden');
    const anyOpen = ['#reviewOverlay', '#successOverlay', '#shareOverlay'].some((sel) => {
      const el = $(sel);
      return el && !el.classList.contains('hidden');
    });
    document.body.classList.toggle('has-dialog', anyOpen);
    const btn = $('#btnManageItems');
    if (btn) btn.focus({ preventScroll: true });
  }

  function showAllItems() {
    if (!state.hiddenItems.size) return;
    state.hiddenItems.clear();
    saveHidden();
    renderManageList();
    updateHiddenUI();
    applyFilters();
    toast('تم إظهار كل البنود', 'ok');
  }

  function entriesFor(key) {
    return state.entries.filter((e) => e.key === key);
  }

  function updateCard(key, flashLast) {
    const ref = refs.get(key);
    if (!ref) return;
    const list = entriesFor(key);
    const total = list.reduce((sum, e) => sum + e.amount, 0);

    ref.card.classList.toggle('has-value', list.length > 0);
    ref.badgeAmount.textContent = fmt(total);
    ref.badgeCount.textContent = list.length > 1 ? `×${fmt(list.length)}` : '';

    ref.chips.replaceChildren();
    list.forEach((entry, index) => {
      const chip = span('amount-chip');
      if (flashLast && index === list.length - 1) chip.classList.add('flash');

      const val = document.createElement('b');
      val.textContent = fmt(entry.amount);
      chip.appendChild(val);

      if (entry.kind === 'expense') {
        chip.appendChild(span('chip-note', entry.note));
      } else if (entry.kind === 'transfer') {
        chip.appendChild(
          span('chip-note', `${transferSideLabel(entry.from)} ← ${transferSideLabel(entry.to)}`)
        );
        if (entry.note) chip.title = entry.note;
      }

      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'chip-x';
      x.setAttribute('aria-label', `حذف ${fmt(entry.amount)}`);
      x.textContent = '×';
      x.addEventListener('click', (e) => {
        e.stopPropagation();
        removeEntry(entry.id);
      });
      chip.appendChild(x);

      ref.chips.appendChild(chip);
    });
  }

  function updateSplitPreview() {
    const ref = refs.get('split');
    if (!ref || !ref.preview) return;
    ref.preview.replaceChildren();

    const typed = toNum(ref.input.value);
    rulesForDisplay().forEach((rule) => {
      const pill = span('preview-pill');
      pill.append(document.createTextNode(`${rule.label} ${fmt(rule.percent)}%`));
      if (typed !== null && typed > 0) {
        const share = document.createElement('b');
        share.textContent = ' ' + fmt(Math.round((typed * rule.percent) / 100));
        pill.append(share, document.createTextNode(' ج.م'));
      }
      ref.preview.appendChild(pill);
    });
  }

  function updateTransferPreview() {
    const ref = refs.get('transfer');
    if (!ref || !ref.preview) return;
    const preview = ref.preview;
    preview.replaceChildren();

    const from = ref.fromSel ? ref.fromSel.value : '';
    const to = ref.toSel ? ref.toSel.value : '';
    if (!isTransferSide(from) || !isTransferSide(to)) {
      preview.appendChild(span('preview-pill', 'اختار «من بند» و«إلى بند» الأول'));
      return;
    }
    if (from === to) {
      preview.appendChild(span('preview-pill t-warn', 'لازم بندين مختلفين'));
      return;
    }

    const typed = toNum(ref.input.value);
    const amount = typed !== null && typed > 0 ? fmt(typed) : '…';

    const src = span('preview-pill t-out');
    src.append(document.createTextNode(transferSideLabel(from) + ' '));
    const minus = document.createElement('b');
    minus.textContent = '− ' + amount;
    src.append(minus, document.createTextNode(' ج.م'));

    const arrow = span('preview-pill t-arrow', '←');

    const dst = span('preview-pill t-in');
    dst.append(document.createTextNode(transferSideLabel(to) + ' '));
    const plus = document.createElement('b');
    plus.textContent = '+ ' + amount;
    dst.append(plus, document.createTextNode(' ج.م'));

    preview.append(
      src,
      arrow,
      dst,
      span('transfer-hint', 'تحويل داخلي: مش بيتحسب في التبرعات ولا المصروفات في التجميع السنوي')
    );
  }

  // التحويل الداخلي مش فلوس جديدة — بنستثنيه من الإجمالي المعروض
  function moneyTotal(entries) {
    return entries.reduce((sum, e) => (e.kind === 'transfer' ? sum : sum + e.amount), 0);
  }

  function updateBars() {
    const count = state.entries.length;
    const total = moneyTotal(state.entries);

    $('#statCount').textContent = fmt(count);
    $('#statTotal').textContent = fmt(total);
    $('#btnClearAll').classList.toggle('hidden', count === 0);

    const reviewBtn = $('#btnReview');
    reviewBtn.disabled = count === 0;
    $('#reviewBtnMeta').textContent =
      count === 0 ? 'أضف أول مبلغ' : `${countPhrase(count)} • ${fmt(total)} ج.م`;
  }

  function updateDateUI() {
    const input = $('#entryDate');
    if (input && input.value !== state.date) input.value = state.date;
    const label = $('#dateWeekday');
    if (label) label.textContent = arabicDate(state.date);
  }

  function renderAll() {
    refs.forEach((ref, key) => updateCard(key, false));
    updateBars();
    updateSplitPreview();
    updateTransferPreview();
    updateDateUI();
  }

  function setDate(iso, persist = true) {
    state.date = /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? iso : todayISO();
    updateDateUI();
    if (persist) saveDraft();
  }

  // ---------- Health & config load ----------
  function setConn(stateName, text) {
    const el = $('#connBadge');
    if (!el) return;
    el.className = 'conn-badge ' + stateName;
    el.querySelector('.txt').textContent = text;
  }

  function showSetupBanner(kind, detail) {
    const b = $('#setupBanner');
    if (!b) return;
    b.replaceChildren();
    b.classList.remove('hidden');

    const strong = document.createElement('strong');
    const body = document.createElement('div');

    if (kind === 'setup') {
      strong.textContent = 'التطبيق لسه محتاج يتوصّل بشيت جوجل';
      body.textContent =
        'انشر كود code.gs من Apps Script كـ Web App بخيار Anyone، وبعدها اربط الرابط في إعدادات Cloudflare — الخطوات كاملة في README.md.';
    } else if (kind === 'network') {
      strong.textContent = 'تعذر الاتصال بالسيرفر';
      body.textContent = detail || 'اتأكد من النت وجرب تحدّث الصفحة.';
    } else {
      strong.textContent = 'ربط الشيت محتاج مراجعة';
      body.textContent =
        detail ||
        'تأكد من نشر Apps Script بخيار Anyone ومن صحة APPS_SCRIPT_URL و APPS_SCRIPT_TOKEN.';
    }
    b.append(strong, body);
  }

  function hideSetupBanner() {
    const b = $('#setupBanner');
    if (b) b.classList.add('hidden');
  }

  async function refreshHealth() {
    setConn('loading', 'جاري الفحص…');
    try {
      const data = await api('/api/health');
      if (!data.configured) {
        setConn('warn', 'محتاج ربط الشيت');
        showSetupBanner('setup');
        return;
      }
      if (data.bridge) {
        setConn('ok', 'متصل بالشيت');
        hideSetupBanner();
        return;
      }
      setConn('warn', 'النشر محتاج مراجعة');
      showSetupBanner('bridge', data.bridgeError);
    } catch (err) {
      setConn('err', 'تعذر الاتصال');
      showSetupBanner('network', err.message);
    }
  }

  async function loadConfigFromServer() {
    try {
      const data = await api('/api/config');
      const rules = normalizeRules(data.rules);
      if (rules.length) {
        state.rules = rules;
        saveRulesCache();
        updateSplitPreview();
        if (state.view === 'config' && !state.configDraft) renderConfig();
      }
    } catch (err) {
      if (err.code === 'setup_required') showSetupBanner('setup');
      /* في حالة الفشل نكمل بالقيم المحفوظة محلياً أو الافتراضية */
    }
  }

  // ---------- Views ----------
  function switchView(view) {
    if (!['entry', 'summary', 'yearly', 'loans', 'config'].includes(view)) view = 'entry';
    state.view = view;

    document.body.classList.toggle('view-entry', view === 'entry');
    document.body.classList.toggle('view-summary', view === 'summary');
    document.body.classList.toggle('view-yearly', view === 'yearly');
    document.body.classList.toggle('view-loans', view === 'loans');
    document.body.classList.toggle('view-config', view === 'config');

    [
      ['entry', '#view-entry'],
      ['summary', '#view-summary'],
      ['yearly', '#view-yearly'],
      ['loans', '#view-loans'],
      ['config', '#view-config'],
    ].forEach(([name, selector]) => {
      const el = $(selector);
      if (el) el.classList.toggle('hidden', name !== view);
    });

    document.querySelectorAll('.nav-btn').forEach((btn) => {
      const active = btn.dataset.view === view;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-current', active ? 'page' : 'false');
    });

    if (view === 'summary' && !state.summary && !state.summaryLoading) {
      loadSummary(false);
    }
    if (view === 'yearly' && !state.yearly && !state.yearlyLoading && !state.yearlyError) {
      loadYearly(false);
    }
    if (view === 'loans' && !state.loans && !state.loansLoading && !state.loansError) {
      loadLoans(false);
    }
    if (view === 'config') {
      state.configDraft = null;
      renderConfig();
      loadConfigFromServer();
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  // ---------- Review & save ----------
  function orderedEntries() {
    return [...state.entries].sort((a, b) => a.seq - b.seq);
  }

  function makeReviewItem(entry, position) {
    const li = document.createElement('li');
    li.className = 'review-item';

    const seq = span('review-seq', String(position));

    const def = cardDef(entry.key);
    const meta = entry.kind === 'expense' ? CATEGORY_META.expense : CATEGORY_META[def.cat];
    const ic = span('review-icon ' + meta.cls, def.icon);
    ic.setAttribute('aria-hidden', 'true');

    const info = span('review-info');
    info.appendChild(span('review-name', def.label));

    let subText = '';
    if (entry.kind === 'expense') {
      subText = entry.note;
    } else if (entry.kind === 'transfer') {
      subText = `من ${transferSideLabel(entry.from)} إلى ${transferSideLabel(entry.to)} — تحويل داخلي مش بيتحسب في التجميع`;
      if (entry.note) subText += ` • ${entry.note}`;
    } else if (entry.kind === 'split') {
      subText = rulesForDisplay()
        .map((r) => `${r.label} ${fmt(Math.round((entry.amount * r.percent) / 100))}`)
        .join(' • ');
    }
    if (subText) info.appendChild(span('review-break', subText));

    const amount = span('review-amount' + (entry.amount < 0 ? ' neg' : ''), fmt(entry.amount));

    li.append(seq, ic, info, amount);
    return li;
  }

  function openReview() {
    if (!state.entries.length) return;
    const ordered = orderedEntries();
    const list = $('#reviewList');
    list.replaceChildren();

    ordered.forEach((entry, index) => {
      list.appendChild(makeReviewItem(entry, index + 1));
    });
    const total = moneyTotal(ordered);
    const hasTransfer = ordered.some((e) => e.kind === 'transfer');

    $('#reviewDate').textContent =
      arabicDate(state.date) + ' • ' + state.date.replace(/-/g, '/');
    $('#reviewCount').textContent = fmt(ordered.length);
    const totalLabel = $('#reviewTotalLabel');
    if (totalLabel) totalLabel.textContent = hasTransfer ? 'الإجمالي (بدون التحويلات)' : 'الإجمالي';
    $('#reviewTotal').textContent = fmt(total) + ' ج.م';

    const errBox = $('#reviewError');
    errBox.textContent = '';
    errBox.classList.add('hidden');

    $('#reviewOverlay').classList.remove('hidden');
    document.body.classList.add('has-dialog');

    window.setTimeout(() => {
      const sheet = $('#reviewSheet');
      if (sheet) sheet.focus({ preventScroll: true });
    }, 30);
  }

  function closeReview(force) {
    if (state.sending && !force) return;
    $('#reviewOverlay').classList.add('hidden');
    const successOpen = !$('#successOverlay').classList.contains('hidden');
    document.body.classList.toggle('has-dialog', successOpen);
    if (!successOpen) {
      const btn = $('#btnReview');
      if (btn && !btn.disabled) btn.focus({ preventScroll: true });
    }
  }

  async function confirmReview() {
    if (state.sending) return;
    state.sending = true;

    const confirmBtn = $('#reviewConfirm');
    const backBtn = $('#reviewBack');
    const closeBtn = $('#reviewClose');
    const errBox = $('#reviewError');
    const originalLabel = confirmBtn.textContent;

    confirmBtn.disabled = true;
    backBtn.disabled = true;
    closeBtn.disabled = true;
    confirmBtn.replaceChildren();
    const sp = span('spinner');
    confirmBtn.append(sp, document.createTextNode(' جاري التسجيل…'));
    errBox.classList.add('hidden');
    errBox.textContent = '';

    const ordered = orderedEntries();
    const payload = {
      entryDate: state.date,
      entries: ordered.map((e) => {
        if (e.kind === 'expense') return { kind: 'expense', amount: e.amount, note: e.note };
        if (e.kind === 'split') return { kind: 'split', amount: e.amount };
        if (e.kind === 'transfer') {
          return { kind: 'transfer', from: e.from, to: e.to, amount: e.amount, note: e.note || '' };
        }
        return { kind: 'item', key: e.key, amount: e.amount };
      }),
    };

    const savedCount = ordered.length;
    const savedTotal = moneyTotal(ordered);
    const savedHadMoney = ordered.some((e) => e.kind !== 'transfer');
    const savedDate = state.date;

    try {
      const data = await api('/api/entries', { method: 'POST', body: JSON.stringify(payload) });

      state.entries = [];
      state.seq = 0;
      state.summary = null;
      state.summaryError = null;
      state.yearly = null;
      state.yearlyError = null;
      saveDraft();
      renderAll();

      closeReview(true);
      showSuccess({
        count: savedCount,
        total: savedTotal,
        hadMoney: savedHadMoney,
        date: savedDate,
        message: data.message || '',
      });
    } catch (err) {
      errBox.textContent = err.message || 'حصل خطأ أثناء التسجيل، جرب تاني.';
      errBox.classList.remove('hidden');
      if (err.code === 'setup_required') showSetupBanner('setup');
      errBox.scrollIntoView({ block: 'nearest' });
    } finally {
      state.sending = false;
      confirmBtn.disabled = false;
      backBtn.disabled = false;
      closeBtn.disabled = false;
      confirmBtn.textContent = originalLabel;
    }
  }

  function showSuccess(info) {
    const when = `بتاريخ ${arabicDate(info.date)}`;
    $('#successText').textContent = info.hadMoney
      ? `تم تسجيل ${countPhrase(info.count)} بإجمالي ${fmt(info.total)} ج.م ${when}.`
      : `تم تسجيل ${countPhrase(info.count)} (تحويل داخلي) ${when}.`;
    $('#successSub').textContent = info.message || '';
    $('#successOverlay').classList.remove('hidden');
    document.body.classList.add('has-dialog');
    const btn = $('#successNew');
    if (btn) btn.focus({ preventScroll: true });
  }

  function closeSuccess() {
    $('#successOverlay').classList.add('hidden');
    document.body.classList.remove('has-dialog');
  }

  // ---------- Summary ----------
  function isNegativeValue(value) {
    // نفس منطق النسخة القديمة: "(2,920)" أو "-..." أو "$ (2,920)"
    return /\(.*\)|^\s*-|^-\s*\$/.test(String(value || '').trim());
  }

  function fillTable(tbody, rows) {
    tbody.replaceChildren();
    rows.forEach((row, idx) => {
      const tr = document.createElement('tr');
      tr.className = idx === 0 ? 'top-row' : 'data-row';

      const tdLabel = document.createElement('td');
      tdLabel.textContent = row.label || '';

      const tdVal = document.createElement('td');
      tdVal.className = 'num' + (isNegativeValue(row.value) ? ' neg' : '');
      tdVal.textContent = row.value || '';

      tr.append(tdLabel, tdVal);
      tbody.appendChild(tr);
    });
  }

  function renderSummary(data) {
    $('#repHeader').textContent = data.headerTitle || 'اصنع خيراً <> تجد الخير أينما كان';
    $('#repSubTitle').textContent = data.subTitle || 'كشف حساب بنود الخير';

    let stamp = '';
    if (data.sheetStamp) stamp = 'آخر تحديث بالشيت: ' + data.sheetStamp;
    else if (data.updatedAt) stamp = 'آخر تحديث: ' + data.updatedAt;
    $('#repStamp').textContent = stamp;

    $('#repExpTitle').textContent = data.generalExpensesTitle || 'بيان النفقات العامة والطوارئ';

    const balances = (data.currentBalances || []).filter(
      (r) => String(r.label || '').trim() || String(r.value || '').trim()
    );
    const expenses = (data.generalExpenses || []).filter(
      (r) => String(r.value || '').trim() !== ''
    );
    fillTable($('#balancesTable').tBodies[0], balances);
    fillTable($('#expensesTable').tBodies[0], expenses);

    $('#summaryMeta').textContent = 'آخر تحديث: ' + (data.updatedAt || 'الآن');
  }

  function buildStateCard(kind, text) {
    const card = span('state-card' + (kind === 'error' ? ' error' : ''));
    if (kind === 'loading') {
      card.appendChild(span('spinner'));
    } else {
      card.appendChild(span('state-ico', '⚠️'));
    }
    card.appendChild(span('', text));
    return card;
  }

  function renderSummaryState() {
    const box = $('#summaryState');
    const cap = $('#summaryCapture');
    if (!box || !cap) return;
    box.replaceChildren();

    if (state.summaryLoading && !state.summary) {
      cap.classList.add('hidden');
      box.appendChild(buildStateCard('loading', 'جاري تحميل الملخص من الشيت…'));
      return;
    }

    if (state.summaryError) {
      const err = state.summaryError;
      const card = buildStateCard('error', err.message || 'تعذر تحميل الملخص');
      if (err.code === 'setup_required' || err.code === 'bridge_auth') {
        const hint = span('', 'راجع إعدادات الربط في README.md (نشر Apps Script بخيار Anyone + أسرار Cloudflare).');
        hint.style.fontWeight = '600';
        hint.style.fontSize = '0.8rem';
        card.appendChild(hint);
      }
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'btn small primary';
      retry.textContent = 'إعادة المحاولة';
      retry.addEventListener('click', () => loadSummary(true));
      card.appendChild(retry);
      box.appendChild(card);
      cap.classList.toggle('hidden', !state.summary);
      return;
    }

    cap.classList.toggle('hidden', !state.summary);
  }

  async function loadSummary(fresh) {
    if (state.summaryLoading) return;
    state.summaryLoading = true;
    state.summaryError = null;
    if (fresh) state.summary = null;

    $('#summaryMeta').textContent = 'جاري تحميل الملخص من الشيت…';
    const refreshBtn = $('#btnSummaryRefresh');
    refreshBtn.disabled = true;
    renderSummaryState();

    try {
      const data = await api('/api/summary' + (fresh ? '?fresh=1' : ''));
      state.summary = data.summary || null;
      if (state.summary) renderSummary(state.summary);
    } catch (err) {
      state.summaryError = err;
      if (err.code === 'setup_required') showSetupBanner('setup');
    } finally {
      state.summaryLoading = false;
      refreshBtn.disabled = false;
      renderSummaryState();
      if (state.summary) {
        $('#summaryMeta').textContent = 'آخر تحديث: ' + (state.summary.updatedAt || '—');
      } else if (state.summaryError) {
        $('#summaryMeta').textContent = 'تعذر تحميل الملخص';
      }
    }
  }

  let html2canvasPromise = null;
  function ensureHtml2Canvas() {
    if (typeof window.html2canvas === 'function') return Promise.resolve(window.html2canvas);
    if (!html2canvasPromise) {
      html2canvasPromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';
        s.onload = () =>
          typeof window.html2canvas === 'function'
            ? resolve(window.html2canvas)
            : reject(new Error('html2canvas load failed'));
        s.onerror = () => reject(new Error('html2canvas load failed'));
        document.head.appendChild(s);
      }).catch((err) => {
        html2canvasPromise = null;
        throw err;
      });
    }
    return html2canvasPromise;
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('blob failed'))), 'image/png');
    });
  }

  async function captureSummary() {
    if (!state.summary) throw new Error('no summary');
    if (document.fonts && document.fonts.ready) {
      try {
        await document.fonts.ready;
      } catch (err) {
        /* ignore */
      }
    }
    const lib = await ensureHtml2Canvas();
    return lib($('#summaryCapture'), {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
      windowWidth: 1000,
      onclone: (doc) => {
        const cap = doc.getElementById('summaryCapture');
        if (!cap) return;
        cap.classList.remove('hidden');
        cap.style.display = 'block';
        cap.style.width = '720px';
        cap.style.maxWidth = '720px';
        cap.style.boxSizing = 'border-box';
        const cols = cap.querySelector('.report-cols');
        if (cols) {
          cols.style.gridTemplateColumns = 'minmax(0, 1fr) minmax(0, 1fr)';
          cols.style.gap = '14px';
        }
        // صورة أوضح: عرض أضيق وخط أكبر، مع السماح لأسماء البنود بالالتفاف
        // وإبقاء عمود الأرقام بالعرض الذي يحتاجه فقط.
        const style = doc.createElement('style');
        style.textContent = [
          '#summaryCapture { padding: 22px; }',
          '#summaryCapture .report-banner { font-size: 1.65rem; padding: 16px 14px; border-radius: 16px; }',
          '#summaryCapture .report-subbar { font-size: 1.18rem; padding: 6px 4px 12px; margin-bottom: 16px; }',
          '#summaryCapture .report-subbar .stamp { font-size: 0.98rem; }',
          '#summaryCapture .exp-heading { font-size: 1.28rem; margin-bottom: 10px; }',
          '#summaryCapture .sheet-table { font-size: 1.3rem; table-layout: auto; }',
          '#summaryCapture .sheet-table td { padding: 12px 10px; overflow-wrap: anywhere; }',
          '#summaryCapture .sheet-table td:first-child { width: auto; line-height: 1.4; }',
          '#summaryCapture .sheet-table td.num { width: 1%; white-space: nowrap; overflow-wrap: normal; }',
        ].join('\n');
        doc.head.appendChild(style);
      },
    });
  }

  function triggerDownload(href, filename) {
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function downloadSummaryImage() {
    if (!state.summary) {
      toast('حمّل الملخص الأول', 'error');
      return;
    }
    const btn = $('#btnSummaryImage');
    btn.disabled = true;
    toast('جاري تجهيز الصورة…');
    try {
      const canvas = await captureSummary();
      const blob = await canvasToBlob(canvas);
      const url = URL.createObjectURL(blob);
      triggerDownload(url, `ملخص-اصنع-خيرا-${state.date}.png`);
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast('تم تنزيل صورة الملخص', 'ok');
    } catch (err) {
      toast('تعذر تجهيز الصورة — جرب «طباعة / PDF»', 'error');
    } finally {
      btn.disabled = false;
    }
  }

  function showShareOverlay(dataUrl, opts) {
    const o = opts || {};
    const titleEl = $('#shareTitle');
    const noteEl = $('#shareNote');
    if (titleEl) titleEl.textContent = o.title || 'صورة الملخص جاهزة';
    if (noteEl) {
      noteEl.textContent =
        o.note || 'اضغط مطوّلاً على الصورة عشان تنسخها أو تشاركها على واتساب.';
    }
    shareState.filename = o.filename || 'ملخص-اصنع-خيرا.png';
    shareState.url = dataUrl;
    $('#shareImg').src = dataUrl;
    $('#shareOverlay').classList.remove('hidden');
    document.body.classList.add('has-dialog');
  }

  function closeShare() {
    $('#shareOverlay').classList.add('hidden');
    $('#shareImg').removeAttribute('src');
    shareState.url = null;
    const anyOpen =
      !$('#reviewOverlay').classList.contains('hidden') ||
      !$('#successOverlay').classList.contains('hidden');
    document.body.classList.toggle('has-dialog', anyOpen);
  }

  async function shareSummaryImage() {
    if (!state.summary) {
      toast('حمّل الملخص الأول', 'error');
      return;
    }
    const btn = $('#btnSummaryShare');
    btn.disabled = true;
    try {
      const canvas = await captureSummary();
      const blob = await canvasToBlob(canvas);
      const filename = 'ملخص-اصنع-خيرا.png';
      const file = new File([blob], filename, { type: 'image/png' });

      if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
        try {
          await navigator.share({ files: [file], title: 'ملخص الحسابات — اصنع خيراً' });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      showShareOverlay(canvas.toDataURL('image/png'), { filename });
    } catch (err) {
      toast('تعذر تجهيز الصورة — جرب «طباعة / PDF»', 'error');
    } finally {
      btn.disabled = false;
    }
  }

  // ---------- Yearly report (Summary!I5+) ----------
  function fmtCurrency(value) {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
    const n = Number(value);
    const abs = fmt(Math.abs(n));
    return n < 0 ? `$ (${abs})` : `$ ${abs}`;
  }

  function yLabelCell(text) {
    return elNode('td', 'lbl', text);
  }

  function yMoneyTd(cell, zeroAsDash) {
    const hasValue = cell && typeof cell.value === 'number' && Number.isFinite(cell.value);
    const value = hasValue ? cell.value : null;
    const muted = value === null || (zeroAsDash && value === 0);
    const text = muted ? '—' : fmtCurrency(value);
    return elNode('td', 'num' + (muted ? ' muted' : '') + (value !== null && value < 0 ? ' neg' : ''), text);
  }

  function cleanCountText(raw) {
    return String(raw == null ? '' : raw)
      .trim()
      .replace(/[^\d.-]/g, '');
  }

  function yCountTd(raw, zeroAsDash) {
    const s = String(raw == null ? '' : raw).trim();
    if (!s) return elNode('td', 'num muted', '—');
    const cleaned = cleanCountText(s);
    const n = cleaned ? Number(cleaned) : NaN;
    if (!Number.isFinite(n)) return elNode('td', 'num', s);
    if (zeroAsDash && n === 0) return elNode('td', 'num muted', '—');
    return elNode('td', 'num', fmt(n));
  }

  function toCount(raw) {
    const cleaned = cleanCountText(raw);
    const n = cleaned ? Number(cleaned) : NaN;
    return Number.isFinite(n) ? n : 0;
  }

  /**
   * جدول بسيط للتقارير:
   * spec = { head: [[{ label, num, colspan, rowspan }]], rows: [[<td>]], total: [<td>]|null, scroll }
   */
  function buildYearTable(spec) {
    const wrap = span('year-table-wrap' + (spec.scroll ? ' scroll-y' : ''));
    const table = document.createElement('table');
    table.className = 'year-table';

    const thead = document.createElement('thead');
    (spec.head || []).forEach((rowDef) => {
      const tr = document.createElement('tr');
      rowDef.forEach((h) => {
        const cls = [];
        if (h.num) cls.push('num');
        if (h.colspan > 1) cls.push('group-head');
        const th = elNode('th', cls.join(' '), h.label);
        if (h.colspan > 1) th.colSpan = h.colspan;
        if (h.rowspan > 1) th.rowSpan = h.rowspan;
        tr.appendChild(th);
      });
      thead.appendChild(tr);
    });
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    const appendRow = (cells, className) => {
      const tr = document.createElement('tr');
      if (className) tr.className = className;
      cells.forEach((cell) => tr.appendChild(cell));
      tbody.appendChild(tr);
    };
    (spec.rows || []).forEach((cells) => appendRow(cells));
    if (spec.total) appendRow(spec.total, 'total-row');
    table.appendChild(tbody);
    wrap.appendChild(table);
    return wrap;
  }

  function buildYearBlock(title, sub, tableWrap) {
    const block = elNode('section', 'year-block');
    const head = elNode('div', 'year-block-head');
    head.appendChild(elNode('h3', '', title));
    if (sub) head.appendChild(elNode('p', 'year-block-sub', sub));
    block.append(head, tableWrap);
    return block;
  }

  function renderYearly(report) {
    const box = $('#yearlyContent');
    if (!box) return;
    box.replaceChildren();

    const total = report.itemTotal || {};
    const donations = total.donations && Number(total.donations.value) ? total.donations.value : 0;
    const expenses = total.expenses && Number(total.expenses.value) ? total.expenses.value : 0;
    const transfers = total.transfers && Number(total.transfers.value) ? total.transfers.value : 0;
    const net = donations + expenses;

    // ---- KPIs ----
    const kpis = elNode('div', 'kpi-grid');
    const addKpi = (label, value, cls, hint, negative) => {
      const card = elNode('div', 'kpi-card ' + cls + (negative ? ' neg' : ''));
      card.appendChild(elNode('span', 'kpi-label', label));
      const val = elNode('span', 'kpi-value');
      val.appendChild(elNode('bdi', '', fmtCurrency(value)));
      card.appendChild(val);
      if (hint) card.appendChild(elNode('span', 'kpi-hint', hint));
      kpis.appendChild(card);
    };
    addKpi('إجمالي التبرعات', donations, 'k-income', 'مجموع التبرعات لكل البنود');
    addKpi('إجمالي المصروفات', expenses, 'k-expense', 'مجموع المصروفات لكل البنود', expenses < 0);
    addKpi('الصافي بعد المصروفات', net, 'k-net', 'التبرعات + المصروفات', net < 0);
    addKpi('التحويلات الداخلية', transfers, 'k-transfers', 'تحويلات بين البنود', transfers < 0);
    box.appendChild(kpis);

    // ---- 1) البنود الأساسية I5:L27 ----
    const items = report.items || [];
    const itemsTable = buildYearTable({
      head: [
        [
          { label: 'البند' },
          { label: 'مجموع التبرعات', num: true },
          { label: 'مجموع المصروفات', num: true },
          { label: 'التحويلات الداخلية', num: true },
        ],
      ],
      rows: items.map((row) => [
        yLabelCell(row.label),
        yMoneyTd(row.donations),
        yMoneyTd(row.expenses),
        yMoneyTd(row.transfers),
      ]),
      total: report.itemTotal
        ? [
            yLabelCell(report.itemTotal.label),
            yMoneyTd(report.itemTotal.donations),
            yMoneyTd(report.itemTotal.expenses),
            yMoneyTd(report.itemTotal.transfers),
          ]
        : null,
    });
    box.appendChild(
      buildYearBlock(
        report.sectionTitle || 'سجل تبرعات ومصروفات البنود الأساسية',
        `من شيت Summary بداية من الخلية I5 — ${fmt(items.length)} بند`,
        itemsTable
      )
    );

    // ---- 2) بيان النفقات العامة والطوارئ / الحالات N:O و Q:R ----
    const cases = report.generalCases || [];
    const gTotals = report.generalTotals || {};
    const incVal = gTotals.income && gTotals.income.value;
    const expVal = gTotals.expense && gTotals.expense.value;
    const casesTable = buildYearTable({
      head: [
        [
          { label: 'البيان / الحالة' },
          { label: 'تبرعات (إيرادات)', num: true },
          { label: 'مصروفات', num: true },
        ],
      ],
      scroll: true,
      rows: cases.map((row) => [yLabelCell(row.label), yMoneyTd(row.income, false), yMoneyTd(row.expense, false)]),
      total: report.generalTotals
        ? [yLabelCell('الإجمالي'), yMoneyTd(gTotals.income, false), yMoneyTd(gTotals.expense, false)]
        : null,
    });
    box.appendChild(
      buildYearBlock(
        report.generalTitle || 'بيان النفقات العامة والطوارئ',
        `${fmt(cases.length)} بيان/حالة — تبرعات ${fmtCurrency(incVal)} • مصروفات ${fmtCurrency(expVal)}`,
        casesTable
      )
    );

    // ---- 3) توزيع التبرعات حسب الفئة X5:AG26 ----
    const low = report.thresholds && report.thresholds.low != null ? report.thresholds.low : 200;
    const mid = report.thresholds && report.thresholds.mid != null ? report.thresholds.mid : 500;
    const bucketRows = report.bucketRows || [];
    const bucketCells = (row) => [
      yLabelCell(row.label),
      yMoneyTd(row.low),
      yCountTd(row.lowCount, true),
      yMoneyTd(row.mid),
      yCountTd(row.midCount, true),
      yMoneyTd(row.high),
      yCountTd(row.highCount, true),
      yCountTd(row.totalCount, false),
      elNode('td', 'num' + (row.share ? '' : ' muted'), row.share || '—'),
      yMoneyTd(row.total),
    ];
    const bucketTable = buildYearTable({
      head: [
        [
          { label: 'البند', rowspan: 2 },
          { label: `تبرعات أقل من ${fmt(low)}`, colspan: 2 },
          { label: `تبرعات من ${fmt(low)} إلى ${fmt(mid)}`, colspan: 2 },
          { label: `تبرعات أكثر من ${fmt(mid)}`, colspan: 2 },
          { label: 'إجمالي العدد', rowspan: 2, num: true },
          { label: 'النسبة', rowspan: 2, num: true },
          { label: 'إجمالي التبرعات', rowspan: 2, num: true },
        ],
        [
          { label: 'المبلغ', num: true },
          { label: 'العدد', num: true },
          { label: 'المبلغ', num: true },
          { label: 'العدد', num: true },
          { label: 'المبلغ', num: true },
          { label: 'العدد', num: true },
        ],
      ],
      scroll: true,
      rows: bucketRows.map(bucketCells),
      total: report.bucketTotal ? bucketCells(report.bucketTotal) : null,
    });
    box.appendChild(
      buildYearBlock(
        'توزيع التبرعات حسب قيمة التبرع',
        'عدد وقيمة التبرعات لكل بند حسب الفئة — من شيت Summary (X5:AG26)',
        bucketTable
      )
    );

    // ---- 4) تفاصيل الحالات حسب قيمة التبرع I:O ----
    const details = report.caseDetails || [];
    const dSum = { low: 0, lowCount: 0, high500: 0, high500Count: 0, high1000: 0, high1000Count: 0 };
    details.forEach((row) => {
      dSum.low += (row.low && row.low.value) || 0;
      dSum.lowCount += toCount(row.lowCount);
      dSum.high500 += (row.high500 && row.high500.value) || 0;
      dSum.high500Count += toCount(row.high500Count);
      dSum.high1000 += (row.high1000 && row.high1000.value) || 0;
      dSum.high1000Count += toCount(row.high1000Count);
    });
    const detailTable = buildYearTable({
      head: [
        [
          { label: 'الحالة / البند', rowspan: 2 },
          { label: 'تبرعات أقل من 200', colspan: 2 },
          { label: 'تبرعات أكثر من 500', colspan: 2 },
          { label: 'تبرعات أكثر من 1000', colspan: 2 },
        ],
        [
          { label: 'المبلغ', num: true },
          { label: 'العدد', num: true },
          { label: 'المبلغ', num: true },
          { label: 'العدد', num: true },
          { label: 'المبلغ', num: true },
          { label: 'العدد', num: true },
        ],
      ],
      scroll: true,
      rows: details.map((row) => [
        yLabelCell(row.label),
        yMoneyTd(row.low, true),
        yCountTd(row.lowCount, true),
        yMoneyTd(row.high500, true),
        yCountTd(row.high500Count, true),
        yMoneyTd(row.high1000, true),
        yCountTd(row.high1000Count, true),
      ]),
      total: details.length
        ? [
            yLabelCell('المجموع'),
            yMoneyTd({ value: dSum.low }, true),
            yCountTd(String(dSum.lowCount), true),
            yMoneyTd({ value: dSum.high500 }, true),
            yCountTd(String(dSum.high500Count), true),
            yMoneyTd({ value: dSum.high1000 }, true),
            yCountTd(String(dSum.high1000Count), true),
          ]
        : null,
    });
    box.appendChild(
      buildYearBlock(
        'تفاصيل الحالات حسب قيمة التبرع',
        `أقل من 200 • أكثر من 500 • أكثر من 1000 — ${fmt(details.length)} حالة/بند — من شيت Summary`,
        detailTable
      )
    );

    box.classList.remove('hidden');
  }

  function renderYearlyMeta(report) {
    const meta = $('#yearlyMeta');
    if (!meta) return;
    const parts = [];
    if (report.periodFrom) parts.push('الفترة من ' + report.periodFrom + ' لحد دلوقتي');
    if (report.stamp) parts.push('آخر تحديث بالشيت: ' + report.stamp);
    if (!parts.length) parts.push('آخر تحديث: ' + new Date(report.generatedAt || Date.now()).toLocaleString());
    meta.textContent = parts.join(' • ');
  }

  function renderYearlyState() {
    const box = $('#yearlyState');
    const content = $('#yearlyContent');
    const printBtn = $('#btnYearlyPrint');
    if (printBtn) printBtn.disabled = !state.yearly;
    if (!box || !content) return;
    box.replaceChildren();

    if (state.yearlyLoading && !state.yearly) {
      content.classList.add('hidden');
      box.appendChild(buildStateCard('loading', 'جاري تحميل التقرير السنوي من شيت Summary…'));
      return;
    }

    if (state.yearlyError) {
      const err = state.yearlyError;
      const card = buildStateCard('error', err.message || 'تعذر تحميل التقرير السنوي');
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'btn small primary';
      retry.textContent = 'إعادة المحاولة';
      retry.addEventListener('click', () => loadYearly(true));
      card.appendChild(retry);
      box.appendChild(card);
      content.classList.toggle('hidden', !state.yearly);
      return;
    }

    content.classList.toggle('hidden', !state.yearly);
  }

  async function loadYearly(fresh) {
    if (state.yearlyLoading) return;
    state.yearlyLoading = true;
    state.yearlyError = null;
    if (fresh) state.yearly = null;

    const meta = $('#yearlyMeta');
    if (meta) meta.textContent = 'جاري تحميل التقرير السنوي…';
    const refreshBtn = $('#btnYearlyRefresh');
    if (refreshBtn) refreshBtn.disabled = true;
    if (!state.yearly) {
      const content = $('#yearlyContent');
      if (content) {
        content.replaceChildren();
        content.classList.add('hidden');
      }
    }
    renderYearlyState();

    try {
      const data = await api('/api/yearly' + (fresh ? '?fresh=1' : ''));
      state.yearly = data.report || null;
      if (state.yearly) {
        renderYearly(state.yearly);
        renderYearlyMeta(state.yearly);
      } else if (meta) {
        meta.textContent = '';
      }
    } catch (err) {
      state.yearlyError = err;
      if (meta) meta.textContent = 'تعذر تحميل التقرير السنوي';
    } finally {
      state.yearlyLoading = false;
      if (refreshBtn) refreshBtn.disabled = false;
      renderYearlyState();
    }
  }

  // ---------- Qard Hasan (loan sheet) ----------
  const LOAN_TYPE_META = {
    donation: {
      hint: 'بيتسجل في عمود «حركة الرصيد الإضافي» بالموجب (تبرع داخل لمشروع القرض الحسن).',
      needsBorrower: false,
      needsAmount: true,
      needsNote: true,
    },
    loan: {
      hint: 'بيتسجل بالسالب على المقترض وفي عمود الحركة مع بعض (سحب من الصندوق). لو المقترض جديد اختار «＋ مقترض جديد…» وهيتضاف عمود باسمه.',
      needsBorrower: true,
      needsAmount: true,
      needsNote: true,
    },
    installment: {
      hint: 'بيتسجل بالموجب على المقترض في عمود الشهر، وبيزود رصيد الصندوق تلقائياً.',
      needsBorrower: true,
      needsAmount: true,
      needsNote: true,
    },
    borrower: {
      hint: 'بيضيف عمود جديد باسم المقترض وتليفونه في شيت loan.',
      needsBorrower: false,
      needsAmount: false,
      needsNote: false,
    },
  };

  function loanMoney(value) {
    const n = round2(Number(value) || 0);
    return (n < 0 ? '-' : '') + fmt(Math.abs(n)) + ' ج.م';
  }

  function renderLoansState() {
    const box = $('#loansState');
    const content = $('#loansContent');
    const printBtn = $('#btnLoansPrint');
    if (printBtn) printBtn.disabled = !state.loans;
    if (!box || !content) return;
    box.replaceChildren();

    if (state.loansLoading && !state.loans) {
      content.classList.add('hidden');
      box.appendChild(buildStateCard('loading', 'جاري تحميل بيانات القرض الحسن من شيت loan…'));
      return;
    }

    if (state.loansError && !state.loans) {
      content.classList.add('hidden');
      const err = state.loansError;
      const card = buildStateCard('error', err.message || 'تعذر تحميل بيانات القرض الحسن');
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'btn small primary';
      retry.textContent = 'إعادة المحاولة';
      retry.addEventListener('click', () => loadLoans(true));
      card.appendChild(retry);
      box.appendChild(card);
      return;
    }

    content.classList.toggle('hidden', !state.loans);
  }

  function renderLoansMeta(report) {
    const meta = $('#loansMeta');
    if (!meta) return;
    const parts = [];
    parts.push('آخر تحديث: ' + (report.updatedAt || new Date(report.generatedAt || Date.now()).toLocaleString()));
    const t = report.totals || {};
    parts.push(`${fmt(t.borrowerCount || 0)} مقترض • ${fmt(t.settledCount || 0)} مسدد`);
    if (report.source === 'ledger') parts.push('المصدر: LoanLedger');
    meta.textContent = parts.join(' • ');
  }

  function renderLoans(report) {
    const box = $('#loansContent');
    if (!box) return;
    box.replaceChildren();

    const t = report.totals || {};
    const borrowers = Array.isArray(report.borrowers) ? report.borrowers : [];
    const months = Array.isArray(report.months) ? report.months : [];

    // ---- الرصيد ----
    const hero = elNode('section', 'loan-hero');
    hero.appendChild(elNode('span', 'loan-hero-label', 'رصيد القرض الحسن (الصندوق)'));
    const heroVal = elNode('span', 'loan-hero-value');
    heroVal.appendChild(elNode('bdi', '', fmt(t.fundBalance || 0)));
    heroVal.appendChild(elNode('small', '', 'ج.م'));
    hero.appendChild(heroVal);
    const opening = Number(t.openingBalance) || 0;
    hero.appendChild(
      elNode(
        'span',
        'loan-hero-formula',
        Math.abs(opening) > 0.005
          ? `الرصيد = رصيد افتتاحي (${loanMoney(opening)}) + صافي الحركة (${loanMoney(t.netFundMovement)}) + الأقساط المحصلة (${loanMoney(t.totalPaid)})`
          : `الرصيد = صافي حركة الرصيد الإضافي (${loanMoney(t.netFundMovement)}) + الأقساط المحصلة (${loanMoney(t.totalPaid)})`
      )
    );
    hero.appendChild(
      elNode(
        'span',
        'loan-hero-formula',
        `إجمالي أصول الصندوق (الرصيد + المتبقي لدى المقترضين): ${loanMoney(t.fundAssets)} • ${fmt(t.activeCount || 0)} مقترض عليهم متبقي`
      )
    );
    if (
      report.balance &&
      typeof report.balance.sheetValue === 'number' &&
      Math.abs(report.balance.sheetValue - (t.fundBalance || 0)) > 0.005
    ) {
      hero.appendChild(
        elNode('span', 'loan-hero-formula', `قيمة خلية الرصيد في الشيت: ${loanMoney(report.balance.sheetValue)}`)
      );
    }
    box.appendChild(hero);

    // ---- KPIs ----
    const kpis = elNode('div', 'kpi-grid');
    const addKpi = (label, value, cls, hint, negative) => {
      const card = elNode('div', 'kpi-card ' + cls + (negative ? ' neg' : ''));
      card.appendChild(elNode('span', 'kpi-label', label));
      const val = elNode('span', 'kpi-value');
      val.appendChild(elNode('bdi', '', fmt(value)));
      val.appendChild(elNode('small', '', 'ج.م'));
      card.appendChild(val);
      if (hint) card.appendChild(elNode('span', 'kpi-hint', hint));
      kpis.appendChild(card);
    };
    addKpi('إجمالي القروض المصروفة', t.totalBorrowed, 'k-loan', 'مجموع القروض المسجلة على المقترضين');
    addKpi('إجمالي الأقساط المحصلة', t.totalPaid, 'k-paid', 'مجموع المدفوعات في أعمدة المقترضين');
    addKpi(
      'المتبقي لدى المقترضين',
      t.totalOutstanding,
      'k-out',
      'قروض مصروفة − أقساط محصلة',
      (t.totalOutstanding || 0) < 0
    );
    addKpi(
      'صافي حركة الرصيد الإضافي',
      t.netFundMovement,
      'k-fund',
      `تبرعات ${fmt(t.totalDonations)} − مسحوبات ${fmt(t.totalWithdrawals)}`,
      (t.netFundMovement || 0) < 0
    );
    box.appendChild(kpis);

    // ---- ملاحظات التدقيق ----
    const checks = Array.isArray(report.checks) ? report.checks : [];
    if (checks.length) {
      const wrap = elNode('div', 'loan-checks');
      checks.forEach((c) => {
        const card = elNode('div', 'loan-check ' + (c.level === 'info' ? 'info' : 'warn'));
        card.appendChild(elNode('span', 'loan-check-ico', c.level === 'info' ? 'ℹ️' : '⚠️'));
        const body = elNode('div', 'loan-check-body');
        body.appendChild(elNode('b', '', c.title || 'ملاحظة'));
        body.appendChild(elNode('span', '', c.text || ''));
        card.appendChild(body);
        wrap.appendChild(card);
      });
      box.appendChild(wrap);
    }

    // ---- المقترضون ----
    const bBlock = elNode('section', 'year-block');
    const bHead = elNode('div', 'year-block-head');
    bHead.appendChild(elNode('h3', '', `المقترضون (${fmt(borrowers.length)})`));
    bHead.appendChild(
      elNode('p', 'year-block-sub', 'اضغط على أي مقترض لعرض كل حركاته. النسبة = المدفوع ÷ إجمالي القرض.')
    );
    bBlock.appendChild(bHead);

    const grid = elNode('div', 'borrower-grid');
    borrowers.forEach((b) => {
      const det = document.createElement('details');
      det.className = 'borrower-card' + (b.settled ? ' settled' : '');

      const summary = document.createElement('summary');
      summary.appendChild(elNode('span', 'borrower-avatar', String(b.name || '؟').trim().charAt(0) || '؟'));

      const main = elNode('span', 'borrower-main');
      main.appendChild(elNode('span', 'borrower-name', b.name || 'بدون اسم'));
      main.appendChild(elNode('span', 'borrower-phone', b.phone || 'بدون رقم'));

      const track = elNode('span', 'progress-track');
      track.setAttribute('role', 'progressbar');
      track.setAttribute('aria-valuemin', '0');
      track.setAttribute('aria-valuemax', '100');
      track.setAttribute('aria-valuenow', String(b.progress || 0));
      const fill = elNode('span', 'progress-fill');
      fill.style.width = Math.max(0, Math.min(100, Number(b.progress) || 0)) + '%';
      track.appendChild(fill);
      main.appendChild(track);
      main.appendChild(
        elNode(
          'span',
          'borrower-progress-text',
          b.borrowed > 0
            ? `سدد ${fmt(b.paid)} من ${fmt(b.borrowed)} (${fmt(b.progress)}%)`
            : 'مفيش قروض مسجلة'
        )
      );
      summary.appendChild(main);

      const side = elNode('span', 'borrower-side');
      const noActivity = !(b.borrowed > 0) && !(b.paid > 0);
      if (b.settled) {
        side.appendChild(elNode('span', 'borrower-badge ok', 'مسدد بالكامل'));
        side.appendChild(elNode('span', 'borrower-remaining-label', 'مفيش متبقي'));
      } else if (noActivity) {
        side.appendChild(elNode('span', 'borrower-badge', 'مفيش حركات'));
        side.appendChild(elNode('span', 'borrower-remaining-label', 'لسه مفيش قرض'));
      } else {
        side.appendChild(elNode('span', 'borrower-remaining', fmt(Math.max(0, b.remaining || 0)) + ' ج.م'));
        side.appendChild(elNode('span', 'borrower-remaining-label', (b.remaining || 0) < 0 ? 'دفع زيادة' : 'متبقي عليه'));
      }
      summary.appendChild(side);
      det.appendChild(summary);

      const body = elNode('div', 'borrower-body');
      const stats = elNode('div', 'borrower-stats');
      [
        ['إجمالي القرض', fmt(b.borrowed)],
        ['المدفوع', fmt(b.paid)],
        [(b.remaining || 0) < 0 ? 'دفع زيادة' : 'المتبقي (مستحق)', fmt(Math.abs(b.remaining || 0))],
        ['نسبة السداد', fmt(b.progress) + '%'],
      ].forEach(([label, val]) => {
        const cell = elNode('div', '');
        cell.appendChild(elNode('span', '', label));
        cell.appendChild(elNode('b', '', val));
        stats.appendChild(cell);
      });
      body.appendChild(stats);

      const txList = elNode('ul', 'borrower-tx');
      (b.transactions || []).forEach((tx) => {
        const li = elNode('li', '');
        li.appendChild(elNode('span', 'tx-month', tx.label));
        li.appendChild(elNode('span', 'tx-type', tx.amount < 0 ? 'قرض' : 'قسط'));
        li.appendChild(
          elNode('span', 'tx-amt ' + (tx.amount < 0 ? 'neg' : 'pos'), (tx.amount > 0 ? '+' : '') + fmt(tx.amount))
        );
        txList.appendChild(li);
      });
      if (!(b.transactions || []).length) txList.appendChild(elNode('li', 'tx-empty', 'مفيش حركات'));
      body.appendChild(txList);
      det.appendChild(body);
      grid.appendChild(det);
    });
    bBlock.appendChild(grid);
    box.appendChild(bBlock);

    // ---- الحركة الشهرية ----
    const activeMonths = months.filter(
      (m) => Math.abs(m.fundMovement) > 0.005 || Math.abs(m.loansGiven) > 0.005 || Math.abs(m.installments) > 0.005
    );
    const numTd = (v, zeroAsDash, signed) => {
      const n = round2(v);
      const muted = zeroAsDash && Math.abs(n) < 0.005;
      const cls = 'num' + (muted ? ' muted' : '') + (!muted && n < 0 ? ' neg' : '');
      const text = muted ? '—' : (signed && n > 0 ? '+' : '') + fmt(n);
      return elNode('td', cls, text);
    };
    const monthTable = buildYearTable({
      head: [
        [
          { label: 'الشهر' },
          { label: 'حركة الرصيد الإضافي', num: true },
          { label: 'قروض مصروفة', num: true },
          { label: 'أقساط محصلة', num: true },
          { label: 'صافي الشهر', num: true },
          { label: 'الرصيد التراكمي', num: true },
        ],
      ],
      scroll: true,
      rows: activeMonths.map((m) => [
        elNode('td', 'lbl', m.label),
        numTd(m.fundMovement, true, true),
        numTd(m.loansGiven, true, false),
        numTd(m.installments, true, false),
        numTd(m.cashChange, false, true),
        numTd(m.runningBalance, false, false),
      ]),
      total: [
        elNode('td', 'lbl', 'الإجمالي'),
        numTd(t.netFundMovement, false, true),
        numTd(t.totalBorrowed, false, false),
        numTd(t.totalPaid, false, false),
        numTd(t.fundBalance, false, false),
        numTd(t.fundBalance, false, false),
      ],
    });
    box.appendChild(
      buildYearBlock(
        'الحركة الشهرية',
        'حركة الرصيد الإضافي: موجب = تبرع، سالب = سحب. «صافي الشهر» = الحركة الإضافية + الأقساط المحصلة. القروض المصروفة هنا من أعمدة المقترضين. اسحب الجدول أفقياً لرؤية باقي الأعمدة.',
        monthTable
      )
    );

    box.classList.remove('hidden');
  }

  async function loadLoans(fresh) {
    if (state.loansLoading) return;
    state.loansLoading = true;
    state.loansError = null;
    if (fresh) state.loans = null;

    const meta = $('#loansMeta');
    if (meta) meta.textContent = 'جاري تحميل بيانات القرض الحسن…';
    const refreshBtn = $('#btnLoansRefresh');
    if (refreshBtn) refreshBtn.disabled = true;
    if (!state.loans) {
      const content = $('#loansContent');
      if (content) {
        content.replaceChildren();
        content.classList.add('hidden');
      }
    }
    renderLoansState();

    try {
      const data = await api('/api/loans');
      state.loans = data.report || null;
      if (state.loans) {
        renderLoans(state.loans);
        renderLoansMeta(state.loans);
      } else if (meta) {
        meta.textContent = '';
      }
    } catch (err) {
      state.loansError = err;
      if (meta) meta.textContent = 'تعذر تحميل بيانات القرض الحسن';
      if (err.code === 'setup_required') showSetupBanner('setup');
    } finally {
      state.loansLoading = false;
      if (refreshBtn) refreshBtn.disabled = false;
      renderLoansState();
    }
  }

  function printLoans() {
    if (!state.loans) {
      toast('حمّل بيانات القرض الأول', 'error');
      return;
    }
    const reopened = [];
    document.querySelectorAll('.borrower-card').forEach((det) => {
      if (det.tagName === 'DETAILS' && !det.open) {
        det.open = true;
        reopened.push(det);
      }
    });
    const cleanup = () => {
      reopened.forEach((det) => {
        det.open = false;
      });
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    window.setTimeout(cleanup, 1500);
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  // بيانات صورة واتساب: نفس الإجمالي الظاهر في الصورة والرسالة المشتركة.
  function getLoansDueImageData(report) {
    const all = Array.isArray(report && report.borrowers) ? report.borrowers : [];
    const due = all
      .filter((b) => Number(b && b.remaining) > 0.005)
      .sort((a, b) => Number(b.remaining) - Number(a.remaining));
    return {
      due,
      totalDue: round2(due.reduce((sum, b) => sum + Number(b.remaining || 0), 0)),
      fundBalance: round2(Number(report && report.totals && report.totals.fundBalance) || 0),
    };
  }

  // صورة واتساب: أسماء المقترضين والمبالغ المستحقة عليهم
  function buildLoansDueCanvas(report) {
    const W = 1080;
    const M = 56;
    const fontFamily = "Cairo, 'Segoe UI', Tahoma, Arial, sans-serif";
    const font = (weight, size) => `${weight} ${size}px ${fontFamily}`;
    const t = report.totals || {};
    const { due, totalDue, fundBalance } = getLoansDueImageData(report);

    const headerH = 282;
    const cardTop = headerH - 42;
    const cardH = 152;
    const listTop = cardTop + cardH + 34;
    const rowH = 104;
    const rowGap = 16;
    const listH = due.length ? due.length * rowH + (due.length - 1) * rowGap : rowH;
    const barGap = 40;
    const barH = 122;
    const footerH = 104;
    const H = listTop + listH + barGap + barH + footerH;

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas unsupported');

    // الخلفية
    ctx.fillStyle = '#f7f3e8';
    ctx.fillRect(0, 0, W, H);

    // الهيدر
    const grad = ctx.createLinearGradient(0, 0, W, headerH);
    grad.addColorStop(0, '#0b5c56');
    grad.addColorStop(1, '#12857b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, headerH + 20);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.arc(W - 40, 10, 180, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(40, 250, 130, 0, Math.PI * 2);
    ctx.fill();

    const rtl = (text, x, y, opts) => {
      const o = opts || {};
      ctx.save();
      ctx.direction = 'rtl';
      ctx.textAlign = o.align || 'right';
      ctx.textBaseline = o.baseline || 'alphabetic';
      ctx.font = o.font || font(600, 30);
      ctx.fillStyle = o.color || '#ffffff';
      if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
      ctx.fillText(text, x, y);
      ctx.restore();
    };

    // المبلغ على يمين نقطة معينة وبعده العملة على الشمال
    const amountAtRight = (numText, rightX, y, opts) => {
      const o = opts || {};
      ctx.save();
      ctx.font = o.font || font(900, 48);
      const numW = ctx.measureText(String(numText)).width;
      ctx.direction = 'ltr';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = o.color || '#b91c1c';
      ctx.fillText(String(numText), rightX, y);
      ctx.font = o.unitFont || font(700, 24);
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.fillStyle = o.unitColor || '#7b8a84';
      ctx.fillText(o.unit || 'ج.م', rightX - numW - 10, y);
      ctx.restore();
    };

    const now = new Date();
    const dateTxt = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;

    rtl('اصنع خيراً', W - M, 72, { font: font(700, 30), color: 'rgba(255,255,255,0.9)' });
    rtl('المبالغ المستحقة', W - M, 148, { font: font(900, 68) });
    rtl('مشروع القرض الحسن — رصيد الصندوق والمستحق على المقترضين', W - M, 202, {
      font: font(600, 26),
      color: 'rgba(255,255,255,0.88)',
    });

    // تاريخ التقرير (pill)
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRectPath(ctx, M, 58, 238, 64, 32);
    ctx.fill();
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = font(700, 29);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(dateTxt, M + 119, 91);
    ctx.restore();

    // كارت الإجمالي: المستحق على المقترضين + رصيد الصندوق
    ctx.save();
    ctx.shadowColor = 'rgba(20, 40, 35, 0.14)';
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = '#ffffff';
    roundRectPath(ctx, M, cardTop, W - 2 * M, cardH, 26);
    ctx.fill();
    ctx.restore();

    // فاصل بين العمودين
    ctx.save();
    ctx.strokeStyle = '#e3ebe8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2, cardTop + 28);
    ctx.lineTo(W / 2, cardTop + cardH - 28);
    ctx.stroke();
    ctx.restore();

    rtl('إجمالي المستحق على المقترضين', W - M - 32, cardTop + 48, {
      font: font(700, 28),
      color: '#5b6a64',
    });
    amountAtRight(fmt(round2(totalDue)), W - M - 32, cardTop + 112, {
      font: font(900, 54),
      color: '#0f766e',
      unitFont: font(700, 26),
      unitColor: '#0f766e',
    });

    const fundColor = fundBalance < -0.005 ? '#b91c1c' : '#15803d';
    rtl('رصيد الصندوق المتاح', W / 2 - 34, cardTop + 48, {
      font: font(700, 28),
      color: '#5b6a64',
    });
    amountAtRight(fmt(round2(fundBalance)), W / 2 - 34, cardTop + 112, {
      font: font(900, 54),
      color: fundColor,
      unitFont: font(700, 26),
      unitColor: fundColor,
    });

    // قائمة المقترضين
    let y = listTop;
    if (!due.length) {
      ctx.save();
      ctx.shadowColor = 'rgba(20, 40, 35, 0.10)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#ffffff';
      roundRectPath(ctx, M, y, W - 2 * M, rowH, 24);
      ctx.fill();
      ctx.restore();
      rtl('مفيش مبالغ مستحقة حاليًا — كل القروض مسددة', W / 2, y + rowH / 2 + 10, {
        align: 'center',
        font: font(800, 34),
        color: '#15803d',
      });
    } else {
      due.forEach((b) => {
        ctx.save();
        ctx.shadowColor = 'rgba(20, 40, 35, 0.10)';
        ctx.shadowBlur = 22;
        ctx.shadowOffsetY = 8;
        ctx.fillStyle = '#ffffff';
        roundRectPath(ctx, M, y, W - 2 * M, rowH, 24);
        ctx.fill();
        ctx.restore();

        const cx = W - M - 56;
        const cy = y + rowH / 2;
        ctx.save();
        ctx.fillStyle = '#e3f3ef';
        ctx.beginPath();
        ctx.arc(cx, cy, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0b5c56';
        ctx.font = font(800, 36);
        ctx.direction = 'rtl';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(b.name || '؟').trim().charAt(0) || '؟', cx, cy + 2);
        ctx.restore();

        const nameX = cx - 54;
        ctx.save();
        ctx.font = font(800, 38);
        const rawName = String(b.name || 'بدون اسم');
        const maxNameW = nameX - (M + 360);
        let fitted = rawName;
        if (ctx.measureText(fitted).width > maxNameW) {
          while (fitted.length > 1 && ctx.measureText(fitted + '…').width > maxNameW) {
            fitted = fitted.slice(0, -1);
          }
          fitted += '…';
        }
        rtl(fitted, nameX, y + 50, { font: font(800, 38), color: '#1f2a27' });
        ctx.restore();

        if (b.phone) {
          ctx.save();
          ctx.direction = 'ltr';
          ctx.textAlign = 'right';
          ctx.textBaseline = 'alphabetic';
          ctx.font = font(600, 25);
          ctx.fillStyle = '#7b8a84';
          ctx.fillText(String(b.phone), nameX, y + 84);
          ctx.restore();
        } else {
          rtl('متبقي عليه', nameX, y + 84, { font: font(600, 25), color: '#7b8a84' });
        }

        amountAtRight(fmt(round2(b.remaining)), M + 320, y + rowH / 2 + 16, {
          font: font(800, 44),
          color: '#b91c1c',
          unitFont: font(700, 24),
          unitColor: '#7b8a84',
        });

        y += rowH + rowGap;
      });
    }

    // شريط الإجمالي
    const barY = listTop + listH + barGap;
    const barGrad = ctx.createLinearGradient(M, barY, W - M, barY + barH);
    barGrad.addColorStop(0, '#0b5c56');
    barGrad.addColorStop(1, '#14958a');
    ctx.fillStyle = barGrad;
    roundRectPath(ctx, M, barY, W - 2 * M, barH, 26);
    ctx.fill();
    rtl('الإجمالي المستحق', W - M - 34, barY + 56, { font: font(800, 34), color: '#ffffff' });
    rtl(
      `مقترضين عليهم متبقي: ${fmt(due.length)}  •  مسددون بالكامل: ${fmt(t.settledCount || 0)}`,
      W - M - 34,
      barY + 94,
      {
        font: font(600, 25),
        color: 'rgba(255,255,255,0.88)',
      }
    );
    amountAtRight(fmt(round2(totalDue)), M + 430, barY + 80, {
      font: font(900, 54),
      color: '#ffffff',
      unitFont: font(700, 26),
      unitColor: 'rgba(255,255,255,0.88)',
    });

    // الفوتر
    const footY = barY + barH + 54;
    rtl('اصنع خيراً <> تجد الخير أينما كان', W / 2, footY, {
      align: 'center',
      font: font(700, 28),
      color: '#7b8a84',
    });
    rtl('تم التصدير من تطبيق اصنع خيراً', W / 2, footY + 40, {
      align: 'center',
      font: font(600, 22),
      color: '#9aa6a1',
    });

    return canvas;
  }

  async function shareLoansDueImage() {
    if (!state.loans) {
      toast('حمّل بيانات القرض الأول', 'error');
      return;
    }
    const btn = $('#btnLoansWhatsapp');
    if (btn) btn.disabled = true;
    try {
      if (document.fonts && document.fonts.ready) {
        try {
          await document.fonts.ready;
        } catch (err) {
          /* ignore */
        }
      }
      const canvas = buildLoansDueCanvas(state.loans);
      const { totalDue, fundBalance } = getLoansDueImageData(state.loans);
      const shareText = [
        'مشروع القرض الحسن',
        `رصيد الصندوق: ${loanMoney(fundBalance)}`,
        `إجمالي المستحق على المقترضين: ${loanMoney(totalDue)}`,
      ].join('\n');
      const blob = await canvasToBlob(canvas);
      const filename = `مستحق-القرض-الحسن-${todayISO()}.png`;
      const file = new File([blob], filename, { type: 'image/png' });

      if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
        try {
          await navigator.share({
            files: [file],
            title: 'المبالغ المستحقة — القرض الحسن',
            text: shareText,
          });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      showShareOverlay(canvas.toDataURL('image/png'), {
        title: 'صورة المستحقات جاهزة',
        note: 'اضغط مطوّلاً على الصورة عشان تنسخها أو تشاركها على واتساب، أو نزّلها من الزرار تحت.',
        filename,
      });
    } catch (err) {
      toast('تعذر تجهيز صورة المستحقات', 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function fillLoanBorrowerSelect(type) {
    const select = $('#loanBorrower');
    if (!select) return;
    const current = select.value;
    select.replaceChildren();
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'اختر المقترض…';
    select.appendChild(placeholder);

    const borrowers = (state.loans && state.loans.borrowers) || [];
    borrowers.forEach((b) => {
      const opt = document.createElement('option');
      opt.value = b.name;
      opt.textContent = b.name + (b.phone ? ` — ${b.phone}` : '');
      select.appendChild(opt);
    });
    if (type === 'loan') {
      const opt = document.createElement('option');
      opt.value = '__new__';
      opt.textContent = '＋ مقترض جديد…';
      select.appendChild(opt);
    }
    if (current === '__new__' && type === 'loan') select.value = '__new__';
    else if (borrowers.some((b) => b.name === current)) select.value = current;
  }

  function syncLoanForm() {
    const type = ($('#loanType') && $('#loanType').value) || 'installment';
    const meta = LOAN_TYPE_META[type] || LOAN_TYPE_META.installment;
    const hint = $('#loanTypeHint');
    if (hint) hint.textContent = meta.hint;

    fillLoanBorrowerSelect(type);
    const selectWrap = $('#loanBorrowerSelectWrap');
    const newWrap = $('#loanNewBorrowerWrap');
    const amountWrap = $('#loanAmountWrap');
    const noteWrap = $('#loanNoteWrap');
    if (selectWrap) selectWrap.classList.toggle('hidden', !meta.needsBorrower);

    const select = $('#loanBorrower');
    const isNew = meta.needsBorrower && (!select || select.value === '__new__');
    if (newWrap) newWrap.classList.toggle('hidden', !(type === 'borrower' || isNew));
    if (amountWrap) amountWrap.classList.toggle('hidden', !meta.needsAmount);
    if (noteWrap) noteWrap.classList.toggle('hidden', !meta.needsNote);

    const errBox = $('#loanFormError');
    if (errBox) {
      errBox.textContent = '';
      errBox.classList.add('hidden');
    }
    ['#loanAmount', '#loanNewName', '#loanDate', '#loanBorrower'].forEach((sel) => {
      const inp = $(sel);
      if (inp) inp.classList.remove('invalid');
    });
  }

  function openLoanEntry() {
    if (!state.loans) {
      if (!state.loansLoading) loadLoans(false);
      toast('بيانات القرض لسه بتتحمل… جرب تاني بعد لحظة');
      return;
    }
    const overlay = $('#loanEntryOverlay');
    if (!overlay) return;

    const setVal = (sel, val) => {
      const el = $(sel);
      if (el) el.value = val;
    };
    setVal('#loanDate', todayISO());
    setVal('#loanAmount', '');
    setVal('#loanNote', '');
    setVal('#loanNewName', '');
    setVal('#loanNewPhone', '');
    setVal('#loanType', 'installment');
    setVal('#loanBorrower', '');

    syncLoanForm();
    overlay.classList.remove('hidden');
    document.body.classList.add('has-dialog');
    window.setTimeout(() => {
      const sheet = $('#loanEntrySheet');
      if (sheet) sheet.focus({ preventScroll: true });
    }, 30);
  }

  function closeLoanEntry(force) {
    if (state.loanSending && !force) return;
    const overlay = $('#loanEntryOverlay');
    if (!overlay || overlay.classList.contains('hidden')) return;
    overlay.classList.add('hidden');
    const anyOpen =
      !$('#reviewOverlay').classList.contains('hidden') ||
      !$('#successOverlay').classList.contains('hidden') ||
      !$('#shareOverlay').classList.contains('hidden');
    document.body.classList.toggle('has-dialog', anyOpen);
  }

  async function submitLoanEntry() {
    if (state.loanSending) return;
    const type = ($('#loanType') && $('#loanType').value) || 'installment';
    const meta = LOAN_TYPE_META[type] || LOAN_TYPE_META.installment;
    const errBox = $('#loanFormError');

    const showErr = (msg, sel) => {
      if (errBox) {
        errBox.textContent = msg;
        errBox.classList.remove('hidden');
      }
      if (sel) {
        const inp = $(sel);
        if (inp) {
          inp.classList.add('invalid');
          if (inp.focus) inp.focus({ preventScroll: true });
        }
      }
      toast(msg, 'error');
    };

    const date = ($('#loanDate') && $('#loanDate').value) || '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      showErr('اختر تاريخ صحيح.', '#loanDate');
      return;
    }

    let amount = 0;
    if (meta.needsAmount) {
      const v = toNum($('#loanAmount') && $('#loanAmount').value);
      if (v === null || v <= 0) {
        showErr('اكتب مبلغ أكبر من صفر.', '#loanAmount');
        return;
      }
      amount = round2(v);
    }

    const payload = {
      date,
      type,
      amount,
      note: String(($('#loanNote') && $('#loanNote').value) || '').trim(),
    };

    if (type === 'borrower') {
      payload.borrowerName = String(($('#loanNewName') && $('#loanNewName').value) || '')
        .replace(/\s+/g, ' ')
        .trim();
      payload.phone = String(($('#loanNewPhone') && $('#loanNewPhone').value) || '').trim();
      if (!payload.borrowerName) {
        showErr('اكتب اسم المقترض.', '#loanNewName');
        return;
      }
    } else if (meta.needsBorrower) {
      const selVal = ($('#loanBorrower') && $('#loanBorrower').value) || '';
      if (!selVal) {
        showErr('اختر المقترض.', '#loanBorrower');
        return;
      }
      if (selVal === '__new__') {
        payload.borrowerName = String(($('#loanNewName') && $('#loanNewName').value) || '')
          .replace(/\s+/g, ' ')
          .trim();
        payload.phone = String(($('#loanNewPhone') && $('#loanNewPhone').value) || '').trim();
        if (!payload.borrowerName) {
          showErr('اكتب اسم المقترض الجديد.', '#loanNewName');
          return;
        }
      } else {
        payload.borrowerName = selVal;
        const found = (state.loans.borrowers || []).find((b) => b.name === selVal);
        payload.phone = found ? found.phone || '' : '';
      }
    }

    const btn = $('#loanSubmit');
    const original = btn ? btn.textContent : '';
    state.loanSending = true;
    if (btn) {
      btn.disabled = true;
      btn.replaceChildren();
      btn.append(span('spinner'), document.createTextNode(' جاري التسجيل…'));
    }
    if (errBox) {
      errBox.textContent = '';
      errBox.classList.add('hidden');
    }

    try {
      const data = await api('/api/loans', { method: 'POST', body: JSON.stringify(payload) });
      state.loanSending = false;
      closeLoanEntry(true);
      toast(data.message || 'تم تسجيل حركة القرض الحسن', 'ok');
      await loadLoans(true);
    } catch (err) {
      state.loanSending = false;
      if (err.code === 'setup_required') showSetupBanner('setup');
      showErr(err.message || 'تعذر تسجيل الحركة');
    } finally {
      state.loanSending = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = original;
      }
    }
  }

  // ---------- Split config ----------
  function renderConfig() {
    if (!state.configDraft) {
      state.configDraft = rulesForDisplay().map((r) => ({
        key: r.key,
        percent: Number(r.percent) || 0,
      }));
    }
    const box = $('#configRows');
    box.replaceChildren();

    state.configDraft.forEach((rule, idx) => {
      const row = span('rule-row');

      const select = document.createElement('select');
      select.className = 'rule-select';
      select.setAttribute('aria-label', 'بند التقسيمة');
      Object.keys(ITEMS).forEach((key) => {
        const opt = document.createElement('option');
        opt.value = key;
        opt.textContent = ITEMS[key].label;
        if (key === rule.key) opt.selected = true;
        select.appendChild(opt);
      });
      if (!ITEMS[rule.key]) {
        const opt = document.createElement('option');
        opt.value = rule.key;
        opt.textContent = rule.key;
        opt.selected = true;
        select.appendChild(opt);
      }
      select.addEventListener('change', () => {
        state.configDraft[idx].key = select.value;
      });

      const pctWrap = span('pct-wrap');
      const pct = document.createElement('input');
      pct.type = 'text';
      pct.inputMode = 'decimal';
      pct.className = 'rule-pct';
      pct.value = String(rule.percent);
      pct.setAttribute('aria-label', 'النسبة %');
      pct.addEventListener('input', () => {
        pct.classList.remove('invalid');
        const n = toNum(pct.value);
        state.configDraft[idx].percent = n === null || n < 0 ? 0 : round2(n);
        updateConfigTotal();
      });
      pctWrap.append(pct, span('pct-sign', '%'));

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'rule-del';
      del.textContent = 'حذف';
      del.setAttribute('aria-label', 'حذف البند');
      del.addEventListener('click', () => {
        state.configDraft.splice(idx, 1);
        renderConfig();
      });

      row.append(select, pctWrap, del);
      box.appendChild(row);
    });

    updateConfigTotal();
  }

  function updateConfigTotal() {
    const total = (state.configDraft || []).reduce((sum, r) => sum + (Number(r.percent) || 0), 0);
    const el = $('#configTotal');
    if (!el) return;
    const ok = Math.round(total * 100) / 100 === 100;
    el.textContent = `المجموع: ${fmt(total)}%`;
    el.classList.toggle('ok', ok);
    el.classList.toggle('bad', !ok);
  }

  function addConfigRule() {
    if (!state.configDraft) renderConfig();
    const used = new Set(state.configDraft.map((r) => r.key));
    const freeKey = Object.keys(ITEMS).find((key) => !used.has(key));
    if (!freeKey) {
      toast('كل البنود مضافة بالفعل', 'error');
      return;
    }
    state.configDraft.push({ key: freeKey, percent: 0 });
    renderConfig();
    const inputs = document.querySelectorAll('.rule-pct');
    const last = inputs[inputs.length - 1];
    if (last) last.focus({ preventScroll: true });
  }

  async function saveConfig() {
    const rules = (state.configDraft || [])
      .filter((r) => r.key)
      .map((r) => ({ key: r.key, percent: Number(r.percent) || 0 }));

    if (!rules.length) {
      toast('أضف بند واحد على الأقل للتقسيمة', 'error');
      return;
    }
    const seen = new Set();
    for (const r of rules) {
      if (seen.has(r.key)) {
        toast('فيه بند مكرر في التقسيمة', 'error');
        return;
      }
      seen.add(r.key);
    }
    const total = rules.reduce((sum, r) => sum + r.percent, 0);
    if (Math.round(total * 100) / 100 !== 100) {
      toast(`مجموع النسب لازم يساوي 100% (الحالي ${fmt(total)}%)`, 'error');
      return;
    }

    const btn = $('#btnSaveConfig');
    const original = btn.textContent;
    btn.disabled = true;
    btn.replaceChildren();
    btn.append(span('spinner'), document.createTextNode(' جاري الحفظ…'));

    try {
      const data = await api('/api/config', { method: 'POST', body: JSON.stringify({ rules }) });
      const saved = normalizeRules(data.rules);
      if (saved.length) {
        state.rules = saved;
        saveRulesCache();
        updateSplitPreview();
      }
      state.configDraft = null;
      renderConfig();
      toast(data.message || 'تم حفظ إعدادات التقسيمة', 'ok');
    } catch (err) {
      if (err.code === 'setup_required') showSetupBanner('setup');
      toast(err.message || 'تعذر حفظ التقسيمة', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = original;
    }
  }

  // ---------- Events ----------
  function bindEvents() {
    $('#entryDate').addEventListener('change', (e) => setDate(e.target.value));
    $('#btnToday').addEventListener('click', () => setDate(todayISO()));
    $('#btnYesterday').addEventListener('click', () => setDate(addDaysISO(todayISO(), -1)));

    const searchInput = $('#itemSearch');
    const syncSearch = () => {
      state.searchQuery = searchInput.value;
      $('#itemSearchClear').classList.toggle('hidden', !searchInput.value);
      applyFilters();
    };
    searchInput.addEventListener('input', syncSearch);
    searchInput.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !searchInput.value) return;
      e.preventDefault();
      searchInput.value = '';
      syncSearch();
    });
    $('#itemSearchClear').addEventListener('click', () => {
      searchInput.value = '';
      syncSearch();
      searchInput.focus({ preventScroll: true });
    });
    $('#btnResetFilters').addEventListener('click', resetFilters);

    $('#btnManageItems').addEventListener('click', openManage);
    $('#manageClose').addEventListener('click', closeManage);
    $('#btnManageDone').addEventListener('click', closeManage);
    $('#btnShowAllItems').addEventListener('click', showAllItems);
    $('#manageOverlay').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) closeManage();
    });

    $('#btnClearAll').addEventListener('click', () => {
      if (!state.entries.length) return;
      if (window.confirm('هل تريد تفريغ كل البنود المدخلة؟')) {
        clearEntries();
        toast('تم تفريغ البنود');
      }
    });

    $('#btnReview').addEventListener('click', openReview);
    $('#reviewClose').addEventListener('click', () => closeReview());
    $('#reviewBack').addEventListener('click', () => closeReview());
    $('#reviewConfirm').addEventListener('click', confirmReview);
    $('#reviewOverlay').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) closeReview();
    });

    $('#successNew').addEventListener('click', () => {
      closeSuccess();
      if (state.view !== 'entry') switchView('entry');
    });
    $('#successSummary').addEventListener('click', () => {
      closeSuccess();
      switchView('summary');
    });

    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    $('#btnSummaryRefresh').addEventListener('click', () => loadSummary(true));
    $('#btnSummaryPrint').addEventListener('click', () => {
      if (!state.summary) {
        toast('حمّل الملخص الأول', 'error');
        return;
      }
      window.print();
    });
    $('#btnSummaryImage').addEventListener('click', downloadSummaryImage);
    $('#btnSummaryShare').addEventListener('click', shareSummaryImage);

    $('#btnYearlyRefresh').addEventListener('click', () => loadYearly(true));
    $('#btnYearlyPrint').addEventListener('click', () => {
      if (!state.yearly) {
        toast('حمّل التقرير الأول', 'error');
        return;
      }
      window.print();
    });

    $('#btnLoansRefresh').addEventListener('click', () => loadLoans(true));
    $('#btnLoansPrint').addEventListener('click', printLoans);
    $('#btnLoansWhatsapp').addEventListener('click', shareLoansDueImage);
    $('#btnLoanEntry').addEventListener('click', openLoanEntry);
    $('#loanEntryClose').addEventListener('click', () => closeLoanEntry());
    $('#loanCancel').addEventListener('click', () => closeLoanEntry());
    $('#loanSubmit').addEventListener('click', submitLoanEntry);
    $('#loanType').addEventListener('change', syncLoanForm);
    $('#loanBorrower').addEventListener('change', syncLoanForm);
    $('#loanEntryOverlay').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) closeLoanEntry();
    });
    $('#loanEntrySheet').addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const target = e.target;
      if (!target || target.tagName !== 'INPUT') return;
      e.preventDefault();
      submitLoanEntry();
    });

    $('#shareClose').addEventListener('click', closeShare);
    $('#shareOverlay').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) closeShare();
    });
    $('#shareDownload').addEventListener('click', () => {
      if (shareState.url) {
        triggerDownload(shareState.url, shareState.filename);
        toast('جاري تنزيل الصورة', 'ok');
      }
    });

    $('#btnAddRule').addEventListener('click', addConfigRule);
    $('#btnSaveConfig').addEventListener('click', saveConfig);

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!$('#loanEntryOverlay').classList.contains('hidden')) {
        closeLoanEntry();
      } else if (!$('#shareOverlay').classList.contains('hidden')) {
        closeShare();
      } else if (!$('#manageOverlay').classList.contains('hidden')) {
        closeManage();
      } else if (!$('#reviewOverlay').classList.contains('hidden')) {
        closeReview();
      }
    });
  }

  // ---------- Init ----------
  function init() {
    state.rules = loadRulesCache();
    loadHidden();
    loadDraft();
    buildFilterBar();
    buildCards();
    applyFilters();
    bindEvents();
    updateDateUI();
    renderAll();
    updateHiddenUI();
    switchView('entry');
    refreshHealth();
    loadConfigFromServer();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
