(function () {
  'use strict';

  const STORAGE_KEY = 'study-desk-v1';
  const THEME_KEY = 'study-desk-theme';
  const MAX_TRANSLATION_LENGTH = 100;
  const DAY_NAMES = ['日', '一', '二', '三', '四', '五', '六'];
  const TASKS = ['reading', 'words', 'major', 'note'];
  const STARTER_READINGS = [
    {
      id: 'starter-ai-language-level-1',
      title: 'People do not understand the language of AI agents — level 1',
      url: 'https://www.newsinlevels.com/products/people-do-not-understand-the-language-of-ai-agents-level-1/',
      source: 'News in Levels',
      publishedAt: '2026-12-14',
      level: 'Level 1 · 科技',
      summary: '用简短句子介绍 AI 程序如何彼此交流，以及专家为何希望制定新规则。',
      passage: 'Some computer programs called AI agents can talk to each other. They may use a kind of language that people cannot easily read. Brad Smith, a leader at Microsoft, says this could make it hard for people to understand what the programs are doing. He wants companies and governments to make clear rules.\n\nAI agents are programs that can plan and complete tasks. For example, one agent may search for information while another agent writes a report. They can share messages and divide a large job into smaller jobs. This can save time, but it also creates a new problem. People may not know what the programs are saying to one another.\n\nAI programs can work very quickly. They can also help people with many everyday tasks. But people need to know who is responsible when something goes wrong. If a program gives a wrong answer, people should be able to ask why it made that choice. Clear records can help people check the steps taken by an AI agent.\n\nThe discussion is new, and experts do not agree on every answer. Some people think strict rules will slow down new ideas. Other people think rules will make the technology safer and more useful. Both sides agree that people need better information about how AI works.\n\nSchools and companies are also learning how to use these programs. Students may use an AI agent to organize notes or practice a language. Workers may use one to find data or prepare a first draft. In each case, a person still needs to read the result carefully.\n\nMany people think AI should be easy to understand and safe to use. The technology is changing quickly, so governments, companies and users will need to keep talking. The most important question is simple: how can powerful programs help people while people remain in control?',
      read: false,
    },
    {
      id: 'starter-germany-election-level-1',
      title: 'Far-right party wins in Germany — level 1',
      url: 'https://www.newsinlevels.com/products/far-right-party-wins-in-germany-level-1/',
      source: 'News in Levels',
      publishedAt: '2026-12-14',
      level: 'Level 1 · 时事',
      summary: '了解德国一个州的新领导人如何产生，练习政治新闻中的基础表达。',
      passage: 'A new political leader has been chosen in the German state of Saxony-Anhalt. Ulrich Siegmund, a member of the AfD party, became the state leader after politicians voted for him. Some members of other parties also supported him.\n\nThe result is important because many German politicians have usually refused to work with the AfD. The party wants to change rules about immigration and support for Ukraine. People have different opinions about these plans.\n\nA state government needs support from enough members of its parliament. This means that a small number of votes can make a big difference. Before the vote, other parties had said that they did not want to work with the AfD. The final result surprised many people.\n\nSupporters of the AfD say the party should be allowed to take part in government because many voters chose it. Critics worry about the party’s ideas on immigration and its views about Germany’s relationship with other countries. The debate is part of a larger discussion across Europe.\n\nThe new leader will now need to work with people who did not support him at first. He must help make decisions about schools, transport, jobs and local services. Political promises can sound simple during an election, but governing often requires compromise.\n\nThe news shows how a political system works through votes and cooperation. It also shows why a result can be important even when it happens in one small state. People in Saxony-Anhalt will watch to see what the new leader does next and whether the government can work together.\n\nFor English learners, this story gives useful words for current affairs: leader, member, vote, party, support, rule and government. These words appear often in news reports, so learning them can make future articles easier to understand.',
      read: false,
    },
    {
      id: 'starter-pizza-companies-level-1',
      title: 'Pizza companies are closing in the US — level 1',
      url: 'https://www.newsinlevels.com/products/pizza-companies-are-closing-in-the-us-level-1/',
      source: 'News in Levels',
      publishedAt: '2026-12-11',
      level: 'Level 1 · 生活',
      summary: '从披萨店客流变化聊外卖应用和物价，主题贴近日常生活。',
      passage: 'Some pizza restaurants in the United States are closing. Pizza Hut and Papa John’s have lost customers and are shutting some stores.\n\nIn the past, pizza was one of the few meals people could order and have delivered to their homes. A pizza restaurant could become a regular part of a family’s week. People knew the menu, called the store and waited for the food to arrive.\n\nToday, phone apps offer food from many kinds of restaurants. People can choose noodles, burgers, rice or other meals with a few taps. A customer can compare prices and delivery times before ordering. This gives people more choices, but it also creates more competition for each restaurant.\n\nFood prices are also high, so many people are spending less. Cheese, flour, energy and workers all cost more than before. When a family has a smaller budget, eating at home may be cheaper. Some customers still order pizza, but they may order less often or choose a smaller meal.\n\nRestaurant companies are trying to understand what customers want now. They may offer special prices, smaller portions or new products. They may also use their own apps to communicate with customers. A good product is important, but convenience and price are important too.\n\nThe change is part of a larger story about technology and daily life. A phone app can make ordering food easier, but it can also change which businesses survive. Familiar companies need to learn new habits and respond to new competition.\n\nEven a popular restaurant needs enough customers to stay open. The pizza story is therefore about more than pizza. It is about how people spend money, how technology changes choices and how businesses try to keep up with everyday life.',
      read: false,
    },
  ];
  let toastTimer;
  let readerSaveTimer;
  let translationRequest;
  let translationSequence = 0;
  let selectedPhrase = '';
  let completedTranslation = '';

  function readState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return {
        tasks: saved.tasks && typeof saved.tasks === 'object' ? saved.tasks : {},
        history: saved.history && typeof saved.history === 'object' ? saved.history : {},
        readings: Array.isArray(saved.readings) ? saved.readings : [],
        words: Array.isArray(saved.words) ? saved.words : [],
        readerText: typeof saved.readerText === 'string' ? saved.readerText : '',
        recommendationsSeeded: saved.recommendationsSeeded === true,
      };
    } catch (_) {
      return { tasks: {}, history: {}, readings: [], words: [], readerText: '', recommendationsSeeded: false };
    }
  }

  let state = readState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (_) {
      showToast('浏览器空间不足，记录暂时无法保存');
      return false;
    }
  }

  function localDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function todayKey() {
    return localDate(new Date());
  }

  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[char]));
  }

  function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2400);
  }

  function updateDate() {
    const now = new Date();
    const date = document.getElementById('todayDate');
    const weekday = document.getElementById('todayWeekday');
    if (date) {
      date.textContent = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric' }).format(now);
    }
    if (weekday) weekday.textContent = `星期${DAY_NAMES[now.getDay()]} · 给自己留一点专注的时间`;
  }

  function getTodayTasks() {
    if (!state.tasks[todayKey()]) state.tasks[todayKey()] = {};
    return state.tasks[todayKey()];
  }

  function renderTasks() {
    const todayTasks = getTodayTasks();
    document.querySelectorAll('[data-task]').forEach((input) => {
      input.checked = Boolean(todayTasks[input.dataset.task]);
    });
    const done = TASKS.filter((task) => todayTasks[task]).length;
    const progress = document.getElementById('taskProgress');
    if (progress) progress.textContent = `${done} / ${TASKS.length} 完成`;

    const history = { ...state.history };
    Object.keys(state.tasks).forEach((day) => {
      if (Object.values(state.tasks[day] || {}).some(Boolean)) history[day] = true;
    });
    state.history = history;

    const days = [];
    const now = new Date();
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      days.push({ key: localDate(date), label: DAY_NAMES[date.getDay()], isToday: offset === 0 });
    }
    const weekDays = document.getElementById('weekDays');
    if (weekDays) {
      weekDays.innerHTML = days.map((day) => `
        <span class="week-day${state.history[day.key] ? ' is-done' : ''}${day.isToday ? ' is-today' : ''}" aria-label="${day.key}${state.history[day.key] ? ' 已完成' : ' 未记录'}">
          <span class="week-day-dot" aria-hidden="true"></span><span>${day.label}</span>
        </span>`).join('');
    }
    const weekCount = document.getElementById('weekCount');
    if (weekCount) weekCount.textContent = String(days.filter((day) => state.history[day.key]).length);
  }

  function renderReadings() {
    const list = document.getElementById('readingItems');
    const count = document.getElementById('readingCount');
    if (!list || !count) return;
    count.textContent = `${state.readings.length} 篇`;
    if (state.readings.length === 0) {
      list.innerHTML = '<p class="empty-state">把想读的文章链接放在这里，读完后标记完成。</p>';
      return;
    }
    list.innerHTML = state.readings.map((item) => `
      <article class="reading-item${item.read ? ' is-read' : ''}" data-reading-id="${escapeHtml(item.id)}">
        <div class="reading-item-main"><strong class="reading-title">${escapeHtml(item.title)}</strong><small>${escapeHtml(item.source || '自选文章')} · ${escapeHtml(item.publishedAt || item.createdAt || '')}${item.level ? ` · ${escapeHtml(item.level)}` : ''}</small>${item.summary ? `<p class="reading-summary">${escapeHtml(item.summary)}</p>` : ''}</div>
        <div class="reading-actions">${item.passage ? `<button class="small-action is-primary" type="button" data-reading-action="open">本站阅读 ↗</button>` : `<a class="small-action" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">打开文章 ↗</a>`}<button class="small-action" type="button" data-reading-action="toggle">${item.read ? '改为未读' : '读完了'}</button><button class="small-action" type="button" data-reading-action="delete" aria-label="删除 ${escapeHtml(item.title)}">删除</button></div>
      </article>`).join('');
  }

  function renderWords() {
    const list = document.getElementById('dueWords');
    const dueCount = document.getElementById('dueCount');
    if (!list || !dueCount) return;
    const today = todayKey();
    const due = state.words.filter((word) => !word.nextReview || word.nextReview <= today);
    dueCount.textContent = `${due.length} 个待复习`;
    if (due.length === 0) {
      list.innerHTML = state.words.length
        ? '<p class="empty-state">今天的词汇已经复习完了。新词会在合适的时候再次出现。</p>'
        : '<p class="empty-state">词汇本还是空的。读到喜欢的表达时，可以把它记在左边。</p>';
      return;
    }
    list.innerHTML = due.map((word) => `
      <article class="word-card" data-word-id="${escapeHtml(word.id)}">
        <div class="word-card-top"><h4>${escapeHtml(word.word)}</h4><small>已复习 ${Number(word.reviews) || 0} 次</small></div>
        <p class="word-meaning">${escapeHtml(word.meaning)}</p>
        ${word.example ? `<p class="word-example">${escapeHtml(word.example)}</p>` : ''}
        <div class="word-actions"><button class="small-action is-primary" type="button" data-word-action="remembered">记住了 · 稍后再看</button><button class="small-action" type="button" data-word-action="again">还不熟 · 明天再看</button><button class="small-action" type="button" data-word-action="delete">删除</button></div>
      </article>`).join('');
  }

  function addReading(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const title = String(data.get('title') || '').trim();
    const rawUrl = String(data.get('url') || '').trim();
    const message = document.getElementById('readingMessage');
    let url;
    try {
      url = new URL(rawUrl);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('protocol');
    } catch (_) {
      if (message) message.textContent = '请填写以 http:// 或 https:// 开头的有效链接。';
      return;
    }
    if (!title) return;
    state.readings.unshift({ id: crypto.randomUUID?.() || String(Date.now()), title, url: url.href, source: url.hostname.replace(/^www\./, ''), read: false, createdAt: todayKey() });
    saveState();
    form.reset();
    if (message) message.textContent = '';
    renderReadings();
    showToast('文章已加入阅读清单');
  }

  function handleReadingAction(event) {
    const button = event.target.closest('[data-reading-action]');
    const row = event.target.closest('[data-reading-id]');
    if (!button || !row) return;
    const index = state.readings.findIndex((item) => item.id === row.dataset.readingId);
    if (index < 0) return;
    if (button.dataset.readingAction === 'open') {
      window.location.href = `reader.html?id=${encodeURIComponent(state.readings[index].id)}`;
      return;
    }
    if (button.dataset.readingAction === 'delete') state.readings.splice(index, 1);
    else state.readings[index].read = !state.readings[index].read;
    saveState();
    renderReadings();
  }

  function addWord(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const word = String(data.get('word') || '').trim();
    const meaning = String(data.get('meaning') || '').trim();
    const example = String(data.get('example') || '').trim();
    if (!word || !meaning) return;
    state.words.unshift({ id: crypto.randomUUID?.() || String(Date.now()), word, meaning, example, reviews: 0, nextReview: todayKey() });
    saveState();
    form.reset();
    renderWords();
    showToast('已收进词汇本，今天可以开始复习');
  }

  function handleWordAction(event) {
    const button = event.target.closest('[data-word-action]');
    const row = event.target.closest('[data-word-id]');
    if (!button || !row) return;
    const index = state.words.findIndex((word) => word.id === row.dataset.wordId);
    if (index < 0) return;
    if (button.dataset.wordAction === 'delete') {
      state.words.splice(index, 1);
    } else {
      const word = state.words[index];
      const interval = button.dataset.wordAction === 'again' ? 1 : [1, 2, 4, 7, 14, 30][Math.min(Number(word.reviews) || 0, 5)];
      word.reviews = (Number(word.reviews) || 0) + 1;
      const next = new Date();
      next.setDate(next.getDate() + interval);
      word.nextReview = localDate(next);
    }
    saveState();
    renderWords();
    if (state.words.length === 0) showToast('词汇本已更新');
  }

  function seedStarterReadings() {
    const newRecommendations = [];
    STARTER_READINGS.forEach((recommendation) => {
      const existingIndex = state.readings.findIndex((item) => item.id === recommendation.id);
      if (existingIndex === -1) {
        newRecommendations.push(recommendation);
        return;
      }
      const existing = state.readings[existingIndex];
      state.readings[existingIndex] = {
        ...recommendation,
        ...existing,
        source: recommendation.source,
        publishedAt: recommendation.publishedAt,
        level: recommendation.level,
        summary: recommendation.summary,
        passage: recommendation.passage,
      };
    });
    state.readings = [...newRecommendations, ...state.readings];
    state.recommendationsSeeded = true;
    saveState();
  }

  function openLocalReading(item) {
    const heading = document.getElementById('readerArticleHeading');
    const source = document.getElementById('readerArticleSource');
    const title = document.getElementById('readerArticleTitle');
    const original = document.getElementById('readerArticleOriginal');
    const reader = document.getElementById('readerText');
    source.textContent = `${item.source} · ${item.publishedAt} · ${item.level} · 本站英文学习版`;
    title.textContent = item.title;
    original.href = item.url;
    heading.hidden = false;
    reader.textContent = item.passage;
    reader.contentEditable = 'false';
    heading.scrollIntoView({ behavior: 'instant', block: 'center' });
    reader.focus({ preventScroll: true });
  }

  function positionNearRange(element, rect) {
    const width = element.offsetWidth || 150;
    const height = element.offsetHeight || 48;
    const left = Math.max(12, Math.min(window.innerWidth - width - 12, rect.left + rect.width / 2 - width / 2));
    let top = rect.bottom + 10;
    if (top + height > window.innerHeight - 12) top = rect.top - height - 10;
    element.style.left = `${left}px`;
    element.style.top = `${Math.max(12, top)}px`;
  }

  function closeTranslation() {
    translationSequence += 1;
    translationRequest?.abort();
    translationRequest = null;
    document.getElementById('translationCard').hidden = true;
    document.getElementById('selectionAction').hidden = true;
  }

  function updateSelectionAction() {
    if (!document.getElementById('translationCard').hidden) return;
    const reader = document.getElementById('readerText');
    const selection = window.getSelection();
    if (!reader || !selection || selection.isCollapsed || !selection.rangeCount) {
      document.getElementById('selectionAction').hidden = true;
      return;
    }
    const range = selection.getRangeAt(0);
    if (!reader.contains(range.commonAncestorContainer)) {
      document.getElementById('selectionAction').hidden = true;
      return;
    }
    selectedPhrase = selection.toString().trim();
    if (!selectedPhrase) {
      document.getElementById('selectionAction').hidden = true;
      return;
    }
    document.getElementById('translationCard').hidden = true;
    const action = document.getElementById('selectionAction');
    action.hidden = false;
    positionNearRange(action, range.getBoundingClientRect());
  }

  async function translateSelectedText() {
    const query = selectedPhrase.trim();
    const card = document.getElementById('translationCard');
    const status = document.getElementById('translationStatus');
    const result = document.getElementById('translationResult');
    const saveButton = document.getElementById('saveTranslation');
    const title = document.getElementById('translationTitle');
    const selectionAction = document.getElementById('selectionAction');
    if (!query) return;

    translationRequest?.abort();
    const requestId = ++translationSequence;
    translationRequest = new AbortController();
    completedTranslation = '';
    title.textContent = query;
    result.textContent = '';
    status.classList.remove('is-error');
    saveButton.disabled = true;
    saveButton.textContent = '保存到词汇本';
    card.hidden = false;
    const actionBounds = selectionAction.getBoundingClientRect();
    selectionAction.hidden = true;
    positionNearRange(card, actionBounds);

    if (query.length > MAX_TRANSLATION_LENGTH) {
      status.textContent = '请只选一个单词或短语，最多 100 个字符。';
      status.classList.add('is-error');
      return;
    }

    status.textContent = '正在查询中文释义……';
    const timeout = window.setTimeout(() => translationRequest?.abort(), 12000);
    try {
      const endpoint = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(query)}&langpair=en%7Czh-CN`;
      const response = await fetch(endpoint, { signal: translationRequest.signal });
      if (!response.ok) throw new Error('service');
      const data = await response.json();
      if (requestId !== translationSequence) return;
      const translatedText = String(data.responseData?.translatedText || '').trim();
      if (data.responseStatus !== 200 || !translatedText) throw new Error('empty');
      completedTranslation = translatedText;
      status.textContent = '自动翻译结果';
      result.textContent = translatedText;
      saveButton.disabled = false;
    } catch (error) {
      if (error.name === 'AbortError' && requestId !== translationSequence) return;
      status.textContent = '暂时没有查到释义，请检查网络后重试。';
      status.classList.add('is-error');
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function saveSelectedTranslation() {
    if (!selectedPhrase || !completedTranslation) return;
    const normalized = selectedPhrase.toLocaleLowerCase();
    const alreadySaved = state.words.some((word) => word.word.trim().toLocaleLowerCase() === normalized);
    if (alreadySaved) {
      showToast('这个表达已经在词汇本里了');
      return;
    }
    state.words.unshift({
      id: crypto.randomUUID?.() || String(Date.now()),
      word: selectedPhrase,
      meaning: completedTranslation,
      example: '',
      reviews: 0,
      nextReview: todayKey(),
    });
    saveState();
    renderWords();
    const saveButton = document.getElementById('saveTranslation');
    saveButton.disabled = true;
    saveButton.textContent = '已保存';
    showToast('释义已保存到词汇本');
  }

  function initReaderDesk() {
    const reader = document.getElementById('readerText');
    const action = document.getElementById('selectionAction');
    if (!reader || !action) return;
    reader.textContent = state.readerText;

    reader.addEventListener('input', () => {
      state.readerText = reader.innerText;
      window.clearTimeout(readerSaveTimer);
      readerSaveTimer = window.setTimeout(saveState, 450);
    });
    reader.addEventListener('paste', (event) => {
      const plainText = event.clipboardData?.getData('text/plain');
      if (plainText === undefined) return;
      event.preventDefault();
      const selection = window.getSelection();
      if (!selection?.rangeCount) return;
      const range = selection.getRangeAt(0);
      range.deleteContents();
      const textNode = document.createTextNode(plainText);
      range.insertNode(textNode);
      range.setStartAfter(textNode);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
      reader.dispatchEvent(new Event('input', { bubbles: true }));
    });
    reader.addEventListener('mouseup', updateSelectionAction);
    reader.addEventListener('keyup', updateSelectionAction);
    document.addEventListener('selectionchange', () => window.setTimeout(updateSelectionAction, 30));

    document.getElementById('translateSelection').addEventListener('mousedown', (event) => event.preventDefault());
    document.getElementById('translateSelection').addEventListener('click', translateSelectedText);
    document.getElementById('saveTranslation').addEventListener('click', saveSelectedTranslation);
    document.getElementById('closeTranslation').addEventListener('click', closeTranslation);
    document.getElementById('clearReader').addEventListener('click', () => {
      reader.textContent = '';
      reader.contentEditable = 'true';
      document.getElementById('readerArticleHeading').hidden = true;
      state.readerText = '';
      saveState();
      closeTranslation();
      showToast('阅读区已清空');
    });
    window.addEventListener('scroll', () => {
      if (!document.getElementById('translationCard').hidden) return;
      updateSelectionAction();
    }, { passive: true });
    window.addEventListener('resize', () => {
      action.hidden = true;
      if (!document.getElementById('translationCard').hidden) closeTranslation();
    });
  }

  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const button = document.querySelector('.theme-button');
    if (button) {
      button.textContent = theme === 'dark' ? '☼' : '◐';
      button.setAttribute('aria-label', theme === 'dark' ? '切换浅色模式' : '切换深色模式');
    }
  }

  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (_) { /* Keep the default theme. */ }
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    setTheme(saved || (prefersDark ? 'dark' : 'light'));
    document.querySelector('.theme-button')?.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      setTheme(next);
      try { localStorage.setItem(THEME_KEY, next); } catch (_) { showToast('主题已切换，但浏览器未保存偏好'); }
    });
  }

  function initMobileMenu() {
    const button = document.querySelector('.mobile-menu');
    const nav = document.querySelector('.main-nav');
    if (!button || !nav) return;
    button.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      button.setAttribute('aria-expanded', String(open));
      button.setAttribute('aria-label', open ? '关闭导航' : '打开导航');
      button.textContent = open ? '×' : '☰';
    });
    nav.addEventListener('click', (event) => {
      if (event.target.closest('a')) {
        nav.classList.remove('is-open');
        button.setAttribute('aria-expanded', 'false');
        button.setAttribute('aria-label', '打开导航');
        button.textContent = '☰';
      }
    });
  }

  function exportData() {
    const payload = { exportedAt: new Date().toISOString(), ...state };
    const file = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = `study-desk-${todayKey()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    showToast('复习记录已导出');
  }

  function init() {
    updateDate();
    seedStarterReadings();
    renderTasks();
    renderReadings();
    renderWords();
    initTheme();
    initMobileMenu();
    initReaderDesk();

    document.getElementById('taskList')?.addEventListener('change', (event) => {
      const input = event.target.closest('[data-task]');
      if (!input) return;
      getTodayTasks()[input.dataset.task] = input.checked;
      if (input.checked) state.history[todayKey()] = true;
      renderTasks();
      saveState();
    });
    document.getElementById('readingForm')?.addEventListener('submit', addReading);
    document.getElementById('readingItems')?.addEventListener('click', handleReadingAction);
    document.getElementById('wordForm')?.addEventListener('submit', addWord);
    document.getElementById('dueWords')?.addEventListener('click', handleWordAction);
    document.getElementById('exportData')?.addEventListener('click', exportData);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}());
