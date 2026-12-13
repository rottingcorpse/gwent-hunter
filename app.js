// GwentHunter — UI logic.
// Classic script (no ES modules) so the whole app runs from file:// with no
// server: parser.js, diff.js, data/catalog.js and data/i18n.js load before
// this file and share their top-level bindings. No external libraries, no
// network calls. The save file never leaves the browser.
'use strict'

// ---------------------------------------------------------------- i18n runtime

const LANG_STORAGE_KEY = 'gwent.lang'

/** Fatal boot errors that must render even when the i18n bundle itself is
 *  missing — embedded translations (one short string each), matched to the
 *  build.py instructions the user needs. */
const FALLBACK_BOOT_ERRORS = {
  noI18n: {
    en: 'The translation bundle (data/i18n.js) is missing. Rebuild the app by running “python3 build.py” in the project folder.',
    pl: 'Brakuje pakietu tłumaczeń (data/i18n.js). Odbuduj aplikację, uruchamiając „python3 build.py” w folderze projektu.',
    de: 'Das Übersetzungspaket (data/i18n.js) fehlt. Baue die App neu, indem du „python3 build.py“ im Projektordner ausführst.',
    fr: 'Le paquet de traductions (data/i18n.js) est manquant. Reconstruis l’application en exécutant « python3 build.py » dans le dossier du projet.',
    it: 'Il pacchetto di traduzioni (data/i18n.js) è mancante. Ricompila l’app eseguendo “python3 build.py” nella cartella del progetto.',
    es: 'Falta el paquete de traducciones (data/i18n.js). Recompila la aplicación ejecutando «python3 build.py» en la carpeta del proyecto.',
    esmx: 'Falta el paquete de traducciones (data/i18n.js). Recompila la aplicación ejecutando «python3 build.py» en la carpeta del proyecto.',
    cz: 'Chybí balíček překladů (data/i18n.js). Překompiluj aplikaci spuštěním „python3 build.py“ ve složce projektu.',
    hu: 'Hiány a fordítási csomag (data/i18n.js). Építsd újra az alkalmazást a „python3 build.py” futtatásával a projekt mappájában.',
    ru: 'Отсутствует пакет переводов (data/i18n.js). Пересоберите приложение, запустив «python3 build.py» в папке проекта.',
    ua: 'Відсутній пакет перекладів (data/i18n.js). Пересоберіть застосунок, запустивши «python3 build.py» в теці проєкту.',
    jp: '翻訳バンドル（data/i18n.js）がありません。プロジェクトフォルダで「python3 build.py」を実行してアプリを再構築してください。',
    kr: '번역 번들(data/i18n.js)이 없습니다. 프로젝트 폴더에서 “python3 build.py”를 실행해 앱을 다시 빌드하세요.',
    zh: '缺少翻譯套件（data/i18n.js）。請在專案資料夾中執行「python3 build.py」重新建置應用程式。',
    cn: '缺少翻译套件（data/i18n.js）。请在项目文件夹中运行「python3 build.py」重新构建应用。',
    ar: 'حزمة الترجمة (data/i18n.js) مفقودة. أعد بناء التطبيق بتشغيل «python3 build.py» في مجلد المشروع.',
    br: 'O pacote de tradução (data/i18n.js) está faltando. Reconstrua o app executando “python3 build.py” na pasta do projeto.',
    tr: 'Çeviri paketi (data/i18n.js) eksik. Uygulamayı proje klasöründe “python3 build.py” çalıştırarak yeniden derleyin.',
  },
  noCatalog: {
    en: 'Card catalog not found (data/catalog.js). Run “python3 build.py” in the project folder first.',
    pl: 'Nie znaleziono katalogu kart (data/catalog.js). Najpierw uruchom „python3 build.py” w folderze projektu.',
    de: 'Der Kartenkatalog (data/catalog.js) wurde nicht gefunden. Führe zuerst „python3 build.py“ im Projektordner aus.',
    fr: 'Catalogue de cartes introuvable (data/catalog.js). Exécute d’abord « python3 build.py » dans le dossier du projet.',
    it: 'Catalogo di carte non trovato (data/catalog.js). Esegui prima “python3 build.py” nella cartella del progetto.',
    es: 'No se encontró el catálogo de cartas (data/catalog.js). Ejecuta primero «python3 build.py» en la carpeta del proyecto.',
    esmx: 'No se encontró el catálogo de cartas (data/catalog.js). Ejecuta primero «python3 build.py» en la carpeta del proyecto.',
    cz: 'Katalog karet nebyl nalezen (data/catalog.js). Nejprve spusť „python3 build.py“ ve složce projektu.',
    hu: 'A kártyakatalógus nem található (data/catalog.js). Futtasd előbb a „python3 build.py” parancsot a projekt mappájában.',
    ru: 'Каталог карт не найден (data/catalog.js). Сначала запусти «python3 build.py» в папке проекта.',
    ua: 'Каталог карток не знайдено (data/catalog.js). Спочатку запусти «python3 build.py» в теці проєкту.',
    jp: 'カードカタログ（data/catalog.js）が見つかりません。先にプロジェクトフォルダで「python3 build.py」を実行してください。',
    kr: '카드 카탈로그(data/catalog.js)를 찾을 수 없습니다. 먼저 프로젝트 폴더에서 “python3 build.py”를 실행하세요.',
    zh: '找不到卡牌目錄（data/catalog.js）。請先在專案資料夾中執行「python3 build.py」。',
    cn: '找不到卡牌目录（data/catalog.js）。请先在项目文件夹中运行「python3 build.py」。',
    ar: 'لم يتم العثور على فهرس الأوراق (data/catalog.js). شغّل «python3 build.py» في مجلد المشروع أولاً.',
    br: 'Catálogo de cartas não encontrado (data/catalog.js). Execute primeiro “python3 build.py” na pasta do projeto.',
    tr: 'Kart kataloğu bulunamadı (data/catalog.js). Önce proje klasöründe “python3 build.py” çalıştırın.',
  },
}

/** Pick the embedded boot-error message closest to the browser's language. */
function fallbackBootMessage(kind) {
  const row = FALLBACK_BOOT_ERRORS[kind]
  if (!row) return kind
  const nav = (navigator.language || 'en').toLowerCase()
  if (nav.startsWith('zh')) {
    // Simplified for mainland/SG, Traditional for TW/HK and other variants.
    return /-(tw|hk|mo)|hant/.test(nav) ? row.zh : row.cn
  }
  if (nav.startsWith('pt')) return row.br
  for (const handle of Object.keys(row)) {
    if (nav === handle || nav.startsWith(`${handle}-`)) return row[handle]
  }
  return row.en
}

/** All 18 game languages, from the generated i18n bundle. */
const LANGS = (window.I18N && window.I18N.langs) || []

let lang = 'en'

/** Current language metadata ({handle, native, name, dir}). */
function langMeta() {
  return LANGS.find((l) => l.handle === lang) || LANGS[0] || { handle: 'en', dir: 'ltr' }
}

/** CLDR cardinal plural category for a number in a language. */
function pluralCategory(l, n) {
  const abs = Math.abs(n)
  switch (l) {
    case 'pl':
      if (abs === 1) return 'one'
      const t10 = abs % 10
      const t100 = abs % 100
      if (t10 >= 2 && t10 <= 4 && !(t100 >= 12 && t100 <= 14)) return 'few'
      if (t10 === 0 || t10 >= 5 || (t100 >= 12 && t100 <= 14)) return 'many'
      return 'other'
    case 'ru':
    case 'ua':
      if (abs === 1) return 'one'
      const r10 = abs % 10
      const r100 = abs % 100
      if (r10 === 1 && r100 !== 11) return 'one'
      if (r10 >= 2 && r10 <= 4 && !(r100 >= 12 && r100 <= 14)) return 'few'
      if (r10 === 0 || r10 >= 5 || (r100 >= 11 && r100 <= 14)) return 'many'
      return 'other'
    case 'cz':
      if (abs === 1) return 'one'
      if (abs >= 2 && abs <= 4) return 'few'
      return 'other'
    case 'ar':
      if (n === 0) return 'zero'
      if (n === 1) return 'one'
      if (n === 2) return 'two'
      const m = abs % 100
      if (m >= 3 && m <= 10) return 'few'
      if (m >= 11 && m <= 99) return 'many'
      return 'other'
    case 'fr':
      return abs === 0 || abs === 1 ? 'one' : 'other'
    default:
      return abs === 1 ? 'one' : 'other'
  }
}

/** Resolve a CLDR plural dict {one/few/many/other} for the current language. */
function resolvePluralDict(dict, n) {
  if (typeof n === 'number') {
    const cat = pluralCategory(lang, n)
    if (dict[cat] != null) return dict[cat]
  }
  if (dict.other != null) return dict.other
  const first = Object.values(dict).find((v) => typeof v === 'string')
  return first == null ? '' : first
}

/** Translate a UI key with {placeholder} substitution and plural counts.
 *  UI rows are language maps ({en: '…', pl: '…', …}); count keys hold CLDR
 *  plural dicts per language. */
function t(key, params = {}, n = null) {
  const row = window.I18N && window.I18N.ui[key]
  if (row == null) return key // loud fallback: a missing key must never render silently
  let s = row[lang] != null ? row[lang] : row.en
  if (s != null && typeof s === 'object') s = resolvePluralDict(s, n)
  if (s == null) s = key
  if (s.includes('{ach}')) {
    // The achievement name is game-localized too; fill it by default.
    const achRow = window.I18N.achievement
    params = { ach: (achRow && (achRow[lang] || achRow.en)) || "Collect 'Em All", ...params }
  }
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m))
}

/** Game strings use <br> for two-line signs and leader epithets
 *  ("Foltest<br>King of Temeria"); render them inline, keeping every word. */
const cleanName = (s) => s.replace(/<br\s*\/?>/gi, ': ').replace(/\s{2,}/g, ' ').trim()

/** Card name exactly as the game localizes it, for the current language. */
function cardName(index) {
  const row = window.I18N && window.I18N.cards[String(index)]
  const s = (row && (row[lang] || row.en)) || String(index)
  return cleanName(s)
}

/** Location-ish name (npc/quest/area/territory/region), game-accurate. */
function locName(name) {
  if (!name) return ''
  const row = window.I18N && window.I18N.locs[name]
  const s = (row && (row[lang] || row.en)) || name
  return cleanName(s)
}

/** Location type ("Buy from Trader", …). */
function typeName(type) {
  const row = window.I18N && window.I18N.types[type]
  const s = (row && (row[lang] || row.en)) || type
  return cleanName(s)
}

/** Deck name (game term, except Neutral which has its own entry). */
function deckName(deck) {
  const term = window.I18N && window.I18N.terms[deck]
  if (term) return cleanName(term[lang] || term.en)
  const row = window.I18N && window.I18N.decks[deck]
  const s = (row && (row[lang] || row.en)) || deck
  return cleanName(s)
}

/** Card type / expansion term ("Unit", "Hearts of Stone", …). */
function termName(term) {
  const row = window.I18N && window.I18N.terms[term]
  const s = (row && (row[lang] || row.en)) || term
  return cleanName(s)
}

/** Catalog location note. */
function locNote(note) {
  const row = window.I18N && window.I18N.locNotes[note]
  const s = (row && (row[lang] || row.en)) || note
  return cleanName(s)
}

/** Localized notes + advice for a missable group (positional, validated at build). */
function missableTexts(questName, noteCount) {
  const g = window.I18N && window.I18N.missables[questName]
  if (!g) return { notes: [], advice: null }
  const notes = (g.notes || []).slice(0, noteCount).map((row) => row[lang] || row.en)
  const advice = g.advice ? g.advice[lang] || g.advice.en : null
  return { notes, advice }
}

/** Apply translations to every [data-i18n*] element in the document. */
function applyStaticI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((n) => { n.textContent = t(n.dataset.i18n) })
  root.querySelectorAll('[data-i18n-placeholder]').forEach((n) => { n.placeholder = t(n.dataset.i18nPlaceholder) })
  root.querySelectorAll('[data-i18n-aria]').forEach((n) => { n.setAttribute('aria-label', t(n.dataset.i18nAria)) })
  root.querySelectorAll('[data-i18n-title]').forEach((n) => { n.title = t(n.dataset.i18nTitle) })
  const hos = document.getElementById('tog-hos-label')
  if (hos) hos.textContent = termName('HeartsOfStone')
  const bw = document.getElementById('tog-bw-label')
  if (bw) bw.textContent = termName('BloodAndWine')
  document.title = `${t('app.title')} — ${t('app.subtitle')}`
}

/** Switch language everywhere; persists the choice. */
function setLang(handle, { persist = true } = {}) {
  if (!LANGS.some((l) => l.handle === handle)) handle = 'en'
  lang = handle
  const meta = langMeta()
  // Valid BCP-47 tag for screen readers (esmx→es-MX, cz→cs, ua→uk, …).
  document.documentElement.lang = INTL_LOCALES[handle] || handle
  document.documentElement.dir = meta.dir === 'rtl' ? 'rtl' : 'ltr'
  // Backup for environments that ignore the dir attribute: inline direction.
  document.documentElement.style.direction = meta.dir === 'rtl' ? 'rtl' : 'ltr'
  if (persist) {
    try { localStorage.setItem(LANG_STORAGE_KEY, handle) } catch { /* private mode */ }
  }
  const sel = document.getElementById('lang-select')
  if (sel && sel.value !== handle) sel.value = handle
  applyStaticI18n()
  renderFooter()
  if (state.result) rerenderAll()
}

function initLang() {
  let stored = null
  try { stored = localStorage.getItem(LANG_STORAGE_KEY) } catch { /* ignore */ }
  const sel = document.getElementById('lang-select')
  for (const l of LANGS) {
    const opt = document.createElement('option')
    opt.value = l.handle
    opt.textContent = `${l.native} (${l.name})`
    sel.append(opt)
  }
  sel.addEventListener('change', () => setLang(sel.value))
  setLang(stored || 'en', { persist: Boolean(stored) })
}

// ---------------------------------------------------------------- dom helpers

const $ = (id) => document.getElementById(id)

/**
 * Element builder. Children are flattened and null/undefined/false entries
 * are dropped — appending them used to stringify as "null" text (the
 * "null, nullnull" bug).
 */
const el = (tag, attrs = {}, ...children) => {
  const n = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue
    if (k === 'class') n.className = v
    else if (k === 'text') n.textContent = v
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v)
    else n.setAttribute(k, v)
  }
  const kids = children.flat(Infinity).filter((c) => c != null && c !== false && c !== '')
  if (kids.length) n.append(...kids)
  return n
}

/** Inline monoline icon from the sprite in index.html. */
function icon(name, cls = 'icon') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('class', cls)
  svg.setAttribute('aria-hidden', 'true')
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use')
  use.setAttribute('href', `#i-${name}`)
  svg.append(use)
  return svg
}

// ---------------------------------------------------------------- state

const DECK_ORDER = ['Northern Realms', 'Nilfgaard', 'Monsters', 'Neutral', "Scoia'tael", 'Skellige']
const KIND_ICON = { buy: 'buy', win: 'win', quest: 'quest', other: 'other' }

const state = {
  catalog: null,
  saveName: null,
  result: null,       // diff() output
  facts: null,
  deckFilter: 'All',
  search: '',
  scope: { ...BASE_GAME },
}

// Parsed cards live here so the DLC toggles can re-diff without re-parsing.
let lastCards = {}
// Set by wireTabs() during boot; lets new saves reset to the overview tab.
let selectTab = null

const deckSort = (a, b) =>
  (DECK_ORDER.indexOf(a) + 1 || 99) - (DECK_ORDER.indexOf(b) + 1 || 99)

/** Collator for the current UI language — sorts what the user can see. */
const INTL_LOCALES = {
  esmx: 'es-MX', cz: 'cs', jp: 'ja', kr: 'ko',
  zh: 'zh-Hant', cn: 'zh-Hans', br: 'pt-BR', ua: 'uk',
}
function collator() {
  try {
    return new Intl.Collator(INTL_LOCALES[lang] || lang, { sensitivity: 'base' })
  } catch {
    return new Intl.Collator('en', { sensitivity: 'base' })
  }
}

// ---------------------------------------------------------------- sub navigation

/** Material 3 tabs: one panel visible at a time. Returns a select(name)
 *  helper so new saves can reset to the overview. */
function wireTabs() {
  const tabs = [...document.querySelectorAll('#tabbar .tab')]
  const panels = [...document.querySelectorAll('[role="tabpanel"]')]
  const select = (name, focus) => {
    hidePillPop()
    for (const t of tabs) {
      const on = t.dataset.tab === name
      t.setAttribute('aria-selected', on ? 'true' : 'false')
      if (on && focus) t.focus()
    }
    for (const p of panels) {
      p.hidden = p.getAttribute('aria-labelledby') !== `tab-${name}`
    }
  }
  for (const t of tabs) t.addEventListener('click', () => select(t.dataset.tab))
  // Roving arrow-key navigation, per the ARIA tabs pattern.
  document.getElementById('tabbar').addEventListener('keydown', (e) => {
    const i = tabs.indexOf(document.activeElement)
    if (i < 0) return
    let j = null
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % tabs.length
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + tabs.length) % tabs.length
    else if (e.key === 'Home') j = 0
    else if (e.key === 'End') j = tabs.length - 1
    if (j !== null) { e.preventDefault(); select(tabs[j].dataset.tab, true) }
  })
  // Deep links: #sec-route & friends open the matching tab.
  const fromHash = () => {
    const m = /^#sec-(overview|missing|route|collection)$/.exec(location.hash)
    if (m) select(m[1])
  }
  window.addEventListener('hashchange', fromHash)
  fromHash()
  return select
}

// ---------------------------------------------------------------- boot

async function boot() {
  // Standalone frontend: build.py inlines the catalog into data/catalog.js
  // (a classic script defining window.CATALOG), so the app works straight
  // from file:// with no server and no fetch.
  const catalogOk = typeof CATALOG !== 'undefined' && !!CATALOG
  const i18nOk = !!(window.I18N && window.I18N.langs && window.I18N.langs.length)
  if (!catalogOk || !i18nOk) {
    showFatalBootError(!i18nOk ? 'noI18n' : 'noCatalog')
    return
  }
  state.catalog = CATALOG
  initLang()
  wireUpload()
  wireControls()
  selectTab = wireTabs()
  wirePillPop()
  renderFooter()
  // Optional preloaded snapshot (data/preloaded.js, generated by
  // make-preload.py): decoded and parsed in-browser on startup through the
  // exact same code path as a manual upload.
  if (typeof PRELOADED_SAVE !== 'undefined' && PRELOADED_SAVE && PRELOADED_SAVE.bytes) {
    try {
      const bin = atob(PRELOADED_SAVE.bytes)
      const bytes = new Uint8Array(bin.length)
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
      await processSave(PRELOADED_SAVE.name || 'preloaded.sav', bytes)
    } catch (err) {
      showLoadError(err, t('error.preload'))
    }
  }
}

function wireUpload() {
  const dz = $('dropzone')
  const input = $('file-input')
  dz.addEventListener('click', () => input.click())
  dz.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click() }
  })
  input.addEventListener('change', () => input.files[0] && loadSave(input.files[0]))
  // Counter-based drag tracking: dragleave fires when the pointer crosses
  // child nodes, which would flicker the highlight with plain class toggling.
  let dragDepth = 0
  dz.addEventListener('dragenter', (e) => {
    e.preventDefault(); dragDepth++; dz.classList.add('drag')
  })
  dz.addEventListener('dragover', (e) => e.preventDefault())
  dz.addEventListener('dragleave', (e) => {
    e.preventDefault()
    if (--dragDepth <= 0) { dragDepth = 0; dz.classList.remove('drag') }
  })
  dz.addEventListener('drop', (e) => {
    e.preventDefault(); e.stopPropagation()
    dragDepth = 0; dz.classList.remove('drag')
    const file = e.dataTransfer?.files?.[0]
    if (file) loadSave(file)
  })
  // Dropping a save anywhere else on the page works in any state too.
  document.addEventListener('dragover', (e) => e.preventDefault())
  document.addEventListener('drop', (e) => {
    e.preventDefault()
    const file = e.dataTransfer?.files?.[0]
    if (file) loadSave(file)
  })
  $('btn-reload').addEventListener('click', resetToIdle)
}

function wireControls() {
  $('search').addEventListener('input', (e) => {
    state.search = e.target.value.trim().toLowerCase()
    renderMissing()
    renderRoute()
  })
  for (const [id, key] of [['tog-hos', 'hos'], ['tog-bw', 'bw']]) {
    $(id).addEventListener('change', (e) => {
      state.scope[key] = e.target.checked
      recompute()
    })
  }
  $('btn-copy').addEventListener('click', copyChecklist)
}

// ---------------------------------------------------------------- loading

async function loadSave(file) {
  if (!state.catalog) return // fatal boot state: the dropzone stays inert
  showLoading(t('status.reading', { name: file.name }))
  $('btn-reload').hidden = true
  try {
    const bytes = new Uint8Array(await file.arrayBuffer())
    await processSave(file.name, bytes)
  } catch (err) {
    showLoadError(err)
  }
}

// Parse a save's bytes and render the results. Shared by manual uploads and
// by the preloaded snapshot (data/preloaded.js, see make-preload.py).
async function processSave(name, bytes) {
  showLoading(t('status.parsing', { name }))
  if (!isSaveFile(bytes)) {
    throw new SaveParseError(t('error.notSave'))
  }
  // Let the spinner paint before the (fast, but synchronous) parse.
  await new Promise((r) => setTimeout(r, 30))
  const t0 = performance.now()
  const { cards, facts } = parseSaveData(bytes, questFactPrefixes(state.catalog))
  const ms = Math.round(performance.now() - t0)
  lastCards = cards
  state.facts = facts
  state.saveName = name
  $('status').replaceChildren()
  $('hero').hidden = true
  $('results').hidden = false
  $('tabbar').hidden = false
  document.body.classList.add('has-save')
  $('save-chip').hidden = false
  $('save-name').textContent = t('status.parsed', { name, ms })
  $('btn-reload').hidden = false
  recompute()
  if (selectTab) selectTab('overview')
  window.scrollTo({ top: 0 })
}

function showLoadError(err, hint) {
  const msg = err instanceof SaveParseError
    ? err.message
    : t('error.readFail', { error: err.message })
  showError(msg + ' ' + (hint ?? t('error.pickAnother')))
}

function resetToIdle() {
  state.result = null
  state.saveName = null
  state.deckFilter = 'All'
  state.search = ''
  lastCards = {}
  $('results').hidden = true
  $('tabbar').hidden = true
  $('save-chip').hidden = true
  document.body.classList.remove('has-save')
  $('btn-reload').hidden = true
  $('hero').hidden = false
  $('status').replaceChildren()
  $('ach-note').hidden = true
  $('warn-box').hidden = true
  $('search').value = ''
  $('file-input').value = ''
}

function showError(message) {
  $('hero').hidden = false
  $('results').hidden = true
  $('status').replaceChildren(
    el('div', { class: 'banner error', role: 'alert' },
      icon('warn'),
      el('div', {},
        el('strong', { text: `${t('error.couldntLoad')} ` }),
        el('span', { text: message }),
      ),
    ),
  )
}

/** Fatal startup failure (broken build): one clear banner, localized via the
 *  embedded fallbacks when the i18n bundle itself is unavailable. */
function showFatalBootError(kind) {
  const msg = kind === 'noCatalog' && window.I18N && window.I18N.ui['error.noCatalog']
    ? t('error.noCatalog')
    : fallbackBootMessage(kind)
  $('status').replaceChildren(
    el('div', { class: 'banner error', role: 'alert' },
      icon('warn'),
      el('div', { text: msg }),
    ),
  )
  // Nothing can be loaded in this state: make the dropzone look and behave
  // inert instead of inviting a click that does nothing.
  const dz = $('dropzone')
  dz.setAttribute('aria-disabled', 'true')
  dz.setAttribute('tabindex', '-1')
  dz.style.opacity = '0.5'
  dz.style.cursor = 'not-allowed'
}

function showLoading(message) {
  $('status').replaceChildren(
    el('div', { class: 'banner loading' },
      el('div', { class: 'spinner', 'aria-hidden': 'true' }),
      el('span', { text: message }),
    ),
  )
}

// ---------------------------------------------------------------- compute

function recompute() {
  state.result = diff(state.catalog, lastCards, state.scope, state.facts)
  state.deckFilter = 'All'
  chipDecksSig = null
  rerenderAll()
}

/** Re-render every section from the current result (language changes). */
function rerenderAll() {
  renderDeckChips()
  renderSummary()
  renderNotices()
  renderMissables()
  renderMissing()
  renderRoute()
  renderIncomplete()
  renderCollection()
}

// ---------------------------------------------------------------- localized location text

/** One-liner for a location in the current language (diff.js stays English). */
function describeLoc(l) {
  const who = l.npc ? locName(l.npc) : l.quest ? locName(l.quest) : ''
  const where = [l.area, l.territory, l.region].filter(Boolean).map(locName).join(', ')
  return [typeName(l.type), who, where].filter(Boolean).join(' — ')
}

/** Compact variant for list rows: the row's kind icon already conveys the type. */
function describeLocCompact(l) {
  const who = l.npc ? locName(l.npc) : l.quest ? locName(l.quest) : ''
  const where = [l.area, l.territory, l.region].filter(Boolean).map(locName).join(', ')
  return [who, where].filter(Boolean).join(' — ')
}

// ---------------------------------------------------------------- render: footer

function renderFooter() {
  const linkify = (text, links) => {
    // Split on the first occurrence of each link target; builds DOM nodes so
    // translations never contain raw HTML.
    const frag = document.createDocumentFragment()
    let rest = text
    const entries = Object.entries(links).sort((a, b) => b[0].length - a[0].length)
    for (;;) {
      let hit = null
      for (const [target, href] of entries) {
        const i = rest.indexOf(target)
        if (i >= 0 && (!hit || i < hit.i || (i === hit.i && target.length > hit.target.length))) {
          hit = { i, target, href }
        }
      }
      if (!hit) { frag.append(document.createTextNode(rest)); break }
      if (hit.i > 0) frag.append(document.createTextNode(rest.slice(0, hit.i)))
      frag.append(el('a', { href: hit.href, target: '_blank', rel: 'noopener', text: hit.target }))
      rest = rest.slice(hit.i + hit.target.length)
    }
    return frag
  }
  $('footer-p1').replaceChildren(linkify(t('footer.p1'), {
    'CD Projekt Red': 'https://www.cdprojektred.com',
  }))
  $('footer-p2').replaceChildren(linkify(t('footer.p2'), {
    'GwentTracker': 'https://github.com/vishalgupta-git/GwentTracker',
    'rfvgyhn/gwent-tracker': 'https://github.com/rfvgyhn/gwent-tracker',
    'rfvgyhn/W3SavegameEditor': 'https://github.com/rfvgyhn/W3SavegameEditor',
    'OpenDesign': 'https://opendesign.dev',
  }))
}

// ---------------------------------------------------------------- render: summary

function renderSummary() {
  const t0 = state.result.totals
  $('stat-ach').firstChild.textContent = String(t0.achievementOwned)
  $('stat-ach-total').textContent = ` / ${t0.achievementTotal}`
  const pct = t0.achievementTotal ? Math.round((100 * t0.achievementOwned) / t0.achievementTotal) : 0
  const leftText = t0.achMissing
    ? t('summary.toGo', { n: t0.achMissing }, t0.achMissing)
    : t('summary.done')
  $('ach-fill').style.width = `${pct}%`
  const bar = $('ach-progress')
  bar.setAttribute('aria-valuenow', String(pct))
  bar.setAttribute('aria-valuetext', `${pct}% — ${leftText}`)
  bar.setAttribute('aria-label', t('summary.achLabel'))
  $('ach-pct').textContent = t('summary.pct', { pct })
  $('ach-left').textContent = leftText
  $('stat-missing').textContent = String(t0.achMissing)
  $('stat-incomplete').textContent = String(state.result.incomplete.length)
  const risky = state.result.missables.filter((m) => m.passed !== true)
  $('stat-missable').textContent = String(risky.length)
  $('stat-missable-tile').className = `metric ${risky.length ? 'warn' : 'ok'}`
  $('tab-missing-n').textContent = String(state.result.missing.length)
}

// ---------------------------------------------------------------- render: notices

function renderNotices() {
  const r = state.result
  const note = $('ach-note')
  note.hidden = false
  note.textContent = t('summary.achNote', { total: r.totals.achievementTotal })

  const box = $('warn-box')
  if (r.unknownInSave.length) {
    box.hidden = false
    box.replaceChildren(
      el('div', { class: 'banner error', role: 'alert', style: 'margin-top:var(--space-4)' },
        icon('warn'),
        el('div', {},
          el('strong', { text: `${t('warn.unknownHead')} ` }),
          el('span', { text: t('warn.unknownBody', { list: r.unknownInSave.map((u) => u.index).join(', ') }) }),
        ),
      ),
    )
  } else {
    box.hidden = true
    box.replaceChildren()
  }
}

// ---------------------------------------------------------------- render: missables

const MISSABLE_BADGE = {
  passed: { icon: 'x', cls: 'passed', key: 'missables.passed' },
  possible: { icon: 'hourglass', cls: 'possible', key: 'missables.possible' },
  unknown: { icon: 'question', cls: 'unknown', key: 'missables.unknown' },
}

function renderMissables() {
  const list = $('missables-list')
  const items = state.result.missables
  $('sec-warnings').hidden = items.length === 0
  $('tab-warnings-n').hidden = items.length === 0
  $('tab-warnings-n').textContent = String(items.length)
  $('missables-count').textContent = items.length
    ? t('missables.count', { n: items.length }, items.length)
    : ''
  list.replaceChildren()
  for (const m of items) {
    const kind = m.passed === true ? 'passed' : m.passed === false ? 'possible' : 'unknown'
    const badgeInfo = MISSABLE_BADGE[kind]
    const badge = el('span', { class: `badge ${badgeInfo.cls}` },
      icon(badgeInfo.icon),
      el('span', { text: t(badgeInfo.key) }),
    )
    const texts = missableTexts(m.group.questName, (m.group.notes ?? []).length)
    const notes = texts.notes.length ? texts.notes : (m.group.notes ?? [])
    const advice = texts.advice ?? m.group.advice ?? null
    const detailsItems = [...notes, ...(advice ? [advice] : [])]
    const card = el('div', { class: `missable-card${kind === 'passed' ? ' severe' : ''}` },
      el('div', { class: 'missable-head' },
        el('span', { class: 'quest', text: locName(m.group.questName) }),
        el('span', { class: 'region', text: locName(m.group.region) }),
        badge,
      ),
      el('div', { class: 'missable-body' },
        el('span', { text: `${t('missables.lacking')} ` }),
        el('span', { class: 'cards' }, ...m.missing.map((c) => cardPill(c.index))),
        m.group.cutoff
          ? el('div', { class: 'cutoff-line', text: t('missables.cutoff', { quest: locName(m.group.cutoff) }) })
          : null,
      ),
    )
    if (detailsItems.length || m.group.details) {
      const det = el('details', {},
        el('summary', { text: t('missables.tips') }),
        detailsItems.length ? el('ul', {}, ...detailsItems.map((n) => el('li', { text: n }))) : null,
        m.group.details
          ? el('p', {},
              el('a', { href: m.group.details, target: '_blank', rel: 'noopener' },
                el('span', { text: t('missables.wiki') }),
                icon('external', 'icon icon-ext'),
              ))
          : null,
      )
      card.append(det)
    }
    list.append(card)
  }
}

// ---------------------------------------------------------------- render: missing

function filteredMissing() {
  const r = state.result
  let groups = r.missing
  if (state.deckFilter !== 'All') groups = groups.filter((g) => g.deck === state.deckFilter)
  if (state.search) {
    groups = groups.filter((g) =>
      cardName(g.cards[0].index).toLowerCase().includes(state.search) ||
      g.locations.some((l) => describeLoc(l).toLowerCase().includes(state.search)))
  }
  return groups
}

let chipDecksSig = null
const chipEls = new Map()

function syncChips() {
  for (const [value, b] of chipEls) b.setAttribute('aria-pressed', String(state.deckFilter === value))
}

function renderDeckChips() {
  const wrap = $('deck-chips')
  const decks = [...new Set(state.result.missing.map((g) => g.deck))].sort(deckSort)
  const counts = decks.map((d) => `${d}:${state.result.missing.filter((g) => g.deck === d).length}`)
  const sig = `${lang}|${state.result.missing.length}|${counts.join('|')}`
  // Rebuild only when labels/counts change; on a plain chip click just update
  // aria-pressed in place so keyboard focus is not destroyed.
  if (sig === chipDecksSig) { syncChips(); return }
  chipDecksSig = sig
  chipEls.clear()
  wrap.replaceChildren()
  const mk = (label, value) => {
    const b = el('button', {
      class: 'chip', type: 'button',
      'aria-pressed': String(state.deckFilter === value),
      onclick: () => { state.deckFilter = value; syncChips(); renderMissing(); renderRoute() },
    },
      icon('check', 'icon chip-check'),
      el('span', { text: label }),
    )
    chipEls.set(value, b)
    return b
  }
  wrap.append(mk(`${t('missing.all')} (${state.result.missing.length})`, 'All'))
  for (const d of decks) {
    const n = state.result.missing.filter((g) => g.deck === d).length
    wrap.append(mk(`${deckName(d)} (${n})`, d))
  }
}

function thumb(index, cls = 'thumb') {
  return el('img', {
    class: cls, loading: 'lazy', decoding: 'async', alt: '',
    src: `cards/${index}.webp`,
    onerror: function () {
      this.replaceWith(el('div', { class: `${cls} placeholder`, 'aria-hidden': 'true' }, icon('card')))
    },
  })
}

/** Card-name pill — the one visual form every bare card reference takes
 *  (route stops, missable lists, tables). Focus/hover previews the card
 *  art via the shared popover (wirePillPop). */
function cardPill(index, extraClass = '') {
  return el('span', {
    class: `card-pill${extraClass ? ` ${extraClass}` : ''}`,
    text: cardName(index),
    'data-index': index, tabindex: 0,
  })
}

function cardRow(g) {
  const primary = g.cards[0]
  const nameLine = el('div', { class: 'name-line' },
    cardPill(primary.index),
    el('span', { class: 'badge type', text: termName(g.type) }),
    g.missable
      ? el('span', { class: 'badge missable', title: t('missing.missableTitle') },
          icon('warn'), el('span', { text: t('missing.missableBadge') }))
      : null,
    g.source !== 'BaseGame'
      ? el('span', { class: `badge src${g.source === 'BloodAndWine' ? ' src-bw' : ''}`,
          text: termName(g.source) })
      : null,
  )
  const locs = el('ul', { class: 'loc-list' },
    ...g.locations.map((l) => {
      // Compact line: the kind icon already conveys the source type, so the
      // text carries only who — where (full description stays in the title).
      const who = l.npc ? locName(l.npc) : l.quest ? locName(l.quest) : ''
      const where = [l.area, l.territory, l.region].filter(Boolean).map(locName).join(', ')
      return el('li', { title: describeLoc(l) },
        el('span', { class: 'kind', 'aria-hidden': 'true' }, icon(KIND_ICON[sourceKind(l)])),
        el('span', {},
          who ? el('span', { class: 'who', text: who }) : null,
          who && where ? el('span', { 'aria-hidden': 'true', text: ' — ' }) : null,
          where ? el('span', { class: 'where', text: where }) : null,
          l.note ? el('div', { class: 'note', text: locNote(l.note) }) : null,
        ),
      )
    }),
    g.locations.length === 0 ? el('li', { class: 'empty-note', text: t('missing.noLoc') }) : null,
  )
  return el('div', { class: 'card-row' }, thumb(primary.index), el('div', {}, nameLine, locs))
}

function renderMissing() {
  const groups = filteredMissing()
  const byDeck = new Map()
  for (const g of groups) {
    if (!byDeck.has(g.deck)) byDeck.set(g.deck, [])
    byDeck.get(g.deck).push(g)
  }
  const decks = [...byDeck.keys()].sort(deckSort)
  $('missing-count').textContent =
    t('missing.count', { n: groups.length }, groups.length)
  const list = $('missing-list')
  list.replaceChildren()
  if (groups.length === 0) {
    list.append(el('div', { class: 'panel' },
      state.search || state.deckFilter !== 'All'
        ? el('p', { style: 'margin:0', text: t('missing.noMatch') })
        : el('div', { class: 'done-banner' }, icon('check'), el('span', { text: t('missing.allDone') })),
    ))
    return
  }
  for (const d of decks) {
    const coll = collator()
    const cards = byDeck.get(d).sort((a, b) =>
      Number(b.missable) - Number(a.missable) ||
      coll.compare(cardName(a.cards[0].index), cardName(b.cards[0].index)))
    list.append(el('div', { class: 'deck-group' },
      el('h3', {},
        deckName(d), el('span', { class: 'n', text: `· ${cards.length}` })),
      ...cards.map((g) => cardRow(g)),
    ))
  }
}

// ---------------------------------------------------------------- render: route

function renderRoute() {
  const groups = filteredMissing()
  const route = planRoute(groups)
  // diff.js sorts on English identity keys; re-sort the *displayed* order by
  // the localized names the user actually sees. Fewest cards first: easy
  // regions early, the biggest stacks last.
  const coll = collator()
  const stopWho = (s) => {
    const l = s.loc
    return l.npc ? locName(l.npc) : l.quest ? locName(l.quest) : typeName(l.type)
  }
  route.regions.sort((a, b) =>
    a.cardCount - b.cardCount || coll.compare(locName(a.region), locName(b.region)))
  for (const r of route.regions) {
    r.stops.sort((a, b) =>
      a.cards.length - b.cards.length || coll.compare(stopWho(a), stopWho(b)))
    for (const s of r.stops) {
      s.cards.sort((a, b) =>
        Number(b.missable) - Number(a.missable) ||
        coll.compare(cardName(a.cards[0].index), cardName(b.cards[0].index)))
    }
  }
  const wrap = $('route-list')
  hidePillPop()
  wrap.replaceChildren()
  if (!route.regions.length && !route.random.length) {
    wrap.append(el('div', { class: 'panel' },
      el('p', { style: 'margin:0', class: 'empty-note', text: t('route.empty') })))
    return
  }
  for (const r of route.regions) {
    wrap.append(el('div', { class: 'panel region-card' },
      el('h3', { text: locName(r.region) }),
      el('div', { class: 'rc-count', text: t('route.cardsAvailable', { n: r.cardCount }, r.cardCount) }),
      ...r.stops.map((s) => {
        const l = s.loc
        const who = l.npc ? locName(l.npc) : l.quest ? locName(l.quest) : typeName(l.type)
        const questPart = l.npc && l.quest ? ` (${locName(l.quest)})` : ''
        const place = [l.area, l.territory].filter(Boolean).map(locName).join(', ')
        return el('div', { class: 'stop' },
          el('div', {},
            el('span', { class: 'who', text: `${who}${questPart}` }),
            place ? el('span', { class: 'place', text: ` — ${place}` }) : null,
            el('span', { class: 'kinds' }, ...s.kinds.map((k) =>
              el('span', { class: 'badge type', text: t(`kind.${k}`) }))),
          ),
          el('div', { class: 'cards' }, ...s.cards.map((c) =>
            cardPill(c.cards[0].index, c.missable ? 'missable' : ''))),
        )
      }),
    ))
  }
  if (route.random.length) {
    wrap.append(el('div', { class: 'panel region-card' },
      el('h3', { text: t('route.randomHeading') }),
      el('div', { class: 'rc-count', text: t('route.randomBody') }),
      el('div', { class: 'cards' }, ...route.random.map((c) => cardPill(c.cards[0].index))),
    ))
  }
}

// ---------------------------------------------------------------- card pill popover

// Route card pills preview the real card art on hover/focus. One shared
// node, positioned fixed next to the pill; hides on blur, mouse-out,
// Escape, scroll and re-render (a fixed box goes stale as soon as the
// page or the list moves).

const pillPop = { el: null, owner: null, index: null }

function pillPopNode() {
  if (!pillPop.el) {
    pillPop.el = el('div', { class: 'pill-pop', id: 'pill-pop', 'aria-hidden': 'true', hidden: true },
      el('img', { alt: '', decoding: 'async' }),
      el('div', { class: 'pill-pop-name' }),
    )
    document.body.append(pillPop.el)
  }
  return pillPop.el
}

function positionPillPop(pill) {
  const pop = pillPop.el
  const r = pill.getBoundingClientRect()
  const pw = pop.offsetWidth
  const ph = pop.offsetHeight
  const vw = window.innerWidth
  const vh = window.innerHeight
  let left = r.left + r.width / 2 - pw / 2
  left = Math.max(8, Math.min(left, vw - pw - 8))
  // Pick the side that fits the preview fully: above when there's room
  // (clear of the sticky topbar), otherwise below; when neither side fits
  // and the pill is visible, take the roomier side clamped on-screen; when
  // the pill is off-screen, follow it so it leaves with the pill instead of
  // clinging to a viewport edge.
  const spaceAbove = r.top - 72
  const spaceBelow = vh - 8 - r.bottom
  const fitsAbove = ph + 10 <= spaceAbove
  const fitsBelow = ph + 10 <= spaceBelow
  let top
  if (fitsAbove) top = r.top - ph - 10
  else if (fitsBelow) top = r.bottom + 10
  else if (r.top >= 0 && r.bottom <= vh) {
    top = spaceAbove >= spaceBelow
      ? Math.max(8, r.top - ph - 10)
      : Math.max(8, Math.min(r.bottom + 10, vh - ph - 8))
  } else {
    top = spaceAbove >= spaceBelow ? r.top - ph - 10 : r.bottom + 10
  }
  pop.style.left = `${Math.round(left)}px`
  pop.style.top = `${Math.round(top)}px`
}

function showPillPop(pill) {
  const index = pill.dataset.index
  if (!index) return
  const pop = pillPopNode()
  const img = pop.querySelector('img')
  const name = pill.textContent.trim()
  // Same card already loaded? Keep its true-ratio box. Otherwise reserve the
  // card's aspect (CSS) so the first placement is already near-final, and
  // re-place exactly once the real image lands — without this the popover is
  // measured at ~0px tall and balloons downward after load.
  const alreadyLoaded = pillPop.index === index && img.complete && img.naturalWidth > 0
  if (!alreadyLoaded) {
    img.style.aspectRatio = ''
    img.src = `cards/${index}.webp`
    img.addEventListener('load', () => {
      img.style.aspectRatio = 'auto'
      if (pillPop.owner === pill) positionPillPop(pill)
    }, { once: true })
    img.addEventListener('error', () => {
      if (pillPop.owner === pill) positionPillPop(pill)
    }, { once: true })
  }
  img.alt = name
  pop.querySelector('.pill-pop-name').textContent = name
  pop.hidden = false
  pillPop.owner = pill
  pillPop.index = index
  positionPillPop(pill)
}

function hidePillPop() {
  if (!pillPop.el) return
  pillPop.el.hidden = true
  pillPop.owner = null
}

// Scroll/resize: follow the pill instead of hiding it. Keyboard users get
// the browser's auto-scroll to reveal a focused pill (smooth, if enabled),
// and the pill can be briefly out of view mid-animation — hiding then would
// dismiss the preview instantly. Tracking keeps the preview pinned to its
// pill; blur/mouse-out/Escape/tab-switch/rerender remain the hide paths.
function refreshPillPop() {
  if (pillPop.owner) positionPillPop(pillPop.owner)
}

function wirePillPop() {
  // Document-wide: pills now live in the route plan, the overview's missable
  // cards and both tables — every one previews its card on hover/focus.
  const scope = document
  scope.addEventListener('mouseover', (e) => {
    const p = e.target.closest('.card-pill')
    if (p && p !== pillPop.owner) showPillPop(p)
  })
  scope.addEventListener('mouseout', (e) => {
    const p = e.target.closest('.card-pill')
    if (p && pillPop.owner === p) hidePillPop()
  })
  scope.addEventListener('focusin', (e) => {
    const p = e.target.closest('.card-pill')
    if (p) showPillPop(p)
  })
  scope.addEventListener('focusout', (e) => {
    if (e.target.closest('.card-pill')) hidePillPop()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hidePillPop()
  })
  window.addEventListener('scroll', refreshPillPop, true)
  window.addEventListener('resize', refreshPillPop)
}

// ---------------------------------------------------------------- render: incomplete

function renderIncomplete() {
  const items = state.result.incomplete
  $('sec-incomplete').hidden = items.length === 0
  $('incomplete-count').textContent =
    t('incomplete.count', { n: items.length }, items.length)
  const list = $('incomplete-list')
  list.replaceChildren()
  if (!items.length) return
  const coll = collator()
  list.append(el('p', { style: 'margin-top:0; color:var(--muted); font-size:var(--text-sm)',
    text: t('incomplete.explain') }))
  const table = el('table', { class: 'collection' },
    el('thead', {}, el('tr', {},
      el('th', { scope: 'col', text: t('incomplete.card') }),
      el('th', { scope: 'col', text: t('incomplete.deck') }),
      el('th', { scope: 'col', text: t('incomplete.copies') }))),
    el('tbody', {}, ...items
      .sort((a, b) => coll.compare(cardName(a.cards[0].index), cardName(b.cards[0].index)))
      .map((g) => el('tr', {},
        el('td', { class: 'cell-name' }, cardPill(g.cards[0].index)),
        el('td', { text: deckName(g.deck) }),
        el('td', {}, el('span', { class: 'status-part', text: `${g.have}/${g.total}` })),
      ))),
  )
  list.append(table)
}

// ---------------------------------------------------------------- render: collection

function renderCollection() {
  const groups = [...state.result.groups].sort((a, b) =>
    deckSort(a.deck, b.deck) ||
    collator().compare(cardName(a.cards[0].index), cardName(b.cards[0].index)))
  $('tab-collection-n').textContent = String(groups.length)

  // faction bars: unique cards owned per deck
  const bars = $('faction-bars')
  bars.replaceChildren()
  const decks = [...new Set(groups.map((g) => g.deck))].sort(deckSort)
  for (const d of decks) {
    const gs = groups.filter((g) => g.deck === d)
    const owned = gs.filter((g) => g.have > 0).length
    const pct = gs.length ? Math.round((100 * owned) / gs.length) : 0
    bars.append(el('div', { class: 'faction-bar' },
      el('div', { class: 'fb-label' }, el('span', { text: deckName(d) }), el('span', { text: `${owned}/${gs.length}` })),
      el('div', { class: 'fb-track', role: 'progressbar', 'aria-valuenow': String(pct),
        'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-label': deckName(d) },
        el('div', { class: 'fb-fill', style: `width:${pct}%` })),
    ))
  }

  const tbody = $('all-tbody')
  tbody.replaceChildren()
  for (const g of groups) {
    const status = g.have === 0
      ? el('span', { class: 'status-miss', text: t('all.statusMissing') })
      : g.have < g.total
        ? el('span', { class: 'status-part', text: t('all.statusIncomplete', { have: g.have, total: g.total }) })
        : el('span', { class: 'status-ok', text: t('all.statusCollected') })
    tbody.append(el('tr', { class: g.have === 0 ? 'missing-row' : '' },
      el('td', {}, thumb(g.cards[0].index, 'mini')),
      el('td', { class: 'cell-name' }, cardPill(g.cards[0].index),
        g.missable ? el('span', { class: 'badge missable', title: t('missing.missableTitle') },
          icon('warn'), el('span', { text: t('missing.missableBadge') })) : null),
      el('td', { text: deckName(g.deck) }),
      el('td', { text: termName(g.type) }),
      el('td', {}, g.source === 'BaseGame' ? '—'
        : el('span', { class: `badge src${g.source === 'BloodAndWine' ? ' src-bw' : ''}`, text: termName(g.source) })),
      el('td', { text: `${g.have}/${g.total}` }),
      el('td', {}, status),
    ))
  }
}

// ---------------------------------------------------------------- checklist export

function checklistText() {
  const groups = filteredMissing()
  const lines = [t('checklist.title', { n: groups.length }, groups.length)]
  if (state.saveName) lines.push(t('checklist.save', { name: state.saveName }))
  lines.push('')
  const decks = [...new Set(groups.map((g) => g.deck))].sort(deckSort)
  for (const d of decks) {
    lines.push(`${deckName(d)}:`)
    for (const g of groups.filter((g) => g.deck === d).sort((a, b) =>
      collator().compare(cardName(a.cards[0].index), cardName(b.cards[0].index)))) {
      const locs = g.locations.map((l) => describeLoc(l)).join(' | ') || t('checklist.noLoc')
      lines.push(`  [ ] ${cardName(g.cards[0].index)}${g.missable ? ` ${t('checklist.missable')}` : ''} — ${locs}`)
    }
    lines.push('')
  }
  return lines.join('\n')
}

let copyFlashTimer = null

async function copyChecklist() {
  const text = checklistText()
  const label = $('btn-copy-label')
  const status = $('copy-status')
  const flash = (key) => {
    label.textContent = t(key)
    status.textContent = t(key) // announced by the role=status live region
    clearTimeout(copyFlashTimer)
    copyFlashTimer = setTimeout(() => {
      label.textContent = t('missing.copy')
      status.textContent = ''
    }, 1600)
  }
  try {
    await navigator.clipboard.writeText(text)
    flash('missing.copied')
  } catch {
    // Clipboard API unavailable (e.g. file://): fall back to download.
    // The anchor must be in the document for Firefox to honor the download.
    const blob = new Blob([text], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = el('a', { href: url, download: 'gwent-missing-cards.txt' })
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 0)
    flash('missing.downloaded')
  }
}

boot()