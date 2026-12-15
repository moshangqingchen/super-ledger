import { recentWeek, shiftMonth, billMatcher, findEntries, expenseComparison, expensePlot } from './assets/workspace.mjs';
import { createMobileSyncUI, mobileSyncSettingsCard } from './mobile-sync-ui.js';
import { createUpdateUI } from './update-ui.js';
import { createIconSelects } from './icon-select.js';
import { renderAccountLibrary, accountCardArtKey } from './account-cards.js';
import { renderSubscriptionChart } from './subscription-chart.js';
import { sortedLedgerRows, monthlySeries, monthComparison, groupTransactionsByDay, categorySummary, dailySeries, dailyBudget, budgetPace, frequentExpenses, accountBalanceShares, transactionQuickCategories, transactionQuickAccounts } from './assets/ledger-insights.mjs';
import { adjustedGoalSaved, captureDeletion, restoreDeletion } from './assets/ledger-actions.mjs';
import { incomeCategories } from './assets/ledger-categories.mjs';
import { categoryOptions, budgetCategories, goalDeadlinePlan, removeCustomCategory } from './assets/ledger-planning.mjs';
import { bookingPlan, subscriptionPeriodLabel } from './subscription-overview.mjs';
import { subscriptionMonthlyCnyAmount, subscriptionAnnualCnyAmount, prepareSubscriptionEdit, createTransactionValuer, getBalances, getCnyBalances, getBalanceSnapshot, transactionCnyAmount, moneyToCents, beijingDateTime, subscriptionDueHour, nextSubscriptionDue, setSubscriptionActive, replaceRecord, addMonthsDue, resetSubscriptionExpiry, upgradeSchemaVersion, validateState, subscriptionAccountTypes, subscriptionExpiryStatus } from './engine.mjs';
import { subscriptionCatalog } from './subscription-catalog.mjs';
import { accountPresets, accountPreset, accountLabel, appleBalanceRegions, appleBalanceRegion, isAppleBalance } from './account-presets.mjs';
import { bankCatalog, bankById } from './bank-catalog.mjs';
import { currencyCatalog, currencyInfo, accountCurrency, currencyRate, parseMoney, amountInput, formatMoney, normalizeRate } from './currencies.mjs';
const desktop = window.ledgerDesktop;
let desktopInfo = null;
let updateStatus = null;
let updateUI;
let mobileSync;
let iconSelects;


const $ = (s, root = document) => root.querySelector(s);
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const icons = {
  eyeOff:'<path d="m3 3 18 18M9 5.4a11 11 0 0 1 3-.4c6 0 10 7 10 7a24 24 0 0 1-3 4M6 6.5A22 22 0 0 0 2 12s4 7 10 7c2 0 3.4-.5 4.7-1.3M10 10a3 3 0 0 0 4 4"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 7 9 6 9-6"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
  globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  palette:'<path d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1-3.7 1.8 1.8 0 0 1 1-3.3h3a3 3 0 0 0 3-3c0-5-4-8-9-8Z"/><path d="M7 10h.01M10 7h.01M15 7h.01M6 14h.01"/>',
  gift:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13M12 8H8a3 3 0 1 1 3-3l1 3Zm0 0h4a3 3 0 1 0-3-3l-1 3Z"/>',
  phone:'<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 5h4m-3 14h2"/>',
  bankCard:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="M2 9h20M6 15h4m4 0h3"/>',
  cash:'<rect x="2" y="5" width="20" height="14" rx="3"/><circle cx="12" cy="12" r="3"/><path d="M5 9h1m12 6h1"/>',
  virtualCard:'<rect x="2" y="5" width="16" height="15" rx="3" stroke-dasharray="3 3"/><path d="M3 10h9m3-7 2 2-2 2m5-4-2 2 2 2M6 15h4"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  ledger:'<path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3Z"/><path d="M9 8h6M9 12h6"/>',
  wallet:'<path d="M20 8V5a2 2 0 0 0-2-2H6a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h14V8H6a2 2 0 0 1 0-4"/><path d="M20 12h-5v5h5M16 14.5h.1"/>',
  repeat:'<path d="m16 3 4 4-4 4M20 7H8a4 4 0 0 0-4 4M8 21l-4-4 4-4M4 17h12a4 4 0 0 0 4-4"/>',
  chart:'<path d="M4 3v17h17M8 15v-4m5 4V6m5 9V9"/>',
  goal:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  settings:'<path d="m10 3-.7 2.2-2 .9-2.2-.4-2 3.5 1.5 1.8v2l-1.5 1.8 2 3.5 2.2-.4 2 .9L10 21h4l.7-2.2 2-.9 2.2.4 2-3.5-1.5-1.8v-2l1.5-1.8-2-3.5-2.2.4-2-.9L14 3Z"/><circle cx="12" cy="12" r="3"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',arrow:'<path d="M5 19 19 5M5 5h14v14"/>',right:'<path d="m9 5 7 7-7 7"/>',left:'<path d="m15 5-7 7 7 7"/>',down:'<path d="M12 4v16m-6-6 6 6 6-6"/>',up:'<path d="M12 20V4m-6 6 6-6 6 6"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',bell:'<path d="M5 16h14l-2-3V9a5 5 0 0 0-10 0v4l-2 3Zm5 4h4"/>',eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18m-12 4h.1m4 0h.1m4 0h.1"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  shield:'<path d="m12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6l8-4Z"/><path d="m8 12 3 3 5-6"/>',leaf:'<path d="M20 3C5 1 1 9 5 16s17 5 15-13ZM4 21 16 8"/>',coffee:'<path d="M3 8h13v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8Zm13 1h2a3 3 0 0 1 0 6h-2M6 3v2m4-2v2m4-2v2"/>',
  food:'<path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v19M19 3c-4 2-5 8 0 9v10M19 3v9"/>',home:'<path d="m3 10 9-7 9 7M5 9v12h14V9M9 21v-8h6v8"/>',bag:'<path d="M4 7h16l1 14H3L4 7Zm4 0V5a4 4 0 0 1 8 0v2"/>',car:'<path d="m5 6 2-3h10l2 3 2 5v7H3v-7l2-5Zm-2 5h18M6 14h2m8 0h2M5 18v3m14-3v3"/>',book:'<path d="M3 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-2H3V4Zm18 0h-6a3 3 0 0 0-3 3v14a4 4 0 0 1 4-2h5V4Z"/>',
  music:'<path d="M9 18V5l11-2v13M9 8l11-2"/><ellipse cx="6" cy="18" rx="3" ry="3"/><ellipse cx="17" cy="16" rx="3" ry="3"/>',play:'<rect x="3" y="5" width="18" height="15" rx="4"/><path d="m8 2 4 3 4-3m-6 8 5 3-5 3v-6Z"/>',cloud:'<path d="M7 19a5 5 0 1 1 0-10 6 6 0 0 1 12-1 5.5 5.5 0 0 1 0 11H7Z"/>',
  work:'<rect x="3" y="7" width="18" height="14" rx="3"/><path d="M8 7V3h8v4M3 12a21 21 0 0 0 18 0m-9 0v4"/>',heart:'<path d="M12 21S2 15 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 7-10 13-10 13Z"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5"/>',edit:'<path d="m15 4 5 5M3 21l5-1L21 7a2 2 0 0 0-4-4L4 16l-1 5Z"/>',trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',check:'<path d="m5 12 4 4L19 6"/>',spark:'<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z"/>'
};
const icon = (name, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.wallet}</svg>`;
const categoryIcons = {'餐饮美食':'food','购物消费':'bag','交通出行':'car','居住生活':'home','会员订阅':'repeat','娱乐休闲':'play','学习成长':'book','医疗健康':'heart','人情往来':'heart','工资薪资':'work','副业收入':'spark','投资收益':'chart','红包礼金':'heart','账户转账':'repeat'};
const navItems = [
 ['overview','grid','财务总览','总览'], ['transactions','ledger','收支账单','账单'], ['accounts','wallet','我的资产','资产'],
 ['subscriptions','repeat','订阅管理','订阅'], ['insights','chart','收支洞察','洞察'], ['goals','goal','心愿储蓄','心愿'],
 ['settings','settings','账本设置','设置'],
];
let cumulative = false;
let state, page = 'overview', month = beijingDateTime().date.slice(0,7), filter = 'all', query = '', accountFilter = '', hidden = false, busy = false, toastTimer, modalFocus;
let categoryFilter = '', dateFilter = '', searchScope = 'all';
let rateStatus = null, ratesError = '', ratesStatusPromise = null, ratesRefreshPromise = null, ratesRefreshing = false, ratesPollTimer, ratesDeferredRender = false;
let disconnected = false, readSequence = 0, deferredLedger = null;
let automaticBookingError = '', ledgerHealthUnavailable = false, ledgerHealthRequest = 0;
const manualRateDrafts = new WeakMap();
let accountView = 'banks';
const expandedBanks = new Set();
let dealBank = '';
let subscriptionFilter = 'all', subscriptionQuery = '', subscriptionView = 'compact', renderedDay = beijingDateTime().date, renderedHour = beijingDateTime().hour;
const uid = prefix => `${prefix}_${crypto.randomUUID().replaceAll('-','').slice(0,16)}`;
const amount = (cents, digits = 2) => ((cents === 0 ? 0 : cents) / 100).toLocaleString('en-US',{minimumFractionDigits:digits,maximumFractionDigits:2});
const yuan = cents => `¥ ${amount(cents)}`;
const today = () => beijingDateTime().date;
const accountName = id => accountLabel(state.accounts.find(a=>a.id===id));
const accountById = id => state.accounts.find(a=>a.id===id);
const subscriptionMoney = s => formatMoney(s.amount,s.currency||accountCurrency(accountById(s.accountId)));
const hasForeign = () => state.accounts.some(a=>accountCurrency(a)!=='CNY');
const totals = rows => {
 const value = createTransactionValuer(state);
 const result = { income: 0, expense: 0 };
 for (const tx of rows) if (tx.type !== 'transfer') result[tx.type] += value(tx);
 return result;
};
const monthRows = () => state.transactions.filter(t=>t.date.startsWith(month));
// Server snapshots are replaced on every write. All transfer picker options
// can share the same balance scan until the snapshot or Beijing date changes.
const balanceCache = new WeakMap();
function balances() {
 const date = today();
 let cached = balanceCache.get(state);
 if (cached?.date !== date) {
  cached = {date, values:getBalances(state,date)};
  balanceCache.set(state, cached);
 }
 return cached.values;
}

const recurringTotal = () => state.subscriptions.filter(s=>s.active&&s.recurring).reduce((a,s)=>a+subscriptionMonthlyCnyAmount(s,accountById(s.accountId)),0);
const recurringAnnualTotal = () => state.subscriptions.filter(s=>s.active&&s.recurring).reduce((a,s)=>a+subscriptionAnnualCnyAmount(s,accountById(s.accountId)),0);
const recurringConversionNote = () => state.subscriptions.some(s=>s.active&&s.recurring&&(s.intervalMonths||1)>1)?' · 含按月折算':'';
const periodLabel = () => month===today().slice(0,7)?'本月':`${Number(month.slice(5))} 月`;
const monthLabel = (value = month) => `${value.slice(0,4)} 年 ${Number(value.slice(5))} 月`;
const dateLabel = d => d ? `${Number(d.slice(5,7))} 月 ${Number(d.slice(8))} 日` : '已完成';
const sortedRows = rows => sortedLedgerRows(rows, state.transactions);
function toast(message, action) {
  const el = $('#toast');
  el.textContent = message;
  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'text-btn toast-action';
    button.textContent = action.label;
    button.addEventListener('click', async () => {
      button.disabled = true;
      try { await action.run(); } catch (error) { toast(`撤销失败：${error.message}`); }
    }, { once: true });
    el.append(button);
  }
  el.classList.add('toast-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('toast-visible');
    el.querySelector('button')?.remove();
  }, action ? 6000 : 3500);
}
async function api(path, options={}) {
 const headers = { 'Content-Type':'application/json', ...options.headers };
 const writing = options.method && options.method !== 'GET';
 const savesLedger = writing && ['/api/state','/api/reset','/api/import'].includes(path);
 const signal = options.signal ?? AbortSignal.timeout(writing ? 30000 : 8000);
 let response, value;
 try {
  response = await fetch(path,{ ...options, headers, signal });
  value = await response.json();
 } catch (error) {
  if (error.name === 'AbortError') throw error;
  if (savesLedger) {
   disconnected = true;
   ++readSequence;
   updateLedgerHealthNotice();
  }
  throw new Error(savesLedger ? '未收到保存结果。请恢复本机连接后核对账单，避免重复记账。' : '无法连接本机账本，请检查连接。');
 }
 if (savesLedger) {
  // A pending read started before this write can no longer describe the current ledger.
  ++readSequence;
  disconnected = false;
  updateLedgerHealthNotice();
 }
 if (!response.ok) throw Object.assign(new Error(value.error || '操作失败'), {status:response.status});
 return value;
}
function connectionLabel() {
 return disconnected || ledgerHealthUnavailable
  ? `<button data-action="retry">${icon('repeat',15)} 重新连接本机</button>`
  : `${icon('shield',15)} 账本仅保存在本机`;
}

function ledgerHealthNotice(){
 if(disconnected) return `<div class="ledger-warning" role="status"><div><strong>本机账本连接中断</strong><p>当前显示上次读取的账本。连接恢复后将自动刷新。</p></div><button data-action="retry">重新连接</button></div>`;
 if(!automaticBookingError&&!ledgerHealthUnavailable)return '';
 const title=automaticBookingError?'自动记账暂未完成':'暂时无法检查自动记账状态';
 const detail=automaticBookingError?`现有账本已保留，可检查或暂停订阅后继续。${ledgerHealthUnavailable?'以下为上次检查结果：':''}${automaticBookingError}`:'已显示的账本和当前填写内容会保留，连接恢复后会自动重试。';
 return `<div class="ledger-warning" role="status" aria-live="polite" aria-atomic="true"><div><strong>${title}</strong><p>${esc(detail)}</p></div><button type="button" data-page="subscriptions">查看订阅 ${icon('right',14)}</button></div>`;
}
function updateLedgerHealthNotice(){
 const notice=$('#ledger-health-notice'),status=JSON.stringify([automaticBookingError,ledgerHealthUnavailable,disconnected]);
 // Update this small region independently: health can change without a new
 // ledger revision, and an open editor must retain its draft and focus.
 if(notice&&notice.dataset.healthStatus!==status){
  notice.innerHTML=ledgerHealthNotice();
  notice.dataset.healthStatus=status;
  const label = $('.local-status');
  if (label) label.innerHTML = connectionLabel();
 }
}
async function loadLedgerHealth(){
 const request=++ledgerHealthRequest;
 try{
  const health=await api('/api/health',{signal:AbortSignal.timeout(8000)});
  if(request!==ledgerHealthRequest)return;
  automaticBookingError=typeof health.automaticBookingError==='string'?health.automaticBookingError:'';
  ledgerHealthUnavailable=false;
 }catch{
  if(request!==ledgerHealthRequest)return;
  ledgerHealthUnavailable=true;
 }finally{if(request===ledgerHealthRequest)updateLedgerHealthNotice()}
}
function desktopUpdateContent(){return updateUI?.settingsContent(updateStatus)||'<div class="panel-head"><h2>应用更新</h2></div><p class="small muted">正在读取版本信息…</p>'}
function desktopUpdateSettings(){return `<section class="panel" id="desktop-update-panel" style="grid-column:1/-1">${desktopUpdateContent()}</section>`}
function cachedRate(code){
 const quote=rateStatus?.rates?.[code];if(!quote)return null;
 try{return {...quote,cnyRate:normalizeRate(quote.cnyRate)}}catch{return null}
}
function rateTime(value){if(!value)return '尚未更新';const date=new Date(value);return Number.isNaN(date.getTime())?'尚未更新':date.toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})}
function rateErrors(){return [['法币汇率',rateStatus?.errors?.fiat],['USDT 汇率',rateStatus?.errors?.usdt],['账户估值',rateStatus?.applyError],['汇率缓存',rateStatus?.cacheError],['汇率服务',ratesError]].filter(([,value])=>value).map(([name,value])=>[name,typeof value==='string'?value:value.message||'暂时无法更新'])}
function rateIsRefreshing(){return ratesRefreshing||Boolean(rateStatus?.refreshing)}
function exchangeRateSettingsContent(){
 const updating=rateIsRefreshing(),errors=rateErrors(),codes=[...new Set([...(state?.accounts||[]).map(accountCurrency).filter(code=>code!=='CNY'),'USD','JPY','USDT'])].slice(0,6);
 const status=updating?'正在获取最新汇率':!rateStatus?(ratesError?'暂时未能连接':'正在读取汇率状态'):rateStatus.enabled===false?'自动更新暂不可用':errors.length?'部分更新未完成':rateStatus.lastSuccessAt?'每日自动更新已开启':'等待首次更新';
 return `<div class="panel-head"><div><h2>${icon('repeat',17)} 每日汇率</h2><p class="fx-panel-subtitle">账户保留原币，资产统一折合人民币</p></div><button type="button" class="btn btn-soft btn-sm" data-action="refresh-rates" ${updating||busy?'disabled':''}>${icon('repeat',14)} ${updating?'更新中…':'更新汇率'}</button></div><div class="fx-settings-summary" role="status"><span class="fx-status-pill ${errors.length?'has-error':''}"><i></i>${esc(status)}</span><span>上次成功 ${esc(rateTime(rateStatus?.lastSuccessAt))}</span>${rateStatus?.nextAttemptAt?`<span>下次检查 ${esc(rateTime(rateStatus.nextAttemptAt))}</span>`:''}</div><div class="fx-rates-list">${codes.map(code=>{const quote=cachedRate(code);return `<div class="fx-rate-item"><div><b>${code}</b><span>${esc(currencyInfo(code).name)}</span></div><strong>${quote?`1 ${code} = ${esc(quote.cnyRate)} CNY`:'等待可用汇率'}</strong><small>${quote?`${esc(quote.source||'公开汇率')} · ${esc(quote.asOf||'日期待确认')}`:'尚无缓存，可为账户手动填写'}</small></div>`}).join('')}</div>${errors.length?`<div class="fx-source-errors" role="status">${errors.map(([name,value])=>`<p><b>${esc(name)}</b> · ${esc(value)}</p>`).join('')}<p>已保存的汇率继续可用；手动模式账户不会被自动覆盖。</p></div>`:''}<p class="fx-privacy-note">法币来源 ECB，USDT 参考 Kraken × ECB。应用运行时每日更新，关闭后下次打开补查；参考汇率不代表实际兑换成交价。仅请求公开汇率，不上传账本。历史收支保留记账时的汇率。</p>`;
}
function exchangeRateSettings(){return `<section class="panel fx-settings-panel" id="exchange-rate-panel">${exchangeRateSettingsContent()}</section>`}
function updateRatesUI(){
 const panel=$('#exchange-rate-panel');
 if(panel){const focused=panel.contains(document.activeElement)&&document.activeElement?.dataset.action==='refresh-rates';panel.innerHTML=exchangeRateSettingsContent();if(focused)$('[data-action="refresh-rates"]',panel)?.focus({preventScroll:true})}
 updateAppleBalanceFields();
 updateSubscriptionPayment();
}
function scheduleRatesPoll(){
 clearTimeout(ratesPollTimer);
 if(rateStatus?.refreshing)ratesPollTimer=setTimeout(()=>{void loadRateStatus({sync:true})},1500);
}
async function loadRateStatus({sync=false}={}){
 if(ratesRefreshPromise)return ratesRefreshPromise;
 if(ratesStatusPromise)return ratesStatusPromise;
 ratesStatusPromise=(async()=>{
  try{const previous=rateStatus?.lastSuccessAt;rateStatus=await api('/api/rates');ratesError='';if(sync||(previous!==undefined&&previous!==rateStatus.lastSuccessAt))await refresh()}
  catch(error){ratesError=error.message}
  finally{ratesStatusPromise=null;updateRatesUI();scheduleRatesPoll()}
  return rateStatus;
 })();
 updateRatesUI();
 return ratesStatusPromise;
}
async function refreshRates({announce=false}={}){
 if(ratesRefreshPromise)return ratesRefreshPromise;
 if(busy)return rateStatus;
 ratesRefreshing=true;ratesError='';updateRatesUI();
 ratesRefreshPromise=(async()=>{
  try{if(ratesStatusPromise)await ratesStatusPromise;rateStatus=await api('/api/rates/refresh',{method:'POST',body:'{}'});ratesError='';await refresh();if(announce)toast(rateStatus.enabled===false?'自动更新暂不可用，可为账户选择手动汇率':rateErrors().length?'部分汇率未更新，已保留可用汇率':rateStatus.refreshing?'正在更新汇率':'汇率已更新，历史账单保持不变')}
  catch(error){ratesError=error.message;if(announce)toast('暂时无法更新汇率，已保存的汇率继续可用')}
  finally{ratesRefreshing=false;ratesRefreshPromise=null;updateRatesUI();scheduleRatesPoll()}
  return rateStatus;
 })();
 return ratesRefreshPromise;
}
async function ensureAccountRate(form){
 if(!form||form.elements.currency.value==='CNY'||form.elements.rateMode.value==='manual')return;
 const code=form.elements.currency.value,key=code+':auto';if(form.dataset.rateChecked===key)return;form.dataset.rateChecked=key;
 await loadRateStatus({sync:true});
 if(!form.isConnected||form.elements.currency.value!==code||form.elements.rateMode.value!=='auto')return;
 if(!cachedRate(code)&&rateStatus?.enabled!==false&&!rateIsRefreshing())await refreshRates();
}
async function commit(next, message='已保存到本机', importing=false) {
 upgradeSchemaVersion(next);
 commit.lastError = '';
 if (busy) {
  commit.lastError = '正在保存其他修改';
  return false;
 }
 busy = true;
 const buttons = [...document.querySelectorAll('.modal button[type="submit"]')];
 buttons.forEach(button => button.disabled=true);
 try {
  state = await api(importing ? '/api/import' : '/api/state', {
    method: importing ? 'POST' : 'PUT',
    body: JSON.stringify({ state:next, expectedRevision:state.revision }),
  });
  if (importing) clearTransactionFilters();
  busy = false;
  // The new state already includes pending rate changes. Render only once.
  ratesDeferredRender = false;
  closeModal();
  render({keepBillPage:!importing});
  toast(message);
  return true;
 } catch (error) {
  commit.lastError = error.message;
  if (error.status!==409) {
   formError(commit.lastError);
   return false;
  }
  commit.lastError = '账本已更新，请检查后重试';
  try {
   state = await api('/api/state');
  } catch (reloadError) {
   commit.lastError = reloadError.message;
   formError(commit.lastError);
   return false;
  }
  busy = false;
  if ($('.modal')) {
   ratesDeferredRender = true;
   formError('汇率或账本已更新，填写已保留，请检查后再次保存');
   void loadRateStatus();
  } else {
   render();
   toast(commit.lastError);
  }
  return false;
 } finally {
  busy = false;
  buttons.forEach(button => button.disabled=false);
  updateAccountCurrency();
  void loadLedgerHealth();
 }
}
function formError(message){const el=$('.form-error');if(el)el.textContent=message;else toast(message)}
function monthControl(value = month) {
 const isCurrent = value === today().slice(0,7);
 return `<div class="month-picker" data-month="${value}">
    <button data-action="month-prev" aria-label="上个月" ${value === '1900-01' ? 'disabled' : ''}>${icon('left',15)}</button>
    <button class="month-current" data-action="month-today" title="回到本月" aria-label="${monthLabel(value)}，回到本月">${monthLabel(value)}${isCurrent?'':'<i></i>'}</button>
    <button data-action="month-next" aria-label="下个月" ${value === '2199-12' ? 'disabled' : ''}>${icon('right',15)}</button>
  </div>`;
}
function shell(content) {
 const navigation = navItems.map(([id,glyph,label,short]) => `<button data-page="${id}" data-short="${short}" aria-label="${label}" class="${page===id?'active':''}" ${page===id?'aria-current="page"':''}>${icon(glyph,20)}<span>${label}</span></button>`).join('');
 return `${desktop?'<div class="native-titlebar"><span>超级账本</span><small>MONEY LAB</small></div>':''}
 <aside class="studio-sidebar">
  <a class="studio-brand" href="#overview" aria-label="超级账本首页"><img src="/assets/app-icon.png" alt="" width="44" height="44"><span><b>超级账本</b><small>MONEY LAB</small></span></a>
  <nav class="studio-navigation" aria-label="主导航">${navigation}</nav>
  <div class="sidebar-tools">
    <button class="link-phone" data-action="mobile-sync">
      <span>${icon('phone',21)}</span><b>手机同步</b>${icon('right',15)}<small>扫码连接安卓设备</small>
    </button>
    <span class="local-status" role="status">${connectionLabel()}</span>
  </div>
 </aside>
 <main class="main studio-main ${hidden?'privacy':''}"><div id="ledger-health-notice" data-health-status="${esc(JSON.stringify([automaticBookingError,ledgerHealthUnavailable,disconnected]))}">${ledgerHealthNotice()}</div>${content}</main>`;
}

function privacyButton() {
 return `<button class="icon-btn privacy-toggle" data-action="privacy" aria-label="${hidden?'显示':'隐藏'}金额" title="${hidden?'显示':'隐藏'}金额">${icon(hidden?'eyeOff':'eye',19)}</button>`;
}
function heading(title, actions = '') {
 return `<header class="page-heading">
   <div class="title-row"><h1>${title}</h1>${['overview','transactions','insights'].includes(page)?monthControl():''}</div>
   <div class="heading-actions">
     <button class="quick-find" data-action="quick-find" aria-label="搜索账本和功能" title="搜索账本和功能 (Ctrl + K)">${icon('search',17)}<span>搜索账本</span><kbd>Ctrl K</kbd></button>
     <button class="icon-btn phone-compact" data-action="mobile-sync" aria-label="手机同步" title="手机同步">${icon('phone',18)}</button>
     ${page==='overview' ? `<button class="icon-btn" data-action="calendar" aria-label="订阅日历" title="订阅日历">${icon('calendar',19)}</button>` : privacyButton()}
     ${actions}
   </div>
 </header>`;
}

function demoBanner(){return state.demo?`<div class="demo-banner"><span>${icon('info',12)} 你正在探索示例账本，所有金额均为演示数据。</span><button data-action="start-empty">开始我的账本 ${icon('right',11)}</button></div>`:(!state.accounts.length?`<div class="demo-banner"><span>${icon('wallet',12)} 账本已准备好，从添加你的第一个账户开始。</span><button data-action="add-account">添加账户 ${icon('plus',11)}</button></div>`:'')}
function addButton(){return `<button class="btn btn-primary" data-action="add-transaction" title="快捷键 N" aria-keyshortcuts="N">${icon('plus',16)} 记一笔</button>`}
function statComparison(current, previous, isExpense = false) {
 if (hidden) return '';
 const comparison = monthComparison(current, previous);
 if (comparison.percent === null) return '<span class="stat-comparison">上月无记录</span>';
 const improved = isExpense ? comparison.direction === 'down' : comparison.direction === 'up';
 const tone = comparison.direction === 'flat' ? '' : improved ? 'is-improved' : 'is-increased';
 const label = comparison.direction === 'flat' ? '与上月持平' : `较上月 ${comparison.percent > 0 ? '+' : ''}${comparison.percent.toFixed(1)}%`;
 return `<span class="stat-comparison ${tone}"><span class="money">${esc(label)}</span></span>`;
}
function statCards() {
 const [previous, current] = monthlySeries(state, month, 2);
 const cards = [
  ['income', '收入', 'down', ''],
  ['expense', '支出', 'up', 'orange'],
  ['balance', '结余', 'wallet', 'purple'],
 ];
 const wide = cards.some(([key]) => yuan(current[key]).length > 13);
 return `<div class="summary-grid"${wide?' data-wide':''}>${cards.map(([key, label, glyph, tone]) => `
  <div class="summary-card"><span class="stat-icon ${tone}">${icon(glyph, 19)}</span>
   <div><small>${periodLabel()}${label}</small><b class="money">${insightMoney(current[key])}</b>
    ${statComparison(current[key], previous[key], key === 'expense')}</div>
  </div>`).join('')}</div>`;
}
function goalPercent(goal) {
  if (!goal) return 0;
  return goal.saved >= goal.target ? 100 : Math.min(99, Math.round(goal.saved / goal.target * 100));
}
function goalCard(g) {
  const pct = goalPercent(g);
  const achieved = g && g.saved >= g.target;
  const plan = goalDeadlinePlan(g, today());
  return `<div class="goal-card"><div class="wish-art" aria-hidden="true"></div><div class="goal-body"><div class="goal-title-row"><h3>${g?esc(g.name):'下一件想实现的小事'}</h3><button data-action="${g?'edit-goal':'add-goal'}" ${g?'data-id="'+esc(g.id)+'"':''} aria-label="${g?'编辑储蓄心愿':'创建储蓄目标'}">${icon(g?'arrow':'plus',17)}</button></div>${g?`
    <div class="goal-numbers"><span><b class="money">${insightMoney(g.saved)}</b> / <span class="money">${insightMoney(g.target)}</span></span><span class="money">${hidden?'••••':pct+'%'}</span></div>
    <div class="progress" role="progressbar" aria-label="储蓄进度" ${hidden?'':`aria-valuenow="${pct}"`} aria-valuemin="0" aria-valuemax="100"><span style="width:${hidden?0:pct}%"></span></div>
    ${plan?`<p class="small">目标日期 ${esc(g.deadline)} · ${plan.days<0?(plan.overdue?'已过目标日期':'目标日期已过'):plan.days===0?'今天到期':`剩余 ${plan.days} 天`}${plan.monthly!==null?`<br>建议每月存入 <b class="money">${insightMoney(plan.monthly)}</b>`:''}</p>`:''}
    <div class="goal-progress-actions"><span class="${achieved?'goal-achieved':'muted'}">${achieved?'已达成':`还差 <b class="money">${insightMoney(Math.max(0,g.target-g.saved))}</b>`}</span><button class="btn btn-soft btn-sm" data-action="goal-deposit" data-id="${esc(g.id)}">${icon('plus',13)} 存入一笔</button></div>`:'<p class="small muted">旅行、新设备，或任何让你开心的事。</p>'}</div></div>`;
}

function insightMoney(value) {
 return hidden ? '••••' : esc(yuan(value));
}
function chart(rows = monthRows()) {
 const daily = dailySeries({ ...state, transactions: rows }, month, today());
 const averageBudget = dailyBudget(state.settings.monthlyBudget, month);
 // One rent-sized day would flatten every other bar. When a single day towers over the
 // rest, scale to the runner-up and draw that day as a broken bar labelled with its amount.
 const spent = daily.filter(day => !day.future && day.expense > 0).map(day => day.expense).sort((a, b) => b - a);
 const clipped = spent.length >= 3 && spent[0] > spent[1] * 3;
 const max = Math.max(100, clipped ? Math.round(spent[1] * 1.5) : spent[0] || 0);
 const width = 620, height = 220, left = 82, right = 8, top = 24, bottom = 28;
 const plotWidth = width - left - right, plotHeight = height - top - bottom;
 const step = plotWidth / daily.length;
 const x = index => left + (index + .5) * step;
 const y = value => height - bottom - Math.min(value, max) / max * plotHeight;
 const ticks = [0, Math.round(max / 2), max];
 const bars = daily.map((day, index) => day.future ? '' : `
  <rect class="daily-expense-bar" x="${x(index) - step * .3}" y="${y(day.expense)}" width="${step * .6}" height="${Math.min(day.expense, max) / max * plotHeight}" rx="2"/>
  ${day.expense > max ? `<line class="daily-bar-break" x1="${x(index) - step * .42}" y1="${top + 13}" x2="${x(index) + step * .42}" y2="${top + 7}"/>
  <text class="money daily-bar-over" x="${x(index) + (index < daily.length / 2 ? step * .5 : -step * .5)}" y="${top + 4}" text-anchor="${index < daily.length / 2 ? 'start' : 'end'}">${insightMoney(day.expense)} · 超出刻度</text>` : ''}
  ${day.income ? `<circle class="daily-income-dot" cx="${x(index)}" cy="${y(day.expense) - 5}" r="2.5"/>` : ''}`).join('');
 const budgetInRange = averageBudget <= max;
 const budgetLine = state.settings.monthlyBudget ? `
  <line class="daily-budget-line" x1="${left}" y1="${budgetInRange ? y(averageBudget) : top - 10}" x2="${width - right}" y2="${budgetInRange ? y(averageBudget) : top - 10}"/>
  ${budgetInRange ? '' : `<text x="${left + 4}" y="${top - 14}" class="budget-range-note">日均预算高于当前刻度 ↑</text>`}` : '';
 return `<div class="insight-chart daily-expense-chart">
  <svg class="chart" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true">
   ${ticks.map(value => `<line class="insight-grid-line" x1="${left}" y1="${y(value)}" x2="${width - right}" y2="${y(value)}"/><text class="money" x="${left - 8}" y="${y(value) + 4}" text-anchor="end">${insightMoney(value)}</text>`).join('')}
   ${bars}${budgetLine}
   ${[1, Math.round(daily.length / 4), Math.round(daily.length / 2), Math.round(daily.length * .75), daily.length].map(day => `<text x="${x(day - 1)}" y="${height - 4}" text-anchor="middle">${day}日</text>`).join('')}
  </svg>
  <div class="chart-day-buttons" style="--chart-days:${daily.length}" role="group" aria-label="${esc(monthLabel())}每日支出，选择日期查看账单">
   ${daily.map((day, index) => day.future ? '<span aria-hidden="true"></span>' : `
    <button type="button" class="chart-day" tabindex="0" data-action="insight-day" data-date="${esc(day.date)}" aria-label="${esc(day.date)}，${day.count} 笔账单，查看当日账单" aria-describedby="daily-tip-${index}" style="--tooltip-left:${(index + .5) / daily.length * 100}%">
     <span class="chart-tooltip" id="daily-tip-${index}" role="tooltip"><b>${esc(day.date.replaceAll('-', ' / '))}</b>
      <span>支出 <strong class="money">${insightMoney(day.expense)}</strong></span>
      <span>收入 <strong class="money">${insightMoney(day.income)}</strong></span>
      <span>${day.count} 笔账单 · 折合 CNY</span></span>
    </button>`).join('')}
  </div>
 </div>`;
}
function trendPanel() {
 const averageBudget = dailyBudget(state.settings.monthlyBudget, month);
 return `<section class="panel daily-trend-panel"><div class="panel-head"><div>
  <h2>${icon('chart', 17)} 每日支出</h2><p>点击柱位查看当天账单 · 折合 CNY</p></div>
  <div class="chart-legend"><span><i class="legend-dot expense"></i>支出</span><span><i class="legend-dot income-marker"></i>当日有收入</span></div></div>
  ${chart()}
  ${state.settings.monthlyBudget ? `<p class="daily-budget-caption"><i></i>日均预算 <span class="money">${insightMoney(averageBudget)}</span><span>（月度预算 ÷ 当月天数）</span></p>` : ''}
 </section>`;
}
function monthlyTrendPanel() {
 const series = monthlySeries(state, month);
 const max = Math.max(100, ...series.flatMap(item => [item.income, item.expense]));
 const width = 620, height = 220, left = 82, right = 8, top = 20, bottom = 32;
 const plotWidth = width - left - right, plotHeight = height - top - bottom;
 const step = plotWidth / series.length;
 const y = value => height - bottom - value / max * plotHeight;
 return `<section class="panel monthly-trend-panel"><div class="panel-head"><div><h2>${icon('chart', 17)} 近 6 个月</h2><p>点击月份切换 · 收入与支出均折合 CNY</p></div>
  <div class="chart-legend"><span><i class="legend-dot"></i>收入</span><span><i class="legend-dot expense"></i>支出</span></div></div>
  <div class="insight-chart monthly-chart"><svg class="chart" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true">
   ${[0, Math.round(max / 2), max].map(value => `<line class="insight-grid-line" x1="${left}" y1="${y(value)}" x2="${width - right}" y2="${y(value)}"/><text class="money" x="${left - 8}" y="${y(value) + 4}" text-anchor="end">${insightMoney(value)}</text>`).join('')}
   ${series.map((item, index) => {
    const center = left + (index + .5) * step;
    return `<rect class="month-selection ${item.month === month ? 'selected' : ''}" x="${left + index * step + 3}" y="${top - 6}" width="${step - 6}" height="${plotHeight + bottom}" rx="6"/>
     <rect class="monthly-income-bar" x="${center - step * .28}" y="${y(item.income)}" width="${step * .23}" height="${item.income / max * plotHeight}" rx="3"/>
     <rect class="daily-expense-bar" x="${center + step * .05}" y="${y(item.expense)}" width="${step * .23}" height="${item.expense / max * plotHeight}" rx="3"/>
     <text class="month-axis-label ${item.month === month ? 'selected' : ''}" x="${center}" y="${height - 8}" text-anchor="middle">${esc(item.month.replace('-', '/'))}</text>`;
   }).join('')}
  </svg><div class="chart-month-buttons" role="group" aria-label="选择月份">${series.map((item, index) => `
   <button type="button" class="chart-month" data-action="insight-month" data-month="${esc(item.month)}" aria-label="查看 ${esc(item.month)} 收支" aria-pressed="${item.month === month}" aria-describedby="monthly-tip-${index}" style="--tooltip-left:${(index + .5) / series.length * 100}%">
    <span class="chart-tooltip" id="monthly-tip-${index}" role="tooltip"><b>${esc(item.month)}</b><span>收入 <strong class="money">${insightMoney(item.income)}</strong></span><span>支出 <strong class="money">${insightMoney(item.expense)}</strong></span><span>${item.count} 笔账单 · 折合 CNY</span></span>
   </button>`).join('')}</div></div>
 </section>`;
}
function subscriptionTime(sub,due){return String(subscriptionDueHour(sub,due)).padStart(2,'0')+':00'}
function subscriptionStatus(sub){
 const now=new Date(),status=subscriptionExpiryStatus(sub,now),due=nextSubscriptionDue(sub,now),clock=beijingDateTime(now);
 status.due=due;
 status.pending=Boolean(due&&(due<clock.date||due===clock.date&&subscriptionDueHour(sub,due)<=clock.hour));
 if(status.source==='renewal'){
  status.time=subscriptionTime(sub,status.date)+' 北京时间';
  status.detail=status.date+' '+status.time+' · '+(status.pending?'待扣账':'下次续费');
  if(status.pending&&status.days===0)status.label='今天待扣账';
 }
 return status;
}
function upcoming() {
 const now = new Date();
 return state.subscriptions.filter(sub => sub.active)
  .map(sub => ({ sub, due: nextSubscriptionDue(sub, now) }))
  .filter(entry => entry.due)
  .sort((a,b) => a.due.localeCompare(b.due) || subscriptionDueHour(a.sub,a.due) - subscriptionDueHour(b.sub,b.due))
  .map(entry => entry.sub);
}
function empty(title,copy,action,label){return `<div class="empty">${icon('leaf',25)}<strong>${title}</strong><p>${copy}</p>${action?`<button class="btn btn-primary btn-sm" data-action="${action}">${icon('plus',13)} ${label}</button>`:''}</div>`}
function transactionTable(rows, grouped = false, offset = 0, limit = Infinity) {
  if (!rows.length) {
    const filtered = grouped && Boolean(query.trim() || filter !== 'all' || accountFilter || categoryFilter || dateFilter);
    return filtered ? empty('没有匹配的账单','换个关键词，或移除上方的筛选条件再看看。') :
      empty('这里还没有账单','从一杯咖啡开始，记录属于你的生活。','add-transaction','记下第一笔');
  }
  const fullDate = grouped && isCrossMonthSearch();
  const rowHtml = t => {
    const value = hidden ? '••••' : formatMoney(t.amount, t.currency || accountCurrency(accountById(t.accountId)));
    const subtitle = t.subscriptionId ? '订阅自动记账' : t.mobileCapture ? '手机通知记账' :
      t.type === 'transfer' ? '账户间流转' : t.note ? t.note.slice(0,25) : '';
    return `<tr${value.length>12?' data-wide':''}><td><div class="transaction-title"><span class="category-icon" data-kind="${esc(t.type)}" data-symbol="${categoryIcons[t.category]||'wallet'}">${icon(categoryIcons[t.category]||'wallet',15)}</span><div><b>${esc(t.title)}</b>${subtitle?`<small>${esc(subtitle)}</small>`:''}</div></div></td>
      <td><span class="category-tag">${esc(t.category)}</span></td>
      <td class="muted">${esc(accountName(t.accountId))}${t.type==='transfer'?` → ${esc(accountName(t.toAccountId))}`:''}</td>
      <td class="muted">${esc((fullDate?t.date:t.date.slice(5)).replaceAll('-',' / '))}</td>
      <td class="amount-cell money ${t.type==='income'?'positive':t.type==='expense'?'':'muted'}">${t.type==='income'?'+':t.type==='expense'?'−':''}${esc(value)}${hidden?'':t.type==='transfer'&&accountCurrency(accountById(t.accountId))!==accountCurrency(accountById(t.toAccountId))?`<small class="transaction-fx-note money">→ ${esc(formatMoney(t.toAmount,t.toCurrency||accountCurrency(accountById(t.toAccountId))))}</small>`:t.type!=='transfer'&&(t.currency||accountCurrency(accountById(t.accountId)))!=='CNY'?`<small class="transaction-fx-note money">≈ ${yuan(transactionCnyAmount(t,state))}</small>`:''}</td>
      <td class="table-actions"><div class="row-tools">${grouped?`<button class="icon-btn" data-action="repeat-entry" data-id="${esc(t.id)}" title="再记一笔，使用今天的日期" aria-label="再记一笔，${esc(t.title)}">${icon('repeat',16)}</button>`:''}<button class="icon-btn" data-action="edit-transaction" data-id="${esc(t.id)}" aria-label="编辑${esc(t.title)}">${icon('edit',15)}</button></div></td></tr>`;
  };
  // Group before paging so a day split across two pages still shows its full subtotal.
  let position = 0;
  const body = grouped ? groupTransactionsByDay(rows,state,{ordered:true}).map(group => {
    const start = position;
    position += group.count;
    if (position <= offset || start >= offset + limit) return '';
    const visible = group.rows.slice(Math.max(0, offset - start), offset + limit - start);
    const weekday = ['日','一','二','三','四','五','六'][new Date(`${group.date}T12:00:00`).getDay()];
    return `<tr class="transaction-day-row"><td colspan="6"><div class="transaction-day-heading"><b>${fullDate?esc(group.date.slice(0,4))+' 年 ':''}${esc(dateLabel(group.date))} · 周${weekday}</b><span>支出 <b class="money">${insightMoney(group.expense)}</b> · 收入 <b class="money">${insightMoney(group.income)}</b>${hasForeign()?' · 折合 CNY':''}</span></div></td></tr>${visible.map(rowHtml).join('')}`;
  }).join('') : rows.map(rowHtml).join('');
  return `<div class="table-wrap"><table><thead><tr><th>收支事项</th><th>分类</th><th>账户</th><th>日期</th><th style="text-align:right">金额</th><th></th></tr></thead><tbody>${body}</tbody></table></div>`;
}
function budgetPaceNote(pace) {
 return pace ? `<div class="budget-pace-note is-${pace.status}"><span>${esc(pace.label)}</span><span class="budget-calendar-progress">本月已过 ${Math.round(pace.expectedPercent)}%</span></div>` : '';
}
function accountAllocation(cnyBalances = getCnyBalances(state, today())) {
 const shares = accountBalanceShares(state, cnyBalances);
 if (!shares) return '';
 const segments = shares.segments.map(segment => {
  const theme = segment.account ? accountCardArtKey(segment.account) : 'generic';
  const color = segment.account && /^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i.test(segment.account.color) ? segment.account.color : 'var(--accent)';
  return { ...segment, name: segment.account ? accountLabel(segment.account) : '其他',
   theme: theme === 'generic' ? '' : ` data-account-theme="${esc(theme)}"`,
   color: theme === 'generic' ? color : 'var(--card-accent)' };
 });
 const label = '正余额账户占比：' + segments.map(segment => segment.name + (hidden ? '' : ` ${segment.percent.toFixed(1)}%`)).join('、') + (hidden ? '（比例已隐藏）' : '');
 return `<button type="button" class="account-allocation" data-page="accounts" aria-label="查看我的资产">
  <span class="account-allocation-bar" ${hidden?'hidden':''} role="img" aria-label="${esc(label)}">${segments.map(segment => `<span class="account-allocation-segment"${segment.theme} style="--allocation-color:${esc(segment.color)};width:${segment.percent}%" aria-hidden="true"></span>`).join('')}</span>
  <span class="account-allocation-legend">${segments.map(segment => `<span class="account-allocation-item"><i${segment.theme} style="--allocation-color:${esc(segment.color)}" aria-hidden="true"></i><span>${esc(segment.name)}</span><span class="money">${insightMoney(segment.amount)}</span></span>`).join('')}${shares.hasDebt ? '<span class="account-allocation-debt">不含负债</span>' : ''}</span>
 </button>`;
}
function frequentExpenseButtons() {
 if (!state.accounts.length) return '';
 const items = frequentExpenses(state, today());
 return items.length ? `<div class="frequent-expenses" role="group" aria-label="常记支出"><span class="frequent-expenses-label">常记</span>${items.map(item => `<button type="button" class="frequent-expense category-tag" data-action="frequent-expense" data-title="${esc(item.title)}" title="${esc(item.title)}"><span>${esc(item.title)}</span></button>`).join('')}</div>` : '';
}
function openFrequentExpense(title) {
 const item = frequentExpenses(state, today(), transactionDefaults('expense').accountId).find(entry => entry.title === title);
 if (item) transactionModal(undefined, 'expense', { title: item.title, category: item.category, accountId: item.accountId, focusAmount: true });
}
function balanceBoard(m) {
 const { netWorth } = getBalanceSnapshot(state,today());
 const stats = [
  ['view-income','down','收入',m.income],
  ['view-expense','up','支出',m.expense],
  ['insights','wallet','结余',m.income - m.expense],
 ];
 return `<section class="balance-board" aria-label="资产总览">
   <div class="balance-hero">
     <img class="wallet-art" src="/assets/illustrations/ledger-bloom.png" alt="" width="220" height="220">
     <div class="balance-topline">${icon('wallet',16)} 当前净资产${hasForeign()?' · 折合 CNY':'（元）'}${privacyButton()}</div>
     <button class="balance-value money" data-page="accounts" aria-label="查看我的资产" style="--digits:${amount(netWorth).length}">${hidden?'••••':`<span>¥</span>${amount(netWorth)}`}</button>
     <button class="asset-link" data-action="balance-details">${icon('wallet',15)} ${state.accounts.length ? state.accounts.length+' 个账户' : '添加首个账户'} ${icon('right',14)}</button>
   </div>
   <div class="balance-stats">${stats.map(([target,glyph,label,value])=>`
    <button ${target==='insights'?'data-page':'data-action'}="${target}">
      <span>${icon(glyph,15)} ${periodLabel()}${label}</span>
      <strong class="money" style="--digits:${amount(value).length+2}"${yuan(value).length>13?' data-wide':''}>${insightMoney(value)}</strong>
    </button>`).join('')}
   </div>
 </section>`;
}

function weekStrip(date) {
 const days = recentWeek(state.transactions, date);
 return `<div class="week-strip" role="group" aria-label="最近七天，点击查账或补记">${days.map(day => {
  const label = day.date + (day.count ? '，查看 ' + day.count + ' 笔账单' : '，补记一笔');
  return `<button data-action="${day.count?'insight-day':'record-date'}" data-date="${day.date}"
    aria-label="${label}" title="${label}" ${day.date===date?'aria-current="date"':''}>
    <small>${'日一二三四五六'[day.weekday]}</small><b>${Number(day.date.slice(-2))}</b>
  </button>`;
 }).join('')}</div>`;
}

function quickBoard() {
 const date = today();
 const rows = state.transactions.filter(t => t.date === date);
 const expense = insightMoney(totals(rows).expense);
 const dateText = `${dateLabel(date)} · 周${'日一二三四五六'[new Date(date+'T12:00:00').getDay()]}`;
 const started = state.accounts.length > 0;
 return `<section class="quick-board">
   <div class="board-head"><h2>${icon('spark',17)} ${started?'快捷记账':'开始记账'}</h2><button class="text-btn" data-action="bill-days" aria-label="收支日历">${icon('calendar',15)} ${dateText}</button></div>
   <div class="today-info"${expense.length>12?' data-wide':''}>
     <div>${started ? `<span>今日支出 · ${rows.length} 笔记录${hasForeign()?' · 折合 CNY':''}</span><b class="money">${expense}</b>` :
       '<h3>添加第一个账户</h3><p>从钱包或银行卡开始，<br>填入当前余额即可记账。</p>'}</div>
     <img src="/assets/illustrations/journal.svg" width="154" height="108" alt="">
   </div>
   ${started ? `${weekStrip(date)}<div class="quick-actions">
     <button data-action="add-expense">${icon('up',18)}记支出</button>
     <button data-action="add-income">${icon('down',18)}记收入</button>
     <button data-action="add-transfer">${icon('repeat',18)}转账</button>
   </div>${frequentExpenseButtons()}` :
    `<div class="first-actions"><button class="btn btn-primary" data-action="add-account">${icon('plus',17)}添加账户</button><button class="btn btn-outline" data-action="import">导入备份</button></div>`}
 </section>`;
}

function spendingPanel() {
 const days = expenseComparison(state, month, today(), cumulative);
 return `<section class="spending-panel">
   <div class="board-head"><h2>支出趋势</h2>
    <div class="segmented" role="group" aria-label="支出趋势统计方式">${['每日','累计'].map((label,i)=>`<button data-action="plot-mode" data-mode="${i}" aria-pressed="${cumulative===Boolean(i)}" class="${cumulative===Boolean(i)?'selected':''}">${label}</button>`).join('')}</div>
   </div>
   <div class="plot-meta"><span>${periodLabel()}</span><span>上月</span><button data-action="bill-days" class="text-btn">${icon('calendar',15)} 收支日历 ${icon('right',13)}</button></div>
   ${expensePlot(days,yuan,hidden)}
 </section>`;
}

function plans(expense) {
 const budget = state.settings.monthlyBudget;
 const pct = budget ? Math.round(expense / budget * 100) : 0;
 const pace = budgetPace({month,today:today(),budget,expense});
 const goal = state.goals.find(item => item.saved < item.target) || state.goals[0];
 const saved = goalPercent(goal);
 return `<div class="plans">
  <section class="budget-strip">
   <div class="board-head"><h2>${periodLabel()}预算</h2><button class="text-btn" data-action="budget">${budget?'调整预算':'设置预算'} ${icon('right',14)}</button></div>
   ${budget ? `<div class="extra-copy">
      <p>${expense > budget?'超出':'剩余'} <b class="money">${insightMoney(Math.abs(budget-expense))}</b> <span class="money">/ ${insightMoney(budget)}</span></p>
      <div class="budget-progress-track"><div class="progress ${expense>budget?'over-limit':''}"><span style="width:${hidden?0:Math.min(pct,100)}%"></span></div>${pace?`<i class="budget-pace-marker" style="left:${pace.expectedPercent}%" aria-hidden="true"></i>`:''}</div>
      ${hidden?'':budgetPaceNote(pace) || `<small>已用 ${pct}%</small>`}
     </div>` : `<p>设置每月花费上限，<br>随时查看可用额度。</p>`}
   <img src="/assets/illustrations/savings.svg" alt="" width="110" height="88">
  </section>
  <section class="wish-strip">
   <div class="board-head"><h2>心愿储蓄</h2><button class="text-btn" ${goal?'data-page="goals"':'data-action="add-goal"'}>${goal?'全部心愿':'新建心愿'} ${icon('right',14)}</button></div>
   ${goal ? `<button class="wish-deposit" aria-label="为${esc(goal.name)}存入一笔" data-action="goal-deposit" data-id="${esc(goal.id)}"><span>${esc(goal.name)}</span><span class="money">${insightMoney(goal.saved)}${hidden?'':' · '+saved+'%'}</span>${icon('plus',18)}</button>` : '<p>为旅行、新设备或礼物<br>存下第一笔钱。</p>'}
  </section>
 </div>`;
}

function recentBills(rows) {
 return `<section class="activity-panel">
   <div class="board-head"><h2>最近账单</h2><button class="text-btn" data-action="view-all-transactions">全部账单 ${icon('right',14)}</button></div>
   ${rows.length ? transactionTable(rows) : empty('当月暂无账单',state.transactions.length?'切换月份查看历史记录。':'收入、支出和转账会显示在这里。',state.accounts.length?'add-transaction':'add-account',state.accounts.length?'记一笔':'添加账户')}
 </section>`;
}

function upcomingPanel() {
 const subs = upcoming().slice(0,3);
 const items = subs.map(sub=>{
  const status = subscriptionStatus(sub);
  const price = hidden ? '••••' : subscriptionMoney(sub);
  return `<button class="subscription-item" data-action="edit-subscription" data-id="${esc(sub.id)}"${price.length>12?' data-wide':''}>
    ${subIcon(sub)}<span class="service-info"><b>${esc(sub.name)}</b><small class="expiry-text expiry-${status.tone}" title="${esc(status.detail)}">${esc(status.label)}${sub.tier?' · '+esc(sub.tier):''}</small></span>
    <span class="service-price money">${esc(price)}<small>/ ${subscriptionPeriodLabel(sub)}</small></span>
   </button>`;
 }).join('');
 return `<section class="subscriptions-panel">
   <div class="board-head"><h2>会员订阅</h2><button class="text-btn" data-page="subscriptions">管理订阅 ${icon('right',14)}</button></div>
   ${items?`<div class="sub-preview">${items}</div><div class="subscription-footer"><button class="text-btn" data-action="booking-plan">${icon('calendar',14)} 扣款预览 ${icon('right',13)}</button><span>月均 <b class="money">${insightMoney(recurringTotal())}</b></span></div>`:
   `<div class="subscriptions-empty"><div class="service-orbit" aria-hidden="true">${subscriptionCatalog.slice(0,3).map(s=>`<img src="${esc(s.logo)}" alt="" width="38" height="38">`).join('')}</div><p>暂无待扣款的订阅</p><button class="text-btn" data-action="add-subscription">${icon('plus',15)} 添加订阅</button></div>`}
 </section>`;
}

function accountStarters() {
 return `<section class="starter-panel">
   <div class="board-head"><h2>常用账户</h2><button class="text-btn" data-action="add-account">自定义账户 ${icon('right',14)}</button></div>
   <p>选择账户类型，填写余额就能开始记账。</p>
   <div class="starter-list">${accountPresets.map(p => `
    <button data-action="start-account" data-id="${p.id}">
      ${accountLogo({providerId:p.id})}<span>${esc(p.name)}</span>${icon('plus',15)}
    </button>`).join('')}
   </div>
 </section>`;
}

function overview(){
 const rows = monthRows();
 const m = totals(rows);
 return heading('财务总览',state.accounts.length?addButton():'') + (state.demo?demoBanner():'') + `
  <div class="overview-grid">
   ${balanceBoard(m)}
   ${quickBoard()}
   ${state.accounts.length ? spendingPanel() : accountStarters()}
   ${plans(m.expense)}
   ${state.accounts.length ? recentBills(sortedRows(rows).slice(0,4)) + upcomingPanel() : ''}
  </div>`;
}

function isCrossMonthSearch() { return Boolean(query.trim()) && searchScope === 'all'; }
function clearTransactionFilters() {
  query = '';
  filter = 'all';
  accountFilter = '';
  categoryFilter = '';
  dateFilter = '';
  searchScope = 'all';
}
function transactionCategories() {
  return [...new Set([...categoryOptions(state,'expense'),...categoryOptions(state,'income'),...state.transactions.map(t=>t.category)])];
}
function filteredTransactions() {
  const matches = billMatcher(state, query, hidden);
  const rows = isCrossMonthSearch() ? state.transactions : monthRows();
  return sortedRows(rows.filter(t => (filter==='all'||t.type===filter) &&
    (!accountFilter||t.accountId===accountFilter||t.toAccountId===accountFilter) &&
    (!categoryFilter||t.category===categoryFilter) && (!dateFilter||t.date===dateFilter) &&
    matches(t)));
}
function transactionFilterTags() {
  const tags = [];
  if (query.trim()) tags.push(['query',`搜索：${query}`]);
  if (query.trim() && searchScope==='month') tags.push(['scope','范围：本月']);
  if (filter!=='all') tags.push(['type',`类型：${{expense:'支出',income:'收入',transfer:'转账'}[filter]}`]);
  if (accountFilter) tags.push(['account',`账户：${accountName(accountFilter)}`]);
  if (categoryFilter) tags.push(['category',`分类：${categoryFilter}`]);
  if (dateFilter) tags.push(['date',`日期：${dateFilter}`]);
  return tags.length ? `<div class="transaction-filter-tags" aria-label="已生效的筛选">${tags.map(([key,label])=>`<button class="category-tag" data-action="remove-transaction-filter" data-filter-key="${key}" aria-label="移除${esc(label)}">${esc(label)} ${icon('close',12)}</button>`).join('')}<button class="text-btn" data-action="clear-transaction-filters">清除筛选</button></div>` : '';
}
function transactionResults(requested = 1) {
  const rows = filteredTransactions();
  const scope = isCrossMonthSearch() ? '全部月份 · 搜索结果' : `${monthLabel()}${query.trim()?' · 搜索结果':''}`;
  const size = 100;
  const pages = Math.max(1,Math.ceil(rows.length / size));
  const current = Math.min(pages, Math.max(1,requested));
  const pager = pages > 1 ? `<div class="bill-pager">
    <button class="btn btn-soft btn-sm" data-action="bill-page" data-number="${current-1}" ${current===1?'disabled':''}>上一页</button>
    <span>${current} / ${pages} 页</span>
    <button class="btn btn-soft btn-sm" data-action="bill-page" data-number="${current+1}" ${current===pages?'disabled':''}>下一页</button></div>` : '';
  const searchOptions = query.trim() ? `<div class="segmented transaction-search-scope" aria-label="搜索范围">${[['month','本月'],['all','全部月份']].map(([v,label])=>`<button data-action="transaction-search-scope" data-scope="${v}" class="${searchScope===v?'selected':''}" aria-pressed="${searchScope===v}">${label}</button>`).join('')}</div>` : '';
  return `${searchOptions}${transactionFilterTags()}<section class="panel transaction-panel" data-bill-page="${current}">
    ${transactionTable(rows,true,(current-1)*size,size)}
    <div class="footer-count">共 ${rows.length} 笔 · ${scope}${pager}</div>
  </section>`;
}
function transactions(billPage = 1) {
  return heading('收支账单',`<button class="btn btn-outline" data-action="bill-days">${icon('calendar',16)} 收支日历</button>`+addButton())+demoBanner()+statCards()+`
    <div class="page-tools"><div class="segmented">${[['all','全部账单'],['expense','支出'],['income','收入'],['transfer','转账']].map(([v,l])=>`<button data-filter="${v}" class="${filter===v?'selected':''}">${l}</button>`).join('')}</div>
      <div class="filter-row"><input class="table-search" id="transaction-search" aria-label="筛选账单" placeholder="搜索事项、账户、日期或金额" value="${esc(query)}">
      <select class="filter-select" id="account-filter" aria-label="按账户筛选"><option value="">全部账户</option>${state.accounts.map(a=>`<option value="${esc(a.id)}" ${accountFilter===a.id?'selected':''}>${esc(accountLabel(a))}</option>`).join('')}</select>
      <select class="filter-select" id="category-filter" aria-label="按分类筛选"><option value="">全部分类</option>${transactionCategories().map(c=>`<option value="${esc(c)}" ${categoryFilter===c?'selected':''}>${esc(c)}</option>`).join('')}</select>
      <button class="icon-btn" data-action="export-csv" title="导出当前账单CSV" aria-label="导出当前账单CSV">${icon('download',16)}</button></div>
    </div><div id="bill-results">${transactionResults(billPage)}</div>`;
}
function accounts(){
 const {balances, cnyBalances, netWorth} = getBalanceSnapshot(state,today());
 const values = Object.values(cnyBalances);
 const assets = values.reduce((total,value)=>total+Math.max(value,0),0);
 const debt = values.reduce((total,value)=>total-Math.min(value,0),0);
 const wide = [netWorth,assets,debt].some(value=>yuan(value).length>13);
 return heading('我的资产',`<button class="btn btn-outline" data-action="add-transfer">${icon('repeat',16)} 转移资产</button><button class="btn btn-primary" data-action="add-account">${icon('plus',16)} 添加账户</button>`)+demoBanner()+`
  <div class="summary-grid"${wide?' data-wide':''}>
    <div class="summary-card"><span class="stat-icon purple">${icon('wallet')}</span><div><small>净资产</small><b class="money">${insightMoney(netWorth)}</b><button class="text-btn" data-action="balance-details">余额明细 ${icon('right',13)}</button></div></div>
    <div class="summary-card"><span class="stat-icon">${icon('up')}</span><div><small>正向资产</small><b class="money">${insightMoney(assets)}</b></div></div>
    <div class="summary-card"><span class="stat-icon orange">${icon('down')}</span><div><small>待偿还负债</small><b class="money">${insightMoney(debt)}</b></div></div>
  </div>`+renderAccountLibrary({state,balances,cnyBalances,hidden,view:accountView,expandedBanks,dealBankId:dealBank,icon,accountLogo});
}
function subscriptionAccountLabel(account){return subscriptionAccountTypes.find(type=>type.id===account.type)?.label||'其他'}
function expiryBanner(status){return '<div class="expiry-banner expiry-'+status.tone+'">'+icon(status.tone==='expired'?'info':'calendar',17)+'<span><b>'+esc(status.label)+'</b><small>'+esc(status.detail)+'</small></span></div>'}
// A comparison can exceed one record's money limit (negative balance plus a full fee).
// Format that read-only difference exactly without relaxing any persisted money limits.
function subscriptionDifferenceMoney(units,code){
 const {decimals}=currencyInfo(code),exact=BigInt(units),scale=10n**BigInt(decimals);
 const whole=String(exact/scale).replace(/\B(?=(\d{3})+(?!\d))/g,','),fraction=decimals?String(exact%scale).padStart(decimals,'0'):'';
 return (code==='CNY'?'¥':code)+' '+whole+(fraction?'.'+(code==='USDT'?fraction.replace(/0+$/,''):fraction):'').replace(/\.$/,'');
}
function subscriptionPayment(accountId,fee,{editing=false,currentBalances=balances()}={}){
 const account=accountById(accountId);if(!account)return '<div class="subscription-payment"><p>请选择扣款账户后查看余额。</p></div>';
 const code=accountCurrency(account),current=currentBalances[accountId],valid=Number.isSafeInteger(fee)&&fee>0,shortfall=valid?Math.max(0,fee-current):0;
 const masked=hidden&&!editing,money=value=>'<b class="money"'+(masked?' aria-label="金额已隐藏"':'')+'>'+(masked?'••••':esc(value))+'</b>';
 const status=valid?(shortfall>0?'shortfall':'enough'):'pending';
 return '<section class="subscription-payment" data-funding="'+status+'" aria-label="扣款账户与余额"><div class="subscription-payment-heading"><span>'+icon('wallet',15)+' 扣款账户</span><small>'+code+'</small></div><div class="subscription-payment-account">'+accountLogo(account)+'<span>'+esc(accountLabel(account))+'</span></div><div class="subscription-payment-amounts"><div><span>当前账本余额</span>'+money(formatMoney(current,code))+'</div><div><span>本次费用</span>'+(valid?money(formatMoney(fee,code)):'<b class="subscription-payment-empty">待填写</b>')+'</div></div><div class="subscription-payment-result"><span>'+icon(status==='enough'?'check':'info',14)+(valid?(shortfall>0?'余额不足，等待补足':'余额充足'):'填写费用后核对余额')+'</span>'+(shortfall>0?'<span>还差 '+money(subscriptionDifferenceMoney(shortfall,code))+'</span>':'')+'</div><p class="subscription-payment-note">已启用的订阅余额不足时等待补足，充足后自动处理到期账期。</p></section>';
}
function updateSubscriptionPayment(){
 const form=$('#subscription-form'),preview=$('#subscription-payment-preview');if(!form||!preview)return;
 let fee=null;try{fee=parseMoney(form.elements.amount.value,accountCurrency(accountById(form.elements.accountId.value)))}catch{}
 preview.innerHTML=subscriptionPayment(form.elements.accountId.value,fee,{editing:true});
}
function subscriptionSwitch(s) {
 const label = (s.active ? '暂停' : '恢复') + esc(s.name) + '自动记账';
 return `<button class="switch ${s.active?'on':''}" role="switch" aria-checked="${s.active}" aria-label="${label}" title="${label}" data-action="toggle-subscription" data-id="${esc(s.id)}"></button>`;
}
// Key facts only: identity, price, expiry and whether the next charge is covered.
function subscriptionCompact(s,status,currentBalances){
 const account = accountById(s.accountId);
 const code = accountCurrency(account);
 const due = s.active && Boolean(status.due);
 const shortfall = due && account ? Math.max(0, s.amount - currentBalances[s.accountId]) : 0;
 const gap = hidden ? '<b class="money" aria-label="金额已隐藏">••••</b>'
    : `<b class="money">${esc(subscriptionDifferenceMoney(shortfall,code))}</b>`;
 const label = shortfall > 0 ? '余额不足，还差 ' + gap + (status.pending?' · 待补款':'')
                              : '余额充足' + (status.pending?' · 待扣账':'');
 const funding = due && account ? `<span class="compact-funding" data-funding="${shortfall?'shortfall':'enough'}"
    title="${esc(accountLabel(account))}">${accountLogo(account)}${label}</span>` : '';
 return `<section class="subscription-card is-compact ${s.active?'':'paused'}" data-expiry="${status.tone}">
   <div class="compact-head">${subIcon(s)}
    <div class="compact-title"><h3>${esc(s.name)}</h3>
     ${s.tier?`<span class="membership-tier-badge">${esc(s.tier)}</span>`:''}
    </div>
    <div class="subscription-top-actions"><button class="icon-btn" data-action="edit-subscription" data-id="${esc(s.id)}" aria-label="编辑${esc(s.name)}">${icon('edit',15)}</button></div>
   </div>
   <div class="money">${hidden?'••••':esc(subscriptionMoney(s))} <small>/ ${subscriptionPeriodLabel(s)}</small></div>
   <div class="compact-facts">
    <span class="compact-expiry">${icon(status.tone==='expired'?'info':'calendar',13)}<b>${esc(status.label)}</b>
     ${status.date?`<small>${esc(status.date+(status.time?' '+status.time:''))}</small>`:''}
    </span>
    <div class="compact-control">${funding || `<span class="muted">${s.active?'本次已记账':'记账已暂停'}</span>`}
     ${subscriptionSwitch(s)}
    </div>
   </div>
 </section>`;
}
function showBookingPlan(days = 30) {
 const { groups, count, date, through } = bookingPlan(state, days);
 const choices = [7, 30, 90].map(n => `<button data-action="booking-plan" data-days="${n}"
   class="${days===n?'selected':''}" aria-pressed="${days===n}">${n} 天</button>`).join('');
 const items = groups.map(({ account, currency, balance, required, shortfall, rows}) => {
  const money = value => hidden ? '••••' : esc(subscriptionDifferenceMoney(value, currency));
  const status = hidden ? '金额已隐藏' : shortfall > 0n ? '还差 ' + money(shortfall) : '余额充足';
  return `<section class="booking-group">
    <div class="booking-heading">${accountLogo(account)}<div><h3>${esc(accountLabel(account))}</h3>
      <small>余额 ${hidden?'••••':esc(formatMoney(balance,currency))} · 需备 ${money(required)}</small></div>
      <strong class="${!hidden && shortfall>0n?'negative':'positive'}">${status}</strong></div>
    ${rows.map(({sub, first, count, pending, cost}) => `
      <button data-action="edit-subscription" data-id="${esc(sub.id)}">${subIcon(sub)}
        <span>${esc(sub.name)} <small>${first} ${subscriptionTime(sub,first)} · ${count} 笔${pending?' · '+pending+' 笔待补':''}</small></span>
        <b class="money">${money(cost)}</b>${icon('right',14)}
      </button>`).join('')}
   </section>`;
 }).join('');
 modal('扣款预览','按各账户当前余额估算，包含待补账期。仅供核对，不发起付款。',`
  <div class="booking-tools"><div class="segmented" role="group" aria-label="预览天数">${choices}</div>
    <span>${date} 至 ${through} · 共 ${count} 笔</span></div>
  ${items || empty('没有待扣账期','所选时段内没有需要预留的订阅费用。','add-subscription','添加订阅')}
  ${items?'<p class="hint">时间为北京时间。每项显示最早扣账时间和全部待扣费用，点击可编辑订阅。</p>':''}`,true);
}

const subscriptionFilters = [
 ['all','全部', () => true],
 ['upcoming','待扣 / 30 天内', ({status}) => status.pending || status.days !== null && status.days >= 0 && status.days <= 30],
 ['expired','已到期', ({status}) => status.tone === 'expired'],
 ['unset','未设日期', ({status}) => status.source === 'none'],
 ['paused','已暂停', ({sub}) => !sub.active],
];

function subscriptions() {
 const entries = state.subscriptions.map(sub => ({sub, status:subscriptionStatus(sub)}));
 const active = entries.filter(({sub}) => sub.active).length;
 const header = heading('会员订阅', `
   ${subscriptionView==='chart'?`<button class="btn btn-outline" data-action="booking-plan">${icon('wallet',16)} 扣款预览</button>`:''}
   <button class="btn btn-outline" data-action="calendar">${icon('calendar',16)} 扣账日历</button>
   <button class="btn btn-primary" data-action="add-subscription">${icon('plus',16)} 添加订阅</button>`) + demoBanner();
 const fx = hasForeign() ? ' · 折合 CNY' : '';
 const summary = `<div class="summary-grid subscription-summary">
   <div class="summary-card"><span class="stat-icon">${icon('repeat')}</span>
     <div><small>连续订阅 / 月${recurringConversionNote()}${fx}</small><b class="money">${insightMoney(recurringTotal())}</b></div></div>
   <div class="summary-card"><span class="stat-icon purple">${icon('calendar')}</span>
     <div><small>连续订阅 / 年估算${fx}</small><b class="money">${insightMoney(recurringAnnualTotal())}</b></div></div>
   <button class="summary-card" data-action="booking-plan"><span class="stat-icon orange">${icon('wallet')}</span>
     <div><small>已启用 ${active} / ${entries.length} 项</small><b>扣款预览 ${icon('right',16)}</b></div>
   </button></div>`;
 const filters = subscriptionFilters.map(([value,label,matches])=>{
  const number = ['upcoming','expired'].includes(value) ? ' · '+entries.filter(matches).length : '';
  return `<button data-action="filter-subscriptions" data-value="${value}" class="${subscriptionFilter===value?'selected':''}" aria-pressed="${subscriptionFilter===value}">${label}${number}</button>`;
 }).join('');
 const tools = `<div class="subscription-tools">
   <div class="subscription-filters" role="group" aria-label="筛选订阅">${filters}</div>
   <div class="segmented subscription-view-switch" role="group" aria-label="订阅展示方式">
    ${[['compact','简约','grid'],['detailed','详细','ledger'],['chart','图表','chart']].map(([view,label,glyph])=>`<button data-action="subscription-view" data-view="${view}" class="${subscriptionView===view?'selected':''}" aria-pressed="${subscriptionView===view}">${icon(glyph,14)}${label}</button>`).join('')}
   </div>
   <input type="search" class="subscription-search" id="subscription-search" aria-label="搜索订阅或关联账号" placeholder="搜索订阅、邮箱或账号" value="${esc(subscriptionQuery)}">
 </div>`;
 return header + (subscriptionView==='chart'?'':summary) + tools + '<div id="subscription-results">' + subscriptionResults(entries) + '</div>';
}

function subscriptionResults(entries = state.subscriptions.map(sub => ({sub,status:subscriptionStatus(sub)}))) {
 const needle = subscriptionQuery.trim().toLowerCase();
 const matches = subscriptionFilters.find(([value]) => value===subscriptionFilter)?.[2] || subscriptionFilters[0][2];
 const entriesShown = entries.filter(matches).filter(({sub}) => !needle ||
   [sub.name, sub.tier, sub.note, ...(sub.linkedAccounts || []).flatMap(a=>[a.value,a.label,subscriptionAccountLabel(a)])]
    .join(' ').toLowerCase().includes(needle)).sort((a,b)=>(a.status.date||'9999').localeCompare(b.status.date||'9999'));
 const count = `<p class="subscription-count" role="status">${entries.length?'显示 '+entriesShown.length+' / '+entries.length+' 项 · 按到期或续费日期排序':'添加订阅，记录账号、费用和会员期限。'}
    ${needle || subscriptionFilter!=='all'?'<button class="text-btn" data-action="clear-subscriptions">清除筛选</button>':''}</p>`;
 if(subscriptionView==='chart')return count+renderSubscriptionChart({state,visibleIds:entriesShown.map(({sub})=>sub.id),hidden,icon,subIcon,accountLogo});
 const currentBalances = balances();
 return count+'<div class="page-grid subscription-grid'+(subscriptionView==='compact'?' is-compact':'')+'">'+entriesShown.map(({sub:s,status})=>{
  if(subscriptionView==='compact')return subscriptionCompact(s,status,currentBalances);
  const due=status.due;
  return '<section class="subscription-card '+(s.active?'':'paused')+'" data-expiry="'+status.tone+'"><div class="subscription-top">'+subIcon(s)+'<div class="subscription-top-actions">'+(!s.active?'<span class="status-pill paused">记账已暂停</span>':'')+'<button class="icon-btn" data-action="edit-subscription" data-id="'+esc(s.id)+'" aria-label="编辑'+esc(s.name)+'">'+icon('edit',16)+'</button></div></div><h3>'+esc(s.name)+'</h3>'+(s.tier?'<span class="membership-tier-badge">'+esc(s.tier)+'</span>':'')+'<div class="money">'+(hidden?'••••':esc(subscriptionMoney(s)))+' <small>/ '+subscriptionPeriodLabel(s)+'</small></div>'+expiryBanner(status)+
  (due?subscriptionPayment(s.accountId,s.amount,{currentBalances}):'')+
  '<div class="subscription-logins"><div class="subscription-login-heading">关联登录账号</div><div class="linked-account-list">'+((s.linkedAccounts||[]).length?s.linkedAccounts.map(a=>'<div class="linked-account-item"><span>'+esc(subscriptionAccountLabel(a))+'</span><b>'+esc(a.value)+'</b>'+(a.label?'<small>'+esc(a.label)+'</small>':'')+'</div>').join(''):'<div class="linked-account-empty">尚未关联登录账号</div>')+'</div></div>'+
  '<div class="subscription-dates"><div class="sub-details"><span>会员到期日</span><b>'+(s.expiresOn?esc(s.expiresOn):'未设置')+'</b></div><div class="sub-details"><span>'+(status.pending?'待扣账':'下一次扣账')+' · 北京时间</span><b>'+(s.active?(due?esc(due+' '+subscriptionTime(s,due)):'已完成'):'已暂停')+'</b></div></div>'+(s.note?'<div class="subscription-note"><span>备注</span><p>'+esc(s.note)+'</p></div>':'')+'<div class="toggle-row"><span>'+(s.recurring?'连续订阅 · 每'+subscriptionPeriodLabel(s)+'自动记账':'单次订阅')+'</span>'+subscriptionSwitch(s)+'</div></section>';
 }).join('')+'<button class="add-card" data-action="add-subscription">'+icon('plus',26)+'<span>'+(state.subscriptions.length&&!entriesShown.length?'没有匹配的订阅，添加一份':'把下一项喜欢，放进来')+'</span></button></div><div class="callout">'+icon('info',16)+'<span>余额不足的账期会保留待扣，补足后自动处理。连续订阅成功记账后，已填写的会员到期日会按所选扣账周期顺延；未填写时按待扣账时间提示续费。实际付款和续费由订阅平台处理，暂停期间的账期恢复后跳过。</span></div>';
}

function insights(){
 const rows=monthRows(), m=totals(rows), budget=state.settings.monthlyBudget;
 const pct=budget?Math.round(m.expense/budget*100):0;
 const pace=budgetPace({month,today:today(),budget,expense:m.expense});
 const breakdown = categorySummary(rows, state);
 const colors=['#7661e8','#ed9267','#628bba','#769977','#d2a13d'];
 const categoryRows=breakdown.map(({category:name,amount:value,count,budget:categoryBudget},index)=>{
  const share=m.expense?value/m.expense*100:0;
  const over=categoryBudget&&value>categoryBudget;
  const barPercent=categoryBudget?Math.min(100,value/categoryBudget*100):share;
  const categoryIcon=Object.hasOwn(categoryIcons,name)?categoryIcons[name]:'wallet';
  return `<button type="button" class="category-breakdown-button" data-action="insight-category" data-category="${esc(name)}">
   <span class="category-row-head"><span>${icon(categoryIcon,14)} ${esc(name)} <small class="muted">${count} 笔</small></span><span><b class="money">${insightMoney(value)}</b> <span class="muted money">· ${hidden?'••••':Math.round(share)+'%'}</span></span></span>
   ${categoryBudget?`<span class="small ${over?'over-budget':''}">已用 <span class="money">${insightMoney(value)}</span> / 预算 <span class="money">${insightMoney(categoryBudget)}</span>${over?` · 已超支 <span class="money">${insightMoney(value-categoryBudget)}</span>`:''}</span>`:''}
   <span class="category-bar ${over?'over-budget':''}"><span style="width:${hidden?0:barPercent}%;background:${over?'var(--danger, #b74836)':colors[index%colors.length]}"></span></span>
  </button>`;
 }).join('');
 const current=month===today().slice(0,7);
 const days=current?Number(today().slice(8)):new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate();
 const valueInCny = createTransactionValuer(state);
 let largest = null, largestAmount = 0, subscriptionExpense = 0;
 for (const tx of rows) {
  if (tx.type !== 'expense') continue;
  const value = valueInCny(tx);
  if (!largest || value > largestAmount) {
   largest = tx;
   largestAmount = value;
  }
  if (tx.subscriptionId) subscriptionExpense += value;
 }
 const dailyAverage = Number((BigInt(m.expense) + BigInt(Math.floor(days / 2))) / BigInt(days));
 return heading('收支洞察',addButton())+statCards()+`<div class="insights-grid">
  ${trendPanel()}
  <section class="panel budget-panel ${budget&&m.expense>budget?'over-budget':''}">
   <div class="panel-head"><div><h2>${icon('goal',17)} 月度预算</h2><p>${monthLabel()}</p></div></div>
   <div class="budget-ring" style="--progress:${hidden?0:Math.min(100,pct)}%"><div class="budget-ring-inner"><b class="money">${hidden?'••••':budget?pct+'%':'—'}</b><small>${budget?'预算已使用':'未设置预算'}</small></div></div>
   ${budgetPaceNote(pace)}
   <div class="budget-info"${Math.max(budget,m.expense)>=1e9?' data-wide':''}><div>月度预算<b class="money">${insightMoney(budget)}</b></div><div>${!budget?periodLabel()+'支出':m.expense>budget?'已超预算':'剩余预算'}<b class="money">${insightMoney(Math.abs(budget-m.expense))}</b></div></div>
   <button class="btn btn-soft budget-edit" data-action="budget">调整预算 ${icon('arrow',14)}</button>
  </section>
  ${monthlyTrendPanel()}
  <section class="panel"><div class="panel-head"><div><h2>${icon('chart',17)} 支出分类</h2><p>${periodLabel()}支出占比</p></div></div><div class="category-breakdown">${categoryRows||empty(periodLabel()+'还没有支出','记下支出后，就能看到各分类的占比。')}</div></section>
  <section class="panel insight-month-summary"><div class="panel-head"><div><h2>${icon('ledger',17)} ${periodLabel()}小结</h2><p>按所选月份的账单计算 · 折合 CNY</p></div></div>
   <div class="setting-row"><div><b>账单数量</b><p>包含收入、支出与账户转账</p></div><b>${rows.length} 笔</b></div>
   <div class="setting-row"><div><b>平均每日支出</b><p>按${current?'本月已过天数':'整月天数'}计算</p></div><b class="money">${insightMoney(dailyAverage)}</b></div>
   <div class="setting-row"><div><b>结余占收入</b><p>收入扣除支出后的比例</p></div><b class="money">${hidden?'••••':m.income?Math.round((m.income-m.expense)/m.income*100)+'%':'暂无收入'}</b></div>
   ${largest ? `<button type="button" class="setting-row insight-largest" data-action="edit-transaction" data-id="${esc(largest.id)}"><span><b>最大单笔支出</b><span class="insight-summary-note">${esc(largest.title)}</span></span><span><b class="money">${insightMoney(largestAmount)}</b> ${icon('right',14)}</span></button>` : '<div class="setting-row"><div><b>最大单笔支出</b></div><span class="muted">暂无支出</span></div>'}
   <div class="setting-row"><div><b>订阅自动记账占比</b><p>订阅关联支出占总支出</p></div><b class="money">${hidden?'••••':m.expense?(subscriptionExpense/m.expense*100).toFixed(1)+'%':'暂无支出'}</b></div>
  </section>
 </div>`;
}
function goals(){return heading('心愿储蓄',`<button class="btn btn-primary" data-action="add-goal">${icon('plus',16)} 新建心愿</button>`)+`<div class="goals-grid">${state.goals.map(goalCard).join('')}<button class="add-card" data-action="add-goal">${icon('goal',30)}<span>下一个心愿，是什么？</span></button></div><div class="callout">${icon('info',16)}<span>心愿金额用于记录储蓄进度，不会重复增加总资产或生成收支。实际资金流动请在「收支账单」中记账或转账。</span></div>`}
function settings(){
 return heading('账本设置')+`<div class="settings-grid">
 ${desktop?desktopUpdateSettings():''}
 <section class="panel"><div class="panel-head"><h2>${icon('settings',17)} 账本偏好</h2></div>
  <div class="setting-row"><div><b>月度生活预算</b><p>给每个月的花销一点计划</p></div><button class="btn btn-soft btn-sm money" data-action="budget">${insightMoney(state.settings.monthlyBudget)}</button></div>
  <div class="setting-row"><div><b>自定义分类</b><p>管理支出和收入分类，历史账单保留原分类</p></div><button class="btn btn-soft btn-sm" data-action="custom-categories">管理分类</button></div>
  <div class="setting-row"><div><b>金额隐私</b><p>隐藏浏览金额；编辑时正常显示</p></div><button class="switch ${hidden?'on':''}" role="switch" aria-checked="${hidden}" aria-label="隐藏金额" data-action="privacy"></button></div>
  <div class="setting-row"><div><b>汇总币种</b><p>外币按账户汇率折算，账户保留原币</p></div><span class="category-tag">CNY ¥</span></div>
  <div class="setting-row"><div><b>快捷记账</b><p>按 N 记一笔，Ctrl + K 搜索，Esc 关闭弹窗</p></div><span class="keycap">N</span></div>
 </section>
 <section class="panel"><div class="panel-head"><h2>${icon('shield',17)} 备份与恢复</h2></div>
  <div class="setting-row"><div><b>导出完整备份</b><p>含账户、收支、订阅和储蓄目标</p></div><button class="btn btn-outline btn-sm" data-action="export">${icon('download',14)} 导出</button></div>
  <div class="setting-row"><div><b>从备份恢复</b><p>导入 Money Lab JSON 格式账本</p></div><button class="btn btn-outline btn-sm" data-action="import">${icon('upload',14)} 导入</button></div>
  <div class="setting-row"><div><b>${state.demo?'开始我的账本':'新建空账本'}</b><p>${state.demo?'清除示例，开始记录自己的生活':'当前账本会先保存一份本地备份'}</p></div><button class="btn btn-soft btn-sm" data-action="start-empty">开始</button></div>
  <div class="data-care-note">${icon('check',14)} 安装更新会保留本地账本</div>
 </section>
 ${mobileSyncSettingsCard()}
 ${desktop?desktopSettings():''}
 ${exchangeRateSettings()}
 <section class="panel runtime-panel" style="grid-column:1/-1"><div class="panel-head"><h2>${icon('shield',17)} 本地数据</h2><span class="category-tag"><span class="live-dot"></span>本机运行中</span></div><p class="runtime-summary">${state.accounts.length} 个账户 <span>·</span> ${state.transactions.length} 笔账单 <span>·</span> ${state.subscriptions.length} 项订阅</p><details class="runtime-details"><summary>查看数据位置与运行说明</summary><div class="data-status">数据保存于 <b>${desktopInfo?esc(desktopInfo.dataDirectory+'\\ledger.json'):'项目目录 / data / ledger.json'}</b><br>账本修订 <b>${state.revision}</b><br>${desktop?'关闭窗口默认收起到系统托盘，后台继续记录到期订阅。完全退出或关闭电脑后，下次打开自动补记。':'关闭网页后，本地后台仍可记录到期订阅。关闭电脑或后台进程后，下次启动会自动补记。'}<br>账本保存在本机，可主动扫码与安卓手机进行局域网加密同步。公开参考汇率与应用更新需要联网；账本不会上传到云端。</div></details></section>
 </div>`;
}
function render({keepBillPage = false} = {}) {
 if (!state) return;
 const billPage = keepBillPage ? Number($('.transaction-panel')?.dataset.billPage) || 1 : 1;
 const clock = beijingDateTime();
 renderedDay = clock.date;
 renderedHour = clock.hour;
 if (accountFilter && !accountById(accountFilter)) accountFilter = '';
 const views = { overview, transactions: () => transactions(billPage), accounts, subscriptions, insights, goals, settings };
 document.body.classList.toggle('amounts-hidden',hidden);
 $('#app').innerHTML = shell(views[page]());
 document.title = `${navItems.find(([id])=>id===page)[2]} · MONEY LAB`;
}
function navigate(next) {
 if(!navItems.some(([key])=>key===next)) return;
 if($('.modal')) closeModal();
 page = next;
 if(location.hash.slice(1)!==next) location.hash=next;
 render();
 window.scrollTo(0,0);
}

function newEntry() {
 if(page !== 'transactions') return transactionModal();
 const preset = {};
 if (dateFilter && dateFilter <= today()) preset.date = dateFilter;
 if (accountFilter && accountById(accountFilter)) preset.accountId = accountFilter;
 transactionModal(undefined, filter === 'all' ? 'expense' : filter, preset);
}

function billCalendar(value = month) {
 const days = dailySeries(state,value,today());
 const offset = (new Date(value+'-01T12:00:00Z').getUTCDay()+6)%7;
 const weekdays = [...'一二三四五六日'].map(day=>`<span>${day}</span>`).join('');
 // Keep the full, unrounded amount on the accessible button label and in the day detail.
 const compact = cents => {
  if (cents >= 1e10) return (cents/1e10).toFixed(2)+'亿';
  if (cents >= 1e6) return (cents/1e6).toFixed(2)+'万';
  return amount(cents);
 };
 const cells = days.map(({date,income,expense,count,future},i)=>{
  const detail = hidden ? '' : `${income?' 收入 '+yuan(income):''}${expense?' 支出 '+yuan(expense):''}`;
  return `<button class="bill-date${date===today()?' is-today':''}" data-action="${count?'insight-day':'record-date'}" data-date="${date}"
     aria-label="${date} ${count?count+' 笔'+detail:future?'尚未到来':'补记账单'}" ${future?'disabled':''} ${i===0?`style="grid-column:${offset+1}"`:''}>
     <b>${i+1}</b>${count ? `<small>${count} 笔</small>` : future?'':icon('plus',13)}
     ${income?`<span class="positive">${hidden?'••••':'+'+compact(income)}</span>`:''}
     ${expense?`<span class="negative">${hidden?'••••':'−'+compact(expense)}</span>`:''}
   </button>`;
 }).join('');
 modal('收支日历','点击有账单的日期查看明细，选择空白日期补记。',`<div class="bill-calendar">${monthControl(value)}<div class="bill-grid">${weekdays}${cells}</div></div>`,true);
}

function showFinder() {
 modal('搜索账本','按名称或日期查找账单、账户、订阅、心愿和功能。',`
   <input type="search" id="finder" placeholder="试试「午餐」「预算」「同步」" aria-label="搜索账本和功能" autocomplete="off" autofocus>
   <div id="finder-results"></div>`);
 const field = $('#finder'), results = $('#finder-results');
 const update = () => {
  const matches = findEntries(state,navItems,field.value,hidden);
  results.innerHTML = matches.map(item => `<button type="button" ${item.page?`data-page="${item.page}"`:`data-action="${item.action}"`} ${item.id?`data-id="${esc(item.id)}"`:''}>
    ${icon(item.glyph,18)}<span>${esc(item.name)}</span><small>${esc(item.detail)}</small>${icon('right',14)}</button>`).join('') || '<p class="muted">没有匹配项，请换个关键词。</p>';
 };
 field.addEventListener('input',update);
 $('.modal').addEventListener('keydown',event=>{
  if(event.isComposing) return;
  const buttons = [...results.querySelectorAll('button')];
  const index = buttons.indexOf(event.target);
  if(event.key==='Enter'&&event.target===field) {
   event.preventDefault();
   buttons[0]?.click();
  } else if (event.key==='ArrowDown'||event.key==='ArrowUp') {
   event.preventDefault();
   (buttons[index+(event.key==='ArrowDown'?1:-1)] || field).focus();
  }
 });
 update();
}
function modal(title,subtitle,body,wide=false) {
 iconSelects?.close();
 mobileSync?.onModalClosed();
 if(!$('.modal'))modalFocus=document.activeElement;
 $('#modal-root').innerHTML=`<div class="modal-overlay">
   <section class="modal ${wide?'wide':''}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
     <header class="modal-head"><div><h2 id="modal-title">${title}</h2><p>${subtitle}</p></div>
       <button class="icon-btn" data-action="close-modal" aria-label="关闭">${icon('close',16)}</button>
     </header><div class="modal-body">${body}</div>
   </section>
 </div>`;
 document.body.style.overflow='hidden';
 refreshFormVisuals();
 const dialog=$('.modal');
 requestAnimationFrame(()=>{
  if(!dialog.isConnected || dialog.contains(document.activeElement))return;
  const focus = $('[autofocus]',dialog) || $('input:not([type="hidden"]):enabled',dialog) || $('button:enabled',dialog);
  focus?.focus({preventScroll:true});
 });
}
function closeModal(){
 iconSelects?.close();
 if(busy)return;
 const opener=modalFocus,hadModal=Boolean($('.modal'));
 // Run after a successful save's render, before the modal observer offers an update.
 queueMicrotask(()=>{
  if($('.modal')||$('.update-dialog'))return;
  if(hadModal){
   let target=opener?.isConnected?opener:opener?.id?document.getElementById(opener.id):null;
   if(!target&&opener?.dataset){const {action,page:openerPage,id}=opener.dataset;target=[...document.querySelectorAll('[data-action],[data-page]')].find(el=>action?el.dataset.action===action&&el.dataset.id===id:openerPage&&el.dataset.page===openerPage)}
   target?.focus?.({preventScroll:true});
  }
  updateUI?.flushPrompt();
 });
 mobileSync?.onModalClosed();
 $('#modal-root').innerHTML='';
 document.body.style.overflow='';
 if (deferredLedger && deferredLedger.revision >= state.revision) {
  state = deferredLedger;
  ratesDeferredRender = true;
 }
 deferredLedger = null;
 if(ratesDeferredRender){ratesDeferredRender=false;render({keepBillPage:true})}
}
function footer(save='保存',remove){return `<div class="form-error" role="alert"></div><div class="modal-footer">${remove?`<button type="button" class="btn btn-danger btn-sm delete-btn" data-action="${remove.action}" data-id="${remove.id}">${icon('trash',14)} 删除</button>`:''}<button type="button" class="btn btn-outline" data-action="close-modal">取消</button><button class="btn btn-primary" type="submit">${icon('check',15)} ${save}</button></div>`}
function field(label,name,value='',type='text',extra='',full=false){return `<div class="field ${full?'full':''}"><label for="field-${name}">${label}</label><input id="field-${name}" name="${name}" type="${type}" value="${esc(value)}" ${extra}></div>`}
function selectField(label,name,options,value,full=false){return `<div class="field ${full?'full':''}"><label for="field-${name}">${label}</label><select name="${name}" id="field-${name}">${options.map(o=>{const [v,l]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}" ${v===value?'selected':''}>${esc(l)}</option>`}).join('')}</select></div>`}
function accountOptions(){return state.accounts.map(a=>[a.id,accountLabel(a)])}
function ensureAccount(){if(state.accounts.length)return true;toast('先添加一个账户，就可以开始记账了');accountModal();return false}

function accountLogo(account){
 const p=bankById(account?.bankId)||accountPreset(account),color=p?.color||account?.color||'#a498cf';
 return '<span class="account-logo" style="--account-accent:'+esc(color)+'">'+(p?.logo?'<img src="'+esc(p.logo)+'" alt="'+esc(p.name)+' Logo" width="30" height="30">':icon(p?.icon||'wallet',25))+'</span>';
}
function pickerSymbol(name='wallet',tone='lilac'){
 return '<span class="picker-symbol tone-'+esc(tone)+'" aria-hidden="true">'+icon(name,19)+'</span>';
}
function linkedAccountIcon(type){
 const logo={apple:'/assets/brands/apple.svg',google:'/assets/brands/google.svg',wechat:'/assets/brands/wechat.png',qq:'/assets/brands/qq.png'}[type];
 return logo?'<span class="picker-symbol tone-neutral" aria-hidden="true"><img src="'+logo+'" alt="" width="22" height="22"></span>':pickerSymbol({email:'mail',phone:'phone',qq:'user',other:'user'}[type]||'user','mint');
}
function describePickerOption(select,option){
 const value=option.value,name=select.name,title=option.textContent;
 if(['accountId','toAccountId'].includes(name)||select.id==='account-filter'){
  const account=accountById(value);
  if(!account)return {iconHtml:pickerSymbol('wallet'),title};
  const bank=bankById(account.bankId),preset=accountPreset(account),region=isAppleBalance(account)?appleBalanceRegion(account.appleRegion):null;
  const details=[bank?.name||preset?.name||account.type,region?.name,account.lastFour?'尾号 '+account.lastFour:'',account.appleAccount];
  if(select.form?.dataset.type==='transfer')details.push('余额 '+formatMoney(balances()[account.id],accountCurrency(account)));
  return {iconHtml:accountLogo(account),title:account.name,subtitle:[...new Set(details.filter(Boolean))].join(' · '),badge:accountCurrency(account),searchText:accountLabel(account)};
 }
 if(name==='providerId'||name==='bankId'){
  const entity=name==='bankId'?bankById(value):accountPresets.find(p=>p.id===value);
  return {iconHtml:entity?accountLogo(name==='bankId'?{bankId:value}:{providerId:value}):pickerSymbol(name==='bankId'?'bankCard':'wallet'),title,subtitle:entity?.type||'',searchText:entity?.shortName||''};
 }
 if(name==='serviceId'){
  const provider=subscriptionCatalog.find(p=>p.id===value);
  return {iconHtml:provider?subIcon({serviceId:value}):pickerSymbol('spark'),title,subtitle:provider?.subtitle||'',searchText:provider?.aliases?.join(' ')||''};
 }
 if(name==='tierPreset'){
  const serviceId=select.form?.elements.serviceId?.value,provider=subscriptionCatalog.find(p=>p.id===serviceId);
  return {iconHtml:provider?subIcon({serviceId}):pickerSymbol('spark'),title};
 }
 if(name==='currency'){
  const currency=currencyInfo(value);
  return {iconHtml:'<span class="picker-symbol tone-mint currency-symbol" aria-hidden="true">'+esc(currency.symbol)+'</span>',title:currency.name,badge:value};
 }
 if(name==='appleRegion'){
  const region=appleBalanceRegion(value);
  return {iconHtml:pickerSymbol('globe','mint'),title:region?.name||title,badge:region?.currency||''};
 }
 if(name==='category')return {iconHtml:pickerSymbol(categoryIcons[value]||'wallet',incomeCategories.includes(value)?'mint':'peach'),title};
 if(name==='icon')return {iconHtml:pickerSymbol(value),title};
 if(['startHour','billingHour'].includes(name))return {iconHtml:pickerSymbol('calendar','peach'),title};
 if(name==='billingDay')return {iconHtml:pickerSymbol('calendar','peach'),title};
 if(name==='rateMode')return {iconHtml:pickerSymbol(value==='auto'?'repeat':'edit','mint'),title};
 if(name==='type')return {iconHtml:pickerSymbol(({'银行卡':'bankCard','数字钱包':'wallet','现金':'cash','虚拟卡':'virtualCard','Apple 账户余额':'gift','储蓄投资':'chart','信用卡 / 负债':'bankCard'})[value]||'wallet'),title};
 if(select.dataset.linkedField==='type')return {iconHtml:linkedAccountIcon(value),title};
 if(select.id==='saved-linked-account'){
  const account=value===''?null:savedSubscriptionAccounts()[Number(value)];
  return account?{iconHtml:linkedAccountIcon(account.type),title:account.value,subtitle:[subscriptionAccountLabel(account),account.label].filter(Boolean).join(' · ')}:{iconHtml:pickerSymbol('user','mint'),title};
 }
 return {iconHtml:pickerSymbol('grid'),title};
}
const formFieldIcons={name:'edit',amount:'cash',accountId:'wallet',toAccountId:'wallet',providerId:'wallet',bankId:'bankCard',lastFour:'bankCard',currency:'globe',rateMode:'repeat',cnyRate:'chart',openingBalance:'cash',type:'grid',color:'palette',appleRegion:'globe',appleAccount:'user',category:'grid',title:'edit',date:'calendar',note:'book',toAmount:'cash',serviceId:'spark',tier:'spark',expiresOn:'bell',startDate:'calendar',startHour:'calendar',billingDay:'repeat',billingHour:'calendar',icon:'palette',target:'goal',saved:'cash',budget:'chart',backup:'upload'};
function refreshFormVisuals(){
 iconSelects?.refresh();
 const dialog=$('.modal');if(!dialog)return;
 for(const label of dialog.querySelectorAll('label[for]')){
  if(label.querySelector('.form-field-icon'))continue;
  const control=document.getElementById(label.htmlFor);if(!control)continue;
  const name=control.dataset.linkedField?({type:'user',value:'user',label:'edit'})[control.dataset.linkedField]:formFieldIcons[control.name];
  if(name)label.insertAdjacentHTML('afterbegin','<span class="form-field-icon" aria-hidden="true">'+icon(name,14)+'</span>');
 }
 for(const title of dialog.querySelectorAll('.subscription-section-title h3')){
  if(!title.querySelector('.form-section-icon'))title.insertAdjacentHTML('afterbegin','<span class="form-section-icon" aria-hidden="true">'+icon(title.textContent.includes('到期')?'bell':'user',18)+'</span>');
 }
 const heading=$('.modal-head > div',dialog);
 if(heading&&!heading.querySelector('.form-heading-icon')){
  const form=$('form',dialog),name=({'subscription-form':'spark','account-form':'wallet','transaction-form':'ledger','goal-form':'goal','budget-form':'chart','import-form':'upload'})[form?.id];
  if(name){heading.classList.add('illustrated-form-heading');heading.insertAdjacentHTML('afterbegin','<span class="form-heading-icon" aria-hidden="true">'+icon(name,25)+'</span>');}
 }
}
function updateAccountCurrency({request=false}={}){
 const form=$('#account-form');if(!form)return;
 const code=form.elements.currency.value,info=currencyInfo(code),foreign=code!=='CNY',rate=form.elements.cnyRate,mode=form.elements.rateMode.value,previousCode=form.dataset.currency,previousMode=form.dataset.rateMode;
 let drafts=manualRateDrafts.get(form);if(!drafts){drafts={};manualRateDrafts.set(form,drafts)}
 if(previousMode==='manual')drafts[previousCode]=rate.value;
 if(previousCode!==code){rate.value='';form.dataset.rateChecked='';}
 if(mode==='manual'&&(previousMode!=='manual'||previousCode!==code)&&Object.hasOwn(drafts,code))rate.value=drafts[code];
 form.dataset.currency=code;form.dataset.rateMode=mode;
 const existing=accountById(form.dataset.id),saved=existing&&accountCurrency(existing)===code?existing:null,quote=cachedRate(code),useQuote=quote&&(!saved?.rateAsOf||!quote.asOf||quote.asOf>=saved.rateAsOf);
 if(foreign&&mode==='auto')rate.value=useQuote?quote.cnyRate:saved?.cnyRate||'';
 $('#account-rate-mode-field').hidden=!foreign;form.elements.rateMode.disabled=!foreign;
 $('#account-rate-field').hidden=!foreign;rate.disabled=!foreign;rate.required=foreign;rate.readOnly=foreign&&mode==='auto';
 $('.currency-fields',form).classList.toggle('is-cny',!foreign);
 $('#account-rate-field label').textContent=`${mode==='auto'?'自动参考汇率':'手动汇率'} · 1 ${code} = 多少 CNY`;
 rate.placeholder=mode==='auto'?'等待获取可用汇率':'填写折合人民币的金额';
 const status=$('#account-rate-status');status.hidden=!foreign;
 const updating=rateIsRefreshing()||Boolean(ratesStatusPromise);
 const source=useQuote?quote:saved;
 let message='';
 if(mode==='manual')message='自动更新不会覆盖此账户；按你的实际兑换或估值汇率填写。';
 else if(rate.value)message=`${source?.source||source?.rateSource||'已保存的参考汇率'}${source?.asOf||source?.rateAsOf?' · '+(source.asOf||source.rateAsOf):''}${updating?' · 正在检查更新':useQuote?' · 每日自动更新':' · 暂沿用已保存汇率'}`;
 else message=updating?'正在获取公开汇率，稍等一下…':'尚无可用汇率。可以重新更新，或切换「手动填写」后继续。';
 const relevantError=rateStatus?.errors?.[code==='USDT'?'usdt':'fiat']||ratesError;
 if(mode==='auto'&&relevantError&&!updating)message+=' 本次更新未完成，已保存的汇率继续可用。';
 $('.fx-account-status-text',status).textContent=message;
 const refreshButton=$('[data-action="refresh-rates"]',status);refreshButton.hidden=mode==='manual';refreshButton.disabled=updating||busy;refreshButton.innerHTML=icon('repeat',13)+(updating?' 更新中…':' 更新汇率');
 status.classList.toggle('has-error',mode==='auto'&&!updating&&(!rate.value||Boolean(relevantError)));
 const blocked=foreign&&mode==='auto'&&!rate.value;form.dataset.rateBlocked=String(blocked);
 const submit=$('button[type="submit"]',form);if(submit)submit.disabled=busy||blocked||rateIsRefreshing();
 $('#account-currency-hint').textContent=(foreign?'汇率只影响人民币估值，不会改写历史收支。':'默认人民币，汇率为 1。')+(info.decimals===0?'此币种按整数记录。':`最多支持 ${info.decimals} 位小数。`)+(rateIsRefreshing()?'正在更新汇率，完成后即可保存。':'');
 $('#account-form label[for="field-openingBalance"]').textContent=`${form.dataset.id?'期初余额':'当前余额'}（${code} · ${info.name}）`;
 if(request&&foreign&&mode==='auto')void ensureAccountRate(form);
}
function updateTransactionCurrency(){
 const form=$('#transaction-form');if(!form)return;
 const account=accountById(form.elements.accountId.value),code=accountCurrency(account),changed=form.dataset.currency!==code;
 if(changed){form.elements.amount.value='';if(form.elements.toAmount)form.elements.toAmount.value='';form.dataset.transferAmount='';}
 if(form.dataset.accountId!==account?.id)form.elements.cnyRate.value=code==='CNY'?'1':currencyRate(account);
 form.dataset.accountId=account?.id||'';
 form.dataset.currency=code;
 const foreign=code!=='CNY';$('#transaction-rate-field').hidden=!foreign;form.elements.cnyRate.disabled=!foreign;form.elements.cnyRate.required=foreign;
 $('#transaction-rate-field label').textContent=`本笔折算汇率 · 1 ${code} = 多少 CNY`;
 $('#transaction-form label[for="field-amount"]').textContent=`${form.dataset.type==='transfer'?'转出':'本次'}金额（${code}）`;
 const decimals=currencyInfo(code).decimals;form.elements.amount.placeholder=decimals===0?'填写整数金额':`最多 ${decimals} 位小数`;
}
function updateSubscriptionCurrency(){
 const form=$('#subscription-form');if(!form)return;
 const code=accountCurrency(accountById(form.elements.accountId.value));
 if(form.dataset.currency&&form.dataset.currency!==code)form.elements.amount.value='';
 form.dataset.currency=code;
 $('#subscription-form label[for="field-amount"]').textContent=`每次费用（${code} · ${currencyInfo(code).name}）`;
 form.elements.amount.placeholder=currencyInfo(code).decimals===0?'填写实际扣款整数金额':'填写实际扣款金额';
 updateSubscriptionPayment();
}
function accountModal(id,preferredBankId){
 const a=state.accounts.find(x=>x.id===id),p=accountPreset(a),providerId=a?.providerId||p?.id||'',code=accountCurrency(a);
 const bank=bankById(a?.bankId),bankOptions=[['','其他银行 / 暂不选择'],...bankCatalog.map(b=>[b.id,b.name])];
 const locked=Boolean(a&&(state.transactions.some(t=>t.accountId===id||t.toAccountId===id)||state.subscriptions.some(s=>s.accountId===id)));
 if(a?.bankId&&!bank)bankOptions.push([a.bankId,'已保存的自定义银行']);
 const types=[...new Set(['数字钱包','银行卡','现金','虚拟卡','Apple 账户余额','储蓄投资','信用卡 / 负债','其他账户',a?.type].filter(Boolean))];
 const options=[['','其他 / 自定义账户'],...accountPresets.map(p=>[p.id,p.name])];
 if(providerId&&!accountPresets.some(p=>p.id===providerId))options.push([providerId,a.name+'（自定义）']);
 modal(a?'管理这个账户':bankById(preferredBankId)?'添加'+bankById(preferredBankId).name+'银行卡':'添加一个账户','选好账户和币种，填入自己的实际余额。',
 `<form id="account-form" data-id="${id||''}" data-preset="${esc(providerId)}" data-currency="${code}" data-currency-locked="${locked}" data-suggested-name="${esc(bank?.name||p?.name||'')}">
 <div class="account-shortcuts">${accountPresets.map(p=>`<button type="button" class="account-choice ${providerId===p.id?'selected':''}" data-action="choose-account" data-id="${p.id}" aria-pressed="${providerId===p.id}">${accountLogo({providerId:p.id,color:p.color})}<span>${p.name}</span></button>`).join('')}</div>
 <div class="form-grid">${selectField('账户选项','providerId',options,providerId,true)}
 <section class="bank-fields field full" id="bank-fields" hidden><div class="bank-section-head"><b>给这张卡一个专属标记</b><span>银行 + 尾号，一眼认出</span></div><div class="bank-shortcuts">${bankCatalog.slice(0,4).map(b=>`<button type="button" class="bank-choice" data-action="choose-bank" data-id="${esc(b.id)}" aria-pressed="false">${accountLogo({bankId:b.id})}<span>${esc(b.shortName)}</span></button>`).join('')}</div><div class="bank-details-grid">${selectField('所属银行','bankId',bankOptions,a?.bankId||'')}${field('卡片尾号 · 可不填','lastFour',a?.lastFour||'','text','inputmode="numeric" pattern="[0-9]{4}" minlength="4" maxlength="4" autocomplete="off" placeholder="最后 4 位，如 0088"')}</div><p class="hint">只记录尾号，方便区分同一银行的多张卡。</p></section>
 ${appleBalanceFields(a)}
 ${field('账户名称','name',a?.name||'','text','required maxlength="60" placeholder="选择后自动填写，也可改成自己的名称"',true)}
 <section class="currency-fields field full">${selectField('账户币种','currency',currencyCatalog.map(c=>[c.code,c.code+' · '+c.name]),code)}<div class="field" id="account-rate-mode-field"><label for="field-rateMode">汇率方式</label><select id="field-rateMode" name="rateMode"><option value="auto" ${a?.rateMode!=='manual'?'selected':''}>每日自动更新</option><option value="manual" ${a?.rateMode==='manual'?'selected':''}>手动填写</option></select></div><div class="field full" id="account-rate-field"><label for="field-cnyRate">折算汇率</label><input id="field-cnyRate" name="cnyRate" value="${esc(a?.cnyRate||'')}" inputmode="decimal" maxlength="30" placeholder="填写折合人民币的金额"></div><div class="fx-account-status" id="account-rate-status" role="status"><span class="fx-account-status-text"></span><button type="button" class="btn btn-outline btn-sm fx-refresh-btn" data-action="refresh-rates">${icon('repeat',13)} 更新汇率</button></div><p class="currency-hint" id="account-currency-hint"></p>${locked?'<p class="currency-hint">此账户已有账单或订阅，币种已固定；需要其他币种可新建账户。</p>':''}</section>
 <div class="field full account-balance-field"><label for="field-openingBalance">${a?'期初余额':'当前余额'}（${code}）</label><input class="amount-input" id="field-openingBalance" name="openingBalance" value="${a?amountInput(a.openingBalance,code):''}" placeholder="填写你的实际余额" inputmode="decimal" required><p class="hint">${a?'调整期初余额会更新当前余额，已有账单保持不变。':'按所选币种填写余额，之后的收支会自动更新。'} 负债可以填写负数。</p></div>
 <div class="field" id="account-type-field" ${p?'hidden':''}><label for="field-type">账户类别</label><select name="type" id="field-type">${types.map(t=>`<option value="${esc(t)}" ${t===(a?.type||'其他账户')?'selected':''}>${esc(t)}</option>`).join('')}</select></div>
 ${field('账户标记色','color',a?.color||p?.color||'#a498cf','color','',Boolean(p))}</div>${footer(a?'保存账户':'添加账户',a?{action:'delete-account',id:a.id}:null)}</form>`);
 updateBankFields();updateAppleBalanceFields({request:true});
 if(!a&&bankById(preferredBankId)){chooseAccountPreset('bank-card');chooseBank(preferredBankId);$('#account-form').dataset.bankContext=preferredBankId;}
}

function appleBalanceFields(account){
 const code=accountCurrency(account),locked=Boolean(account&&(state.transactions.some(t=>t.accountId===account.id||t.toAccountId===account.id)||state.subscriptions.some(s=>s.accountId===account.id)));
 return '<section class="apple-balance-fields field full" id="apple-balance-fields" hidden><div class="apple-balance-heading"><span>'+icon('gift',21)+'</span><div><h3>Apple 账户 / 礼品卡余额</h3><p>按国家地区和 Apple 账号分开记录</p></div></div><div class="apple-region-shortcuts">'+['US','JP','TR','CN'].map(id=>{const r=appleBalanceRegion(id);return '<button type="button" class="apple-region-choice" data-action="choose-apple-region" data-region="'+id+'" '+(locked&&code!==r.currency?'disabled':'')+'>'+esc(r.name)+'<small>'+r.currency+'</small></button>'}).join('')+'</div><div class="apple-balance-grid"><div class="field"><label for="field-appleRegion">国家或地区</label><select id="field-appleRegion" name="appleRegion">'+appleBalanceRegions.map(r=>'<option value="'+r.id+'" '+((account?.appleRegion||'US')===r.id?'selected':'')+' '+(locked&&r.currency&&r.currency!==code?'disabled':'')+'>'+esc(r.name)+(r.currency?' · '+r.currency:'')+'</option>').join('')+'</select></div>'+field('关联 Apple 账号 · 可选','appleAccount',account?.appleAccount||'','text','maxlength="160" autocomplete="off" placeholder="Apple 账号邮箱或账号标注"')+'</div><p id="apple-region-hint" class="hint"></p><p class="hint">填写已充值到该 Apple 账号的实际余额。不同地区分别建账；充值可记录为转入，会员扣费可选择此账户。</p></section>';
}
function updateAppleBalanceFields({request=false}={}){
 const form=$('#account-form');if(!form)return;
 const enabled=form.elements.providerId.value==='apple-balance',locked=form.dataset.currencyLocked==='true',regionSelect=form.elements.appleRegion;
 $('#apple-balance-fields').hidden=!enabled;regionSelect.disabled=!enabled;regionSelect.required=enabled;form.elements.appleAccount.disabled=!enabled;
 let region=appleBalanceRegion(regionSelect.value);
 if(enabled&&locked&&region?.currency&&region.currency!==form.elements.currency.value){regionSelect.value=appleBalanceRegions.find(r=>r.currency===form.elements.currency.value)?.id||'OTHER';region=appleBalanceRegion(regionSelect.value);}
 if(enabled&&region?.currency&&form.elements.currency.value!==region.currency){
  form.elements.currency.value=region.currency;
  if(form.elements.openingBalance.value){form.elements.openingBalance.value='';toast('币种已切换为 '+region.currency+'，请重新填写余额');}
 }
 form.elements.currency.disabled=locked||Boolean(enabled&&region?.currency);
 form.querySelectorAll('.apple-region-choice').forEach(button=>{const selected=button.dataset.region===regionSelect.value;button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));});
 $('#apple-region-hint').textContent=enabled?(region?.currency?'此地区使用 '+region.currency+' · '+currencyInfo(region.currency).name+'。'+(locked?'此账户已有账单或订阅，其他币种的地区请新建账户。':'切换到不同币种的地区时，需要重新填写余额。'):'请按实际地区选择账户币种，并在账户名称中标明国家或地区。'):'';
 const hint=$('.account-balance-field .hint',form);
 hint.textContent=enabled?(form.dataset.id?'这里是期初余额，调整后会与已有收支一起计算当前余额。后续充值请使用转账或收入记录。':'按所选国家或地区的币种填写当前 Apple 账户余额，不会自动向 Apple 查询或充值。'):(form.dataset.id?'调整期初余额会更新当前余额，已有账单保持不变。负债可以填写负数。':'按所选币种填写余额，之后的收支会自动更新。负债可以填写负数。');
 updateAccountCurrency({request});
 if(enabled)$('#account-form label[for="field-openingBalance"]').textContent=(form.dataset.id?'期初 Apple 余额':'Apple 账户当前余额')+'（'+form.elements.currency.value+' · '+currencyInfo(form.elements.currency.value).name+'）';
}
function chooseAppleRegion(regionId){const form=$('#account-form');if(!form)return;const option=[...form.elements.appleRegion.options].find(o=>o.value===regionId);if(!option||option.disabled)return;form.elements.appleRegion.value=regionId;updateAppleBalanceFields({request:true});}
function isCardType(providerId,type){return ['bank-card','virtual-card'].includes(providerId)||/银行卡|储蓄卡|信用卡|虚拟卡/.test(type||'');}
function updateBankFields(){
 const form=$('#account-form');if(!form)return;
 const enabled=isCardType(form.elements.providerId.value,form.elements.type.value);
 $('#bank-fields').hidden=!enabled;form.elements.bankId.disabled=!enabled;form.elements.lastFour.disabled=!enabled;
 form.querySelectorAll('.bank-choice').forEach(b=>{const selected=b.dataset.id===form.elements.bankId.value;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));});
}
function chooseBank(bankId){
 const form=$('#account-form');if(!form)return;
 const bank=bankById(bankId),p=accountPresets.find(p=>p.id===form.elements.providerId.value),suggested=bank?.name||p?.name||'银行卡';
 if(!form.elements.name.value.trim()||form.elements.name.value===form.dataset.suggestedName)form.elements.name.value=suggested;
 form.dataset.suggestedName=suggested;form.elements.bankId.value=bankId;
 if(bank||p)form.elements.color.value=bank?.color||p.color;
 updateBankFields();
}
function chooseAccountPreset(providerId){
 const form=$('#account-form');if(!form)return;
 const p=accountPresets.find(p=>p.id===providerId),previous=accountPresets.find(p=>p.id===form.dataset.preset);
 form.elements.providerId.value=providerId;form.dataset.preset=providerId;
 const bank=isCardType(providerId,p?.type)?bankById(form.elements.bankId.value):undefined,suggested=bank?.name||p?.name||'';
 if(p){if(!form.elements.name.value.trim()||form.elements.name.value===form.dataset.suggestedName)form.elements.name.value=suggested;form.elements.type.value=p.type;form.elements.color.value=bank?.color||p.color;}
 else if(previous&&form.elements.type.value===previous.type)form.elements.type.value='其他账户';
 form.dataset.suggestedName=suggested;
 $('#account-type-field').hidden=Boolean(p);form.elements.color.closest('.field').classList.toggle('full',Boolean(p));
 form.querySelectorAll('.account-choice').forEach(b=>{const selected=b.dataset.id===providerId;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));});
 updateBankFields();updateAppleBalanceFields({request:true});
}
function updateTransferPreview(preferredTarget){
 const form=$('#transaction-form');if(!form)return;
 updateTransactionCurrency();if(form.dataset.type!=='transfer')return;
 const from=accountById(form.elements.accountId.value),previous=typeof preferredTarget==='string'?preferredTarget:form.elements.toAccountId.value;
 const targets=state.accounts.filter(a=>a.id!==from?.id),b=balances();
 form.elements.toAccountId.innerHTML=targets.map(a=>`<option value="${esc(a.id)}">${esc(accountLabel(a))} · ${esc(formatMoney(b[a.id],accountCurrency(a)))}</option>`).join('');
 if(targets.some(a=>a.id===previous))form.elements.toAccountId.value=previous;
 form.dataset.transferTarget=form.elements.toAccountId.value;
 const to=targets.find(a=>a.id===form.elements.toAccountId.value),preview=$('#transfer-preview');if(!from||!to||!preview)return;
 const toCode=accountCurrency(to),cross=accountCurrency(from)!==toCode;
 if(form.dataset.toCurrency!==toCode)form.elements.toAmount.value='';
 form.dataset.toCurrency=toCode;
 $('#transfer-receive-field').hidden=!cross;form.elements.toAmount.disabled=!cross;form.elements.toAmount.required=cross;
 $('#transfer-receive-field label').textContent=`实际到账金额（${toCode}）`;
 form.elements.toAmount.placeholder=currencyInfo(toCode).decimals===0?'填写实际到账整数金额':'填写实际收到的金额';
 const block=(a,label)=>`<div class="transfer-account">${accountLogo(a)}<div><small>${label}</small><b>${esc(accountLabel(a))}</b><span>当前余额 ${esc(formatMoney(b[a.id],accountCurrency(a)))}</span></div></div>`;
 preview.innerHTML=block(from,'转出账户')+`<span class="transfer-arrow">${icon('right',20)}</span>`+block(to,'转入账户');
}

function transactionDefaults(type) {
  if (!['income', 'expense'].includes(type)) return {};
  try {
    const value = JSON.parse(localStorage.getItem(`moneylab-transaction-defaults-${type}`) || '{}');
    if (!value || typeof value !== 'object') return {};
    if (value.custom && !state.settings.customCategories?.[type]?.includes(value.category)) value.category = '';
    return {
      accountId: typeof value.accountId === 'string' ? value.accountId : '',
      category: typeof value.category === 'string' && value.category.trim() && value.category.length <= 50 ? value.category : '',
    };
  } catch { return {}; }
}

function rememberTransactionDefaults(tx) {
  if (!['income', 'expense'].includes(tx.type)) return;
  try {
    localStorage.setItem(`moneylab-transaction-defaults-${tx.type}`, JSON.stringify({
      accountId: tx.accountId, category: tx.category, custom: Boolean(state.settings.customCategories?.[tx.type]?.includes(tx.category)),
    }));
  } catch { /* A blocked preference store must not prevent saving a bill. */ }
}

function recentTransactionTitles(type) {
  const recent = sortedRows(state.transactions.filter(tx => tx.type === type)).slice(0, 200);
  const titles = new Map();
  for (const tx of recent) {
    if (tx.title && !titles.has(tx.title)) titles.set(tx.title, tx);
    if (titles.size === 30) break;
  }
  return [...titles.values()];
}

function transactionShortcutField(label, name, options, value, type) {
  const choices = name === 'category'
    ? transactionQuickCategories(state, type).map(category => ({ value: category, label: category }))
    : transactionQuickAccounts(state).map(account => ({ value: account.id, label: accountLabel(account), logo: accountLogo(account) }));
  const shortcuts = `<div class="segmented transaction-shortcuts" role="group" aria-label="${name === 'category' ? '常用分类' : '常用账户'}">${choices.map(choice => `<button type="button" data-action="transaction-shortcut" data-shortcut-field="${name}" data-shortcut-value="${esc(choice.value)}" class="${choice.value === value ? 'selected' : ''}" aria-pressed="${choice.value === value}">${choice.logo || ''}<span>${esc(choice.label)}</span></button>`).join('')}</div>`;
  return selectField(label, name, options, value, true).replace('<select', shortcuts + '<select');
}

function syncTransactionShortcuts(form = $('#transaction-form')) {
  if (!form) return;
  for (const button of form.querySelectorAll('[data-action="transaction-shortcut"]')) {
    const selected = form.elements[button.dataset.shortcutField]?.value === button.dataset.shortcutValue;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
}

// Open an unsaved draft. Do not carry subscription or phone capture metadata
// into a new manual entry, or reuse a historical rate for a new transaction.
function repeatEntry(id) {
 const tx = state.transactions.find(item => item.id === id);
 if (!tx) return;
 transactionModal(undefined, tx.type, {
   title: tx.title, accountId: tx.accountId, toAccountId: tx.toAccountId,
   category: tx.category, amount: tx.amount, toAmount: tx.toAmount,
 });
}

function transactionModal(id, type, preset = {}) {
  if (!ensureAccount()) return;
  const tx = state.transactions.find(item => item.id === id);
  type = type || tx?.type || 'expense';
  if (type === 'transfer' && state.accounts.length < 2) {
    modal('先添加一个转入账户', '转移资产需要至少两个账户。', `<div class="transfer-empty">${icon('repeat',32)}<p>再添加一张银行卡、微信、支付宝或虚拟卡，就能在自己的账户之间转移资金。</p></div><div class="modal-footer"><button class="btn btn-outline" data-action="close-modal">稍后再说</button><button class="btn btn-primary" data-action="add-account">${icon('plus',15)} 添加另一个账户</button></div>`);
    return;
  }
  const defaults = tx ? {} : { ...transactionDefaults(type), ...preset };
  const cats = categoryOptions(state, type);
  if (defaults.category && !cats.includes(defaults.category)) cats.push(defaults.category);
  const category = tx?.type === type ? tx.category : defaults.category || cats[0];
  const from = tx?.accountId || (accountById(defaults.accountId) ? defaults.accountId : state.accounts[0].id);
  const requestedTo = tx?.toAccountId || defaults.toAccountId;
  const to = requestedTo !== from && accountById(requestedTo) ? requestedTo : state.accounts.find(account => account.id !== from)?.id;
  const b = balances(), fromAccount = accountById(from), code = accountCurrency(fromAccount), toCode = accountCurrency(accountById(to));
  const transferOptions = state.accounts.map(account => [account.id, accountLabel(account) + ' · ' + formatMoney(b[account.id], accountCurrency(account))]);
  const suggestions = recentTransactionTitles(type);
  const formFooter = tx ? footer('保存修改', { action: 'delete-transaction', id: tx.id }) : `
    <div class="form-error" role="alert"></div>
    <div class="modal-footer transaction-footer">
      <button type="button" class="btn btn-outline" data-action="close-modal">取消</button>
      <button class="btn btn-primary" type="submit">${icon('check',15)} ${type === 'transfer' ? '确认转移' : '记好了'}</button>
      <button class="btn btn-outline" type="submit" name="saveMode" value="again" title="在金额或事项框中按 Ctrl + Enter">保存并再记一笔</button>
    </div>`;
  modal(tx ? '编辑这笔记录' : defaults.amount ? '再记一笔' : type === 'transfer' ? '转移资产' : '记一笔', type === 'transfer' ? '跨币种时，分别记录转出和实际到账金额。' : '金额使用所选账户的币种。', `
    <form id="transaction-form" data-id="${esc(id || '')}" data-type="${esc(type)}" data-account-id="${esc(from)}" data-currency="${code}" data-to-currency="${toCode}" data-default-category="${esc(category)}">
      <div class="segmented">${[['expense','支出'],['income','收入'],['transfer','转移资产']].map(([value,label]) => `<button type="button" data-action="transaction-type" data-type="${value}" data-id="${esc(id || '')}" class="${type === value ? 'selected' : ''}">${label}</button>`).join('')}</div>
      <div class="form-grid">
        <div class="field entry-amount"><label for="field-amount">${type === 'transfer' ? '转出' : '本次'}金额（${code}）</label><input class="amount-input" id="field-amount" name="amount" inputmode="decimal" value="${tx ? amountInput(tx.amount,tx.currency || code) : defaults.amount ? amountInput(defaults.amount,code) : ''}" required autofocus></div>
        <div class="field entry-date">
          <label for="field-date">发生日期</label>
          <div class="transaction-date-actions"><input id="field-date" name="date" type="date" value="${esc(tx?.date || defaults.date || today())}" required max="${today()}" min="1900-01-01"><button type="button" class="text-btn" data-transaction-date="today">今天</button><button type="button" class="text-btn" data-transaction-date="yesterday">昨天</button></div>
        </div>
        ${type === 'transfer' ? selectField('转出账户','accountId',transferOptions,from) + selectField('转入账户','toAccountId',transferOptions.filter(option => option[0] !== from),to) + '<div class="transfer-route field full" id="transfer-preview"></div>' : transactionShortcutField('记账账户','accountId',accountOptions(),from,type)}
        ${type === 'transfer' ? `<div class="field full transfer-receive-field" id="transfer-receive-field"><label for="field-toAmount">实际到账金额（${toCode}）</label><input id="field-toAmount" name="toAmount" inputmode="decimal" value="${tx?.toAmount ? amountInput(tx.toAmount,tx.toCurrency || toCode) : defaults.toAmount ? amountInput(defaults.toAmount,toCode) : ''}"><p class="hint">按转入账户币种填写，包含兑换或手续费后实际到账的金额。</p></div>` : ''}
        <div class="field full" id="transaction-rate-field"><label for="field-cnyRate">本笔折算汇率</label><input id="field-cnyRate" name="cnyRate" inputmode="decimal" maxlength="30" value="${esc(tx?.cnyRate || currencyRate(fromAccount))}"><p class="hint">随这笔记录保存，今后调整账户汇率不会改写历史收支。</p></div>
        ${field(type === 'transfer' ? '转移说明 · 可不填' : '事项 · 可不填','title',tx?.title || defaults.title || '', 'text', `maxlength="120" list="transaction-titles" placeholder="${type === 'transfer' ? '不填则用账户间转移' : '不填则用分类名'}"`,true)}
        <datalist id="transaction-titles">${suggestions.map(item => `<option value="${esc(item.title)}"></option>`).join('')}</datalist>
        ${type === 'transfer' ? '' : transactionShortcutField('收支分类','category',cats,category,type)}
        <details class="transaction-note"${tx?.note?' open':''}><summary>备注</summary><textarea id="field-note" name="note" maxlength="2000" placeholder="添加备注" aria-label="备注">${esc(tx?.note || '')}</textarea></details>
      </div>
      ${type==='transfer'?'<p class="kbd-note">转账仅调整账本余额，不发起真实转账。</p>':''}
      <div class="entry-save">${formFooter}</div>
    </form>`);
  updateTransferPreview();
  refreshFormVisuals();
  if (!tx && preset.focusAmount) $('#transaction-form')?.elements.amount.focus();
}

for (const event of ['input', 'change']) document.addEventListener(event, eventObject => {
  const input = eventObject.target, form = input.closest('#transaction-form');
  if (!form || form.dataset.id || input.name !== 'title' || !form.elements.category || eventObject.isComposing) return;
  if (form.elements.category.value !== form.dataset.defaultCategory) return;
  const match = sortedRows(state.transactions.filter(tx => tx.type === form.dataset.type && tx.title === input.value))[0];
  if (match) {
    form.elements.category.value = match.category;
    form.elements.category.dispatchEvent(new Event('change', { bubbles: true }));
  }
});

document.addEventListener('change', event => {
  const form = event.target.closest('#transaction-form');
  if (form && ['category', 'accountId'].includes(event.target.name)) syncTransactionShortcuts(form);
});

document.addEventListener('click', event => {
  const button = event.target.closest('[data-transaction-date],[data-action="transaction-shortcut"]');
  const form = button?.closest('#transaction-form');
  if (!form) return;
  if (button.dataset.action === 'transaction-shortcut') {
    const field = form.elements[button.dataset.shortcutField];
    if (!field || !['category', 'accountId'].includes(button.dataset.shortcutField)) return;
    field.value = button.dataset.shortcutValue;
    field.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  const date = new Date(`${today()}T12:00:00Z`);
  if (button.dataset.transactionDate === 'yesterday') date.setUTCDate(date.getUTCDate() - 1);
  form.elements.date.value = date.toISOString().slice(0,10);
  form.elements.date.dispatchEvent(new Event('change', { bubbles: true }));
});

document.addEventListener('keydown', event => {
  const form = event.target.closest('#transaction-form');
  if (!form || form.dataset.id || !event.ctrlKey || event.key !== 'Enter' || !['amount', 'title'].includes(event.target.name)) return;
  event.preventDefault();
  if (!busy && !event.isComposing) form.requestSubmit(form.querySelector('[name="saveMode"][value="again"]'));
});

function providerFor(sub){return subscriptionCatalog.find(p=>p.id===sub?.serviceId)||subscriptionCatalog.find(p=>[p.name,...(p.aliases||[])].some(n=>n.toLowerCase()===(sub?.name||'').toLowerCase()));}
function subIcon(s){const p=providerFor(s);return p?`<span class="service-logo" data-service="${esc(p.id)}"><img src="${esc(p.logo)}" alt="${esc(p.name)} Logo" width="28" height="28"></span>`:`<span class="service-icon" style="background:${esc(s.color)}">${icons[s.icon]?icon(s.icon,19):esc(s.icon.slice(0,2))}</span>`;}
function savedSubscriptionAccounts(){
 const saved=new Map();for(const sub of state.subscriptions)for(const account of sub.linkedAccounts||[])saved.set(JSON.stringify([account.type,account.value,account.label||'']),account);return [...saved.values()];
}
function linkedAccountRow(account={type:'email',value:'',label:''}){
 const key=uid('link');
 return '<div class="linked-account-row" data-key="'+key+'"><div class="linked-account-fields"><div class="field"><label for="'+key+'-type">账号类型</label><select data-linked-field="type" id="'+key+'-type">'+subscriptionAccountTypes.map(type=>'<option value="'+type.id+'" '+(type.id===account.type?'selected':'')+'>'+type.label+'</option>').join('')+'</select></div><div class="field"><label for="'+key+'-value">关联账号</label><input data-linked-field="value" id="'+key+'-value" type="'+(account.type==='email'?'email':'text')+'" required maxlength="160" value="'+esc(account.value)+'" placeholder="邮箱地址 / 账号 / 手机号" autocomplete="off"></div><div class="field"><label for="'+key+'-label">标注 · 可选</label><input data-linked-field="label" id="'+key+'-label" maxlength="40" value="'+esc(account.label||'')+'" placeholder="如主账号、美区"></div></div><button type="button" class="icon-btn" data-action="remove-linked-account" aria-label="移除这个关联账号">'+icon('trash',15)+'</button></div>';
}
function updateLinkedAccountEditor(){
 const editor=$('#linked-accounts-editor');if(!editor)return;const count=editor.querySelectorAll('.linked-account-row').length;
 $('#linked-account-empty').hidden=count>0;$('#add-linked-account').disabled=count>=10;$('#saved-linked-account').disabled=count>=10;
}
function addLinkedAccount(account){
 const editor=$('#linked-accounts-editor');if(!editor||editor.querySelectorAll('.linked-account-row').length>=10)return;
 editor.insertAdjacentHTML('beforeend',linkedAccountRow(account));updateLinkedAccountEditor();editor.lastElementChild.querySelector('[data-linked-field="value"]').focus();
}
function readLinkedAccounts(){
 const seen=new Set();return [...document.querySelectorAll('#linked-accounts-editor .linked-account-row')].map(row=>{
  const read=field=>row.querySelector('[data-linked-field="'+field+'"]').value.trim(),account={type:read('type'),value:read('value')};if(read('label'))account.label=read('label');
  if(!account.value)throw new Error('请填写关联账号，或移除不需要的空白行');
  const key=JSON.stringify([account.type,account.value]);if(seen.has(key))throw new Error('同一种类型的关联账号重复了，请保留一项');seen.add(key);return account;
 });
}
function syncSubscriptionSchedule(target){
 const form=target.closest('#subscription-form');if(!form)return;
 const recurring=form.elements.recurring.checked,custom=form.elements.customBilling;
 const interval=form.elements.intervalMonths;
 interval.disabled=!recurring;
 form.querySelector('#subscription-interval-field').hidden=!recurring;
 const prefix=Number(interval.value)===1?'每月':'';
 form.querySelector('label[for="field-billingDay"]').textContent=prefix+'扣账日';
 form.querySelector('label[for="field-billingHour"]').textContent=prefix+'扣账时间';
 form.querySelector('#subscription-schedule-label').textContent='单独设置'+prefix+'扣账日和时间';
 custom.disabled=!recurring;
 form.querySelector('#subscription-monthly-toggle').hidden=!recurring;
 form.querySelector('#subscription-monthly-fields').hidden=!recurring||!custom.checked;
 custom.setAttribute('aria-expanded',String(recurring&&custom.checked));
 form.elements.billingDay.disabled=!recurring||!custom.checked;
 form.elements.billingHour.disabled=!recurring||!custom.checked;
 if(custom.checked)return;
 const day=Number(form.elements.startDate.value.slice(8));
 if(day>=1&&day<=31)form.elements.billingDay.value=String(day);
 if(form.elements.startHour.value!=='')form.elements.billingHour.value=form.elements.startHour.value;
}
function updateSubscriptionExpiryPreview(){
 const form=$('#subscription-form');if(!form)return;syncSubscriptionSchedule(form.elements.startDate);const old=state.subscriptions.find(s=>s.id===form.dataset.id);
 const sub={...old,id:old?.id||'preview',expiresOn:form.elements.expiresOn.value,startDate:form.elements.startDate.value,startHour:Number(form.elements.startHour.value),billingDay:Number(form.elements.billingDay.value),billingHour:Number(form.elements.billingHour.value),recurring:form.elements.recurring.checked,active:old?.active??true,processedOccurrences:old?.processedOccurrences||[]};
 if(sub.recurring&&Number(form.elements.intervalMonths.value)>1)sub.intervalMonths=Number(form.elements.intervalMonths.value);else delete sub.intervalMonths;
 form.elements.expiresOn.min=sub.startDate||'1900-01-01';
 const preview=$('#subscription-expiry-preview');
 if(sub.expiresOn&&sub.startDate&&sub.expiresOn<sub.startDate){preview.textContent='会员到期日不能早于首次扣账日期';return;}
 try{if(old)prepareSubscriptionEdit(old,sub,state.transactions,new Date());preview.innerHTML=expiryBanner(subscriptionStatus(sub))}catch{preview.textContent='选择日期后显示到期提醒';}
}
function subscriptionModal(id){
 if(!ensureAccount())return;
 const s=state.subscriptions.find(x=>x.id===id),provider=providerFor(s),serviceId=s?.serviceId||provider?.id||'',saved=savedSubscriptionAccounts(),now=beijingDateTime();
 const hours=Array.from({length:24},(_,hour)=>[String(hour),String(hour).padStart(2,'0')+':00']);
 const customBilling=Boolean(s&&(s.billingDay!==Number(s.startDate.slice(8))||(s.billingHour??0)!==(s.startHour??0)));
 modal(s?'管理这份会员':'添加你的会员订阅','把服务、关联账号和到期时间一起记好。',
 '<form id="subscription-form" data-id="'+(id||'')+'"><div class="membership-shortcuts">'+subscriptionCatalog.map(p=>'<button type="button" class="membership-choice '+(serviceId===p.id?'selected':'')+'" data-action="choose-service" data-id="'+esc(p.id)+'"><img src="'+esc(p.logo)+'" alt="" width="25" height="25"><span>'+esc(p.name)+(p.subtitle?'<small class="membership-choice-subtitle">'+esc(p.subtitle)+'</small>':'')+'</span></button>').join('')+'</div><div class="form-grid">'+
 selectField('选择会员服务','serviceId',[['','其他服务 / 自定义'],...subscriptionCatalog.map(p=>[p.id,p.name])],serviceId,true)+field('订阅名称','name',s?.name||'','text','required maxlength="80" placeholder="选择服务后自动填写，也可以自定义"',true)+
 '<div class="field full"><label for="field-tier">会员档位 · 可选择，也可自行填写</label><div class="tier-picker-row"><select id="membership-tier-select" name="tierPreset" aria-label="已有会员档位"><option value="">自定义档位 / 选择已有档位</option>'+(provider?.tiers||[]).map(t=>'<option value="'+esc(t)+'" '+(s?.tier===t?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select><input id="field-tier" name="tier" list="membership-tiers" value="'+esc(s?.tier||'')+'" maxlength="80" placeholder="也可以直接填写档位" autocomplete="off"></div><datalist id="membership-tiers">'+(provider?.tiers||[]).map(t=>'<option value="'+esc(t)+'"></option>').join('')+'</datalist><p class="hint" id="membership-tier-hint">先选一个服务查看档位，或直接输入你的会员档位。</p></div>'+
 '<section class="subscription-section field full"><div class="subscription-section-title"><h3>关联登录账号</h3><p>填写使用会员的邮箱、Apple 账号等；费用从下方所选的扣款账户记账。</p></div><div id="linked-accounts-editor">'+(s?.linkedAccounts||[]).map(linkedAccountRow).join('')+'</div><p class="linked-account-empty" id="linked-account-empty">可选填写，最多关联 10 个账号。</p><div class="linked-account-actions"><select id="saved-linked-account" aria-label="选择已保存的关联账号"><option value="">'+(saved.length?'选择已保存的账号…':'暂无已保存账号')+'</option>'+saved.map((a,i)=>'<option value="'+i+'">'+esc(subscriptionAccountLabel(a)+' · '+a.value+(a.label?' · '+a.label:''))+'</option>').join('')+'</select><button type="button" id="add-linked-account" class="btn btn-outline btn-sm" data-action="add-linked-account">'+icon('plus',14)+' 添加关联账号</button></div></section>'+
 '<section class="subscription-section field full"><div class="subscription-section-title"><h3>会员到期提醒</h3><p>填写平台显示的会员到期日，自动标注剩余天数和颜色。</p></div>'+field('会员到期日 · 可不填','expiresOn',s?.expiresOn||'','date','min="1900-01-01" max="2199-12-31"')+'<div class="subscription-expiry-preview" id="subscription-expiry-preview" aria-live="polite"></div><p class="hint">余额充足并成功记账后，此日期按所选扣账周期自动顺延，月底会适配短月份。余额不足时保留待扣账期，补足后自动重试。未填写时按下次扣账时间提示续费。可手动校正日期，停止记账请关闭订阅开关。</p></section>'+
 field('每次费用','amount',s?amountInput(s.amount,s.currency||accountCurrency(accountById(s.accountId))):'','text','required inputmode="decimal" placeholder="填写实际扣款金额"')+selectField('扣款账户','accountId',accountOptions(),s?.accountId||state.accounts[0].id)+
 '<div class="field full" id="subscription-payment-preview" aria-live="polite"></div><p class="field full currency-hint">费用按扣款账户币种填写；更换不同币种账户后请重填金额。自动记账保留每笔汇率。</p><p class="field full currency-hint">以下扣账时间均为北京时间（UTC+8），按整点自动记账。后续周期默认沿用首次扣账的日期和小时。</p>'+field('首次扣账日期','startDate',s?.startDate||now.date,'date','required min="1900-01-01" max="2198-12-31"')+selectField('首次扣账时间','startHour',hours,String(s?s.startHour??0:now.hour))+
 '<label class="checkbox-field field full"><input type="checkbox" name="recurring" '+(!s||s.recurring?'checked':'')+'><span>连续订阅，按周期自动记账<small>取消勾选则只在首次日期和时间记录一次</small></span></label>'+
 '<div id="subscription-interval-field" class="field full" '+(s&&!s.recurring?'hidden':'')+'>'+selectField('扣账周期','intervalMonths',[['1','每月'],['3','每季度'],['6','每半年'],['12','每年']],String(s?.intervalMonths||1))+'</div>'+
 '<label id="subscription-monthly-toggle" class="checkbox-field field full" '+(s&&!s.recurring?'hidden':'')+'><input type="checkbox" name="customBilling" aria-controls="subscription-monthly-fields" aria-expanded="'+Boolean(customBilling&&(!s||s.recurring))+'" '+(customBilling?'checked':'')+'><span><span id="subscription-schedule-label">单独设置每月扣账日和时间</span><small>展开后可单独调整，关闭后恢复跟随首次设置。</small></span></label>'+
 '<div id="subscription-monthly-fields" class="form-grid field full subscription-monthly-fields" '+(customBilling&&(!s||s.recurring)?'':'hidden')+'>'+selectField('每月扣账日','billingDay',Array.from({length:31},(_,i)=>[String(i+1),(i+1)+' 日']),String(s?.billingDay||Number(now.date.slice(8))))+selectField('每月扣账时间','billingHour',hours,String(s?s.billingHour??0:now.hour))+'</div>'+
 selectField('自定义服务图标','icon',[['music','音乐'],['play','视频'],['cloud','云存储'],['spark','AI / 创作'],['book','学习'],['repeat','其他']],s?.icon||'spark')+field('自定义标记色','color',s?.color||'#a498cf','color')+
 '<div class="field full subscription-note-field"><label for="field-note">订阅备注 · 可不填</label><textarea id="field-note" name="note" maxlength="500" placeholder="如购买渠道、共享成员、续费注意事项">'+esc(s?.note||'')+'</textarea></div><div class="field full"><p class="hint">选择过去的日期和时间会补记未处理账期；29–31 日在短月按月末记账。旧订阅默认北京时间 00:00，可在此调整。实际付款和续费由订阅平台处理。</p></div></div>'+footer(s?'保存订阅':'添加订阅',s?{action:'delete-subscription',id:s.id}:null)+'</form>',true);
 updateSubscriptionCurrency();updateLinkedAccountEditor();updateSubscriptionExpiryPreview();
}

function chooseSubscriptionService(id){
 const p=subscriptionCatalog.find(x=>x.id===id), form=$('#subscription-form');if(!form)return;
 form.elements.serviceId.value=p?.id||'';
 if(p){form.elements.name.value=p.name;form.elements.color.value=p.color||'#a498cf';form.elements.icon.value=['chatgpt','claude','gemini','grok'].includes(p.id)?'spark':['baidu','icloud'].includes(p.id)?'cloud':['kugou','netease','suno'].includes(p.id)?'music':'play';}
 form.elements.tier.value='';
 form.elements.tierPreset.innerHTML='<option value="">自定义档位 / 选择已有档位</option>'+(p?.tiers||[]).map(t=>`<option value="${esc(t)}">${esc(t)}</option>`).join('');
 $('#membership-tiers').innerHTML=(p?.tiers||[]).map(t=>`<option value="${esc(t)}"></option>`).join('');
 $('#membership-tier-hint').textContent=p?'已有档位可直接下拉选取；也可以填写地区专属或自定义套餐名称。':'可以输入任意会员档位。';
 form.querySelectorAll('.membership-choice').forEach(b=>b.classList.toggle('selected',b.dataset.id===p?.id));
}

function goalDepositModal(id, mode = 'deposit', value = '') {
  const goal = state.goals.find(g=>g.id===id);
  if (!goal) { toast('这个心愿已不存在'); return; }
  const withdrawing = mode === 'withdraw';
  modal(withdrawing?'从心愿中取出':'向心愿存入一笔',esc(goal.name),`
    <div class="goal-deposit-summary"><span>当前已存 <b class="money">${insightMoney(goal.saved)}</b></span><span>目标 <b class="money">${insightMoney(goal.target)}</b></span><span>还差 <b class="money">${insightMoney(Math.max(0,goal.target-goal.saved))}</b></span></div>
    <form id="goal-deposit-form" data-id="${esc(id)}" data-mode="${mode}">
      <div class="segmented" aria-label="心愿资金调整">${[['deposit','存入'],['withdraw','取出']].map(([v,label])=>`<button type="button" data-action="goal-deposit-mode" data-mode="${v}" data-id="${esc(id)}" class="${mode===v?'selected':''}" aria-pressed="${mode===v}">${label}</button>`).join('')}</div>
      ${field(withdrawing?'取出金额（元）':'存入金额（元）','amount',value,'text','required inputmode="decimal" autofocus placeholder="0.00"')}
      <p class="hint">心愿金额仅记录储蓄进度，不影响总资产，也不会生成收支。</p>${footer(withdrawing?'确认取出':'确认存入')}
    </form>`);
}
function goalModal(id){const g=state.goals.find(x=>x.id===id);modal(g?'离心愿，又近了一点':'给未来一个小期待','把想做的事，变成看得见的进度。',`<form id="goal-form" data-id="${id||''}"><div class="form-grid">${field('心愿名称','name',g?.name||'','text','required maxlength="80" placeholder="例如：下一站，去看世界"',true)}${field('目标金额（元）','target',g?String(g.target/100):'','text','required inputmode="decimal" placeholder="15000"')}${field('已经存下（元）','saved',g?String(g.saved/100):'0','text','required inputmode="decimal"')}${field('目标日期 · 可不填','deadline',g?.deadline||'','date','min="1900-01-01" max="2198-12-31"')}<div class="field full"><p class="hint">这是储蓄进度的记录，不会重复增加总资产。新增资金的实际流动请另行记账。</p></div></div>${footer(g?'更新心愿':'创建心愿',g?{action:'delete-goal',id:g.id}:null)}</form>`)}
function budgetModal(){
 const categories=budgetCategories(state);
 modal('给这个月，一点规划','总预算与分类预算独立设置，金额均为人民币。',`<form id="budget-form"><div class="form-grid">${field('月度预算（元）','budget',amountInput(state.settings.monthlyBudget,'CNY'),'text','required inputmode="decimal"',true)}</div><h3>分类预算</h3><p class="hint">留空或填 0 表示不设预算，最多设置 50 项。</p><div class="form-grid">${categories.map((name,index)=>field(esc(name)+'（元）','categoryBudget'+index,Object.hasOwn(state.settings.categoryBudgets||{},name)?amountInput(state.settings.categoryBudgets[name],'CNY'):'','text',`inputmode="decimal" data-budget-category="${esc(name)}"`)).join('')}</div>${footer('保存预算')}</form>`);
}
function customCategoriesModal(){
 const custom=state.settings.customCategories||{expense:[],income:[]};
 modal('自定义分类','删除分类保留历史账单，并移除该分类预算。',`<div class="form-error" role="alert"></div>${[['expense','支出'],['income','收入']].map(([type,label])=>`<section><h3>${label}分类 <small>${custom[type].length} / 30</small></h3>${custom[type].map(name=>`<div class="setting-row"><span>${esc(name)}</span><button type="button" class="btn btn-soft btn-sm" data-action="delete-custom-category" data-type="${type}" data-category="${esc(name)}" aria-label="删除${esc(name)}分类">删除</button></div>`).join('')}<form id="custom-category-${type}" data-type="${type}"><div class="form-grid">${field('新增'+label+'分类','category-'+type,'','text','required maxlength="50"',true)}</div><div class="modal-footer"><button type="submit" class="btn btn-primary" ${custom[type].length>=30?'disabled':''}>新增${label}分类</button></div></form></section>`).join('')}<div class="modal-footer"><button type="button" class="btn btn-outline" data-action="close-modal">完成</button></div>`);
}
function confirmModal(title,copy,action){modal(title,'每一步，都由你决定。',`<p class="confirm-copy">${copy}</p><div class="form-error" role="alert"></div><div class="modal-footer"><button class="btn btn-outline" data-action="close-modal">再想想</button><button class="btn btn-dark" id="confirm-action">确认继续 ${icon('right',14)}</button></div>`);$('#confirm-action').onclick=async()=>{const b=$('#confirm-action');b.disabled=true;try{await action();if(b.isConnected)b.disabled=false}catch(e){formError(e.message);b.disabled=false}}}
function calendarModal(calendarMonth = month){
 const [y,m]=calendarMonth.split('-').map(Number);
 const days=new Date(y,m,0).getDate(), offset=(new Date(y,m-1,1).getDay()+6)%7;
 const bills={};
 for(const sub of state.subscriptions){
  if(!sub.active)continue;
  const [sy,sm]=sub.startDate.split('-').map(Number);
  const delta=(y-sy)*12+m-sm;
  if(delta<0||(!sub.recurring&&delta>0)||(sub.recurring&&delta%(sub.intervalMonths||1)!==0))continue;
  const due=addMonthsDue(sub.startDate,delta,sub.billingDay);
  (bills[Number(due.slice(8))]??=[]).push(sub);
 }
 const cells=Array.from({length:days},(_,i)=>{
  const date=`${calendarMonth}-${String(i+1).padStart(2,'0')}`;
  const entries=(bills[i+1]||[]).slice().sort((a,b)=>subscriptionDueHour(a,date)-subscriptionDueHour(b,date)).map(sub=>{
   const price=hidden?'':subscriptionMoney(sub);
   return `<button class="calendar-amount" data-action="edit-subscription" data-id="${esc(sub.id)}" title="${esc(sub.name+' · '+subscriptionTime(sub,date)+' 北京时间 · '+(sub.recurring?'每'+subscriptionPeriodLabel(sub):'单次')+(price?' · '+price:''))}"><span>${subscriptionTime(sub,date)} ${esc(sub.name)}</span>${price?`<small class="money">${esc(price)} / ${subscriptionPeriodLabel(sub)}</small>`:''}</button>`;
  }).join('');
  return `<div class="calendar-day ${date===beijingDateTime().date?'today':''}"><span>${i+1}</span>${entries}</div>`;
 }).join('');
 const weekdays=['一','二','三','四','五','六','日'].map(day=>`<div class="calendar-weekday">${day}</div>`).join('');
 modal('订阅日历','北京时间（UTC+8）· 已启用订阅的记账安排',`<div class="page-tools">${monthControl(calendarMonth)}<span class="small muted">${Object.values(bills).flat().length} 项扣账计划</span></div><div class="calendar">${weekdays}${'<div class="calendar-day blank"></div>'.repeat(offset)}${cells}</div>`,true);
}
async function download(name,content,type){if(desktop)return(await desktop.saveExport(name,content)).saved;const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return true;}
async function exportCsv(){
 const safe=v=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';
 const rows=[['日期','类型','事项','分类','账户','转入账户','原币种','原币金额','到账币种','到账金额','本笔人民币汇率','折合人民币（元）','备注'],...filteredTransactions().map(t=>{
 const code=t.currency||accountCurrency(accountById(t.accountId)),target=t.type==='transfer'?(t.toCurrency||accountCurrency(accountById(t.toAccountId))):'';
 return [t.date,{income:'收入',expense:'支出',transfer:'转账'}[t.type],t.title,t.category,accountName(t.accountId),t.toAccountId?accountName(t.toAccountId):'',code,amountInput(t.amount,code),target,target?amountInput(t.toAmount??t.amount,target):'',t.cnyRate||'1',amountInput(transactionCnyAmount(t,state),'CNY'),t.note];})];
 if(await download(isCrossMonthSearch()?`MoneyLab-search-${today()}.csv`:'MoneyLab-'+month+'.csv','\ufeff'+rows.map(r=>r.map(safe).join(',')).join('\r\n'),'text/csv;charset=utf-8'))toast('当前筛选账单已导出');
}
function importModal(){modal('把你的账本，带回来','导入前会自动保存一份带时间戳的本地备份。',`<form id="import-form"><div class="field"><label for="import-file">选择 Money Lab JSON 备份（最大 2 MB）</label><input type="file" id="import-file" name="backup" accept=".json,application/json" required></div><div class="callout">${icon('info',15)}<span>导入会替换当前账本的账户、收支、订阅和储蓄目标。启用的订阅会补记至今天；建议先导出当前账本。</span></div>${footer('验证并导入')}</form>`)}
async function resetEmpty(){confirmModal(state.demo?'准备好，记录你的生活了吗？':'开启一个空白账本？',state.demo?'示例收支、账户、订阅和心愿将被清空。系统会先保留一份本地备份，账户、收支、订阅、心愿和预算都从零开始。':'当前账本将替换为空账本，原数据会保存到 data 目录的带时间戳备份文件。建议同时导出一份备份。',async()=>{state=await api('/api/reset',{method:'POST',body:JSON.stringify({mode:'empty',expectedRevision:state.revision})});void loadLedgerHealth();clearTransactionFilters();closeModal();navigate('overview');toast('你的账本准备好了，从第一笔开始吧')})}
async function undoDeletion(deletion, deadline) {
  try {
    if (Date.now() > deadline) throw new Error('已超过 6 秒撤销期限');
    if (busy) throw new Error('正在保存其他修改，请稍后重试');
    const latest = await api('/api/state');
    if (busy) throw new Error('正在保存其他修改，请稍后重试');
    if ($('.modal')) throw new Error('请先关闭当前窗口，已保留填写内容');
    if (latest.revision > state.revision) state = latest;
    const next = restoreDeletion(state, deletion);
    if (!await commit(next,'已撤销删除')) toast(`撤销失败：${commit.lastError||'账本已更新，请检查后重试'}`);
  } catch (error) { toast(`撤销失败：${error.message}`); }
}
async function deleteItem(kind,id) {
  const labels = {transaction:'这笔账单',account:'这个账户',subscription:'这项订阅',goal:'这个心愿'};
  if (kind==='account'&&(state.transactions.some(t=>t.accountId===id||t.toAccountId===id)||state.subscriptions.some(s=>s.accountId===id))) {
    formError('该账户有关联账单或订阅，请先调整关联记录，再删除账户。');
    return;
  }
  confirmModal(`删除${labels[kind]}？`,kind==='subscription'?'历史订阅支出会保留，之后不再自动记录这项订阅。':kind==='transaction'?'这笔记录将移除，相关账户余额会随之更新。删除自动订阅账单后，该账期不会再次补记。':'删除后将从当前账本移除。',async()=>{
    const deletion = kind==='account' ? null : captureDeletion(state,kind,id);
    const next = structuredClone(state);
    const key = {transaction:'transactions',account:'accounts',subscription:'subscriptions',goal:'goals'}[kind];
    next[key] = next[key].filter(x=>x.id!==id);
    if (kind==='subscription') next.transactions.forEach(t=>{if(t.subscriptionId===id){delete t.subscriptionId;delete t.occurrenceKey}});
    if (await commit(next,'已删除') && deletion) {
      const deadline = Date.now()+6000;
      toast('已删除',{label:'撤销',run:()=>undoDeletion(deletion,deadline)});
    }
  });
}

document.addEventListener('click',async e=>{
 const target=e.target.closest('button,[data-page]');
 if(!target || busy)return;
 if(target.dataset.page){navigate(target.dataset.page);return}
 if(target.dataset.filter){filter=target.dataset.filter;render();return}
 const a=target.dataset.action,id=target.dataset.id;
 if(!a)return;
 if (target.closest('#finder-results')) {
  if (a==='find-bills') {
   const text=$('#finder').value.trim();
   clearTransactionFilters();
   query=text;
   navigate('transactions');
   return;
  }
  closeModal();
 }
 try{switch(a){
 case'quick-find':showFinder();break;
 case'start-account':{
  if(!accountPresets.some(p=>p.id===id))break;
  accountModal();
  chooseAccountPreset(id);
  if(['cash','alipay','wechat'].includes(id))$('#field-openingBalance')?.focus();
  break;
 }
 case'repeat-entry':repeatEntry(id);break;
 case'balance-details':{
  if(!state.accounts.length){accountModal();break}
  const snapshot=getBalanceSnapshot(state,today());
  modal('账户余额','按今日余额统计，正余额占比不包含负债。',`${accountAllocation(snapshot.cnyBalances)}
   <div class="balance-list">${state.accounts.map(account=>`<button data-action="account-transactions" data-id="${esc(account.id)}">
     ${accountLogo(account)}<span>${esc(accountLabel(account))}</span>
     <b class="money">${hidden?'••••':esc(formatMoney(snapshot.balances[account.id],accountCurrency(account)))}</b>${icon('right',14)}
    </button>`).join('')}</div><div class="modal-footer"><button class="btn btn-outline" data-page="accounts">管理账户</button><button class="btn btn-primary" data-action="add-account">添加账户</button></div>`);
  break;
 }
 case'booking-plan':showBookingPlan(Number(target.dataset.days)||30);break;
 case'bill-days':billCalendar();break;
 case'bill-page':
  $('#bill-results').innerHTML=transactionResults(Number(target.dataset.number));
  $('.page-tools').scrollIntoView({block:'start'});
  $('.transaction-panel [data-action="edit-transaction"]')?.focus({preventScroll:true});
  break;
 case'record-date':transactionModal(undefined,'expense',{date:target.dataset.date});break;
 case'plot-mode':{
  cumulative=target.dataset.mode==='1';
  $('.spending-panel').outerHTML=spendingPanel();
  $('.spending-panel [aria-pressed="true"]').focus({preventScroll:true});
  break;
 }
 case'mobile-sync':await mobileSync.open();break;case'retry':await refresh();break;case'refresh-rates':await refreshRates({announce:true});break;case'close-modal':closeModal();break;case'add-transaction':newEntry();break;case'add-expense':transactionModal(undefined,'expense');break;case'add-income':transactionModal(undefined,'income');break;case'frequent-expense':openFrequentExpense(target.dataset.title);break;case'add-transfer':transactionModal(undefined,'transfer');break;case'view-all-transactions':clearTransactionFilters();navigate('transactions');break;case'view-income':clearTransactionFilters();filter='income';navigate('transactions');break;case'view-expense':clearTransactionFilters();filter='expense';navigate('transactions');break;case'edit-transaction':transactionModal(id);break;case'transaction-type':{
 const previousForm=$('#transaction-form');
 if(previousForm.dataset.type===target.dataset.type)break;
 if(target.dataset.type==='transfer'&&state.accounts.length<2){formError('转账需要至少两个账户。请先在我的资产里添加账户。');break;}
 const draft=new FormData(previousForm),transferTarget=String(draft.get('toAccountId')||previousForm.dataset.transferTarget||''),toAmount=String(draft.get('toAmount')||previousForm.dataset.transferAmount||''),toCode=previousForm.dataset.toCurrency||'',code=previousForm.dataset.currency,rate=previousForm.elements.cnyRate.value;
 transactionModal(id,target.dataset.type);const nextForm=$('#transaction-form');if(!nextForm)break;
 if(id){nextForm.elements.accountId.value=draft.get('accountId');nextForm.dataset.accountId=draft.get('accountId');nextForm.dataset.currency=code;nextForm.elements.cnyRate.value=rate;}nextForm.dataset.toCurrency=toCode;
 const sameCurrency=nextForm.dataset.currency===code;
 for(const key of ['amount','title','date','note']){if(nextForm.elements[key]&&draft.has(key))nextForm.elements[key].value=key==='amount'&&!sameCurrency?'':draft.get(key);}
 nextForm.dataset.transferTarget=transferTarget;nextForm.dataset.transferAmount=sameCurrency?toAmount:'';
 updateTransferPreview(transferTarget);if(nextForm.elements.toAmount&&sameCurrency&&nextForm.dataset.toCurrency===toCode)nextForm.elements.toAmount.value=toAmount;
 if(nextForm.elements.note?.value)nextForm.querySelector('.transaction-note').open=true;
 syncTransactionShortcuts(nextForm);
 break;}case'add-account':accountModal();break;
 case'add-bank-account':if(bankById(target.dataset.bankId))accountModal(undefined,target.dataset.bankId);break;
 case'toggle-bank':{const bankId=target.dataset.bankId;if(!bankById(bankId))break;if(expandedBanks.has(bankId))expandedBanks.delete(bankId);else{expandedBanks.add(bankId);dealBank=bankId;}render();dealBank='';document.querySelector('[data-action="toggle-bank"][data-bank-id="'+bankId+'"]').focus({preventScroll:true});break;}
 case'toggle-all-banks':{const bankIds=[...document.querySelectorAll('.bank-group[data-bank-id]')].map(group=>group.dataset.bankId);if(bankIds.every(bankId=>expandedBanks.has(bankId)))expandedBanks.clear();else bankIds.forEach(bankId=>expandedBanks.add(bankId));render();document.querySelector('[data-action="toggle-all-banks"]').focus({preventScroll:true});break;}
 case'accounts-view':{if(!['banks','cards'].includes(target.dataset.view))break;accountView=target.dataset.view;render();document.querySelector('[data-action="accounts-view"][data-view="'+accountView+'"]').focus({preventScroll:true});break;}
 case'subscription-view':{if(!['detailed','compact','chart'].includes(target.dataset.view))break;subscriptionView=target.dataset.view;render();document.querySelector('[data-action="subscription-view"][data-view="'+subscriptionView+'"]').focus({preventScroll:true});if(desktop)void desktop.setSubscriptionView(subscriptionView).catch(()=>{toast('订阅视图偏好未保存')});
 else try{localStorage.setItem('moneylab-subscription-view',subscriptionView)}catch{}
 break;}
 case'choose-account':chooseAccountPreset(id);break;case'choose-bank':chooseBank(id);break;case'edit-account':accountModal(id);break;case'add-subscription':subscriptionModal();break;case'choose-service':chooseSubscriptionService(id);break;case'edit-subscription':subscriptionModal(id);break;
 case'toggle-subscription': {
  const subscription = state.subscriptions.find(item => item.id === id);
  if (!subscription) break;
  const active = !subscription.active;
  const next = setSubscriptionActive(state, id, active, new Date());
  const saved = await commit(next, active ? '已恢复订阅自动记账' : '已暂停订阅自动记账');
  if (saved) $(`[data-action="toggle-subscription"][data-id="${CSS.escape(id)}"]`)?.focus({preventScroll:true});
  break;
 }
 case'goal-deposit':goalDepositModal(id);break;
 case'goal-deposit-mode':{
  const value=$('#goal-deposit-form')?.elements.amount.value||'';
  goalDepositModal(id,target.dataset.mode,value);
  break;
 }
 case'insight-day':clearTransactionFilters();dateFilter=target.dataset.date;month=dateFilter.slice(0,7);navigate('transactions');break;
 case'insight-month':month=target.dataset.month;dateFilter='';render();break;
 case'insight-category':clearTransactionFilters();filter='expense';categoryFilter=target.dataset.category;navigate('transactions');break;
 case'transaction-search-scope':if(['all','month'].includes(target.dataset.scope))searchScope=target.dataset.scope;render();break;
 case'clear-transaction-filters':clearTransactionFilters();render();break;
 case'remove-transaction-filter':{
  switch(target.dataset.filterKey){
   case'query':query='';searchScope='all';break;
   case'scope':searchScope='all';break;
   case'type':filter='all';break;
   case'account':accountFilter='';break;
   case'category':categoryFilter='';break;
   case'date':dateFilter='';break;
  }
  render();break;
 }
 case'add-goal':goalModal();break;case'edit-goal':goalModal(id);break;case'budget':budgetModal();break;case'custom-categories':customCategoriesModal();break;case'delete-custom-category':{
 const type=target.dataset.type,category=target.dataset.category,next=structuredClone(state);
 removeCustomCategory(next.settings,type,category);
 if(await commit(next,'分类已删除，历史账单保留')){
  try{const key='moneylab-transaction-defaults-'+type,value=JSON.parse(localStorage.getItem(key)||'{}');if(value.category===category){value.category='';localStorage.setItem(key,JSON.stringify(value));}}catch{}
  customCategoriesModal();
 }
 break;
} case'privacy':
 hidden=!hidden;
 try { sessionStorage.setItem('moneylab-hidden',String(hidden)) } catch { /* Keep this choice in memory. */ }
 render({keepBillPage:true});
 $('.privacy-toggle')?.focus({preventScroll:true});
 break;
case'month-prev':case'month-next':case'month-today':{
 const current = target.closest('.month-picker').dataset.month;
 const next = a==='month-today' ? today().slice(0,7) : shiftMonth(current,a==='month-prev'?-1:1);
 if($('.bill-calendar'))billCalendar(next);
 else if($('.calendar'))calendarModal(next);
 else {
  if (month!==next) dateFilter='';
  month=next;
  if(page==='transactions'&&query.trim())searchScope='month';
  render();
 }
 document.querySelector(`${$('.modal')?'.modal':'main'} [data-action="${a}"]`)?.focus({preventScroll:true});
 break;
}
case'clear-subscriptions':subscriptionQuery='';subscriptionFilter='all';render();$('#subscription-search')?.focus();break;
case'filter-subscriptions':subscriptionFilter=target.dataset.value;render();$('.subscription-filters .selected')?.focus({preventScroll:true});break;case'choose-apple-region':chooseAppleRegion(target.dataset.region);break;case'add-linked-account':addLinkedAccount();break;case'remove-linked-account':target.closest('.linked-account-row')?.remove();updateLinkedAccountEditor();break;case'calendar':calendarModal(today().slice(0,7));break;case'account-transactions':clearTransactionFilters();accountFilter=id;navigate('transactions');break;case'export':{const data=await api('/api/state');if(await download(`MoneyLab-backup-${today()}.json`,JSON.stringify(data,null,2),'application/json'))toast('完整账本已导出');break}case'export-csv':await exportCsv();break;case'open-data':await desktop?.openDataDirectory();break;case'toggle-tray':desktopInfo=await desktop.setPreferences({keepInTray:!desktopInfo.keepInTray});render();break;case'exit-app':desktop?.quit();break;case'import':importModal();break;case'start-empty':resetEmpty();break;case'delete-transaction':case'delete-account':case'delete-subscription':case'delete-goal':deleteItem(a.replace('delete-',''),id);break}}catch(error){formError(error.message)}});
document.addEventListener('submit',async e=>{const form=e.target;e.preventDefault();const data=new FormData(form),get=name=>String(data.get(name)||'').trim();if(ratesRefreshPromise){formError('正在更新汇率，请稍后保存');return}const next=structuredClone(state),id=form.dataset.id;try{switch(form.id){case'transaction-form': {
  const type = form.dataset.type, old = state.transactions.find(item => item.id === id);
  const category = type === 'transfer' ? '账户转账' : get('category');
  const tx = {
    id: id || uid('tx'), type,
    currency: accountCurrency(accountById(get('accountId'))),
    amount: parseMoney(get('amount'), accountCurrency(accountById(get('accountId')))),
    accountId: get('accountId'), category,
    title: get('title') || (type === 'transfer' ? '账户间转移' : category),
    date: get('date'), note: get('note'),
  };
  if (tx.amount <= 0) throw new Error('金额需要大于 0');
  if (tx.date > today()) throw new Error('普通账单请使用今天或过去的日期，未来费用可添加为订阅');
  if (tx.currency !== 'CNY') tx.cnyRate = normalizeRate(get('cnyRate'));
  if (type === 'transfer') {
    tx.toAccountId = get('toAccountId');
    tx.toCurrency = accountCurrency(accountById(tx.toAccountId));
    if (tx.currency !== tx.toCurrency) tx.toAmount = parseMoney(get('toAmount'), tx.toCurrency);
  }
  if (old?.mobileCapture) tx.mobileCapture = structuredClone(old.mobileCapture);
  if (old?.subscriptionId && type === 'expense' && tx.date.slice(0,7) === old.date.slice(0,7)) {
    tx.subscriptionId = old.subscriptionId;
    if (old.occurrenceKey) tx.occurrenceKey = old.occurrenceKey;
  }
  if(id)replaceRecord(next.transactions,id,tx);else next.transactions.push(tx);
  upgradeSchemaVersion(next);
  validateState(next);
  const again = !id && e.submitter?.value === 'again';
  const saved = await commit(next);
  if (saved) {
    rememberTransactionDefaults(tx);
    if (again) {
      transactionModal(undefined, type, {
        accountId: tx.accountId, toAccountId: tx.toAccountId,
        category: tx.category, date: tx.date,
      });
      $('#transaction-form [name="amount"]')?.focus();
    }
  }
  return;
}case'account-form':{const item={id:id||uid('acc'),name:get('name'),type:get('type'),color:get('color'),currency:form.elements.currency.value,openingBalance:parseMoney(get('openingBalance'),form.elements.currency.value)};if(item.currency!=='CNY'){item.rateMode=get('rateMode')==='manual'?'manual':'auto';item.cnyRate=normalizeRate(item.rateMode==='auto'?form.elements.cnyRate.value:get('cnyRate'));const quote=cachedRate(item.currency);if(item.rateMode==='auto'&&quote&&quote.cnyRate===item.cnyRate){if(quote.asOf)item.rateAsOf=quote.asOf;if(quote.source)item.rateSource=quote.source;}}if(get('providerId'))item.providerId=get('providerId');if(item.providerId==='apple-balance'){item.appleRegion=get('appleRegion');if(get('appleAccount'))item.appleAccount=get('appleAccount');}if(isCardType(item.providerId,item.type)){if(get('bankId'))item.bankId=get('bankId');if(get('lastFour')){if(!/^[0-9]{4}$/.test(get('lastFour')))throw new Error('卡片尾号需要填写 4 位数字');item.lastFour=get('lastFour');}}if(id)replaceRecord(next.accounts,id,item);else next.accounts.push(item);break}case'subscription-form':{syncSubscriptionSchedule(form.elements.startDate);const old=state.subscriptions.find(x=>x.id===id);const sub={id:id||uid('sub'),name:get('name'),currency:accountCurrency(accountById(get('accountId'))),amount:parseMoney(get('amount'),accountCurrency(accountById(get('accountId')))),accountId:get('accountId'),category:'会员订阅',startDate:get('startDate'),startHour:Number(form.elements.startHour.value),billingDay:Number(form.elements.billingDay.value),billingHour:Number(form.elements.billingHour.value),recurring:data.has('recurring'),active:old?.active??true,color:get('color'),icon:get('icon'),processedOccurrences:old?.processedOccurrences||[],tier:get('tier'),linkedAccounts:readLinkedAccounts(),expiresOn:get('expiresOn'),note:get('note')};if(sub.recurring&&Number(get('intervalMonths'))>1)sub.intervalMonths=Number(get('intervalMonths'));if(get('serviceId'))sub.serviceId=get('serviceId');if(old&&get('expiresOn')===form.elements.expiresOn.defaultValue)sub.expiresOn=old.expiresOn||'';if(old?.expiryRenewal)sub.expiryRenewal=structuredClone(old.expiryRenewal);if(!old||sub.expiresOn!==old.expiresOn||sub.recurring!==old.recurring)resetSubscriptionExpiry(sub,next.transactions);if(old)prepareSubscriptionEdit(old,sub,next.transactions,new Date());if(id)replaceRecord(next.subscriptions,id,sub);else next.subscriptions.push(sub);break}case'goal-form':{const goal={id:id||uid('goal'),name:get('name'),target:moneyToCents(get('target')),saved:moneyToCents(get('saved')),color:'#c7dfa2',cover:'assets/alpine-goal.png'};if(get('deadline'))goal.deadline=get('deadline');if(id)replaceRecord(next.goals,id,goal);else next.goals.push(goal);break}case'goal-deposit-form':{
  const goal=next.goals.find(g=>g.id===id);
  if(!goal)throw new Error('这个心愿已不存在');
  goal.saved=adjustedGoalSaved(goal.saved,get('amount'),form.dataset.mode);
  break;
}case'budget-form':{
 next.settings.monthlyBudget=moneyToCents(get('budget'));
 const budgets=Object.create(null);
 for(const input of form.querySelectorAll('[data-budget-category]')){
  const value=input.value.trim()?moneyToCents(input.value.trim()):0;
  if(value<0)throw new Error('分类预算不能为负数，留空或填 0 表示不设预算');
  if(value>0)budgets[input.dataset.budgetCategory]=value;
 }
 if(Object.keys(budgets).length)next.settings.categoryBudgets=budgets;else delete next.settings.categoryBudgets;
 break;
}case'custom-category-expense':case'custom-category-income':{
 const type=form.dataset.type,category=get('category-'+type);
 next.settings.customCategories??={expense:[],income:[]};
 next.settings.customCategories[type].push(category);
 upgradeSchemaVersion(next);validateState(next);
 if(await commit(next,'分类已添加'))customCategoriesModal();
 return;
}case'import-form':{const file=data.get('backup');if(!file?.size)throw new Error('请选择有效的 JSON 文件');if(file.size>2*1024*1024)throw new Error('备份不能超过 2 MB');let imported;try{imported=JSON.parse((await file.text()).replace(/^\uFEFF/,''))}catch{throw new Error('文件不是有效的 JSON 备份')}validateState(imported);await commit(imported,'完整账本已恢复',true);return}default:return}upgradeSchemaVersion(next);validateState(next);const saved=await commit(next);if(saved&&form.id==='account-form'&&!id&&bankById(get('bankId'))){expandedBanks.add(get('bankId'));render()}}catch(error){formError(error.message)}});
document.addEventListener('compositionend',e=>{
 if(['subscription-search','transaction-search'].includes(e.target.id))e.target.dispatchEvent(new Event('input',{bubbles:true}));
});
for(const event of ['input','change'])document.addEventListener(event,e=>syncSubscriptionSchedule(e.target));
for(const event of ['input','change'])document.addEventListener(event,e=>{if(e.target.name==='amount'&&e.target.closest('#subscription-form'))updateSubscriptionPayment()});
document.addEventListener('input',e=>{
 const {id,value,name}=e.target;
 if(['subscription-search','transaction-search'].includes(id)){
  if(e.isComposing)return;
  if(id==='transaction-search'){
   if(!query.trim())searchScope='all';
   query=value;
   $('#bill-results').innerHTML=transactionResults();
   return;
  }
  subscriptionQuery=value;
  $('#subscription-results').innerHTML=subscriptionResults();
 }
 if(['expiresOn','startDate'].includes(name)&&e.target.closest('#subscription-form'))updateSubscriptionExpiryPreview();
});
document.addEventListener('change',e=>{if(e.target.name==='appleRegion'&&e.target.closest('#account-form'))updateAppleBalanceFields({request:true});if(e.target.id==='saved-linked-account'&&e.target.value!==''){const account=savedSubscriptionAccounts()[Number(e.target.value)];if(account)addLinkedAccount(account);e.target.value=''}if(e.target.dataset.linkedField==='type'){const input=e.target.closest('.linked-account-row').querySelector('[data-linked-field="value"]');input.type=e.target.value==='email'?'email':'text';}if(['expiresOn','startDate','startHour','billingDay','billingHour','recurring','intervalMonths'].includes(e.target.name)&&e.target.closest('#subscription-form'))updateSubscriptionExpiryPreview();if(['currency','rateMode'].includes(e.target.name)&&e.target.closest('#account-form'))updateAppleBalanceFields({request:true});if(e.target.name==='accountId'&&e.target.closest('#subscription-form'))updateSubscriptionCurrency();if(e.target.name==='bankId'&&e.target.closest('#account-form'))chooseBank(e.target.value);if(e.target.name==='type'&&e.target.closest('#account-form'))updateBankFields();if(e.target.name==='providerId'&&e.target.closest('#account-form'))chooseAccountPreset(e.target.value);if(['accountId','toAccountId'].includes(e.target.name)&&e.target.closest('#transaction-form'))updateTransferPreview();if(e.target.name==='serviceId'){chooseSubscriptionService(e.target.value)}if(e.target.name==='tierPreset'){const tier=$('#field-tier');tier.value=e.target.value;if(!e.target.value)tier.focus();}if(e.target.id==='account-filter'){accountFilter=e.target.value;render()}if(e.target.id==='category-filter'){categoryFilter=e.target.value;render()}});
document.addEventListener('keydown',e=>{
 if(!state || busy || e.defaultPrevented || e.isComposing || $('.update-dialog'))return;
 if(e.key==='Escape'&&$('.modal')){closeModal();return}
 if(!$('.modal')&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();showFinder();return}
 if($('.modal')){if(e.key==='Tab'){const nodes=[...$('.modal').querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter(node=>node.tabIndex>=0&&node.getClientRects().length&&!node.closest('[hidden]'));const first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}return}if(e.key.toLowerCase()==='n'&&!e.ctrlKey&&!e.metaKey&&!['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)){e.preventDefault();newEntry()}});
function pageFromHash() {
 const key=location.hash.slice(1);
 return navItems.some(([id])=>id===key)?key:'overview';
}
window.addEventListener('hashchange',()=>{
 const next=pageFromHash();
 if(page!==next){
  if($('.modal'))closeModal();
  page=next;
  render();
  window.scrollTo(0,0);
 }
});

async function refresh() {
 const request = ++readSequence;
 let next;
 try {
  next = await api('/api/state');
  if (request !== readSequence) return;
  disconnected = false;
 } catch(error) {
  if(request!==readSequence)return;
  disconnected = true;
  if(!state) $('#app').innerHTML=`<div class="boot"><span class="brand-mark"><img src="/assets/app-icon.png" alt="超级账本" width="54" height="54"></span>
   <h2>暂时无法打开本地账本</h2><p class="muted">${esc(error.message)}</p>
   <button class="btn btn-primary" data-action="retry">重新连接</button></div>`;
  return false;
 } finally {
  if(request===readSequence) {
   updateLedgerHealthNotice();
   void loadLedgerHealth();
  }
 }
 if (busy || (state && next.revision < state.revision)) return;
 const clock = beijingDateTime();
 if (!state || next.revision > state.revision || renderedDay !== clock.date || renderedHour !== clock.hour) {
  // Never advance a live editor's base revision behind its back. If another
  // device edited the ledger, the save must still encounter the server's 409.
  if ($('.modal') && !mobileSync?.isOpen()) {
   deferredLedger = next;
   return;
  }
  state = next;
  if ($('.modal')) ratesDeferredRender = true;
  else render({keepBillPage:true});
 }
}
iconSelects=createIconSelects({describeOption:describePickerOption});
// Refresh after business handlers finish changing native values or dependent fields.
for(const event of ['click','change','input'])document.addEventListener(event,()=>queueMicrotask(refreshFormVisuals));
mobileSync=createMobileSyncUI({api,modal,toast,desktop,refresh:async()=>{
 if(await refresh()===false)return false;
 if(mobileSync.isOpen()){ratesDeferredRender=false;render()}
}});
page=pageFromHash();
if(!desktop)try{
 const preference=localStorage.getItem('moneylab-subscription-view');
 if(['compact','detailed','chart'].includes(preference))subscriptionView=preference;
}catch{ /* Keep the default when storage is disabled. */ }
try { hidden=sessionStorage.getItem('moneylab-hidden')==='true' } catch { /* Session storage is optional. */ }
if(desktop){
 document.body.classList.add('desktop-app');
 try{desktopInfo=await desktop.getInfo()}catch{}
 if(desktopInfo?.subscriptionView)subscriptionView=desktopInfo.subscriptionView;
 desktop.onPreferencesChanged(value=>{desktopInfo=value;if(page==='settings')render()});
 updateUI=createUpdateUI({desktop,icon,onStatus:value=>{updateStatus=value}});
 if(desktop.getUpdateStatus){try{updateUI.update(await desktop.getUpdateStatus())}catch{}}
}
await refresh();
void loadRateStatus();
function refreshVisible() {
 if(busy || document.visibilityState!=='visible')return;
 if(!$('.modal'))void refresh();
 else void loadLedgerHealth();
 void loadRateStatus();
}
setInterval(refreshVisible,30000);
document.addEventListener('visibilitychange',refreshVisible);
window.addEventListener('online', refreshVisible);

function desktopSettings(){return `<section class="panel" style="grid-column:1/-1"><div class="panel-head"><h2>${icon('settings',17)} 桌面应用</h2><span class="category-tag">v${esc(desktopInfo?.version||'1.1.0')}</span></div><div class="setting-row"><div><b>关闭窗口后留在托盘</b><p>继续自动记订阅支出；关闭此项后，点 × 会完全退出</p></div><button class="switch ${desktopInfo?.keepInTray?'on':''}" role="switch" aria-checked="${Boolean(desktopInfo?.keepInTray)}" aria-label="关闭窗口后留在托盘" data-action="toggle-tray"></button></div><div class="setting-row"><div><b>本机数据文件夹</b><p>程序与账本分开保存，安装更新不会覆盖数据</p></div><button class="btn btn-outline btn-sm" data-action="open-data">打开文件夹</button></div><div class="setting-row"><div><b>完全退出超级账本</b><p>下次打开时补记遗漏的订阅账期</p></div><button class="btn btn-soft btn-sm" data-action="exit-app">退出应用</button></div></section>`;}
