import { bankForCard, groupAccounts } from './account-groups.mjs';
import { accountPreset, accountLabel, isAppleBalance, appleBalanceRegion } from './account-presets.mjs';
import { accountCurrency, currencyInfo, formatMoney } from './currencies.mjs';

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

// Read-only subtotals may exceed the limit of one persisted account. Keep all
// digits exact without relaxing the amount rules used by the ledger itself.
export function formatAccountTotal(units, code = 'CNY') {
  const { decimals } = currencyInfo(code);
  const raw = BigInt(units), negative = raw < 0n, absolute = negative ? -raw : raw;
  const scale = 10n ** BigInt(decimals);
  const whole = (absolute / scale).toLocaleString('en-US');
  let fraction = decimals ? String(absolute % scale).padStart(decimals, '0') : '';
  if (code === 'USDT') fraction = fraction.replace(/0+$/, '');
  return `${code === 'CNY' ? '¥' : code} ${negative ? '-' : ''}${whole}${fraction ? '.' + fraction : ''}`;
}

function cardTheme(account) {
  const preset = accountPreset(account);
  // An explicit provider wins; a real bank card then wins over legacy name
  // guessing (a card nicknamed “微信” must still belong to its selected bank).
  if (['wechat', 'alipay'].includes(account.providerId)) return account.providerId;
  if (isAppleBalance(account)) return 'apple';
  if (account.providerId === 'cash') return 'cash';
  if (bankForCard(account)) return 'bank';
  if (['wechat', 'alipay'].includes(preset?.id)) return preset.id;
  if (preset?.id === 'cash') return 'cash';
  if (preset?.id === 'bank-card' || /银行卡|信用卡|储蓄卡/.test(account.type)) return 'bank';
  if (preset?.id === 'virtual-card') return 'virtual';
  return 'other';
}

// Theme keys come only from the built-in bank/provider catalogue, never names
// or arbitrary IDs imported from a ledger. Kept as a stable public helper.
export function accountCardArtKey(account) {
  const theme = cardTheme(account);
  if (theme === 'bank') return bankForCard(account)?.id || 'generic';
  return theme === 'other' ? 'generic' : theme;
}

// Hand-drawn at one scale. All artwork is local, decorative and ID-free so
// multiple cards from the same issuer can safely share a page.
const coin = `<circle r="17" fill="#ed9237"/><circle cy="-2" r="16" fill="#ffca53"/>
  <circle cy="-2" r="12" fill="none" stroke="#fff1a4" stroke-width="2"/>
  <path d="M0-11Q1-3 8-2Q1-1 0 7Q-1-1-8-2Q-1-3 0-11" fill="#fff9dc"/>`;
const motifs = {
  bank: `<g transform="rotate(9 60 56)"><rect x="23" y="24" width="85" height="54" rx="8" fill="var(--card-ink)"/>
    <path d="M23 35h85v10H23z" fill="#fff5d6"/></g>
    <g transform="rotate(-10 56 68)"><rect x="10" y="39" width="91" height="56" rx="8" fill="var(--card-ink)"/>
    <rect x="10" y="36" width="91" height="55" rx="8" fill="currentColor"/>
    <circle cx="80" cy="54" r="10" fill="#ffcf65"/>
    <path d="M37 91L69 54L94 83V91Z" fill="#fff" opacity=".52"/>
    <path d="M49 91L101 60V83Q101 91 93 91Z" fill="var(--card-ink)" opacity=".68"/>
    <rect x="20" y="48" width="19" height="14" rx="3" fill="#ffe499"/>
    <path d="M26 48v14M33 48v14M20 55h6M33 55h6" stroke="#d7903b" fill="none"/>
    <path d="M21 78h10m6 0h10m6 0h10" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g>`,
  wechat: `<g transform="rotate(-8 60 60)"><rect x="13" y="38" width="87" height="60" rx="9" fill="#0b634b"/>
    <path d="M21 47L80 21L94 61L32 75Z" fill="#ffe58e"/>
    <path d="M28 48L89 30L94 56Z" fill="#fffced"/>
    <g transform="translate(44 34)">${coin}</g>
    <rect x="13" y="47" width="87" height="48" rx="8" fill="currentColor"/>
    <path d="M22 55h69M22 86h69" stroke="#bdffe2" stroke-width="1.5" stroke-dasharray="4 3"/>
    <rect x="72" y="60" width="35" height="21" rx="6" fill="#095942"/><circle cx="83" cy="70" r="4" fill="#ffd766"/></g>`,
  alipay: `<g transform="rotate(-12 53 61)"><rect x="25" y="13" width="55" height="90" rx="10" fill="#124e81"/>
    <rect x="27" y="11" width="55" height="88" rx="9" fill="currentColor"/>
    <rect x="31" y="15" width="47" height="77" rx="6" fill="#fafdfd"/>
    <path d="M44 15h21q0 5-5 5H49q-5 0-5-5" fill="currentColor"/>
    <circle cx="54" cy="47" r="16" fill="#3f9efa"/>
    <path d="M46 47l6 6l11-12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M41 72h28m-28 7h17" stroke="#a5d9fa" stroke-width="3" stroke-linecap="round"/></g>
    <g transform="translate(85 79) scale(1.22)">${coin}</g>`,
  cash: `<g transform="rotate(-13 59 52)"><rect x="11" y="28" width="89" height="48" rx="4" fill="#0b685b"/>
    <rect x="15" y="33" width="89" height="48" rx="4" fill="#5cb69b"/></g>
    <g transform="rotate(6 61 68)"><rect x="16" y="43" width="90" height="48" rx="4" fill="#127a69"/>
    <path d="M30 48H92Q92 57 101 57V77Q92 77 92 86H30Q30 77 21 77V57Q30 57 30 48" fill="#a7ecd3"/>
    <ellipse cx="61" cy="67" rx="13" ry="17" fill="#249e80"/>
    <path d="M29 67h11m41 0h11" stroke="#249e80" stroke-width="4" stroke-linecap="round"/></g>
    <g transform="translate(87 88)">${coin}</g>`,
  apple: `<g transform="rotate(-7 60 60)"><path d="M60 43C11 34 41-5 60 43C79-5 109 34 60 43" fill="none" stroke="#f77454" stroke-width="7"/>
    <rect x="23" y="46" width="74" height="51" rx="5" fill="currentColor"/>
    <path d="M23 59h74v7H23z" fill="var(--card-ink)" opacity=".4"/>
    <rect x="17" y="40" width="86" height="20" rx="4" fill="#ffbf63"/>
    <path d="M53 40h14v57H53z" fill="#ee6849"/></g>`,
  virtual: `<g transform="rotate(-11 60 60)"><rect x="13" y="32" width="94" height="59" rx="8" fill="var(--card-ink)"/>
    <rect x="13" y="28" width="94" height="59" rx="8" fill="currentColor"/>
    <path d="M13 43h94v10H13z" fill="var(--card-ink)"/><path d="M25 66h27m-27 8h16" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
    <circle cx="85" cy="70" r="17" fill="#ffeea3"/><path d="M85 57L74 73h9l-1 11l13-18h-9z" fill="#ef8742"/></g>`,
  other: `<path d="M60 66Q18 63 21 29Q56 31 60 66" fill="#249f7a"/>
    <path d="M60 53Q61 14 97 15Q96 48 60 53" fill="#076456"/>
    <path d="M60 78V52" stroke="#076456" stroke-width="4"/>
    <path d="M28 66H92L84 99H36Z" fill="#f37957"/><rect x="24" y="63" width="72" height="11" rx="4" fill="#ffb565"/>
    <g transform="translate(86 87)">${coin}</g>`,
};

function cardDecoration(theme) {
  return `<span class="card-ornament ornament-${theme}" aria-hidden="true">
    <svg viewBox="0 0 120 116" fill="currentColor" focusable="false">
      <circle cx="60" cy="58" r="50" opacity=".15"/><ellipse cx="60" cy="107" rx="43" ry="4" opacity=".14"/>
      <path d="M11 19Q12 27 20 28Q12 29 11 37Q10 29 2 28Q10 27 11 19M109 84Q110 90 116 91Q110 92 109 98Q108 92 102 91Q108 90 109 84"/>
      <path d="M99 6Q100 15 109 16Q100 17 99 26Q98 17 89 16Q98 15 99 6" fill="#ffab4e"/>
      ${motifs[theme]}
    </svg>
  </span>`;
}

function renderCard(account, context) {
  const { balances, cnyBalances, icon, accountLogo, transactionCounts } = context;
  const currency = accountCurrency(account), bank = bankForCard(account), theme = cardTheme(account);
  const region = isAppleBalance(account) ? appleBalanceRegion(account.appleRegion) : null;
  const subtype = [bank?.name || region?.name || accountPreset(account)?.name, account.type].filter(Boolean);
  const amount = context.hidden ? '••••••' : formatMoney(balances[account.id], currency);
  const tail = account.lastFour ? `<span class="card-digits"><span aria-hidden="true">••••</span> ${esc(account.lastFour)}</span>` : '';
  return `<article class="account-card account-face theme-${theme}" data-account-id="${esc(account.id)}" data-account-theme="${accountCardArtKey(account)}">
    <div class="account-top"><div class="account-identity">${accountLogo(bank ? account : {...account,bankId:undefined})}<div><h3>${esc(account.name)}</h3><div class="account-type">${esc([...new Set(subtype)].join(' · '))}</div></div></div><button class="icon-btn account-edit" data-action="edit-account" data-id="${esc(account.id)}" aria-label="编辑${esc(accountLabel(account))}">${icon('edit',15)}</button></div>
    <div class="account-figure${amount.length > 13 ? ' has-long-amount' : ''}">
      <div class="card-balance${!context.hidden && balances[account.id] < 0 ? ' is-negative' : ''}" aria-label="当前余额（${currency}）"><div class="card-balance-label">当前余额 <span class="card-currency">${currency}</span></div><div class="money">${esc(amount)}</div></div>
      ${cardDecoration(theme)}
    </div>
    <div class="card-detail-line">${tail}${isAppleBalance(account) ? `<span class="card-account-label">${esc(account.appleAccount || 'Apple 账户余额')}</span>` : ''}</div>
    ${currency !== 'CNY' ? `<div class="account-cny-value">约 <span class="money">${context.hidden ? '••••••' : formatAccountTotal(cnyBalances[account.id])}</span> · ${account.rateMode === 'manual' ? '手动汇率' : '自动汇率'}${account.rateAsOf ? ' · ' + esc(account.rateAsOf) : ''}</div>` : ''}
    <div class="account-footer"><span>${transactionCounts.get(account.id) || 0} 笔关联账单</span><button class="text-btn" data-action="account-transactions" data-id="${esc(account.id)}">查看账单 ${icon('arrow',12)}</button></div>
  </article>`;
}

function renderBank(group, context) {
  const { expandedBanks, icon, accountLogo } = context;
  const { bank, accounts, currencyTotals, totalCny } = group;
  const expanded = expandedBanks.has(bank.id), foreign = currencyTotals.some(item => item.currency !== 'CNY');
  const debt = !context.hidden && accounts.some(account => context.balances[account.id] < 0);
  return `<section class="bank-group ${expanded ? 'is-expanded' : ''}${context.dealBankId === bank.id && expanded ? ' is-dealing' : ''}" data-bank-id="${bank.id}" data-card-stack="${Math.min(accounts.length,3)}" data-account-theme="${bank.id}" aria-label="${esc(bank.name)}的银行卡">
    <div class="bank-group-overview">${cardDecoration('bank')}<div class="bank-cover">
      <div class="account-identity">${accountLogo({ bankId:bank.id })}<div><h3>${esc(bank.name)}<span class="bank-card-count">${accounts.length} 张卡</span></h3><div class="account-type">${debt ? '包含负余额' : '每张卡独立记账'}${foreign ? ' · 多币种账户' : ''}</div></div></div>
      <div class="bank-total${!context.hidden && totalCny < 0 ? ' is-negative' : ''}"><div class="card-balance-label">${foreign ? '合计余额 · 折合 CNY' : '合计余额 · CNY'}</div><div class="money">${context.hidden ? '••••••' : formatAccountTotal(totalCny)}</div></div>
    </div><div class="bank-group-bottom"><div class="bank-currency-totals" aria-label="各币种合计">${foreign ? currencyTotals.map(({currency,amount})=>`<span class="money">${context.hidden ? esc(currency) + ' ••••••' : esc(formatAccountTotal(amount,currency))}</span>`).join('') : '<span class="bank-summary-note">同一银行，统一管理</span>'}</div><div class="bank-group-actions"><button class="bank-add-card" data-action="add-bank-account" data-bank-id="${bank.id}" aria-label="在${esc(bank.name)}添加银行卡">${icon('plus',14)} 添加银行卡</button><button class="bank-group-toggle" data-action="toggle-bank" data-bank-id="${bank.id}" aria-expanded="${expanded}" aria-controls="bank-cards-${bank.id}">${expanded ? '收起卡片' : `展开 ${accounts.length} 张卡`}${icon('right',14)}</button></div></div></div>
    <div id="bank-cards-${bank.id}" class="bank-group-members" ${expanded ? '' : 'hidden'}><div class="bank-members-heading"><span>旗下账户</span><small>余额按原币展示</small></div><div class="bank-member-grid">${expanded ? accounts.map(account=>renderCard(account,context)).join('') : ''}</div></div>
  </section>`;
}

export function renderAccountLibrary({ state, hidden = false, balances, cnyBalances, view, expandedBanks, dealBankId = '', icon, accountLogo }) {
  const groups = groupAccounts(state.accounts, { balances, cnyBalances });
  const banks = groups.filter(group=>group.kind === 'bank');
  const singles = groups.filter(group=>group.kind === 'account');
  const transactionCounts = new Map();
  for (const tx of state.transactions) {
    for (const id of new Set([tx.accountId, tx.toAccountId].filter(Boolean))) transactionCounts.set(id, (transactionCounts.get(id) || 0) + 1);
  }
  const context = { hidden, balances, cnyBalances, expandedBanks, dealBankId, icon, accountLogo, transactionCounts };
  const add = `<button class="add-card account-add-tile" data-action="add-account">${icon('plus',24)}<span>添加新账户</span><small>钱包、银行卡、现金与更多</small></button>`;
  const toolbar = `<div class="accounts-toolbar"><div><h2>我的账户<span>${state.accounts.length}</span></h2></div><div class="segmented account-view-switch" role="group" aria-label="账户展示方式">${[['banks','按银行合并'],['cards','全部单卡']].map(([key,label])=>`<button data-action="accounts-view" data-view="${key}" class="${view === key ? 'selected' : ''}" aria-pressed="${view === key}">${icon(key === 'banks' ? 'wallet' : 'grid',14)}${label}</button>`).join('')}</div></div>`;
  if (!state.accounts.length) return toolbar + `<div class="account-empty"><span>${icon('wallet',32)}</span><h3>给每一笔钱，一个归属。</h3><p>添加第一个账户，开始整理你的资产。</p><button class="btn btn-primary" data-action="add-account">${icon('plus',16)} 添加账户</button></div>`;
  if (view === 'cards') return toolbar + `<div class="account-library-grid all-account-cards">${state.accounts.map(account=>renderCard(account,context)).join('')}${add}</div>`;
  return toolbar + (banks.length ? `<section class="accounts-section" aria-label="银行卡"><div class="accounts-section-heading"><h3>${icon('bankCard',17)} 银行卡</h3><span>${banks.length} 家银行 · ${banks.reduce((count,bank)=>count+bank.accounts.length,0)} 张卡</span>${banks.length >= 2 ? `<button class="text-btn bank-toggle-all" data-action="toggle-all-banks">${banks.every(group=>expandedBanks.has(group.bank.id)) ? '全部收起' : '全部展开'}</button>` : ''}</div><div class="account-library-grid bank-library">${banks.map(group=>renderBank(group,context)).join('')}</div></section>` : '') + `<section class="accounts-section" aria-label="钱包与其他账户"><div class="accounts-section-heading"><h3>${icon('wallet',17)} 钱包与其他</h3><span>${singles.length} 个独立账户</span></div><div class="account-library-grid">${singles.map(group=>renderCard(group.account,context)).join('')}${add}</div></section>`;
}
