(function () {
  'use strict';

  const STORAGE_KEY = 'study-desk-v1';
  const WEEK_FOCUS_KEY = 'study-desk-week-focus';
  const THEME_KEY = 'study-desk-theme';
  const DAILY_FEED_URL = './data/daily-readings.json';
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
  const STARTER_IDS = new Set(STARTER_READINGS.map((item) => item.id));

  let toastTimer;
  let activeWordTab = 'due';
  let wordSearchQuery = '';
  let latestDailyFeed = null;
  const revealedWordIds = new Set();

  function readState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return {
        tasks: saved.tasks && typeof saved.tasks === 'object' ? saved.tasks : {},
        history: saved.history && typeof saved.history === 'object' ? saved.history : {},
        readings: Array.isArray(saved.readings) ? saved.readings : [],
        words: Array.isArray(saved.words) ? saved.words : [],
        dismissedStarterIds: Array.isArray(saved.dismissedStarterIds) ? saved.dismissedStarterIds : [],
        recommendationsSeeded: saved.recommendationsSeeded === true,
      };
    } catch (_) {
      return {
        tasks: {},
        history: {},
        readings: [],
        words: [],
        dismissedStarterIds: [],
        recommendationsSeeded: false,
      };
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
    toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2600);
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
    const bar = document.getElementById('taskProgressBar');
    if (bar) bar.style.width = `${Math.round((done / TASKS.length) * 100)}%`;
    const heroStat = document.getElementById('heroTaskStat');
    if (heroStat) heroStat.textContent = `今日清单 ${done} / ${TASKS.length}`;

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
    const restoreBtn = document.getElementById('restoreStarters');
    if (!list || !count) return;

    count.textContent = `${state.readings.length} 篇`;
    if (restoreBtn) {
      const hasDismissedDaily = latestDailyFeed
        ? latestDailyFeed.articles.some((a) => state.dismissedStarterIds.includes(a.id))
        : false;
      const hasDismissedStarter = !latestDailyFeed && state.dismissedStarterIds.some((id) => STARTER_IDS.has(id));
      restoreBtn.hidden = !(hasDismissedDaily || hasDismissedStarter);
      restoreBtn.textContent = latestDailyFeed ? '恢复今日推荐' : '恢复默认推荐';
    }

    if (state.readings.length === 0) {
      list.innerHTML = '<p class="empty-state">把想读的文章链接放在这里，读完后标记完成。</p>';
      return;
    }
    list.innerHTML = state.readings.map((item) => {
      const keywordsHtml = Array.isArray(item.keywords) && item.keywords.length > 0
        ? `<div class="reading-keywords">${item.keywords.slice(0, 5).map((k) => `<span class="kw-chip" title="${escapeHtml(k.meaning)}">${escapeHtml(k.word)}</span>`).join('')}</div>`
        : '';
      return `
      <article class="reading-item${item.read ? ' is-read' : ''}" data-reading-id="${escapeHtml(item.id)}">
        <div class="reading-item-main">
          <strong class="reading-title">${escapeHtml(item.title)}</strong>
          <small>${escapeHtml(item.source || '自选文章')} · ${escapeHtml(item.publishedAt || item.createdAt || '')}${item.level ? ` · ${escapeHtml(item.level)}` : ''}</small>
          ${item.summary ? `<p class="reading-summary">${escapeHtml(item.summary)}</p>` : ''}
          ${keywordsHtml}
        </div>
        <div class="reading-actions">
          ${item.passage ? '<button class="small-action is-primary" type="button" data-reading-action="open">本站阅读 ↗</button>' : `<a class="small-action" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">打开文章 ↗</a>`}
          <button class="small-action" type="button" data-reading-action="toggle">${item.read ? '改为未读' : '读完了'}</button>
          <button class="small-action" type="button" data-reading-action="delete" aria-label="删除 ${escapeHtml(item.title)}">删除</button>
        </div>
      </article>`;
    }).join('');
  }

  function renderWords() {
    const list = document.getElementById('dueWords');
    const dueCount = document.getElementById('dueCount');
    const allCount = document.getElementById('allCount');
    const searchWrap = document.getElementById('wordSearchWrap');
    if (!list || !dueCount || !allCount) return;

    const today = todayKey();
    const due = state.words.filter((word) => !word.nextReview || word.nextReview <= today);
    dueCount.textContent = String(due.length);
    allCount.textContent = String(state.words.length);

    document.querySelectorAll('[data-word-tab]').forEach((tab) => {
      const active = tab.dataset.wordTab === activeWordTab;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    if (searchWrap) searchWrap.hidden = activeWordTab !== 'all';

    if (activeWordTab === 'due') {
      if (due.length === 0) {
        list.innerHTML = state.words.length
          ? '<p class="empty-state">今天的到期词汇已经复习完了。可以切换到「全部词汇」回顾或检索词条。</p>'
          : '<p class="empty-state">词汇本还是空的。读到喜欢的表达时，可以把它记在左边。</p>';
        return;
      }
      list.innerHTML = due.map((word) => {
        const revealed = revealedWordIds.has(word.id);
        return `
          <article class="word-card" data-word-id="${escapeHtml(word.id)}">
            <div class="word-card-top">
              <h4>${escapeHtml(word.word)}</h4>
              <small>已复习 ${Number(word.reviews) || 0} 次</small>
            </div>
            ${revealed ? '' : '<button class="word-reveal-btn" type="button" data-word-action="reveal">先回想一下，点击显示释义与例句</button>'}
            <div class="word-answer"${revealed ? '' : ' hidden'}>
              <p class="word-meaning">${escapeHtml(word.meaning)}</p>
              ${word.example ? `<p class="word-example">${escapeHtml(word.example)}</p>` : ''}
            </div>
            <div class="word-actions">
              <button class="small-action is-primary" type="button" data-word-action="remembered">记住了 · 稍后再看</button>
              <button class="small-action" type="button" data-word-action="again">还不熟 · 明天再看</button>
              <button class="small-action" type="button" data-word-action="delete">删除</button>
            </div>
          </article>`;
      }).join('');
      return;
    }

    const q = wordSearchQuery.trim().toLowerCase();
    const filtered = q
      ? state.words.filter((w) =>
        String(w.word || '').toLowerCase().includes(q)
        || String(w.meaning || '').toLowerCase().includes(q)
        || String(w.example || '').toLowerCase().includes(q))
      : state.words;

    if (filtered.length === 0) {
      list.innerHTML = state.words.length
        ? '<p class="empty-state">没有找到匹配的词汇或释义。</p>'
        : '<p class="empty-state">词汇本还是空的。读到喜欢的表达时，可以把它记在左边。</p>';
      return;
    }

    list.innerHTML = filtered.map((word) => {
      const isDue = !word.nextReview || word.nextReview <= today;
      const scheduleText = isDue ? '今日待复习' : `下次复习 ${word.nextReview}`;
      return `
        <article class="word-card" data-word-id="${escapeHtml(word.id)}">
          <div class="word-card-top">
            <h4>${escapeHtml(word.word)}</h4>
            <span class="word-meta-tag">${escapeHtml(scheduleText)}</span>
          </div>
          <div class="word-answer">
            <p class="word-meaning">${escapeHtml(word.meaning)}</p>
            ${word.example ? `<p class="word-example">${escapeHtml(word.example)}</p>` : ''}
          </div>
          <div class="word-actions">
            <small style="color:var(--muted);align-self:center;margin-right:auto">已复习 ${Number(word.reviews) || 0} 次</small>
            <button class="small-action" type="button" data-word-action="delete">删除</button>
          </div>
        </article>`;
    }).join('');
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
    state.readings.unshift({
      id: crypto.randomUUID?.() || String(Date.now()),
      title,
      url: url.href,
      source: url.hostname.replace(/^www\./, ''),
      read: false,
      createdAt: todayKey(),
    });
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
    if (button.dataset.readingAction === 'delete') {
      const removed = state.readings.splice(index, 1)[0];
      if (removed && (STARTER_IDS.has(removed.id) || removed.isDaily) && !state.dismissedStarterIds.includes(removed.id)) {
        state.dismissedStarterIds.push(removed.id);
      }
      showToast('已从阅读清单移除');
    } else {
      state.readings[index].read = !state.readings[index].read;
    }
    saveState();
    renderReadings();
  }

  function restoreStarterReadings() {
    if (latestDailyFeed && Array.isArray(latestDailyFeed.articles) && latestDailyFeed.articles.length > 0) {
      const feedIds = new Set(latestDailyFeed.articles.map((a) => a.id));
      state.dismissedStarterIds = state.dismissedStarterIds.filter((id) => !feedIds.has(id));
      applyDailyFeed(latestDailyFeed);
      showToast('已恢复今日推荐文章');
      return;
    }
    state.dismissedStarterIds = [];
    seedStarterReadings();
    renderReadings();
    showToast('已恢复默认推荐文章');
  }

  function applyDailyFeed(feed) {
    if (!feed || !Array.isArray(feed.articles) || feed.articles.length === 0) return;
    latestDailyFeed = feed;
    const dismissed = new Set(state.dismissedStarterIds);
    const existingById = new Map(state.readings.map((item) => [item.id, item]));
    const todayIds = new Set(feed.articles.map((a) => a.id));

    const freshToday = feed.articles
      .filter((item) => item && item.id && item.passage && !dismissed.has(item.id))
      .map((item) => {
        const prev = existingById.get(item.id);
        return {
          ...item,
          isDaily: true,
          read: prev ? Boolean(prev.read) : false,
        };
      });

    // 保留用户手动添加的文章、以及往期已读完的归档文章；清理未读的旧推荐/旧静态样例
    const kept = state.readings.filter((item) => {
      if (todayIds.has(item.id)) return false;
      if (item.isDaily || STARTER_IDS.has(item.id)) return Boolean(item.read);
      return true;
    });

    state.readings = [...freshToday, ...kept];
    // 清理过期的 dismissed 记录，避免数组无限增长
    state.dismissedStarterIds = state.dismissedStarterIds.filter(
      (id) => STARTER_IDS.has(id) || todayIds.has(id),
    );
    saveState();
    renderReadings();
  }

  async function loadDailyReadings() {
    try {
      const res = await fetch(`${DAILY_FEED_URL}?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const feed = await res.json();
      if (feed && Array.isArray(feed.articles) && feed.articles.length > 0) {
        applyDailyFeed(feed);
      }
    } catch (_) {
      // 离线或尚未生成 daily-readings.json 时静默使用本地数据
    }
  }

  function addWord(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const word = String(data.get('word') || '').trim();
    const meaning = String(data.get('meaning') || '').trim();
    const example = String(data.get('example') || '').trim();
    if (!word || !meaning) return;
    state.words.unshift({
      id: crypto.randomUUID?.() || String(Date.now()),
      word,
      meaning,
      example,
      reviews: 0,
      nextReview: todayKey(),
    });
    saveState();
    form.reset();
    renderWords();
    showToast('已收进词汇本，今天可以开始复习');
  }

  function handleWordAction(event) {
    const button = event.target.closest('[data-word-action]');
    const row = event.target.closest('[data-word-id]');
    if (!button || !row) return;
    const id = row.dataset.wordId;
    const index = state.words.findIndex((word) => word.id === id);
    if (index < 0) return;

    const action = button.dataset.wordAction;
    if (action === 'reveal') {
      revealedWordIds.add(id);
      renderWords();
      return;
    }
    if (action === 'delete') {
      state.words.splice(index, 1);
      revealedWordIds.delete(id);
      showToast('词条已删除');
    } else {
      const word = state.words[index];
      const interval = action === 'again' ? 1 : [1, 2, 4, 7, 14, 30][Math.min(Number(word.reviews) || 0, 5)];
      word.reviews = (Number(word.reviews) || 0) + 1;
      const next = new Date();
      next.setDate(next.getDate() + interval);
      word.nextReview = localDate(next);
      revealedWordIds.delete(id);
      showToast(action === 'again' ? '已标记还不熟，明天再次复习' : `已记住，${interval} 天后再次复习`);
    }
    saveState();
    renderWords();
  }

  function seedStarterReadings() {
    const dismissed = new Set(state.dismissedStarterIds);
    const newRecommendations = [];
    STARTER_READINGS.forEach((recommendation) => {
      if (dismissed.has(recommendation.id)) return;
      const existingIndex = state.readings.findIndex((item) => item.id === recommendation.id);
      if (existingIndex === -1) {
        newRecommendations.push({ ...recommendation });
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
    if (newRecommendations.length > 0 || !state.recommendationsSeeded) {
      state.readings = [...newRecommendations, ...state.readings];
      state.recommendationsSeeded = true;
      saveState();
    }
  }

  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const isDark = theme === 'dark';
    const button = document.getElementById('themeToggle');
    const sun = document.getElementById('iconSun');
    const moon = document.getElementById('iconMoon');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (sun) sun.style.display = isDark ? 'none' : '';
    if (moon) moon.style.display = isDark ? '' : 'none';
    if (button) {
      button.setAttribute('aria-label', isDark ? '切换浅色晨纸模式' : '切换深色夜灯模式');
      button.setAttribute('title', isDark ? '当前夜灯模式，点击切换晨纸' : '当前晨纸模式，点击切换夜灯');
    }
    if (meta) meta.setAttribute('content', isDark ? '#131917' : '#f6f4ee');
  }

  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (_) { /* Keep default */ }
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    setTheme(saved || (prefersDark ? 'dark' : 'light'));
    document.getElementById('themeToggle')?.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      setTheme(next);
      try { localStorage.setItem(THEME_KEY, next); } catch (_) { showToast('主题已切换，但浏览器未保存偏好'); }
    });
  }

  function initMobileMenu() {
    const button = document.querySelector('.mobile-menu');
    const nav = document.getElementById('mainNav');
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

  function initScrollSpy() {
    const progress = document.getElementById('scrollProgress');
    const navLinks = Array.from(document.querySelectorAll('#mainNav a'));
    const sections = navLinks.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);

    function onScroll() {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      if (progress && scrollable > 0) {
        progress.style.width = `${Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100))}%`;
      }
      const pos = window.scrollY + 180;
      let current = '';
      sections.forEach((sec) => {
        if (sec.offsetTop <= pos) current = sec.id;
      });
      navLinks.forEach((link) => {
        link.classList.toggle('is-active', link.getAttribute('href') === `#${current}`);
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  function exportData() {
    let weekFocus = '';
    try { weekFocus = localStorage.getItem(WEEK_FOCUS_KEY) || ''; } catch (_) { /* ignore */ }
    const payload = {
      version: 2,
      exportedAt: new Date().toISOString(),
      ...state,
      weekFocus,
    };
    const file = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = `study-desk-${todayKey()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    showToast('复习记录与本周重点已导出');
  }

  function importDataFromFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || typeof parsed !== 'object') throw new Error('invalid');
        const hasValidShape = (
          (parsed.tasks && typeof parsed.tasks === 'object')
          || Array.isArray(parsed.readings)
          || Array.isArray(parsed.words)
          || typeof parsed.weekFocus === 'string'
        );
        if (!hasValidShape) throw new Error('shape');

        state = {
          tasks: parsed.tasks && typeof parsed.tasks === 'object' ? parsed.tasks : {},
          history: parsed.history && typeof parsed.history === 'object' ? parsed.history : {},
          readings: Array.isArray(parsed.readings) ? parsed.readings : [],
          words: Array.isArray(parsed.words) ? parsed.words : [],
          dismissedStarterIds: Array.isArray(parsed.dismissedStarterIds) ? parsed.dismissedStarterIds : [],
          recommendationsSeeded: true,
        };
        saveState();

        if (typeof parsed.weekFocus === 'string') {
          try { localStorage.setItem(WEEK_FOCUS_KEY, parsed.weekFocus); } catch (_) { /* ignore */ }
          window.dispatchEvent(new CustomEvent('study-desk:week-focus-sync', { detail: parsed.weekFocus }));
        }

        revealedWordIds.clear();
        renderTasks();
        renderReadings();
        renderWords();
        showToast('备份已成功导入并恢复');
      } catch (_) {
        showToast('导入失败：请选择有效的自习室 JSON 备份文件');
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  function init() {
    updateDate();
    seedStarterReadings();
    renderTasks();
    renderReadings();
    renderWords();
    initTheme();
    initMobileMenu();
    initScrollSpy();
    loadDailyReadings();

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
    document.getElementById('restoreStarters')?.addEventListener('click', restoreStarterReadings);
    document.getElementById('wordForm')?.addEventListener('submit', addWord);
    document.getElementById('dueWords')?.addEventListener('click', handleWordAction);

    document.querySelectorAll('[data-word-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        activeWordTab = tab.dataset.wordTab;
        renderWords();
      });
    });
    document.getElementById('wordSearch')?.addEventListener('input', (event) => {
      wordSearchQuery = event.target.value;
      renderWords();
    });

    document.getElementById('exportData')?.addEventListener('click', exportData);
    const importBtn = document.getElementById('importDataBtn');
    const importInput = document.getElementById('importDataInput');
    if (importBtn && importInput) {
      importBtn.addEventListener('click', () => importInput.click());
      importInput.addEventListener('change', () => {
        if (importInput.files && importInput.files[0]) {
          importDataFromFile(importInput.files[0]);
          importInput.value = '';
        }
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}());
