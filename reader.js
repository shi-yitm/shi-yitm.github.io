(function () {
  'use strict';

  const STORAGE_KEY = 'study-desk-v1';
  const MAX_QUERY = 100;
  let article;
  let selectedText = '';
  let translation = '';
  let requestController;
  let toastTimer;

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
    document.getElementById('articleBody').innerHTML = article.passage.split(/\n\s*\n/).map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('');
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

  function updateProgress() {
    const articleBody = document.getElementById('articleBody');
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const percent = scrollable <= 0 ? 100 : Math.min(100, Math.round((window.scrollY / scrollable) * 100));
    document.getElementById('readingProgressBar').style.width = `${percent}%`;
    document.getElementById('readingPercent').textContent = `${percent}% 已读`;
    if (articleBody) articleBody.setAttribute('data-progress', String(percent));
  }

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
    const width = action.offsetWidth || 74;
    action.style.left = `${Math.max(12, Math.min(window.innerWidth - width - 12, chosen.rect.left + chosen.rect.width / 2 - width / 2))}px`;
    action.style.top = `${Math.max(12, chosen.rect.top - 48)}px`;
  }

  async function lookup(query) {
    const input = document.getElementById('lookupInput');
    const result = document.getElementById('lookupResult');
    const status = document.getElementById('lookupStatus');
    const meaning = document.getElementById('lookupMeaning');
    const save = document.getElementById('saveLookup');
    const cleanQuery = query.trim();
    if (!cleanQuery) return;
    if (cleanQuery.length > MAX_QUERY) { showToast('请只查询一个单词或短语'); return; }
    input.value = cleanQuery;
    result.hidden = false;
    status.textContent = '正在查询……';
    meaning.textContent = '';
    save.disabled = true;
    translation = '';
    requestController?.abort();
    requestController = new AbortController();
    const timeout = window.setTimeout(() => requestController.abort(), 12000);
    try {
      const response = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(cleanQuery)}&langpair=en%7Czh-CN`, { signal: requestController.signal });
      if (!response.ok) throw new Error('service');
      const data = await response.json();
      translation = String(data.responseData?.translatedText || '').trim();
      if (data.responseStatus !== 200 || !translation) throw new Error('empty');
      status.textContent = '中文释义';
      meaning.textContent = translation;
      save.disabled = false;
    } catch (error) {
      status.textContent = error.name === 'AbortError' ? '查询超时，请重试。' : '暂时没有查到释义，请稍后重试。';
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function saveWord() {
    const word = document.getElementById('lookupInput').value.trim();
    if (!word || !translation) return;
    const exists = state.words.some((item) => item.word.toLocaleLowerCase() === word.toLocaleLowerCase());
    if (exists) { showToast('这个表达已经在词汇本里了'); return; }
    state.words.unshift({ id: crypto.randomUUID?.() || String(Date.now()), word, meaning: translation, example: '', reviews: 0, nextReview: todayKey() });
    saveState();
    document.getElementById('saveLookup').textContent = '已保存';
    document.getElementById('saveLookup').disabled = true;
    showToast('已保存到词汇本');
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
    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    document.addEventListener('selectionchange', () => window.setTimeout(updateSelectionButton, 30));
    document.getElementById('selectionLookup').addEventListener('mousedown', (event) => event.preventDefault());
    document.getElementById('selectionLookup').addEventListener('click', () => {
      document.getElementById('readerSelectionAction').hidden = true;
      lookup(selectedText);
      document.getElementById('lookupInput').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    document.getElementById('lookupForm').addEventListener('submit', (event) => {
      event.preventDefault();
      lookup(document.getElementById('lookupInput').value);
    });
    document.getElementById('saveLookup').addEventListener('click', saveWord);
    document.getElementById('markRead').addEventListener('click', markRead);
    window.addEventListener('resize', () => { document.getElementById('readerSelectionAction').hidden = true; });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}());
