/* Reach Studio — local console for Agent-Reach.
 * Dependency-free TypeScript compiled with esbuild to web/dist/app.js.
 */

type Json = any;

interface ExploreState {
  channel: string;
  action: string;
  params: Record<string, string>;
  backend: string;
  jobId: string | null;
  result: Json | null;
  error: string | null;
  running: boolean;
  filter: string;
  sort: string;
}

interface WatchForm {
  id: string;
  name: string;
  channel: string;
  action: string;
  params: Record<string, string>;
  backend: string;
  daily_at: string;
  webhook: string;
  error: string | null;
  saving: boolean;
}

const state: {
  view: string;
  overview: Json | null;
  catalog: Json | null;
  catalogError: string | null;
  watches: Json[];
  history: Json[];
  explore: ExploreState;
  watchForm: WatchForm | null;
  runs: Record<string, Json[] | undefined>;
  jobs: Record<string, Json>;
  toasts: { id: number; msg: string; kind: string }[];
  palette: { open: boolean; query: string; index: number };
} = {
  view: 'overview',
  overview: null,
  catalog: null,
  catalogError: null,
  watches: [],
  history: [],
  explore: { channel: '', action: '', params: {}, backend: '', jobId: null, result: null, error: null, running: false, filter: '', sort: 'default' },
  watchForm: null,
  runs: {},
  jobs: {},
  toasts: [],
  palette: { open: false, query: '', index: 0 },
};

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document): T | null =>
  root.querySelector(sel) as T | null;

const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string),
  );

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const verLabel = (v: unknown): string => {
  const s = String(v ?? '');
  if (!s) return '…';
  return s.startsWith('v') ? s : 'v' + s;
};

const INSTALL_LINE = '帮我安装 Agent Reach：https://raw.githubusercontent.com/Panniantong/Agent-Reach/main/docs/install.md';
const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || '');

const VIEWS = ['overview', 'channels', 'explore', 'watches', 'settings'];
function viewFromHash(): string {
  const h = (location.hash || '').replace(/^#\/?/, '');
  return VIEWS.includes(h) ? h : 'overview';
}
function go(view: string): void {
  state.view = view;
  if (location.hash !== '#/' + view) history.replaceState(null, '', '#/' + view);
}

async function api(method: string, path: string, body?: unknown): Promise<Json> {
  const res = await fetch(path, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data: Json = null;
  try {
    data = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) throw new Error((data && data.error) || `HTTP ${res.status}`);
  return data;
}

// ── toasts & job panel ──────────────────────────────────────────────────────

let toastSeq = 0;
function toast(msg: string, kind = 'info'): void {
  const id = ++toastSeq;
  state.toasts.push({ id, msg, kind });
  renderToasts();
  setTimeout(() => {
    state.toasts = state.toasts.filter((t) => t.id !== id);
    renderToasts();
  }, 4600);
}

function renderToasts(): void {
  const box = $('#toasts');
  if (!box) return;
  box.innerHTML = state.toasts
    .map((t) => `<div class="toast toast-${esc(t.kind)}">${esc(t.msg)}</div>`)
    .join('');
}

function renderJobPanel(): void {
  const box = $('#jobpanel');
  if (!box) return;
  const jobs = Object.values(state.jobs)
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .slice(0, 4);
  if (!jobs.length) {
    box.innerHTML = '';
    return;
  }
  box.innerHTML = jobs
    .map((j) => {
      const running = j.status === 'running';
      const icon = running ? '<span class="spinner"></span>' : j.status === 'done' ? '✓' : '✕';
      const cls = running ? 'running' : j.status === 'done' ? 'ok' : 'err';
      const err = j.error ? ` — ${esc(String(j.error).slice(0, 140))}` : '';
      return `<div class="job job-${cls}"><span class="job-ic">${icon}</span><span class="job-label">${esc(j.label)}</span>${running ? '' : err}</div>`;
    })
    .join('');
}

async function pollJob(id: string, onDone?: (job: Json) => void): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < 21 * 60 * 1000) {
    await sleep(700);
    try {
      const job = await api('GET', `/api/jobs/${id}`);
      state.jobs[id] = job;
      renderJobPanel();
      if (job.status !== 'running') {
        onDone?.(job);
        return;
      }
    } catch (e) {
      state.jobs[id] = { ...state.jobs[id], status: 'error', error: (e as Error).message };
      renderJobPanel();
      return;
    }
  }
}

async function startJob(path: string, body: Json, onDone?: (job: Json) => void): Promise<void> {
  try {
    const job = await api('POST', path, body);
    state.jobs[job.id] = job;
    renderJobPanel();
    void pollJob(job.id, onDone);
  } catch (e) {
    toast((e as Error).message || '请求失败', 'err');
  }
}

// ── data loaders ────────────────────────────────────────────────────────────

async function loadOverview(): Promise<void> {
  try {
    state.overview = await api('GET', '/api/overview');
  } catch (e) {
    toast('加载总览失败：' + (e as Error).message, 'err');
  }
}

async function loadCatalog(force = false): Promise<void> {
  try {
    state.catalog = await api('GET', '/api/catalog' + (force ? '?refresh=1' : ''));
    state.catalogError = null;
  } catch (e) {
    state.catalogError = (e as Error).message;
  }
}

async function loadWatches(): Promise<void> {
  try {
    const res = await api('GET', '/api/watches');
    state.watches = res.watches || [];
  } catch (e) {
    toast('加载监控失败：' + (e as Error).message, 'err');
  }
}

async function refreshAll(): Promise<void> {
  await loadOverview();
  const reachFound = state.overview?.reach?.found;
  if (reachFound) {
    await Promise.all([loadCatalog(), loadWatches()]);
  } else {
    await loadWatches();
  }
  render();
}

// ── shared render helpers ───────────────────────────────────────────────────

const ICONS: Record<string, string> = {
  overview:
    '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/></svg>',
  channels:
    '<svg viewBox="0 0 24 24"><path d="M12 3 3 7.5 12 12l9-4.5L12 3Z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16.5 9 4.5 9-4.5"/></svg>',
  explore:
    '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  watches:
    '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/></svg>',
  settings:
    '<svg viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 5v6h-6"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 5v14l11-7L7 5Z"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>',
};

function levelBadge(level: string): string {
  const map: Record<string, string> = { default: '默认', optional: '可选', experimental: '实验' };
  return `<span class="lvl lvl-${esc(level)}">${esc(map[level] || level)}</span>`;
}

const STATUS_META: Record<string, [string, string]> = {
  ready: ['正常', 'ok'],
  search_ready: ['搜索正常', 'ok'],
  unverified: ['未实测', 'muted'],
  not_added: ['未添加', 'dim'],
  needs_setup: ['需补装', 'warn'],
  needs_login: ['需登录', 'warn'],
  cooldown: ['限流冷却', 'warn'],
  needs_user_action: ['需人工处理', 'err'],
  broken: ['实测失败', 'err'],
};

function statusPill(status: string): string {
  const [label, cls] = STATUS_META[status] || [status || '未知', 'muted'];
  return `<span class="pill pill-${cls}"><i></i>${esc(label)}</span>`;
}

function doctorMap(): Record<string, Json> {
  const map: Record<string, Json> = {};
  const chs: Json[] = state.overview?.doctor?.channels || [];
  for (const c of chs) map[c.channel] = c;
  return map;
}

function catalogChannel(name: string): Json | null {
  const chs: Json[] = state.catalog?.channels || [];
  return chs.find((c) => c.name === name) || null;
}

function fmtTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function relativeTime(iso?: string | null): string {
  if (!iso) return '—';
  const t = new Date(iso).getTime();
  if (isNaN(t)) return '—';
  const diff = Date.now() - t;
  const m = Math.floor(diff / 60000);
  if (m < 1) return '刚刚';
  if (m < 60) return `${m} 分钟前`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} 小时前`;
  return fmtTime(iso);
}

// ── sidebar ─────────────────────────────────────────────────────────────────

const NAV = [
  { id: 'overview', label: '总览' },
  { id: 'channels', label: '渠道' },
  { id: 'explore', label: '探索' },
  { id: 'watches', label: '监控' },
  { id: 'settings', label: '设置' },
];

function renderSidebar(): void {
  const box = $('#sidebar');
  if (!box) return;
  const added = Object.keys(state.overview?.state?.channels || {}).length;
  const watchCount = state.watches.length;
  const badges: Record<string, string> = {
    channels: state.catalog?.channels?.length ? String(state.catalog.channels.length) : '',
    watches: watchCount ? String(watchCount) : '',
  };
  box.innerHTML = `
    <div class="brand">
      <div class="brand-logo">${ICONS.explore}</div>
      <div>
        <div class="brand-name">Reach Studio</div>
        <div class="brand-sub">for Agent-Reach</div>
      </div>
    </div>
    <nav class="nav">
      ${NAV.map(
        (n) => `
        <button class="nav-item ${state.view === n.id ? 'active' : ''}" data-act="nav" data-view="${n.id}">
          <span class="nav-ic">${ICONS[n.id]}</span>
          <span class="nav-label">${n.label}</span>
          ${badges[n.id] ? `<span class="nav-count">${esc(badges[n.id])}</span>` : ''}
        </button>`,
      ).join('')}
    </nav>
    <div class="side-foot">
      <button class="palette-trigger" type="button" data-act="palette-open" title="打开命令面板">
        <span>命令面板</span><kbd>${IS_MAC ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      <div class="side-meta">
        <span class="dot ${added ? 'dot-ok' : 'dot-dim'}"></span>
        ${added ? `已启用 ${added} 个渠道` : '尚未启用渠道'}
      </div>
      <div class="side-note">本地运行 · 数据不出本机</div>
      <div class="side-ver">${esc(verLabel(state.overview?.studio?.version))}</div>
    </div>`;
}

// ── overview ────────────────────────────────────────────────────────────────

function onboarding(reach: Json): string {
  const installLine = INSTALL_LINE;
  return `
    <div class="page-head"><div><h1>总览</h1><p class="sub">把 Agent-Reach 变成看得见、点得动的本地控制台。</p></div></div>
    <div class="onboard panel">
      <div class="onboard-badge">第 0 步</div>
      <h2>还没有找到 <code>agent-reach</code> 命令</h2>
      <p class="muted">Reach Studio 是 Agent-Reach 的可视化控制台，本身不抓数据。先在装 Agent-Reach 的那台电脑上把它装好，再回来刷新。</p>
      <div class="onboard-step">
        <div class="step-num">1</div>
        <div class="step-body">
          <div class="step-title">把这句话直接发给你的 AI Agent（推荐）</div>
          <div class="copyline"><code>${esc(installLine)}</code><button class="btn btn-sm" data-act="copy" data-text="${esc(installLine)}">复制</button></div>
        </div>
      </div>
      <div class="onboard-step">
        <div class="step-num">2</div>
        <div class="step-body">
          <div class="step-title">或手动安装 CLI</div>
          <div class="copyline"><code>uv tool install https://github.com/Panniantong/Agent-Reach/releases/latest/download/agent-reach.zip</code><button class="btn btn-sm" data-act="copy" data-text="uv tool install https://github.com/Panniantong/Agent-Reach/releases/latest/download/agent-reach.zip">复制</button></div>
        </div>
      </div>
      <div class="onboard-actions">
        <button class="btn btn-primary" data-act="recheck">重新检测</button>
        <a class="btn btn-ghost" href="https://github.com/Panniantong/Agent-Reach" target="_blank" rel="noopener">打开 Agent-Reach 仓库 ↗</a>
      </div>
      ${reach?.path ? `<p class="muted small">上次看到的路径：${esc(reach.path)}</p>` : ''}
    </div>`;
}

function viewOverview(): string {
  const ov = state.overview;
  if (!ov) return `<div class="page-head"><h1>总览</h1></div><div class="empty">加载中…</div>`;
  if (!ov.reach?.found) return onboarding(ov.reach || {});

  const doc = ov.doctor;
  const docChs: Json[] = doc?.channels || [];
  const stateChs = Object.keys(ov.state?.channels || {});
  let readyCount = 0;
  let attention = 0;
  for (const c of docChs) {
    if (c.status === 'ready' || c.status === 'search_ready') readyCount++;
    if (['needs_setup', 'needs_login', 'broken', 'needs_user_action', 'cooldown'].includes(c.status)) attention++;
  }
  const total = docChs.length || state.catalog?.channels?.length || 0;
  const ws = ov.watch_stats || { total: 0, new_last_24h: 0, failing: 0 };

  const cards = (docChs.length ? docChs : (state.catalog?.channels || []).map((c: Json) => ({ channel: c.name, level: c.level, status: 'unverified' })))
    .map((dc: Json) => {
      const spec = catalogChannel(dc.channel);
      const firstAction = spec?.actions?.[0]?.name || '';
      const problems: string[] = dc.problems || [];
      return `
      <div class="chan-card">
        <div class="chan-top">
          <div class="chan-title"><span class="chan-name">${esc(dc.channel)}</span>${levelBadge(dc.level || 'default')}</div>
          ${statusPill(dc.status)}
        </div>
        <div class="chan-desc">${esc(spec?.description || '')}</div>
        ${problems.length ? `<div class="chan-problem">${esc(problems[0])}</div>` : ''}
        <div class="chan-actions">
          <button class="btn btn-sm" data-act="check" data-channel="${esc(dc.channel)}">实测</button>
          ${firstAction ? `<button class="btn btn-sm btn-ghost" data-act="go-explore" data-channel="${esc(dc.channel)}" data-action="${esc(firstAction)}">打开 →</button>` : ''}
        </div>
      </div>`;
    })
    .join('');

  const recent = state.history.slice(0, 5);

  return `
    <div class="page-head">
      <div><h1>总览</h1><p class="sub">Agent-Reach <span class="mono">${esc(verLabel(ov.reach.version))}</span> · ${esc(ov.reach.install_method || 'local')}</p></div>
      <div class="head-actions">
        <button class="btn" data-act="run-doctor">${ICONS.refresh}<span>刷新体检</span></button>
      </div>
    </div>

    ${ov.doctor_error ? `<div class="banner banner-err">体检失败：${esc(ov.doctor_error)}</div>` : ''}

    <div class="stats">
      <div class="stat">
        <div class="stat-label">已启用渠道</div>
        <div class="stat-value">${stateChs.length}<span class="stat-sub">/ ${total}</span></div>
      </div>
      <div class="stat">
        <div class="stat-label">实测就绪</div>
        <div class="stat-value ok">${readyCount}<span class="stat-sub">/ ${total}</span></div>
      </div>
      <div class="stat">
        <div class="stat-label">待处理</div>
        <div class="stat-value ${attention ? 'warn' : ''}">${attention}</div>
      </div>
      <div class="stat">
        <div class="stat-label">监控任务</div>
        <div class="stat-value">${ws.total}<span class="stat-sub">24h 新增 ${ws.new_last_24h}</span></div>
      </div>
    </div>

    <div class="section-head"><h2>渠道</h2><span class="muted small">先「实测」确认真的能用；未添加的渠道到「渠道」页启用</span></div>
    <div class="chan-grid">${cards || '<div class="empty">暂无渠道数据</div>'}</div>

    <div class="section-head"><h2>最近查询</h2><span class="muted small">来自「探索」</span></div>
    ${
      recent.length
        ? `<div class="recent-list">${recent
            .map(
              (r: Json) => `
          <button class="recent-row" data-act="open-recent" data-idx="${state.history.indexOf(r)}">
            <span class="pill ${r.ok ? 'pill-ok' : 'pill-err'}"><i></i>${r.ok ? r.count + ' 条' : '失败'}</span>
            <span class="recent-q">${esc(r.channel)} ${esc(r.action)}${Object.entries(r.params || {}).map(([k, v]) => ` · ${k}=${v}`).join('')}</span>
            <span class="recent-time">${esc(relativeTime(r.at))}</span>
          </button>`,
            )
            .join('')}</div>`
        : `<div class="empty small">还没有查询记录，去「探索」跑一条试试。</div>`
    }`;
}

// ── channels ────────────────────────────────────────────────────────────────

function viewChannels(): string {
  if (!state.catalog) {
    return `<div class="page-head"><h1>渠道</h1></div>
      <div class="panel"><p class="muted">读取渠道目录失败：${esc(state.catalogError || '请先安装 Agent-Reach')}</p>
      <button class="btn btn-primary" data-act="recheck">重试</button></div>`;
  }
  const dm = doctorMap();
  const chs: Json[] = state.catalog.channels;
  const html = chs
    .map((c: Json) => {
      const d = dm[c.name] || { status: 'unverified' };
      const isAdded = d.status !== 'not_added' && c.name in (state.overview?.state?.channels || {});
      const login = c.login;
      const actions = (c.actions || [])
        .map(
          (a: Json) => `
          <div class="action-row">
            <div class="action-info">
              <div class="action-name">${esc(a.name)} <span class="muted">${esc(a.help || '')}</span></div>
              <code class="usage">${esc(a.usage || '')}</code>
            </div>
            <button class="btn btn-sm" data-act="go-explore" data-channel="${esc(c.name)}" data-action="${esc(a.name)}">运行 →</button>
          </div>`,
        )
        .join('');
      const problems: string[] = d.problems || [];
      return `
      <div class="panel chan-panel">
        <div class="chan-panel-head">
          <div>
            <div class="chan-title"><span class="chan-name big">${esc(c.name)}</span>${levelBadge(c.level)}${statusPill(d.status)}</div>
            <p class="chan-desc">${esc(c.description || '')}</p>
          </div>
          <div class="chan-panel-actions">
            <button class="btn btn-sm" data-act="check" data-channel="${esc(c.name)}">实测</button>
            ${
              isAdded
                ? `<button class="btn btn-sm btn-danger-ghost" data-act="remove-channel" data-channel="${esc(c.name)}">移除</button>`
                : `<button class="btn btn-sm btn-primary" data-act="add-channel" data-channel="${esc(c.name)}">启用</button>`
            }
          </div>
        </div>
        ${problems.length ? `<ul class="problems">${problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
        ${d.hint ? `<code class="hint-line">${esc(d.hint)}</code>` : ''}
        ${
          login
            ? `<div class="login-row">
                <span class="muted small">需要登录（只读，登录态只在本机）</span>
                <code class="login-cmd">agent-reach login ${esc(c.name)}</code>
                <button class="btn btn-sm" data-act="copy" data-text="agent-reach login ${esc(c.name)}">复制</button>
                <button class="btn btn-sm btn-ghost" data-act="open-terminal" data-channel="${esc(c.name)}">在终端中打开</button>
              </div>`
            : `<div class="login-row"><span class="pill pill-muted"><i></i>无需登录</span></div>`
        }
        <div class="actions-list">${actions}</div>
      </div>`;
    })
    .join('');
  return `
    <div class="page-head">
      <div><h1>渠道</h1><p class="sub">${chs.length} 个渠道 · 数据目录 <span class="mono">~/.agent-reach</span></p></div>
      <div class="head-actions"><button class="btn" data-act="refresh-catalog">${ICONS.refresh}<span>刷新目录</span></button></div>
    </div>
    ${html}`;
}

// ── explore ─────────────────────────────────────────────────────────────────

function actionOf(ch: Json | null, actionName: string): Json | null {
  if (!ch) return null;
  const acts: Json[] = ch.actions || [];
  return acts.find((a) => a.name === actionName) || null;
}

function paramsFormHTML(
  act: Json | null,
  params: Record<string, string>,
  idPrefix: string,
): string {
  if (!act) return '';
  return (act.params || [])
    .map((p: Json) => {
      const id = `${idPrefix}${p.name}`;
      const label = `${esc(p.name)}${p.required ? ' *' : ''}`;
      const ph = p.help ? esc(p.help) : '';
      const val = esc(params[p.name] ?? '');
      return `<label class="field">
        <span class="field-label">${label}<span class="field-help">${ph}</span></span>
        <input class="input" id="${esc(id)}" data-param="${esc(p.name)}" data-prefix="${esc(idPrefix)}" type="text" value="${val}" placeholder="${ph}" autocomplete="off" spellcheck="false" />
      </label>`;
    })
    .join('');
}

function backendSelectHTML(act: Json | null, value: string, id: string): string {
  const backends: string[] = act?.backends || [];
  if (!backends.length) return '';
  const hasPublic = act?.public_web !== null && act?.public_web !== undefined && Array.isArray(act.public_web);
  const opts = [`<option value="">自动（推荐）</option>`]
    .concat(backends.map((b) => `<option value="${esc(b)}" ${value === b ? 'selected' : ''}>${esc(b)}</option>`))
    .concat(hasPublic ? [`<option value="public-web" ${value === 'public-web' ? 'selected' : ''}>public-web（仅公开网页）</option>`] : [])
    .join('');
  return `<label class="field"><span class="field-label">后端<span class="field-help">留空让 Agent-Reach 自己挑</span></span>
    <select class="input" id="${esc(id)}" data-backend-select="1">${opts}</select></label>`;
}

function emptyResultHint(): string {
  return `<div class="result-empty">
      <div class="result-empty-ic">${ICONS.explore}</div>
      <div class="result-empty-title">在这里看结果</div>
      <div class="muted small">选一个渠道和动作，填好参数，点「运行」。第一次跑某个渠道可能比较慢（要启动共享浏览器或完成登录）。</div>
    </div>`;
}

function fmtStamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

function downloadFile(name: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFileName(s: string): string {
  return String(s || 'result').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'result';
}

function exploreItems(): Json[] {
  return state.explore.result?.envelope?.items || [];
}

function visibleExploreItems(): { it: Json; idx: number }[] {
  const q = (state.explore.filter || '').trim().toLowerCase();
  const out: { it: Json; idx: number }[] = [];
  exploreItems().forEach((it: Json, idx: number) => {
    if (!q) {
      out.push({ it, idx });
      return;
    }
    const hay = [it.title, it.text, it.author, it.url, it.published_at]
      .map((x) => String(x || ''))
      .join(' ')
      .toLowerCase();
    if (hay.includes(q)) out.push({ it, idx });
  });
  const sort = state.explore.sort || 'default';
  if (sort === 'title') {
    out.sort((a, b) => String(a.it.title || '').localeCompare(String(b.it.title || ''), 'zh-Hans-CN'));
  } else if (sort === 'newest') {
    const ts = (it: Json): number => {
      const t = Date.parse(String(it.published_at || ''));
      return isNaN(t) ? -Infinity : t;
    };
    out.sort((a, b) => ts(b.it) - ts(a.it));
  }
  return out;
}

function exploreItemHTML(it: Json, i: number): string {
  return `<article class="item">
      <div class="item-index">${i + 1}</div>
      <div class="item-body">
        <div class="item-title">${
          it.url
            ? `<a href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">${esc(it.title || it.url)}</a>`
            : esc(it.title || '(无标题)')
        }</div>
        ${it.author || it.published_at ? `<div class="item-meta">${it.author ? esc(it.author) : ''}${it.author && it.published_at ? ' · ' : ''}${it.published_at ? esc(it.published_at) : ''}</div>` : ''}
        ${it.text ? `<div class="item-text">${esc(it.text)}</div>` : ''}
        ${it.url ? `<div class="item-url">${esc(it.url)}</div>` : ''}
        <div class="item-actions">
          <button class="btn btn-sm btn-ghost" type="button" data-act="copy-item" data-idx="${i}">复制标题和链接</button>
        </div>
      </div>
    </article>`;
}

function exploreItemsHTML(): string {
  if (!exploreItems().length) return `<div class="empty small">这次查询没有返回条目。</div>`;
  const vis = visibleExploreItems();
  if (!vis.length) return `<div class="empty small">没有匹配「${esc(state.explore.filter)}」的条目。</div>`;
  return vis.map(({ it, idx }) => exploreItemHTML(it, idx)).join('');
}

function applyExploreFilter(): void {
  const box = $('#ex-items');
  if (box) box.innerHTML = exploreItemsHTML();
  const count = $('#ex-count');
  if (count) count.textContent = `${visibleExploreItems().length} / ${exploreItems().length} 条`;
}

function csvCell(v: unknown): string {
  let s = String(v ?? '');
  // Guard against spreadsheet formula injection when the file is opened in Excel / Numbers.
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

function exportExploreCSV(): void {
  const ex = state.explore;
  const rows = visibleExploreItems().map(({ it }) =>
    [it.title, it.url, it.author, it.published_at, it.text].map(csvCell).join(','),
  );
  const csv = '\ufeff' + ['"标题","链接","作者","发布时间","正文"'].concat(rows).join('\r\n') + '\r\n';
  downloadFile(
    `reach-studio-${safeFileName(ex.channel)}-${safeFileName(ex.action)}-${fmtStamp()}.csv`,
    csv,
    'text/csv;charset=utf-8',
  );
  toast(`已导出 ${rows.length} 条 CSV`, 'ok');
}

function mdEscape(s: unknown): string {
  return String(s ?? '')
    .replace(/([\\\[\]])/g, '\\$1')
    .replace(/\s*\n+\s*/g, ' ');
}

function exportExploreMD(): void {
  const ex = state.explore;
  const items = visibleExploreItems();
  const lines: string[] = [`# ${ex.channel} · ${ex.action} 结果`, ''];
  lines.push(`- 导出时间：${new Date().toLocaleString()}`);
  lines.push(`- 条数：${items.length}${ex.filter ? `（当前筛选：${ex.filter}）` : ''}`);
  lines.push('');
  items.forEach(({ it }, n) => {
    const title = mdEscape(it.title || it.url || '(无标题)');
    lines.push(`${n + 1}. ${it.url ? `[${title}](${it.url})` : title}`);
    const meta = [it.author, it.published_at].filter(Boolean).join(' · ');
    if (meta) lines.push(`   - ${meta}`);
    if (it.text) lines.push(`   > ${mdEscape(it.text)}`);
    lines.push('');
  });
  downloadFile(
    `reach-studio-${safeFileName(ex.channel)}-${safeFileName(ex.action)}-${fmtStamp()}.md`,
    lines.join('\n'),
    'text/markdown;charset=utf-8',
  );
  toast(`已导出 ${items.length} 条 Markdown`, 'ok');
}

// Maps Agent-Reach error codes / messages to a concrete next step. Unknown
// errors keep the original message and hint only.
function errorFixHTML(env: Json): string {
  const code = String(env?.error?.code || '');
  const msg = String(env?.error?.message || '');
  const hint = String(env?.error?.hint || '');
  const channel = String(env?.channel || state.explore.channel || '');
  const text = `${code} ${msg} ${hint}`.toLowerCase();
  if (/login|log in|logged|sign in|cookie|unauthor|credential|not authenticated|登录|未授权|凭据/.test(text)) {
    return `<div class="err-fix"><span>通常是这个渠道还没登录。</span><button class="btn btn-sm btn-primary" type="button" data-act="open-terminal" data-channel="${esc(channel)}">打开登录窗口</button></div>`;
  }
  if (/setup|not installed|missing|depend|command not found|未安装|未启用|缺少|依赖/.test(text)) {
    return `<div class="err-fix"><span>这个渠道还没准备好。</span><button class="btn btn-sm btn-primary" type="button" data-act="add-channel" data-channel="${esc(channel)}">一键启用 / 修复</button></div>`;
  }
  if (/rate.?limit|too many requests|throttl|限流|太频繁|频繁/.test(text)) {
    return `<div class="err-fix"><span>被目标平台限流了：等几分钟再试，或把查询范围调小。</span></div>`;
  }
  if (/timeout|timed out|deadline exceeded|超时/.test(text)) {
    return `<div class="err-fix"><span>这次运行超时了：可以少查一点，或稍后重试。</span></div>`;
  }
  return '';
}

function runResultHTML(res: Json | null, error: string | null): string {
  if (error) return `<div class="panel error-panel"><div class="err-code">运行失败</div><div class="err-msg">${esc(error)}</div></div>`;
  if (!res) return emptyResultHint();
  const env = res.envelope;
  if (!env) return `<div class="panel error-panel"><div class="err-msg">没有拿到 JSON 结果</div></div>`;
  const items: Json[] = env.items || [];
  const err = env.error;
  const header = `
    <div class="result-head">
      <div class="result-meta">
        <span class="pill ${env.ok ? 'pill-ok' : 'pill-err'}"><i></i>${env.ok ? '成功' : esc(err?.code || '失败')}</span>
        <span class="muted small">${esc(env.channel || '')} · ${esc(env.action || '')}${env.backend ? ' · ' + esc(env.backend) : ''}</span>
      </div>
      <div class="muted small">${items.length} 条 · ${esc(res.elapsed_ms ?? '?')} ms</div>
    </div>`;
  if (!env.ok) {
    return `<div class="panel">
      ${header}
      <div class="error-box">
        <div class="err-code">${esc(err?.code || 'ERROR')}</div>
        <div class="err-msg">${esc(err?.message || 'Agent-Reach 返回了错误')}</div>
        ${err?.hint ? `<div class="err-hint">${esc(err.hint)}</div>` : ''}
        ${errorFixHTML(env)}
      </div>
    </div>`;
  }
  let body: string;
  if (!items.length) {
    body = `<div class="items" id="ex-items">${exploreItemsHTML()}</div>`;
  } else {
    const vis = visibleExploreItems().length;
    const sort = state.explore.sort || 'default';
    body = `<div class="result-tools">
        <input class="input result-filter" id="ex-filter" type="search" placeholder="筛选：标题 / 作者 / 正文" value="${esc(state.explore.filter)}" autocomplete="off" spellcheck="false" />
        <select class="input result-sort" id="ex-sort" title="排序方式" aria-label="排序方式">
          <option value="default" ${sort === 'default' ? 'selected' : ''}>默认排序</option>
          <option value="newest" ${sort === 'newest' ? 'selected' : ''}>最新发布</option>
          <option value="title" ${sort === 'title' ? 'selected' : ''}>标题 A→Z</option>
        </select>
        <span class="muted small" id="ex-count">${vis} / ${items.length} 条</span>
        <div class="result-tools-actions">
          <button class="btn btn-sm" type="button" data-act="open-all-links">新标签页打开全部</button>
          <button class="btn btn-sm" type="button" data-act="copy-all-links">复制全部链接</button>
          <button class="btn btn-sm" type="button" data-act="export-csv">导出 CSV</button>
          <button class="btn btn-sm" type="button" data-act="export-md">导出 Markdown</button>
        </div>
      </div>
      <div class="items" id="ex-items">${exploreItemsHTML()}</div>`;
  }
  return `<div class="panel result-panel">${header}${body}</div>`;
}

function viewExplore(): string {
  const cat = state.catalog;
  if (!cat) {
    return `<div class="page-head"><h1>探索</h1></div><div class="panel"><p class="muted">需要先安装并启用 Agent-Reach。</p><button class="btn btn-primary" data-act="recheck">重新检测</button></div>`;
  }
  const ex = state.explore;
  const chs: Json[] = cat.channels;
  if (!ex.channel || !chs.find((c) => c.name === ex.channel)) {
    ex.channel = chs[0]?.name || '';
    ex.action = chs[0]?.actions?.[0]?.name || '';
  }
  const ch = catalogChannel(ex.channel);
  const acts: Json[] = ch?.actions || [];
  if (!acts.find((a) => a.name === ex.action)) {
    ex.action = acts[0]?.name || '';
  }
  const act = actionOf(ch, ex.action);
  return `
    <div class="page-head">
      <div><h1>探索</h1><p class="sub">不写命令，直接选渠道跑一次 Agent-Reach。</p></div>
    </div>
    <div class="explore-grid">
      <div class="panel form-panel">
        <label class="field">
          <span class="field-label">渠道</span>
          <select class="input" id="ex-channel">
            ${chs.map((c) => `<option value="${esc(c.name)}" ${c.name === ex.channel ? 'selected' : ''}>${esc(c.name)} — ${esc(c.description || '')}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span class="field-label">动作</span>
          <select class="input" id="ex-action">
            ${acts.map((a) => `<option value="${esc(a.name)}" ${a.name === ex.action ? 'selected' : ''}>${esc(a.name)} — ${esc(a.help || '')}</option>`).join('')}
          </select>
        </label>
        ${act?.usage ? `<code class="usage block">${esc(act.usage)}</code>` : ''}
        ${paramsFormHTML(act, ex.params, 'ex-p-')}
        ${backendSelectHTML(act, ex.backend, 'ex-backend')}
        <div class="form-actions">
          <button class="btn btn-primary" data-act="run-explore" ${ex.running ? 'disabled' : ''}>${ex.running ? '<span class="spinner"></span> 运行中…' : '运行'}</button>
          <button class="btn btn-ghost" data-act="save-as-watch" ${!act ? 'disabled' : ''}>存为监控</button>
        </div>
      </div>
      <div class="explore-result">
        ${runResultHTML(ex.result, ex.error)}
      </div>
    </div>`;
}

// ── watches ─────────────────────────────────────────────────────────────────

function defaultExploreFromWatch(w: Json): void {
  state.explore.channel = w.channel;
  state.explore.action = w.action;
  state.explore.params = { ...(w.params || {}) };
  state.explore.backend = w.backend || '';
  state.explore.result = null;
  state.explore.error = null;
  state.explore.filter = '';
}

function openWatchForm(prefill?: Json): void {
  const ex = state.explore;
  const cat = state.catalog;
  let channel = prefill?.channel || ex.channel || cat?.channels?.[0]?.name || '';
  let action = prefill?.action || ex.action || catalogChannel(channel)?.actions?.[0]?.name || '';
  state.watchForm = {
    id: prefill?.id || '',
    name: prefill?.name || '',
    channel,
    action,
    params: { ...(prefill?.params || ex.params || {}) },
    backend: prefill?.backend || '',
    daily_at: prefill?.daily_at || '09:00',
    webhook: prefill?.webhook || '',
    error: null,
    saving: false,
  };
}

function watchFormHTML(f: WatchForm): string {
  const chs: Json[] = state.catalog?.channels || [];
  const ch = catalogChannel(f.channel);
  const acts: Json[] = ch?.actions || [];
  if (!acts.find((a) => a.name === f.action)) f.action = acts[0]?.name || '';
  const act = actionOf(ch, f.action);
  return `
    <form class="panel watch-form" id="watch-form">
      <div class="panel-title">${f.id ? '编辑监控' : '新建监控'}</div>
      <label class="field">
        <span class="field-label">名称</span>
        <input class="input" id="wf-name" type="text" value="${esc(f.name)}" placeholder="例如：小红书 · AI 编程 选题雷达" />
      </label>
      <div class="field-row">
        <label class="field">
          <span class="field-label">渠道</span>
          <select class="input" id="wf-channel">
            ${chs.map((c) => `<option value="${esc(c.name)}" ${c.name === f.channel ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span class="field-label">动作</span>
          <select class="input" id="wf-action">
            ${acts.map((a) => `<option value="${esc(a.name)}" ${a.name === f.action ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}
          </select>
        </label>
      </div>
      ${paramsFormHTML(act, f.params, 'wf-p-')}
      <div class="field-row">
        <label class="field">
          <span class="field-label">每天运行时间<span class="field-help">留空 = 只手动运行</span></span>
          <input class="input" id="wf-daily" type="time" value="${esc(f.daily_at)}" />
        </label>
        <div class="field">
          <span class="field-label">Webhook<span class="field-help">可选：每行一个，飞书 / 钉钉 / 通用</span></span>
          <div class="input-row input-row-top">
            <textarea class="input" id="wf-webhook" rows="2" placeholder="https://open.feishu.cn/open-apis/bot/v2/hook/...">${esc(f.webhook)}</textarea>
            <button class="btn btn-sm" type="button" data-act="test-webhook">发测试</button>
          </div>
        </div>
      </div>
      ${f.error ? `<div class="banner banner-err">${esc(f.error)}</div>` : ''}
      <div class="form-actions">
        <button class="btn btn-primary" type="submit" ${f.saving ? 'disabled' : ''}>${f.saving ? '保存中…' : '保存监控'}</button>
        <button class="btn btn-ghost" type="button" data-act="close-watch-form">取消</button>
      </div>
    </form>`;
}

function runsHTML(watchId: string): string {
  const runs = state.runs[watchId];
  if (runs === undefined) return `<div class="muted small runs-loading">加载历史…</div>`;
  if (!runs.length) return `<div class="muted small runs-empty">还没有运行记录。</div>`;
  return `<div class="runs">${runs
    .map(
      (r: Json) => `
      <div class="run-row">
        <span class="run-time">${esc(fmtTime(r.at))}</span>
        <span class="pill ${r.ok ? 'pill-ok' : 'pill-err'}"><i></i>${r.ok ? r.count + ' 条' : '失败'}</span>
        <span class="run-new">${r.new_count ? `新增 ${r.new_count}` : '无新增'}</span>
        <span class="run-trigger muted small">${r.trigger === 'schedule' ? '定时' : '手动'}</span>
        ${r.error ? `<span class="run-err">${esc(r.error.code)}: ${esc(r.error.message)}</span>` : ''}
        ${
          r.new_items?.length
            ? `<div class="run-items">${r.new_items
                .slice(0, 6)
                .map((it: Json) => `<div class="run-item">• ${it.url ? `<a href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">${esc(it.title || it.url)}</a>` : esc(it.title || it.text || '')}</div>`)
                .join('')}${r.new_items.length > 6 ? `<div class="muted small">… 另有 ${r.new_items.length - 6} 条</div>` : ''}</div>`
            : ''
        }
      </div>`,
    )
    .join('')}</div>`;
}

interface WatchTemplate {
  key: string;
  name: string;
  title: string;
  desc: string;
  channel: string;
  action: string;
  params: Record<string, string>;
  daily_at: string;
}

const TEMPLATE_LABELS: Record<string, string> = {
  xiaohongshu: '小红书',
  bilibili: 'B 站',
  youtube: 'YouTube',
  github: 'GitHub',
  v2ex: 'V2EX',
  web: '全网网页',
  reddit: 'Reddit',
  twitter: 'X / Twitter',
  xueqiu: '雪球',
  xiaoyuzhou: '小宇宙',
  zhihu: '知乎',
  weibo: '微博',
  douyin: '抖音',
  linkedin: 'LinkedIn',
  boss: 'Boss 直聘',
};

const TEMPLATE_KEYWORDS: Record<string, string> = {
  xiaohongshu: 'AI 工具',
  bilibili: 'AI 编程',
  youtube: 'AI agent',
  github: 'agent',
  v2ex: '开源',
  web: 'AI 工具',
  reddit: 'selfhosted',
  twitter: 'AI agents',
  zhihu: 'AI 工具',
  xueqiu: 'AI',
  xiaoyuzhou: 'AI',
};

// Keyword-radar templates only for the channels most people watch first, in
// this order. Everything is looked up in the live catalog from
// `agent-reach channels`, so a template never offers an action the installed
// CLI does not have.
const TEMPLATE_CHANNEL_ORDER = ['xiaohongshu', 'bilibili', 'github', 'web', 'youtube', 'v2ex', 'reddit', 'twitter'];

function watchTemplates(): WatchTemplate[] {
  const chs: Json[] = state.catalog?.channels || [];
  const byName: Record<string, Json> = {};
  for (const c of chs) byName[c.name] = c;
  const out: WatchTemplate[] = [];
  for (const name of TEMPLATE_CHANNEL_ORDER) {
    const c = byName[name];
    if (!c) continue;
    const acts: Json[] = c.actions || [];
    const search = acts.find((a) => /search|query/i.test(String(a.name)));
    const qp = (search?.params || []).find((p: Json) => ['query', 'keyword', 'q'].includes(String(p.name)));
    if (!search || !qp) continue;
    const kw = TEMPLATE_KEYWORDS[name] || 'AI';
    const label = TEMPLATE_LABELS[name] || name;
    out.push({
      key: `kw:${name}`,
      name: `${label} · ${kw} 选题雷达`,
      title: `${label} · ${kw}`,
      desc: '每天搜一次，只报新内容',
      channel: name,
      action: search.name,
      params: { [qp.name]: kw },
      daily_at: '08:30',
    });
  }
  for (const c of chs) {
    const acts: Json[] = c.actions || [];
    const hot = acts.find((a) => /hot|trending|popular|rank|top/i.test(String(a.name)) || /热门|热榜|热搜/.test(String(a.help || '')));
    if (!hot || (hot.params || []).some((p: Json) => p.required)) continue;
    const label = TEMPLATE_LABELS[c.name] || c.name;
    out.push({
      key: `hot:${c.name}`,
      name: `${label} · 每日热榜`,
      title: `${label} · 每日热榜`,
      desc: String(hot.help || '每天看一眼热门，只报新上榜'),
      channel: c.name,
      action: hot.name,
      params: {},
      daily_at: '08:30',
    });
  }
  return out;
}

function templatesHTML(): string {
  const tpls = watchTemplates();
  if (!tpls.length) return '';
  return `<div class="panel templates-panel">
      <div class="panel-title">从模板开始<span class="tpl-sub">点一下自动填好渠道、动作和关键词，保存前都能改</span></div>
      <div class="templates-grid">
        ${tpls
          .map(
            (t) => `<button class="template-card" type="button" data-act="use-template" data-key="${esc(t.key)}">
            <span class="template-title">${esc(t.title)}</span>
            <span class="template-desc">${esc(t.desc)}</span>
            <span class="template-meta">每天 ${esc(t.daily_at)} · ${esc(t.channel)} ${esc(t.action)}</span>
          </button>`,
          )
          .join('')}
      </div>
    </div>`;
}

function viewWatches(): string {
  const wf = state.watchForm;
  const list = state.watches;
  const cards = list.length
    ? list
        .map((w: Json) => {
          const lastOK: boolean | undefined = w.last_ok;
          const statusCls = lastOK === undefined ? 'muted' : lastOK ? 'ok' : 'err';
          const statusTxt = lastOK === undefined ? '还没跑过' : lastOK ? '正常' : '上次失败';
          const params = Object.values(w.params || {}).join(' ');
          const hookCount = String(w.webhook || '')
            .split('\n')
            .filter((x) => x.trim()).length;
          return `
          <div class="panel watch-card">
            <div class="watch-head">
              <div>
                <div class="watch-name">${esc(w.name || w.channel + ' ' + w.action)}</div>
                <div class="watch-q"><span class="mono">${esc(w.channel)} ${esc(w.action)}</span>${params ? ' · ' + esc(params) : ''}${w.backend ? ' · ' + esc(w.backend) : ''}</div>
              </div>
              <div class="watch-sched">
                ${w.daily_at ? `<span class="pill pill-info"><i></i>每天 ${esc(w.daily_at)}</span>` : `<span class="pill pill-muted"><i></i>仅手动</span>`}
                ${hookCount ? `<span class="pill pill-muted"><i></i>Webhook${hookCount > 1 ? ` ×${hookCount}` : ''}</span>` : ''}
              </div>
            </div>
            <div class="watch-stats">
              <span class="pill pill-${statusCls}"><i></i>${statusTxt}</span>
              <span class="muted small">上次 ${esc(relativeTime(w.last_run_at))}</span>
              <span class="muted small">结果 ${w.last_count ?? 0} 条 · 新增 ${w.last_new_count ?? 0}</span>
              ${w.last_error ? `<span class="run-err">${esc(w.last_error)}</span>` : ''}
            </div>
            <div class="watch-actions">
              <button class="btn btn-sm btn-primary" data-act="watch-run" data-id="${esc(w.id)}">${ICONS.play}<span>立即运行</span></button>
              <button class="btn btn-sm" data-act="watch-runs" data-id="${esc(w.id)}">历史</button>
              <button class="btn btn-sm" data-act="watch-edit" data-id="${esc(w.id)}">编辑</button>
              <button class="btn btn-sm" data-act="watch-duplicate" data-id="${esc(w.id)}">复制一份</button>
              <button class="btn btn-sm btn-danger-ghost" data-act="watch-delete" data-id="${esc(w.id)}">删除</button>
            </div>
            ${state.runs[w.id] !== undefined ? `<div class="runs-wrap">${runsHTML(w.id)}</div>` : ''}
          </div>`;
        })
        .join('')
    : `<div class="empty">
        <div class="empty-ic">${ICONS.watches}</div>
        <div class="empty-title">还没有监控任务</div>
        <div class="muted small">把常看的搜索存成监控：每天自动跑，只把新出现的内容列出来，也能推到飞书/钉钉。</div>
      </div>`;

  return `
    <div class="page-head">
      <div><h1>监控</h1><p class="sub">每天定时跑同一条查询，只报新增内容；错过时间当天会补跑一次。</p></div>
      <div class="head-actions"><button class="btn btn-primary" data-act="new-watch">＋ 新建监控</button></div>
    </div>
    ${wf ? watchFormHTML(wf) : ''}
    ${wf ? '' : templatesHTML()}
    <div class="watch-list">${cards}</div>`;
}

// ── settings ────────────────────────────────────────────────────────────────

function viewSettings(): string {
  const ov = state.overview;
  return `
    <div class="page-head"><div><h1>设置</h1><p class="sub">Reach Studio 是 Agent-Reach 的非官方社区控制台。</p></div></div>
    <div class="panel settings-grid">
      <div class="kv"><span class="k">Reach Studio 版本</span><span class="v mono">${esc(verLabel(ov?.studio?.version))}</span></div>
      <div class="kv"><span class="k">Agent-Reach 版本</span><span class="v mono">${ov?.reach?.version ? esc(verLabel(ov.reach.version)) : '未检测到'}</span></div>
      <div class="kv"><span class="k">Agent-Reach 路径</span><span class="v mono">${esc(ov?.reach?.path || '—')}</span></div>
      <div class="kv"><span class="k">数据目录</span><span class="v mono">${esc(ov?.studio?.data_dir || '')}</span></div>
      <div class="kv"><span class="k">启动时间</span><span class="v">${esc(fmtTime(ov?.studio?.started_at))}</span></div>
    </div>
    <div class="panel">
      <div class="panel-title">数据与安全</div>
      <ul class="bullets">
        <li>Reach Studio 只监听 <code>127.0.0.1</code>，所有数据留在本机；不联网、不采集、无遥测。</li>
        <li>它不保存任何登录态：登录仍由 <code>agent-reach login &lt;渠道&gt;</code> 在 Agent-Reach 的独立浏览器里完成。</li>
        <li>所有查询都调用本机的 <code>agent-reach</code> CLI，结果文件放在 <code>~/.reach-studio/</code>。</li>
        <li>请不要把它暴露到公网；如改了 <code>--hostname</code>，只在自己的可信网络里使用。</li>
      </ul>
    </div>
    <div class="panel">
      <div class="panel-title">备份与迁移</div>
      <p class="muted small">把监控任务导出成 JSON 备份，或者从另一台电脑导进来。只包含任务设置，不含登录态和已读记录；导入会新建任务，不会覆盖现有任务。</p>
      <div class="form-actions">
        <button class="btn" type="button" data-act="export-watches" ${state.watches.length ? '' : 'disabled'}>导出监控（JSON）</button>
        <label class="btn btn-ghost file-btn">导入监控<input type="file" id="import-watches" accept="application/json,.json" hidden /></label>
      </div>
    </div>
    <div class="panel">
      <div class="panel-title">链接</div>
      <div class="links">
        <a class="btn btn-ghost" href="https://github.com/Panniantong/Agent-Reach" target="_blank" rel="noopener">Agent-Reach 仓库 ↗</a>
        <a class="btn btn-ghost" href="https://github.com/Panniantong/Agent-Reach/blob/main/README.md" target="_blank" rel="noopener">Agent-Reach 文档 ↗</a>
      </div>
    </div>`;
}

// ── render root ─────────────────────────────────────────────────────────────

function render(): void {
  renderSidebar();
  const view = $('#view');
  if (!view) return;
  if (state.view === 'overview') view.innerHTML = viewOverview();
  else if (state.view === 'channels') view.innerHTML = viewChannels();
  else if (state.view === 'explore') view.innerHTML = viewExplore();
  else if (state.view === 'watches') view.innerHTML = viewWatches();
  else view.innerHTML = viewSettings();
  bindView();
  renderJobPanel();
  renderToasts();
}

function bindView(): void {
  const form = $('#watch-form') as HTMLFormElement | null;
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      void submitWatchForm();
    });
  }
  const exCh = $('#ex-channel') as HTMLSelectElement | null;
  if (exCh) {
    exCh.addEventListener('change', () => {
      state.explore.channel = exCh.value;
      state.explore.action = '';
      state.explore.params = {};
      state.explore.backend = '';
      state.explore.result = null;
      state.explore.error = null;
      state.explore.filter = '';
      render();
    });
  }
  const exAct = $('#ex-action') as HTMLSelectElement | null;
  if (exAct) {
    exAct.addEventListener('change', () => {
      state.explore.action = exAct.value;
      state.explore.params = {};
      state.explore.backend = '';
      state.explore.result = null;
      state.explore.error = null;
      state.explore.filter = '';
      render();
    });
  }
  const exFilter = $('#ex-filter') as HTMLInputElement | null;
  if (exFilter) {
    exFilter.addEventListener('input', () => {
      state.explore.filter = exFilter.value;
      applyExploreFilter();
    });
  }
  const exSort = $('#ex-sort') as HTMLSelectElement | null;
  if (exSort) {
    exSort.addEventListener('change', () => {
      state.explore.sort = exSort.value;
      applyExploreFilter();
    });
  }
  const impWatches = $('#import-watches') as HTMLInputElement | null;
  if (impWatches) {
    impWatches.addEventListener('change', () => {
      const file = impWatches.files?.[0];
      if (!file) return;
      void file.text().then(async (txt) => {
        let parsed: Json;
        try {
          parsed = JSON.parse(txt);
        } catch {
          toast('文件不是有效的 JSON', 'err');
          return;
        }
        const watches = Array.isArray(parsed) ? parsed : parsed?.watches;
        if (!Array.isArray(watches) || !watches.length) {
          toast('文件里没有监控任务', 'err');
          return;
        }
        try {
          const res = await api('POST', '/api/watches/import', { watches });
          const skipped = res.skipped?.length || 0;
          toast(
            `已导入 ${res.imported} 个监控` + (skipped ? `，${skipped} 个跳过（设置不完整）` : ''),
            skipped ? 'info' : 'ok',
          );
          await loadWatches();
          await loadOverview();
          render();
        } catch (e) {
          toast('导入失败：' + (e as Error).message, 'err');
        }
      });
      impWatches.value = '';
    });
  }
  const exBackend = $('#ex-backend') as HTMLSelectElement | null;
  if (exBackend) {
    exBackend.addEventListener('change', () => {
      state.explore.backend = exBackend.value;
    });
  }
  const wfCh = $('#wf-channel') as HTMLSelectElement | null;
  if (wfCh && state.watchForm) {
    wfCh.addEventListener('change', () => {
      state.watchForm!.channel = wfCh.value;
      state.watchForm!.action = '';
      state.watchForm!.params = {};
      state.watchForm!.backend = '';
      render();
    });
  }
  const wfAct = $('#wf-action') as HTMLSelectElement | null;
  if (wfAct && state.watchForm) {
    wfAct.addEventListener('change', () => {
      state.watchForm!.action = wfAct.value;
      state.watchForm!.params = {};
      state.watchForm!.backend = '';
      render();
    });
  }
}

// input delegation: keep typed values in state without re-rendering
document.addEventListener('input', (ev) => {
  const t = ev.target as HTMLInputElement | HTMLSelectElement | null;
  if (!t) return;
  const param = t.dataset?.param;
  if (param) {
    const v = (t as HTMLInputElement).value;
    if (t.dataset.prefix === 'ex-p-') state.explore.params[param] = v;
    else if (t.dataset.prefix === 'wf-p-' && state.watchForm) state.watchForm.params[param] = v;
    return;
  }
  if (!state.watchForm) return;
  const id = t.id;
  if (id === 'wf-name') state.watchForm.name = (t as HTMLInputElement).value;
  else if (id === 'wf-daily') state.watchForm.daily_at = (t as HTMLInputElement).value;
  else if (id === 'wf-webhook') state.watchForm.webhook = (t as HTMLInputElement).value;
});

async function submitWatchForm(): Promise<void> {
  const f = state.watchForm;
  if (!f) return;
  f.error = null;
  if (!f.channel || !f.action) {
    f.error = '请选择渠道和动作';
    render();
    return;
  }
  f.saving = true;
  render();
  try {
    const payload = {
      id: f.id || undefined,
      name: f.name,
      channel: f.channel,
      action: f.action,
      params: f.params,
      backend: f.backend,
      daily_at: f.daily_at,
      webhook: f.webhook,
    };
    await api('POST', '/api/watches', payload);
    f.saving = false;
    state.watchForm = null;
    await loadWatches();
    toast(f.id ? '监控已更新' : '监控已创建', 'ok');
    render();
  } catch (e) {
    f.saving = false;
    f.error = (e as Error).message;
    render();
  }
}

async function navigateTo(view: string): Promise<void> {
  go(view);
  render();
  if (view === 'overview') {
    await loadOverview();
    render();
  }
  if (view === 'explore' && !state.catalog && state.overview?.reach?.found) {
    await loadCatalog();
    render();
  }
}

async function runDoctorJob(): Promise<void> {
  await startJob('/api/doctor', {}, async (job) => {
    await loadOverview();
    render();
    const env = job.result?.envelope;
    toast(env?.ok ? '体检完成，渠道状态已更新' : '体检返回错误：' + (env?.error?.message || job.error || ''), env?.ok ? 'ok' : 'err');
  });
}

async function copyText(text: string, okMsg: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast(okMsg, 'ok');
  } catch {
    toast('复制失败，请手动选择复制', 'err');
  }
}

// ── command palette (⌘K / Ctrl K) ───────────────────────────────────────────

interface PaletteCmd {
  id: string;
  group: string;
  label: string;
  run: () => void | Promise<void>;
}

function paletteCommands(): PaletteCmd[] {
  const cmds: PaletteCmd[] = NAV.map((n) => ({
    id: 'nav:' + n.id,
    group: '前往',
    label: n.label,
    run: () => navigateTo(n.id),
  }));
  cmds.push(
    {
      id: 'act:new-watch',
      group: '操作',
      label: '新建监控',
      run: () => {
        go('watches');
        openWatchForm();
        render();
        $('#watch-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      },
    },
    { id: 'act:doctor', group: '操作', label: '刷新体检', run: () => runDoctorJob() },
    {
      id: 'act:recheck',
      group: '操作',
      label: '重新检测 Agent-Reach',
      run: async () => {
        await refreshAll();
        toast('已重新检测', 'info');
      },
    },
    {
      id: 'act:catalog',
      group: '操作',
      label: '刷新渠道目录',
      run: async () => {
        await loadCatalog(true);
        render();
        toast('渠道目录已刷新', 'ok');
      },
    },
    {
      id: 'act:install',
      group: '操作',
      label: '复制 Agent-Reach 安装指令',
      run: () => copyText(INSTALL_LINE, '已复制安装指令，发给你的 AI Agent 即可'),
    },
    {
      id: 'act:github',
      group: '链接',
      label: '打开项目 GitHub 仓库',
      run: () => {
        window.open('https://github.com/fangwenhe88/agent-reach-studio', '_blank', 'noopener,noreferrer');
      },
    },
  );
  for (const w of state.watches) {
    const name = String(w.name || `${w.channel} ${w.action}`);
    cmds.push({
      id: 'watch:' + w.id,
      group: '监控',
      label: '编辑监控：' + name,
      run: () => {
        go('watches');
        openWatchForm(w);
        render();
        $('#watch-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      },
    });
  }
  return cmds;
}

function paletteFiltered(): PaletteCmd[] {
  const q = state.palette.query.trim().toLowerCase();
  const all = paletteCommands();
  if (!q) return all;
  return all.filter((c) => `${c.group} ${c.label}`.toLowerCase().includes(q));
}

function paletteListHTML(items: PaletteCmd[]): string {
  if (!items.length) return `<div class="palette-empty">没有匹配的命令</div>`;
  const active = Math.min(state.palette.index, items.length - 1);
  return items
    .map(
      (c, i) =>
        `<button type="button" class="palette-item${i === active ? ' active' : ''}" data-act="palette-run" data-pid="${esc(c.id)}"><span class="palette-group">${esc(c.group)}</span><span class="palette-label">${esc(c.label)}</span></button>`,
    )
    .join('');
}

function updatePaletteList(): void {
  const list = $('#palette-list');
  if (!list) return;
  const items = paletteFiltered();
  if (state.palette.index >= items.length) state.palette.index = Math.max(0, items.length - 1);
  list.innerHTML = paletteListHTML(items);
  list.querySelector('.palette-item.active')?.scrollIntoView({ block: 'nearest' });
}

function openPalette(): void {
  state.palette = { open: true, query: '', index: 0 };
  const box = $('#palette');
  if (!box) return;
  box.hidden = false;
  box.innerHTML = `<div class="palette-backdrop" data-act="palette-close"></div>
    <div class="palette-box" role="dialog" aria-modal="true" aria-label="命令面板">
      <div class="palette-head">
        <span class="palette-badge">命令</span>
        <input class="palette-input" id="palette-input" type="text" placeholder="输入命令，或搜索监控…" autocomplete="off" spellcheck="false" />
        <kbd class="palette-kbd">Esc</kbd>
      </div>
      <div class="palette-list" id="palette-list">${paletteListHTML(paletteFiltered())}</div>
    </div>`;
  const inp = $('#palette-input') as HTMLInputElement | null;
  if (inp) {
    inp.focus();
    inp.addEventListener('input', () => {
      state.palette.query = inp.value;
      state.palette.index = 0;
      updatePaletteList();
    });
  }
}

function closePalette(): void {
  state.palette.open = false;
  state.palette.query = '';
  state.palette.index = 0;
  const box = $('#palette');
  if (box) {
    box.hidden = true;
    box.innerHTML = '';
  }
}

function movePalette(delta: number): void {
  const items = paletteFiltered();
  if (!items.length) return;
  state.palette.index = (state.palette.index + delta + items.length) % items.length;
  updatePaletteList();
}

function runPaletteSelection(): void {
  const items = paletteFiltered();
  if (!items.length) return;
  const cmd = items[Math.min(state.palette.index, items.length - 1)];
  closePalette();
  void cmd.run();
}

document.addEventListener('keydown', (ev) => {
  if ((ev.metaKey || ev.ctrlKey) && !ev.shiftKey && !ev.altKey && ev.key.toLowerCase() === 'k') {
    ev.preventDefault();
    if (state.palette.open) closePalette();
    else openPalette();
    return;
  }
  if (!state.palette.open) return;
  if (ev.isComposing) return;
  if (ev.key === 'Escape') {
    ev.preventDefault();
    closePalette();
  } else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
    ev.preventDefault();
    movePalette(ev.key === 'ArrowDown' ? 1 : -1);
  } else if (ev.key === 'Enter') {
    ev.preventDefault();
    runPaletteSelection();
  }
});

// ── global click delegation ─────────────────────────────────────────────────

async function handleAction(act: string, el: HTMLElement): Promise<void> {
  const ds = el.dataset;
  switch (act) {
    case 'nav':
      await navigateTo(ds.view || 'overview');
      break;
    case 'recheck':
      await refreshAll();
      toast('已重新检测', 'info');
      break;
    case 'refresh-catalog':
      await loadCatalog(true);
      render();
      toast('渠道目录已刷新', 'ok');
      break;
    case 'run-doctor':
      await runDoctorJob();
      break;
    case 'check': {
      const channel = ds.channel || '';
      toast(`正在实测 ${channel}…`, 'info');
      await startJob('/api/check', { channel }, async (job) => {
        const env = job.result?.envelope;
        if (env?.ok) toast(`${channel} 实测通过`, 'ok');
        else toast(`${channel} 实测失败：${env?.error?.message || job.error || '见任务面板'}`, 'err');
        await loadOverview();
        render();
      });
      break;
    }
    case 'add-channel': {
      const channel = ds.channel || '';
      toast(`开始启用 ${channel}，可能要装依赖，请稍候…`, 'info');
      await startJob('/api/channels/add', { channel }, async (job) => {
        const env = job.result?.envelope;
        toast(env?.ok ? `${channel} 已启用` : `${channel} 启用失败：${env?.error?.message || job.error || ''}`, env?.ok ? 'ok' : 'err');
        await loadOverview();
        await loadCatalog(true);
        render();
      });
      break;
    }
    case 'remove-channel': {
      const channel = ds.channel || '';
      if (!confirm(`确定移除渠道 ${channel}？这会清掉它的登录和专用工具。`)) break;
      await startJob('/api/channels/remove', { channel }, async (job) => {
        const env = job.result?.envelope;
        toast(env?.ok ? `${channel} 已移除` : `${channel} 移除失败：${env?.error?.message || job.error || ''}`, env?.ok ? 'ok' : 'err');
        await loadOverview();
        await loadCatalog(true);
        render();
      });
      break;
    }
    case 'open-recent': {
      const rec = state.history[Number(ds.idx)];
      if (rec) {
        state.explore.channel = rec.channel;
        state.explore.action = rec.action;
        state.explore.params = { ...(rec.params || {}) };
        state.explore.backend = rec.backend || '';
        state.explore.result = null;
        state.explore.error = null;
        state.explore.filter = '';
      }
      go('explore');
      if (!state.catalog) await loadCatalog();
      render();
      break;
    }
    case 'go-explore': {
      const channel = ds.channel || '';
      const action = ds.action || '';
      if (state.explore.channel !== channel || state.explore.action !== action) {
        state.explore.channel = channel;
        state.explore.action = action;
        state.explore.params = {};
        state.explore.backend = '';
        state.explore.result = null;
        state.explore.error = null;
        state.explore.filter = '';
      }
      go('explore');
      if (!state.catalog) await loadCatalog();
      render();
      break;
    }
    case 'run-explore': {
      const ex = state.explore;
      if (ex.running) break;
      const ch = catalogChannel(ex.channel);
      const act = actionOf(ch, ex.action);
      if (!ch || !act) break;
      ex.running = true;
      ex.error = null;
      ex.result = null;
      ex.filter = '';
      render();
      try {
        const job = await api('POST', '/api/run', {
          channel: ex.channel,
          action: ex.action,
          params: ex.params,
          backend: ex.backend,
          timeout: 0,
        });
        state.jobs[job.id] = job;
        renderJobPanel();
        ex.jobId = job.id;
        void pollJob(job.id, async (done) => {
          ex.running = false;
          if (done.status === 'error') {
            ex.error = done.error || '运行失败';
          } else {
            ex.result = done.result;
            if (done.result?.envelope?.ok === false) {
              ex.error = null;
            }
          }
          await loadHistory();
          render();
        });
      } catch (e) {
        ex.running = false;
        ex.error = (e as Error).message;
        render();
      }
      break;
    }
    case 'save-as-watch':
      openWatchForm();
      go('watches');
      render();
      break;
    case 'new-watch':
      openWatchForm();
      render();
      break;
    case 'use-template': {
      const t = watchTemplates().find((x) => x.key === ds.key);
      if (!t) {
        toast('这个模板已经不可用，请先刷新渠道目录', 'info');
        break;
      }
      openWatchForm({ name: t.name, channel: t.channel, action: t.action, params: t.params, daily_at: t.daily_at, webhook: '' });
      render();
      $('#watch-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const nameInput = $('#wf-name') as HTMLInputElement | null;
      nameInput?.focus();
      break;
    }
    case 'close-watch-form':
      state.watchForm = null;
      render();
      break;
    case 'watch-run': {
      const id = ds.id || '';
      await startJob(`/api/watches/${encodeURIComponent(id)}/run`, {}, async (job) => {
        if (job.status === 'error') {
          toast('监控运行失败：' + (job.error || ''), 'err');
        } else {
          const r = job.result;
          toast(r?.ok ? `「${r.name}」完成：${r.count} 条，新增 ${r.new_count}` : `「${job.result?.name || ''}」失败：${r?.error?.message || ''}`, r?.ok ? 'ok' : 'err');
        }
        await loadWatches();
        await loadOverview();
        render();
      });
      break;
    }
    case 'watch-delete': {
      const id = ds.id || '';
      if (!confirm('确定删除这个监控？历史记录也会一起删除。')) break;
      try {
        await api('DELETE', `/api/watches/${encodeURIComponent(id)}`);
        delete state.runs[id];
        await loadWatches();
        await loadOverview();
        render();
        toast('已删除', 'ok');
      } catch (e) {
        toast((e as Error).message, 'err');
      }
      break;
    }
    case 'watch-runs': {
      const id = ds.id || '';
      if (state.runs[id] !== undefined) {
        delete state.runs[id];
        render();
      } else {
        state.runs[id] = undefined;
        render();
        try {
          const res = await api('GET', `/api/watches/${encodeURIComponent(id)}/runs?limit=20`);
          state.runs[id] = res.runs || [];
        } catch (e) {
          state.runs[id] = [];
          toast((e as Error).message, 'err');
        }
        render();
      }
      break;
    }
    case 'watch-edit': {
      const w = state.watches.find((x) => x.id === ds.id);
      if (w) {
        openWatchForm(w);
        render();
      }
      break;
    }
    case 'copy-item': {
      const it = exploreItems()[Number(ds.idx)];
      if (!it) break;
      const text = [it.title || it.text || '', it.url || ''].filter(Boolean).join('\n');
      try {
        await navigator.clipboard.writeText(text);
        toast('已复制标题和链接', 'ok');
      } catch {
        toast('复制失败，请手动选择复制', 'err');
      }
      break;
    }
    case 'copy-all-links': {
      const urls = visibleExploreItems()
        .map(({ it }) => it.url)
        .filter(Boolean);
      if (!urls.length) {
        toast('当前结果里没有可复制的链接', 'info');
        break;
      }
      try {
        await navigator.clipboard.writeText(urls.join('\n'));
        toast(`已复制 ${urls.length} 条链接`, 'ok');
      } catch {
        toast('复制失败，请检查浏览器剪贴板权限', 'err');
      }
      break;
    }
    case 'open-all-links': {
      const urls = visibleExploreItems()
        .map(({ it }) => it.url)
        .filter(Boolean);
      if (!urls.length) {
        toast('当前结果里没有可打开的链接', 'info');
        break;
      }
      for (const u of urls) {
        window.open(String(u), '_blank', 'noopener,noreferrer');
      }
      toast(`已请求打开 ${urls.length} 个标签页；如果只开了几个，请允许本站点弹出窗口`, 'info');
      break;
    }
    case 'export-csv':
      exportExploreCSV();
      break;
    case 'export-md':
      exportExploreMD();
      break;
    case 'test-webhook': {
      const input = $('#wf-webhook') as HTMLTextAreaElement | null;
      const urls = (input?.value || '')
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean);
      if (!urls.length) {
        toast('先填一个 http(s) 开头的 Webhook 地址', 'err');
        break;
      }
      const bad = urls.findIndex((u) => !/^https?:\/\//i.test(u));
      if (bad >= 0) {
        toast(`第 ${bad + 1} 行不是 http(s) 开头的地址`, 'err');
        break;
      }
      const label = el.textContent || '发测试';
      el.setAttribute('disabled', '');
      el.textContent = '发送中…';
      let ok = 0;
      const errs: string[] = [];
      try {
        for (const url of urls) {
          try {
            await api('POST', '/api/webhook/test', { url });
            ok++;
          } catch (e) {
            errs.push((e as Error).message);
          }
        }
        if (ok === urls.length) {
          toast(urls.length > 1 ? `${ok} 个 Webhook 都发送成功了，去群里看看` : '测试消息已发送，去群里看看收到没有', 'ok');
        } else if (ok) {
          toast(`${ok} 个成功，${errs.length} 个失败：${errs[0]}`, 'info');
        } else {
          toast('发送失败：' + errs[0], 'err');
        }
      } finally {
        el.removeAttribute('disabled');
        el.textContent = label;
      }
      break;
    }
    case 'watch-duplicate': {
      const w = state.watches.find((x) => x.id === ds.id);
      if (w) {
        const copy = { ...w, id: '', name: (w.name || w.channel + ' ' + w.action) + ' 副本' };
        openWatchForm(copy);
        render();
        $('#watch-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      break;
    }
    case 'export-watches': {
      const payload = { exported_at: new Date().toISOString(), watches: state.watches };
      downloadFile(`reach-studio-watches-${fmtStamp()}.json`, JSON.stringify(payload, null, 2), 'application/json');
      toast(`已导出 ${state.watches.length} 个监控`, 'ok');
      break;
    }
    case 'copy': {
      const text = ds.text || '';
      try {
        await navigator.clipboard.writeText(text);
        toast('已复制', 'ok');
      } catch {
        toast('复制失败，请手动选择复制', 'err');
      }
      break;
    }
    case 'open-terminal': {
      const channel = ds.channel || '';
      try {
        const res = await api('POST', '/api/login/open', { channel });
        if (res.opened) {
          toast('已在终端打开登录窗口，请在弹出的浏览器里完成登录', 'ok');
        } else {
          try {
            await navigator.clipboard.writeText(res.command || `agent-reach login ${channel}`);
          } catch {
            /* ignore */
          }
          toast(`没法自动打开终端：已复制命令，请粘贴到终端运行：${res.command}`, 'info');
        }
      } catch (e) {
        toast((e as Error).message, 'err');
      }
      break;
    }
    case 'palette-open':
      openPalette();
      break;
    case 'palette-close':
      closePalette();
      break;
    case 'palette-run': {
      const cmd = paletteCommands().find((c) => c.id === ds.pid);
      closePalette();
      if (cmd) void cmd.run();
      break;
    }
    default:
      break;
  }
}

document.addEventListener('click', (ev) => {
  const el = (ev.target as HTMLElement | null)?.closest?.('[data-act]') as HTMLElement | null;
  if (!el) return;
  const act = el.dataset.act;
  if (!act) return;
  ev.preventDefault();
  void handleAction(act, el);
});

async function loadHistory(): Promise<void> {
  try {
    const res = await api('GET', '/api/history?limit=12');
    state.history = res.records || [];
  } catch {
    /* ignore */
  }
}

async function boot(): Promise<void> {
  state.view = viewFromHash();
  render();
  await refreshAll();
  await loadHistory();
  render();
  window.addEventListener('hashchange', async () => {
    const v = viewFromHash();
    if (v === state.view) return;
    state.view = v;
    if (v === 'explore' && !state.catalog && state.overview?.reach?.found) await loadCatalog();
    render();
  });
}

void boot();
