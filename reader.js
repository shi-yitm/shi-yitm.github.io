(function () {
  'use strict';

  const STORAGE_KEY = 'study-desk-v1';
  const TAP_TOGGLE_KEY = 'reader-tap-lookup';
  const MAX_QUERY = 300;
  const TAP_MOVE_LIMIT = 12; // px
  const TAP_TIME_LIMIT = 500; // ms
  let article;
  let selectedText = '';
  let translation = '';
  let currentWordEl = null;
  let currentSentence = '';
  let requestController;
  let toastTimer;
  let closeTimer;
  let sheetQuery = '';
  const cache = new Map();

  function getState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return {
        readings: Array.isArray(saved.readings) ? saved.readings : [],
        words: Array.isArray(saved.words) ? saved.words : [],
        tasks: saved.tasks && typeof saved.tasks === 'object' ? saved.tasks : {},
        history: saved.history && typeof saved.history === 'object' ? saved.history : {},
      };
    } catch (_) {
      return { readings: [], words: [], tasks: {}, history: {} };
    }
  }

  const state = getState();

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function todayKey() {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }

  function showToast(message) {
    const toast = document.getElementById('readerToast');
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2400);
  }

  // 词模式：字母开头，允许内部撇号与连字符（don't / well-known），不吞标点。
  const WORD_RE = /[A-Za-z]+(?:['’\-][A-Za-z]+)*/g;

  function wrapWords(text, skipFirst) {
    let out = '';
    let last = 0;
    let match;
    let skipped = false;
    WORD_RE.lastIndex = 0;
    while ((match = WORD_RE.exec(text)) !== null) {
      out += escapeHtml(text.slice(last, match.index));
      if (skipFirst && !skipped) { out += escapeHtml(match[0]); skipped = true; }
      else out += `<span class="w">${escapeHtml(match[0])}</span>`;
      last = match.index + match[0].length;
    }
    return out + escapeHtml(text.slice(last));
  }

  function renderArticle() {
    const params = new URLSearchParams(window.location.search);
    article = state.readings.find((item) => item.id === params.get('id'));
    if (!article || !article.passage) {
      document.getElementById('articleTitle').textContent = '文章暂时不存在';
      document.getElementById('articleLede').textContent = '请返回复习首页，重新选择一篇站内文章。';
      return;
    }
    document.title = `${article.title} · 阅读器`;
    document.getElementById('articleSource').textContent = article.source || 'News in Levels';
    document.getElementById('articleDate').textContent = article.publishedAt || '';
    document.getElementById('articleLevel').textContent = article.level || '英语阅读';
    document.getElementById('articleTitle').textContent = article.title;
    document.getElementById('articleLede').textContent = article.summary || '';
    document.getElementById('originalSource').href = article.url;
    // 首段首字下沉：首段第一个词不包 span（保 ::first-letter），其余词都可点。
    const paragraphs = article.passage.split(/\n\s*\n/);
    document.getElementById('articleBody').innerHTML = paragraphs
      .map((paragraph, index) => `<p>${wrapWords(paragraph, index === 0)}</p>`)
      .join('');
  }

  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    document.getElementById('readerTheme').textContent = theme === 'dark' ? '☼' : '◐';
  }

  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem('study-desk-theme'); } catch (_) { /* Use light mode. */ }
    setTheme(saved || 'light');
    document.getElementById('readerTheme').addEventListener('click', () => {
      const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      setTheme(theme);
      try { localStorage.setItem('study-desk-theme', theme); } catch (_) { /* Ignore storage limits. */ }
    });
  }

  function initTapToggle() {
    const toggle = document.getElementById('tapLookupToggle');
    let enabled = true;
    try { enabled = localStorage.getItem(TAP_TOGGLE_KEY) !== 'off'; } catch (_) { /* Default on. */ }
    toggle.checked = enabled;
    applyTapMode();
    toggle.addEventListener('change', () => {
      applyTapMode();
      try { localStorage.setItem(TAP_TOGGLE_KEY, toggle.checked ? 'on' : 'off'); } catch (_) { /* Ignore. */ }
    });
    function applyTapMode() {
      document.body.classList.toggle('no-tap', !toggle.checked);
    }
  }

  function updateProgress() {
    const articleBody = document.getElementById('articleBody');
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const percent = scrollable <= 0 ? 100 : Math.min(100, Math.round((window.scrollY / scrollable) * 100));
    document.getElementById('readingProgressBar').style.width = `${percent}%`;
    document.getElementById('readingPercent').textContent = `${percent}% 已读`;
    if (articleBody) articleBody.setAttribute('data-progress', String(percent));
  }

  // ---------- 底部卡片 ----------

  function isSheetOpen() {
    return !document.getElementById('wordSheet').hidden;
  }

  function openSheet(query, wordEl, sentence) {
    sheetQuery = query;
    currentWordEl = wordEl || null;
    currentSentence = sentence || '';
    const sheet = document.getElementById('wordSheet');
    const backdrop = document.getElementById('wordSheetBackdrop');
    window.clearTimeout(closeTimer);
    sheet.hidden = false;
    backdrop.hidden = false;
    sheet.classList.remove('is-closing');
    sheet.style.transform = '';
    translation = '';
    document.getElementById('sheetWord').textContent = query;
    document.getElementById('sheetMeaning').textContent = '';
    const status = document.getElementById('sheetStatus');
    status.textContent = '正在查询……';
    status.classList.remove('is-error');
    document.getElementById('sheetRetry').hidden = true;
    document.getElementById('sheetSave').disabled = true;
    document.getElementById('sheetSave').textContent = '保存到词汇本';
    window.speechSynthesis?.cancel();
    if (cache.has(query)) {
      fillSheet(cache.get(query));
      return;
    }
    translate(query);
  }

  function closeSheet() {
    const sheet = document.getElementById('wordSheet');
    if (sheet.hidden) return;
    sheet.style.transform = '';
    sheet.classList.add('is-closing');
    window.clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => {
      sheet.hidden = true;
      document.getElementById('wordSheetBackdrop').hidden = true;
      sheet.classList.remove('is-closing');
    }, 250);
    window.speechSynthesis?.cancel();
    requestController?.abort();
    if (currentWordEl) { currentWordEl.classList.remove('is-active'); currentWordEl = null; }
  }

  function fillSheet(text) {
    translation = text;
    document.getElementById('sheetStatus').textContent = '中文释义';
    document.getElementById('sheetStatus').classList.remove('is-error');
    document.getElementById('sheetMeaning').textContent = text;
    document.getElementById('sheetRetry').hidden = true;
    document.getElementById('sheetSave').disabled = false;
    document.getElementById('lookupResult').hidden = false;
    document.getElementById('lookupStatus').textContent = '中文释义';
    document.getElementById('lookupMeaning').textContent = text;
    document.getElementById('saveLookup').disabled = false;
  }

  function showSheetError(message) {
    const status = document.getElementById('sheetStatus');
    status.textContent = message;
    status.classList.add('is-error');
    document.getElementById('sheetMeaning').textContent = '';
    document.getElementById('sheetRetry').hidden = false;
    document.getElementById('sheetSave').disabled = true;
  }

  async function translate(query) {
    requestController?.abort();
    requestController = new AbortController();
    const controller = requestController;
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(query)}&langpair=en%7Czh-CN`, { signal: controller.signal });
      if (!response.ok) throw new Error('service');
      const data = await response.json();
      const text = String(data.responseData?.translatedText || '').trim();
      if (Number(data.responseStatus) !== 200 || !text) throw new Error('empty');
      cache.set(query, text);
      if (isSheetOpen() && sheetQuery === query) fillSheet(text);
    } catch (error) {
      if (error.name === 'AbortError' && controller !== requestController) return;
      if (isSheetOpen() && sheetQuery === query) {
        showSheetError(error.name === 'AbortError' ? '查询超时，请重试。' : '暂时没有查到释义，请稍后重试。');
      }
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function startQuery(query, wordEl, sentence) {
    const cleanQuery = query.trim().replace(/\s+/g, ' ');
    if (!cleanQuery) return;
    if (cleanQuery.length > MAX_QUERY) { showToast('选择的内容太长了，最多查询 300 个字符'); return; }
    // 同一个词再点一次 = 关闭
    if (wordEl && wordEl === currentWordEl && isSheetOpen()) { closeSheet(); return; }
    if (currentWordEl && currentWordEl !== wordEl) currentWordEl.classList.remove('is-active');
    if (wordEl) wordEl.classList.add('is-active');
    openSheet(cleanQuery, wordEl, sentence);
  }

  // ---------- 点词（防误触） ----------

  function initTapWords() {
    const body = document.getElementById('articleBody');
    let downX = 0;
    let downY = 0;
    let downTime = 0;
    body.addEventListener('pointerdown', (event) => {
      downX = event.clientX;
      downY = event.clientY;
      downTime = Date.now();
    }, { passive: true });
    body.addEventListener('pointerup', (event) => {
      if (!document.getElementById('tapLookupToggle').checked) return;
      const moved = Math.hypot(event.clientX - downX, event.clientY - downY);
      if (moved > TAP_MOVE_LIMIT || Date.now() - downTime > TAP_TIME_LIMIT) return;
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed) return;
      const wordEl = event.target.closest('.w');
      if (!wordEl || !body.contains(wordEl)) return;
      startQuery(wordEl.textContent, wordEl, sentenceOf(wordEl));
    });
  }

  function sentenceOf(node) {
    const paragraph = node.closest('p');
    if (!paragraph) return '';
    const text = paragraph.textContent;
    let offset = 0;
    for (const child of paragraph.childNodes) {
      if (child === node) break;
      offset += (child.textContent || '').length;
    }
    const wordStart = text.indexOf(node.textContent, Math.max(0, offset - 2));
    // 向两边找句子边界
    let start = wordStart;
    let end = wordStart + node.textContent.length;
    const boundary = /[.!?。！？]/;
    while (start > 0) {
      start -= 1;
      if (boundary.test(text[start])) { start += 1; break; }
    }
    while (end < text.length) {
      if (boundary.test(text[end])) { end += 1; break; }
      end += 1;
    }
    return text.slice(start, end).replace(/\s+/g, ' ').trim();
  }

  // ---------- 拖选短语 ----------

  function getSelection() {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
    const range = selection.getRangeAt(0);
    const articleBody = document.getElementById('articleBody');
    if (!articleBody.contains(range.commonAncestorContainer)) return null;
    const text = selection.toString().trim();
    return text ? { text, rect: range.getBoundingClientRect() } : null;
  }

  function updateSelectionButton() {
    const chosen = getSelection();
    const action = document.getElementById('readerSelectionAction');
    if (!chosen) { action.hidden = true; return; }
    selectedText = chosen.text;
    action.hidden = false;
    const width = action.offsetWidth || 60;
    action.style.left = `${Math.max(12, Math.min(window.innerWidth - width - 12, chosen.rect.left + chosen.rect.width / 2 - width / 2))}px`;
    // 放在选区下方，避开 iOS 系统菜单
    action.style.top = `${Math.min(window.innerHeight - 48, chosen.rect.bottom + 10)}px`;
  }

  // ---------- 卡片操作 ----------

  function speakWord() {
    if (!('speechSynthesis' in window)) { showToast('这个浏览器不支持朗读'); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(sheetQuery);
    utterance.lang = 'en-US';
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  }

  function saveSheetWord() {
    if (!sheetQuery || !translation) return;
    const exists = state.words.some((item) => item.word.toLocaleLowerCase() === sheetQuery.toLocaleLowerCase());
    if (exists) { showToast('这个表达已经在词汇本里了'); return; }
    state.words.unshift({ id: crypto.randomUUID?.() || String(Date.now()), word: sheetQuery, meaning: translation, example: currentSentence, reviews: 0, nextReview: todayKey() });
    saveState();
    const save = document.getElementById('sheetSave');
    save.textContent = '已保存';
    save.disabled = true;
    showToast('已保存到词汇本');
  }

  function initSheet() {
    document.getElementById('wordSheetClose').addEventListener('click', closeSheet);
    document.getElementById('wordSheetBackdrop').addEventListener('click', closeSheet);
    document.getElementById('sheetSpeak').addEventListener('click', speakWord);
    document.getElementById('sheetSave').addEventListener('click', saveSheetWord);
    document.getElementById('sheetRetry').addEventListener('click', () => {
      if (!sheetQuery) return;
      document.getElementById('sheetStatus').textContent = '正在查询……';
      document.getElementById('sheetRetry').hidden = true;
      translate(sheetQuery);
    });
    // 下滑手势关闭（卡片上手柄区域下拉）
    const sheet = document.getElementById('wordSheet');
    let startY = null;
    let dragging = false;
    sheet.addEventListener('pointerdown', (event) => {
      if (!event.target.closest('.word-sheet-handle') && !event.target.closest('.word-sheet-close')) return;
      startY = event.clientY;
      dragging = true;
      sheet.style.transition = 'none';
    });
    sheet.addEventListener('pointermove', (event) => {
      if (!dragging || startY === null) return;
      const dy = Math.max(0, event.clientY - startY);
      sheet.style.transform = `translateY(${dy}px)`;
    });
    sheet.addEventListener('pointerup', (event) => {
      if (!dragging) return;
      dragging = false;
      sheet.style.transition = '';
      const dy = Math.max(0, event.clientY - startY);
      startY = null;
      if (dy > 60) { closeSheet(); }
      else sheet.style.transform = '';
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeSheet();
    });
    document.addEventListener('click', (event) => {
      if (!isSheetOpen()) return;
      if (event.target.closest('#wordSheet, .w, #readerSelectionAction, .reader-topbar')) return;
      closeSheet();
    });
  }

  // ---------- 侧边栏查词（同步进底部卡片，不跳页） ----------

  function initSidebarLookup() {
    document.getElementById('lookupForm').addEventListener('submit', (event) => {
      event.preventDefault();
      const value = document.getElementById('lookupInput').value;
      if (!value.trim()) return;
      startQuery(value, null, '');
      // 侧边栏结果区同步展示
      const result = document.getElementById('lookupResult');
      result.hidden = false;
      document.getElementById('lookupStatus').textContent = '释义见底部卡片';
    });
  }

  function markRead() {
    if (!article) return;
    article.read = true;
    state.history[todayKey()] = true;
    saveState();
    document.getElementById('markRead').textContent = '已标记读完';
    showToast('已记下今天的阅读');
  }

  function init() {
    renderArticle();
    initTheme();
    initTapToggle();
    initTapWords();
    initSheet();
    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    document.addEventListener('selectionchange', () => window.setTimeout(updateSelectionButton, 30));
    document.getElementById('selectionLookup').addEventListener('mousedown', (event) => event.preventDefault());
    document.getElementById('selectionLookup').addEventListener('click', () => {
      document.getElementById('readerSelectionAction').hidden = true;
      startQuery(selectedText, null, '');
      window.getSelection()?.removeAllRanges();
    });
    initSidebarLookup();
    document.getElementById('saveLookup').addEventListener('click', () => {
      if (translation && sheetQuery) saveSheetWord();
    });
    document.getElementById('markRead').addEventListener('click', markRead);
    window.addEventListener('resize', () => { document.getElementById('readerSelectionAction').hidden = true; });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}());
