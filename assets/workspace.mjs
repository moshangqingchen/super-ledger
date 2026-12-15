import { dailySeries, monthSequence, sortedLedgerRows } from './ledger-insights.mjs';
import { accountCurrency, formatAmount } from '../currencies.mjs';
import { accountLabel } from '../account-presets.mjs';

export function shiftMonth(value, delta) {
  const [year, month] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return date.getUTCFullYear() < 1900 || date.getUTCFullYear() > 2199
    ? value : date.toISOString().slice(0, 7);
}

// Work with ledger dates, independent of the computer's locale and DST.
export function recentWeek(transactions, today) {
  const end = Date.parse(today + 'T00:00:00Z');
  const days = Array.from({length: 7}, (_, i) => {
    const date = new Date(end - (6 - i) * 86400000);
    return { date: date.toISOString().slice(0, 10), weekday: date.getUTCDay(), count: 0 };
  });
  const byDate = new Map(days.map(day => [day.date, day]));
  for (const tx of transactions) {
    const day = byDate.get(tx.date);
    if (day) day.count++;
  }
  return days;
}

export function expenseComparison(state, month, today, cumulative) {
  const [previous] = monthSequence(month, 2);
  const values = key => {
    let sum = 0;
    return dailySeries(state, key, today).map(day => {
      if (day.future) return null;
      sum += day.expense;
      return cumulative ? sum : day.expense;
    });
  };
  const before = values(previous);
  return values(month).map((value, index) => ({
    date: `${month}-${String(index + 1).padStart(2, '0')}`,
    value, previous: before[index] ?? null,
  }));
}

// Horizontal tangents keep the curve inside each pair of measured values.
function curve(points) {
  if (!points.length) return '';
  let line = `M${points[0]}`;
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i], [lastX, lastY] = points[i - 1];
    const mid = (x + lastX) / 2;
    line += ` C${mid} ${lastY} ${mid} ${y} ${x} ${y}`;
  }
  return line;
}

export function expensePlot(days, money, hidden) {
  const peak = Math.max(...days.flatMap(day => [day.value, day.previous]));
  if (!peak || hidden) {
    return `<div class="plot-empty">${hidden ? '金额已隐藏' : '暂无支出记录'}<small>${hidden ? '显示金额后可查看趋势' : '记下支出后，可在这里对比上月同期'}</small></div>`;
  }
  const base = Math.max(1, 10 ** Math.floor(Math.log10(peak / 4)));
  const step = Math.ceil(peak / (4 * base)) * base;
  const scale = i => +(100 * i / (days.length - 1)).toFixed(3);
  const series = key => days.filter(day => day[key] !== null)
    .map((day, i) => [scale(i), +(100 - day[key] * 25 / step).toFixed(3)]);
  const current = series('value'), previous = series('previous');
  const line = curve(current);
  const labels = [0, 1, 2, 3, 4].map(i => {
    const value = i * step / 100;
    const label = value >= 1e8 ? +(value / 1e8).toFixed(2) + '亿' :
      value >= 1e4 ? +(value / 1e4).toFixed(2) + '万' : +value.toFixed(2);
    return `<span style="bottom:${25*i}%">${label}</span>`;
  }).join('');
  const spots = days.map(({ date, value, previous }, i) => {
    const day = i + 1, left = scale(i), x = Math.min(100, Math.max(0, (left - 10) / .8));
    const label = day === 1 || day === days.length || (day % 5 === 0 && days.length - day >= 3);
    const tick = label ? `<span class="plot-tick" style="left:${left}%">${day}日</span>` : '';
    if (value === null) return tick;
    return tick + `<button type="button" class="plot-hit" aria-label="查看 ${date} 账单，当月支出 ${money(value)}${previous===null?'':'，上月同期 '+money(previous)}" data-action="insight-day" data-date="${date}" style="left:${left}%;--offset:-${x}%;--height:${current[i][1]}%">
      <span class="plot-tip"><b>${Number(date.slice(5,7))} 月 ${day} 日</b>当月 ${money(value)}<br>上月 ${previous === null ? '无此日' : money(previous)}</span>
    </button>`;
  }).join('');
  const last = current.at(-1);
  return `<div class="expense-plot" style="--slots:${days.length - 1}">
    <div class="plot-grid">${labels}</div>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="plot-fill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#7964ed" stop-opacity=".26"/><stop offset="1" stop-color="#7964ed" stop-opacity=".01"/></linearGradient></defs>
      ${last ? `<path fill="url(#plot-fill)" d="${line} L${last[0]} 100H0Z"/>` : ''}
      <path class="plot-before" d="${curve(previous)}"/>
      <path class="plot-current" d="${line}"/>
    </svg>
    ${last ? `<i style="left:${last[0]}%;top:${last[1]}%"></i>` : ''}${spots}
  </div>`;
}

const shortcuts = [
  ['add-expense', 'up', '记支出'], ['add-income', 'down', '记收入'],
  ['add-transfer', 'repeat', '转账'], ['add-account', 'wallet', '添加账户'],
  ['bill-days', 'calendar', '收支日历'], ['budget', 'chart', '设置预算'],
  ['calendar', 'repeat', '订阅日历'], ['mobile-sync', 'phone', '手机同步'],
  ['booking-plan', 'calendar', '扣款预览'], ['add-subscription', 'plus', '添加订阅'], ['add-goal', 'goal', '新建心愿'],
];

// Cache only a single immutable server snapshot. Replacing it also invalidates renamed accounts.
const indexes = new WeakMap();

export function billMatcher(state, query, hidden = false) {
  const needle = query.trim().toLowerCase();
  if (!needle) return () => true;
  if (!indexes.has(state)) {
    const accounts = new Map(state.accounts.map(item => [item.id, item]));
    const names = new Map(state.accounts.map(item => [item.id, accountLabel(item)]));
    indexes.set(state, { accounts, names, text: new WeakMap(), amounts: new WeakMap() });
  }
  const { accounts, names, text, amounts } = indexes.get(state);
  const amount = !hidden && /^[\d,.]+$/.test(needle) ? needle.replaceAll(',', '') : '';
  return item => {
    if (!text.has(item)) text.set(item, [item.title, item.category, item.note, item.date,
      names.get(item.accountId), names.get(item.toAccountId)].join(' ').toLowerCase());
    if (text.get(item).includes(needle)) return true;
    if (!amount) return false;
    if (!amounts.has(item)) {
      const code = item.currency || accountCurrency(accounts.get(item.accountId));
      const parts = [formatAmount(item.amount, code, { grouping: false })];
      if (item.toAmount != null) {
        const target = item.toCurrency || accountCurrency(accounts.get(item.toAccountId));
        parts.push(formatAmount(item.toAmount, target, { grouping: false }));
      }
      amounts.set(item, parts.join(' '));
    }
    return amounts.get(item).includes(amount);
  };
}

export function findEntries(state, pages, query, hidden = false) {
  const needle = query.trim().toLowerCase();
  const results = [];
  const matches = text => text.toLowerCase().includes(needle);
  for (const [action, glyph, name] of shortcuts) {
    if (matches(name)) results.push({ action, glyph, name, detail: '快捷操作' });
  }
  if (!needle) return results.slice(0, 8);
  for (const [page, glyph, name] of pages) {
    if (matches(name)) results.push({ page, glyph, name, detail: '前往页面' });
  }
  for (const [items, nameFor, action, glyph, detail] of [
    [state.accounts, accountLabel, 'account-transactions', 'wallet', '账户账单'],
    [state.subscriptions, item => item.name, 'edit-subscription', 'repeat', '订阅'],
    [state.goals, item => item.name, 'edit-goal', 'goal', '心愿'],
  ]) {
    for (const item of items) {
      const name = nameFor(item);
      if (matches(name)) results.push({ action, glyph, name, detail, id: item.id });
      if (results.length >= 12) break;
    }
  }
  const rows = state.transactions.filter(billMatcher(state, needle, hidden));
  if (rows.length) {
    results.unshift({ action: 'find-bills', glyph: 'search', name: `查看全部 ${rows.length} 笔匹配账单`, detail: '全部月份' });
    for (const { id, title, date } of sortedLedgerRows(rows).slice(0, 5)) {
      results.push({ action: 'edit-transaction', glyph: 'ledger', id, name: title, detail: date });
    }
  }
  return results.slice(0, 13);
}
