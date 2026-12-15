const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const phoneIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 5h4m-3 14h2"/></svg>';
const qrIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8V3h5m8 0h5v5m0 8v5h-5M8 21H3v-5"/><rect x="7" y="7" width="3" height="3"/><rect x="14" y="7" width="3" height="3"/><rect x="7" y="14" width="3" height="3"/><path d="M14 14h3v3h-3z"/></svg>';

export function mobileSyncSettingsCard() {
  return `<section class="panel mobile-sync-settings">
    <div class="panel-head">
      <h2>${phoneIcon} 手机扫码同步</h2>
      <span class="category-tag">局域网</span>
    </div>
    <div class="mobile-sync-settings-content">
      <span class="mobile-sync-setting-symbol">${qrIcon}</span>
      <div><b>安卓手机与电脑共用一本账</b><p>连到同一 Wi-Fi 或手机热点，扫码合并两端的修改。有差异的记录可在手机上核对。</p></div>
    </div>
    <div class="mobile-sync-settings-footer">
      <span>本地保存 · 加密传输</span>
      <button type="button" class="btn btn-primary btn-sm" data-action="mobile-sync">${qrIcon} 打开同步</button>
    </div>
  </section>`;
}

function countdown(expiresAt) {
  const remaining = Math.max(0, Math.ceil((Number(expiresAt) - Date.now()) / 1000));
  return `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
}

export function createMobileSyncUI({ api, modal, refresh, toast, desktop }) {
  let panelId, generation = 0, status, action, error, networkWorking = false;
  let pollTimer, polling, countdownTimer, failures, lastResultKey, preferredAddress, refreshPending;
  let mutationChain = Promise.resolve();
  const root = () => document.getElementById('mobile-sync-panel');
  const isOpen = () => Boolean(panelId && root());
  const isCurrent = token => token === generation && isOpen();

  function request(endpoint, id, options) {
    return api(`/api/mobile-sync/${endpoint}`, {
      headers: { 'X-Sync-Panel': id }, signal: AbortSignal.timeout(10000), ...options,
    });
  }

  // Serialize writes even if the panel is closed and re-opened mid-request.
  function mutate(endpoint, body = {}, keepalive = false) {
    const id = panelId;
    const operation = mutationChain.then(() => request(endpoint, id, {
      method: 'POST', body: JSON.stringify(body), keepalive,
    }));
    mutationChain = operation.catch(() => {});
    return operation;
  }

  function drawQr() {
    const canvas = document.getElementById('mobile-sync-qr');
    if (!canvas || !status?.qrPayload) return;
    try {
      const library = globalThis.qrcodegen;
      if (!library?.QrCode) throw new Error('二维码组件未加载，请重新打开电脑端。');
      const qr = library.QrCode.encodeText(status.qrPayload, library.QrCode.Ecc.MEDIUM);
      const border = 4, scale = Math.max(2, Math.floor(286 / (qr.size + border * 2)));
      canvas.width = canvas.height = (qr.size + border * 2) * scale;
      const context = canvas.getContext('2d');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#272242';
      for (let y = 0; y < qr.size; y++) for (let x = 0; x < qr.size; x++) {
        if (qr.getModule(x, y)) context.fillRect((x + border) * scale, (y + border) * scale, scale, scale);
      }
    } catch (failure) {
      const container = document.getElementById('mobile-sync-code');
      container.innerHTML = `<div class="mobile-sync-qr-empty">${qrIcon}<b>二维码暂不可用</b><p>${escapeHtml(failure.message)}</p><p>也可以复制配对内容，在手机中粘贴。</p></div>`;
    }
  }

  function resultMarkup() {
    const result = status?.lastResult;
    if (!result) return '';
    const summary = result.summary || {};
    const time = new Date(result.syncedAt);
    const label = Number.isNaN(time.getTime()) ? '' : time.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
    const counts = { added: '新增', updated: '更新', deleted: '删除', duplicates: '重复' };
    const conflicts = Number(result.conflicts);
    const batches = result.batches > 1 ? ` · 共 ${Number(result.batches)} 批` : '';
    return `<section class="mobile-sync-result" role="status">
      <div class="mobile-sync-result-head">
        <span class="mobile-sync-success-check" aria-hidden="true">${conflicts ? '!' : '✓'}</span>
        <div><strong>${conflicts ? '部分记录需核对' : '本次配对已同步'}</strong>
          <p>${escapeHtml(result.deviceName || '安卓手机')} · ${escapeHtml(label)}${batches}</p></div>
      </div>
      <div class="mobile-sync-counts">${Object.entries(counts).map(([key, title]) =>
        `<div><b>${Number(summary[key]) || 0}</b><span>${title}</span></div>`).join('')}</div>
      ${conflicts > 0
        ? `<p class="mobile-sync-conflicts">${conflicts} 项修改存在差异，请在手机「待确认」中核对。</p>`
        : '<p class="mobile-sync-result-note">请在手机上确认所有批次已完成，再关闭窗口。</p>'}
    </section>`;
  }

  function networkPicker(choices, selected, working) {
    if (!choices.length) return '';
    const onlyVirtual = choices.every(item => item.virtual);
    const hint = onlyVirtual
      ? '只检测到虚拟网卡。建议连接 Wi-Fi 或手机热点后重新生成二维码。'
      : choices.some(item => item.virtual && item.address === status.host)
        ? '当前使用虚拟网卡。手机连不上时，可切换到 Wi-Fi 或有线网络。' : '';
    if (choices.length === 1) return hint ? `<p class="mobile-sync-advice">${hint}</p>` : '';
    const options = choices.map(({ address, label, virtual }) => `<option value="${escapeHtml(address)}" ${address === selected ? 'selected' : ''}>${escapeHtml(label)} · ${escapeHtml(address)}${virtual ? '（虚拟）' : ''}</option>`);
    return `<div class="mobile-sync-network">
      <label for="mobile-sync-network">手机所在的网络</label>
      <div>
        <select id="mobile-sync-network" data-native-select ${working ? 'disabled' : ''}>${options.join('')}</select>
        ${status.active ? `<button id="mobile-sync-switch" type="button" class="btn btn-outline btn-sm" data-sync-action="switch" ${working || selected === status.host ? 'disabled' : ''}>切换</button>` : ''}
      </div>
      ${hint ? `<p class="mobile-sync-advice">${hint}</p>` : ''}
    </div>`;
  }

  function inactiveNote() {
    if (action === 'stop') return ['正在停止同步', '正在关闭临时连接…'];
    if (action === 'start') return ['正在生成二维码', '正在连接本机同步服务…'];
    if (failures) return ['连接中断，正在重试', '正在确认上一条操作的结果。'];
    switch (status?.reason) {
      case 'network-changed':
        return status.networkChoices.some(item => !item.virtual)
          ? ['网络已变化', '请使用当前网络重新生成二维码。']
          : ['未连接局域网', '请连接 Wi-Fi、网线或手机热点。'];
      case 'replaced': return ['其他窗口已接管同步', '请回到最新的同步窗口扫码。'];
      case 'book-changed': return ['电脑账本已更换', '请先在手机上备份未同步的记录，再重新配对。'];
      case 'expired': return ['二维码已过期', '请重新生成二维码后再扫码。'];
      case 'interrupted': return ['连接已中断', '请检查网络后重新生成二维码。'];
      default: return ['本次同步已关闭', '点击下方按钮，重新开启临时配对。'];
    }
  }

  function render() {
    const panel = root();
    if (!panelId || !panel) return;
    const working = Boolean(action);
    const choices = status?.networkChoices ?? [];
    const active = !working && !failures && status?.active && status.qrPayload && status.expiresAt > Date.now();
    const helpOpen = panel.querySelector('.mobile-sync-help')?.open;
    const focusId = panel.contains(document.activeElement) ? document.activeElement.id : '';
    if (!choices.some(item => item.address === preferredAddress)) preferredAddress = undefined;
    const selected = preferredAddress || status?.host || choices[0]?.address;
    const network = choices.find(item => item.address === status?.host);
    const [heading, message] = inactiveNote();
    const canStop = Boolean(status?.active);
    const statusText = status?.lastError ? '手机同步未完成' : status?.lastResult ? '已配对' : '等待手机扫码';
    const notice = error || status?.lastError;
    panel.setAttribute('aria-busy', String(working));
    panel.innerHTML = `
      <div class="mobile-sync-layout">
        <section class="mobile-sync-code-column">
          <div class="mobile-sync-code" id="mobile-sync-code">${active
            ? '<canvas id="mobile-sync-qr" role="img" aria-label="临时同步二维码，请用超级账本安卓 App 扫描"></canvas>'
            : `<div class="mobile-sync-qr-empty ${working ? 'is-loading' : ''}" role="status">${qrIcon}<b>${heading}</b><p>${message}</p>
              ${failures ? '<button id="mobile-sync-retry" type="button" class="btn btn-soft btn-sm" data-sync-action="retry">立即重试</button>' : ''}</div>`}
          </div>
          ${active ? `<div class="mobile-sync-state is-active"><i></i><span role="status">${statusText}</span>
            <b id="mobile-sync-countdown" role="timer" aria-label="配对剩余时间">${countdown(status.expiresAt)}</b></div>
            <p class="mobile-sync-code-caption">${escapeHtml(network?.label || '局域网')} · ${escapeHtml(status.host)}</p>
            <button id="mobile-sync-copy" type="button" class="text-btn mobile-sync-copy" data-sync-action="copy">无法扫码？复制配对内容</button>` : ''}
        </section>
        <div class="mobile-sync-guide">
          ${resultMarkup() || `<ol class="mobile-sync-steps">
            <li><span>1</span><div><b>连接同一网络</b><p>手机和电脑连同一 Wi-Fi，或让电脑连接手机热点。</p></div></li>
            <li><span>2</span><div><b>打开安卓 App 扫码</b><p>选择「同步」→「扫一扫，开始同步」。有差异的记录会留在手机上，等你核对。</p></div></li>
          </ol>`}
          ${notice ? `<div class="mobile-sync-error" role="alert">${escapeHtml(notice)}</div>` : ''}
          ${refreshPending ? '<div class="mobile-sync-error" role="status">账本视图刷新失败，正在自动重试。无需重复扫码。</div>' : ''}
          ${networkPicker(choices, selected, working)}
          <details class="mobile-sync-help" ${helpOpen ? 'open' : ''}>
            <summary id="mobile-sync-help">扫码后连接不上怎么办？</summary>
            <p>访客 Wi-Fi 可能隔离设备，可改用手机热点。若 Windows 防火墙阻止连接，请使用随附工具允许超级账本接收本地网络连接。</p>
            <p>无需开启公网端口或关闭防火墙。</p>
            ${desktop?.enableMobileSyncNetwork ? `<button id="mobile-sync-network-permission" type="button" class="btn btn-outline btn-sm" data-sync-action="network-permission" ${networkWorking ? 'disabled' : ''}>${networkWorking ? '正在等待 Windows 授权…' : '允许局域网连接'}</button>
              <small>需要 Windows 管理员授权，仅放行超级账本的本地网络连接。</small>` : ''}
          </details>
          ${desktop?.openMobileFiles ? '<button id="mobile-sync-install" type="button" class="text-btn mobile-sync-install" data-sync-action="install">获取安卓安装包</button>' : ''}
        </div>
      </div>
      <div class="mobile-sync-footer">
        <div><span class="mobile-sync-lock"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 6v2"/></svg></span>
          <span>局域网加密传输<br><small>关闭窗口即停止配对</small></span></div>
        <button id="mobile-sync-toggle" type="button" class="btn ${canStop ? 'btn-outline' : 'btn-primary'}" data-sync-action="${canStop ? 'stop' : 'start'}" ${working ? 'disabled' : ''}>${working ? '请稍候…' : canStop ? '停止本次同步' : '生成同步二维码'}</button>
      </div>`;
    clearInterval(countdownTimer);
    if (active) {
      drawQr();
      countdownTimer = setInterval(updateCountdown, 1000);
    }
    if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
  }

  function updateCountdown() {
    const element = document.getElementById('mobile-sync-countdown');
    if (!isOpen() || !status?.active || !element) return;
    if (status.expiresAt <= Date.now()) {
      // Keep the final scheduled status read to catch a last-second sync.
      status = { ...status, active: false, reason: 'expired', qrPayload: null };
      render();
    } else {
      element.textContent = countdown(status.expiresAt);
    }
  }

  function schedulePoll(token, force = false) {
    if (!isCurrent(token)) return;
    // WSL/VPN interfaces can remain up after the real Wi-Fi disconnects.
    // Keep discovering interfaces, but never silently start a new listener.
    const waitingForNetwork = status?.reason === 'network-changed' && !status.networkChoices.some(item => !item.virtual);
    if (!force && !status?.active && !waitingForNetwork && !failures && !refreshPending) return;
    const delay = Math.min(15000, 2000 * 2 ** Math.max(failures, refreshPending ? 1 : 0));
    pollTimer = setTimeout(() => poll(token), delay);
  }

  async function refreshResult(token, force = false) {
    const key = status?.lastResult && JSON.stringify(status.lastResult);
    if (!force && !refreshPending && (!key || key === lastResultKey)) return;
    // A read failure does not mean the phone is disconnected. Retry only
    // the local read; keep the valid QR and the server's acknowledgement.
    let failed;
    try { failed = await refresh() === false; } catch { failed = true; }
    if (!isCurrent(token)) return;
    if (!failed) lastResultKey = key;
    if (refreshPending === failed) return;
    refreshPending = failed;
    if (!action) render();
  }

  async function poll(token) {
    if (!isCurrent(token) || polling === token) return;
    polling = token;
    try {
      const next = await request('status', panelId);
      if (!isCurrent(token)) return;
      const changed = failures > 0 || JSON.stringify(next) !== JSON.stringify(status);
      const bookChanged = next.reason === 'book-changed' && status?.reason !== next.reason;
      failures = 0;
      status = next;
      if (status.reason === 'network-changed') error = '';
      if (changed) render();
      await refreshResult(token, bookChanged);
    } catch {
      if (isCurrent(token) && ++failures === 1) render();
    } finally {
      if (polling === token) polling = undefined;
      schedulePoll(token);
    }
  }

  async function changeSession(endpoint, address) {
    const token = ++generation;
    clearTimeout(pollTimer);
    action = endpoint;
    failures = 0;
    error = '';
    render();
    try {
      const next = await mutate(endpoint, address ? { address } : {});
      if (!isCurrent(token)) return;
      status = next;
      if (endpoint === 'start') {
        lastResultKey = '';
        preferredAddress = status.host;
      }
      await refreshResult(token);
    } catch (failure) {
      if (!isCurrent(token)) return;
      if (failure.status) {
        error = failure.message;
        // A failed switch may already have closed the previous listener.
        if (endpoint === 'start') {
          status = null;
          preferredAddress = undefined;
          try {
            const next = await request('status', panelId);
            if (!isCurrent(token)) return;
            status = next;
            if (status.reason === 'network-changed') error = '';
          } catch { if (isCurrent(token)) failures = 1; }
        }
      } else failures = 1;
    } finally {
      if (isCurrent(token)) {
        action = '';
        render();
        schedulePoll(token, Boolean(error));
      }
    }
  }

  async function handleAction(event) {
    const choice = event.target.closest('[data-sync-action]')?.dataset.syncAction;
    if (!choice || action) return;
    if (choice === 'start' || choice === 'switch') return changeSession('start', document.getElementById('mobile-sync-network')?.value);
    if (choice === 'stop') return changeSession('stop');
    if (choice === 'retry' && failures) {
      clearTimeout(pollTimer);
      return poll(generation);
    }
    if (choice === 'copy') return copyPairing();
    if (choice === 'network-permission' && networkWorking) return;
    const id = panelId;
    try {
      if (choice === 'install') {
        await desktop.openMobileFiles();
        if (panelId === id) toast('已打开安装包文件夹，将 APK 传到手机后安装');
      }
      if (choice === 'network-permission') {
        networkWorking = true;
        error = '';
        render();
        await desktop.enableMobileSyncNetwork();
        if (panelId === id) toast('局域网连接设置已完成，请用手机重新扫码');
      }
    } catch (failure) {
      if (panelId === id) { error = failure.message; render(); }
    } finally {
      if (choice === 'network-permission') {
        networkWorking = false;
        if (isOpen()) render();
      }
    }
  }

  async function copyPairing() {
    const payload = status?.qrPayload;
    const valid = () => isOpen() && !action && !failures && status?.active && status.qrPayload === payload && status.expiresAt > Date.now();
    if (!payload || !valid()) return;
    try {
      await navigator.clipboard.writeText(payload);
      if (valid()) toast('已复制临时配对内容，请在手机 App 中粘贴');
    }
    catch {
      const panel = root();
      if (!valid()) return;
      let input = document.getElementById('mobile-sync-pairing-text');
      if (!input) {
        const label = document.createElement('label');
        label.className = 'mobile-sync-manual';
        label.textContent = '复制以下临时配对内容，在手机 App 中粘贴（请勿分享给他人）';
        input = document.createElement('textarea');
        input.id = 'mobile-sync-pairing-text'; input.readOnly = true; input.rows = 3;
        label.appendChild(input); panel.appendChild(label);
      }
      input.value = payload; input.focus(); input.select();
    }
  }

  function onModalClosed(refreshLedger = true) {
    if (!panelId) return;
    generation++;
    clearTimeout(pollTimer);
    clearInterval(countdownTimer);
    // Read after the stop barrier to catch a last-second phone write or a
    // change in the book identity even if nobody scanned the QR.
    const stopped = mutate('stop', {}, true);
    panelId = null;
    status = null;
    void stopped.catch(() => {
      if (refreshLedger && !panelId) toast('未确认配对已关闭，请检查本机连接。临时二维码到期后自动失效。');
    }).then(async () => {
      if (refreshLedger && await refresh() === false) toast('刷新账本失败，请检查本机连接。');
    }).catch(() => toast('刷新账本失败，请检查本机连接。'));
  }

  function open() {
    if (isOpen()) return;
    modal('手机扫码同步', '首次连接会合并两端账本。请勿分享二维码或配对内容。', '<div id="mobile-sync-panel"></div>', true);
    panelId = crypto.randomUUID();
    preferredAddress = undefined;
    refreshPending = false;
    root().onclick = handleAction;
    root().onchange = event => {
      if (event.target.id !== 'mobile-sync-network') return;
      preferredAddress = event.target.value;
      const button = document.getElementById('mobile-sync-switch');
      if (button) button.disabled = preferredAddress === status?.host;
    };
    document.querySelector('.modal')?.classList.add('mobile-sync-modal');
    return changeSession('start');
  }

  window.addEventListener('beforeunload', () => onModalClosed(false));
  return { open, onModalClosed, isOpen };
}
