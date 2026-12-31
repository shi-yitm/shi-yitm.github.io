(() => {
  'use strict';

  const examDay = Date.UTC(2027, 11, 25);
  const millisecondsPerDay = 24 * 60 * 60 * 1000;
  const weekFocusKey = 'study-desk-week-focus';

  function updateCountdowns() {
    const now = new Date();
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const daysLeft = Math.round((examDay - today) / millisecondsPerDay);

    const countdown = document.getElementById('examCountdown');
    const heroCountdown = document.getElementById('heroCountdown');

    if (daysLeft > 0) {
      if (countdown) countdown.textContent = `距离考研初试还有 ${daysLeft} 天`;
      if (heroCountdown) heroCountdown.textContent = `距初试 ${daysLeft} 天`;
    } else if (daysLeft === 0) {
      if (countdown) countdown.textContent = '今天是暂定的初试日';
      if (heroCountdown) heroCountdown.textContent = '今日初试';
    } else {
      if (countdown) countdown.textContent = '暂定的初试日期已过';
      if (heroCountdown) heroCountdown.textContent = '已完成初试';
    }
  }

  function initPlan() {
    updateCountdowns();
    window.setInterval(updateCountdowns, 60_000);

    const weekFocus = document.getElementById('weekFocus');
    const statusEl = document.getElementById('weekFocusStatus');
    if (!weekFocus) return;

    let saveHintTimer;
    function loadFocus() {
      try {
        const savedFocus = window.localStorage.getItem(weekFocusKey);
        if (savedFocus !== null) weekFocus.value = savedFocus;
      } catch (_) {
        // 浏览器限制存储时仍可输入
      }
    }

    loadFocus();

    weekFocus.addEventListener('input', () => {
      try {
        window.localStorage.setItem(weekFocusKey, weekFocus.value);
        if (statusEl) {
          statusEl.textContent = '已保存';
          window.clearTimeout(saveHintTimer);
          saveHintTimer = window.setTimeout(() => {
            statusEl.textContent = '自动保存到本地';
          }, 1500);
        }
      } catch (_) {
        if (statusEl) statusEl.textContent = '本地存储受限';
      }
    });

    window.addEventListener('study-desk:week-focus-sync', (event) => {
      if (typeof event.detail === 'string') {
        weekFocus.value = event.detail;
        if (statusEl) statusEl.textContent = '已从备份恢复';
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPlan, { once: true });
  } else {
    initPlan();
  }
})();
