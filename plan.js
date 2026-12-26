(() => {
  'use strict';

  const examDay = Date.UTC(2027, 11, 25);
  const millisecondsPerDay = 24 * 60 * 60 * 1000;
  const weekFocusKey = 'study-desk-week-focus';

  function initPlan() {
    const plan = document.getElementById('plan');
    if (!plan) return;

    const countdown = plan.querySelector('#examCountdown');
    if (countdown) {
      function updateCountdown() {
        const now = new Date();
        // 按本地日历日期计算，避免夏令时影响天数。
        const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
        const daysLeft = (examDay - today) / millisecondsPerDay;

        if (daysLeft > 0) {
          countdown.textContent = `距离考研初试还有 ${daysLeft} 天`;
        } else if (daysLeft === 0) {
          countdown.textContent = '今天是暂定的初试日';
        } else {
          countdown.textContent = '暂定的初试日期已过';
        }
      }

      updateCountdown();
      window.setInterval(updateCountdown, 60_000);
    }

    const weekFocus = plan.querySelector('#weekFocus');
    if (!weekFocus) return;

    try {
      const savedFocus = window.localStorage.getItem(weekFocusKey);
      if (savedFocus !== null) weekFocus.value = savedFocus;
    } catch {
      // 浏览器限制存储时，输入框仍然可以编辑。
    }

    weekFocus.addEventListener('input', () => {
      try {
        window.localStorage.setItem(weekFocusKey, weekFocus.value);
      } catch {
        // 保留当前输入的内容。
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPlan, { once: true });
  } else {
    initPlan();
  }
})();
