import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEmptyState } from '../engine.mjs';
import { recentWeek, billMatcher, expenseComparison, expensePlot, findEntries, shiftMonth } from '../assets/workspace.mjs';

function fixture() {
  const state = makeEmptyState();
  state.accounts = [
    { id:'cash', name:'现金', type:'现金', openingBalance:0 },
    { id:'usd', name:'外币钱包', type:'其他', currency:'USD', cnyRate:'7.2', openingBalance:0 },
  ];
  const tx = { accountId:'cash', title:'早餐', type:'expense', amount:2150, category:'餐饮美食' };
  state.transactions = [
    { ...tx, id:'old', date:'2023-02-28' },
    { ...tx, id:'a', date:'2023-03-01', note:'Morning <tea>' },
    { ...tx, id:'b', date:'2023-03-01', accountId:'usd', amount:100, currency:'USD', cnyRate:'7' },
    { ...tx, id:'transfer', date:'2023-03-02', title:'转账', type:'transfer', toAccountId:'usd', toAmount:123456, toCurrency:'USD' },
    { ...tx, id:'future', date:'2023-03-31', title:'月末', amount:33333 },
  ];
  return state;
}

test('day navigation handles crossing years and both ends of the supported date range', () => {
  assert.equal(shiftMonth('2025-01', -1), '2024-12');
  assert.equal(shiftMonth('2024-12', 1), '2025-01');
  assert.equal(shiftMonth('1900-01', -1), '1900-01');
  assert.equal(shiftMonth('2199-12', 1), '2199-12');
});

test('monthly comparison treats missing dates, transfers, booked exchange rates and future days separately', () => {
  const state = fixture();
  const daily = expenseComparison(state, '2023-03', '2023-03-02', false);
  assert.equal(daily.length, 31);
  assert.deepEqual(daily.slice(0,3), [
    {date:'2023-03-01', value:2850, previous:0},
    {date:'2023-03-02', value:0, previous:0},
    {date:'2023-03-03', value:null, previous:0},
  ]);
  assert.equal(daily[27].previous, 2150);
  assert.equal(daily[28].previous, null);
  const total = expenseComparison(state, '2023-03', '2023-03-02', true);
  assert.equal(total[1].value, 2850);
  assert.equal(total[2].value, null);
  assert.equal(expenseComparison(state, '2024-02', '2024-03-02', false).length, 29);
  const html = expensePlot(total, String, false);
  assert.equal((html.match(/data-action="insight-day"/g) || []).length, 2);
  assert.doesNotMatch(html, /data-date="2023-03-31"|NaN|Infinity/);
  assert.doesNotMatch(expensePlot(total, String, true), /2850|2150|data-date|<path/);
  assert.match(expensePlot(expenseComparison(makeEmptyState(),'2023-03','2023-03-02'), String, false), /暂无支出/);
});

test('finder searches captured prices and both sides of transfers while privacy prevents money lookups', () => {
  const state = fixture();
  const ids = (q,hidden) => state.transactions.filter(billMatcher(state,q,hidden)).map(item => item.id);
  assert.deepEqual(ids('1,234.56'), ['transfer']);
  assert.deepEqual(ids('1,234.56', true), []);
  assert.deepEqual(ids('外币钱包'), ['b','transfer']);
  assert.deepEqual(ids('  morning '), ['a']);
  assert.deepEqual(ids('2023-03-01'), ['a','b']);
  const renamed = structuredClone(state);
  renamed.accounts[1].name='旅行卡';
  assert.equal(renamed.transactions.filter(billMatcher(renamed,'外币钱包')).length,0);
  assert.equal(renamed.transactions.filter(billMatcher(renamed,'旅行卡')).length,2);
});

test('finder groups cross-month bills, newest duplicates first and never changes source order', () => {
  const state = fixture(), before = structuredClone(state);
  const results = findEntries(state, [], '早餐');
  assert.equal(results[0].action, 'find-bills');
  assert.deepEqual(results.slice(1).map(row=>row.id), ['b','a','old']);
  assert.deepEqual(state, before);
  assert.equal(findEntries(state, [], '预算')[0].action, 'budget');
  assert.equal(findEntries(state, [['accounts','wallet','我的资产']], '资产')[0].page, 'accounts');
  assert.equal(findEntries(state, [], '同步')[0].action, 'mobile-sync');
  assert.equal(findEntries(state, [], '1234.56',true).length, 0);
});

test('recent week crosses years and only counts the inclusive seven calendar days', () => {
  const rows = ['2025-12-26','2025-12-27','2026-01-01','2026-01-01','2026-01-02','2026-01-03'].map(date => ({date}));
  const days = recentWeek(rows, '2026-01-02');
  assert.equal(days[0].date, '2025-12-27');
  assert.equal(days.at(-1).date, '2026-01-02');
  assert.equal(days.at(-1).weekday, 5);
  assert.deepEqual(days.map(d => d.count), [1,0,0,0,0,2,1]);
  assert.equal(recentWeek([], '2024-03-01')[5].date, '2024-02-29');
});
