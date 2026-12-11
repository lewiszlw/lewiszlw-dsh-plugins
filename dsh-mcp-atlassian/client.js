/**
 * Client half of dsh-mcp-atlassian: one Settings section.
 *
 * The section edits the Atlassian endpoints and tokens the Host stores in the
 * credentials store, then asks the Host to re-register the `mcp-atlassian`
 * MCP server. Tokens are write-only here: the Host reports whether one is
 * stored, never its value, so an empty token field keeps the saved token.
 */
window.__ModuleLoader__.load({
  id: 'dsh-mcp-atlassian',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'mcp-atlassian'
    const SECTION_ID = 'mcp-atlassian'
    const API_PATH = '/api/mcp-atlassian'

    const DICTS = {
      zh: {
        'section.title': 'Atlassian MCP',
        'page.help': '通过开源 mcp-atlassian（Python，uvx 启动）接入 Jira 和 Confluence。URL 与 token 保存在 Host 的凭据存储里，不写入配置文件；保存后会自动重新注册 MCP server。',
        'page.jira': 'Jira',
        'page.confluence': 'Confluence',
        'page.url': 'URL',
        'page.urlPlaceholder': 'https://example.atlassian.net',
        'page.confluenceUrlPlaceholder': 'https://example.atlassian.net/wiki',
        'page.username': '用户名 / 邮箱',
        'page.usernamePlaceholder': '留空则使用 Personal Access Token',
        'page.token': 'Token',
        'page.tokenPlaceholder': '输入新 token',
        'page.tokenStored': '已保存（留空保持不变）',
        'page.save': '保存',
        'page.saving': '保存中…',
        'page.saved': '已保存并重新注册 MCP server。',
        'page.reload': '重新连接',
        'page.loading': '正在读取设置…',
        'page.loadError': '读取设置失败。',
        'page.saveError': '保存失败。',
        'page.retry': '重试',
        'page.status': 'MCP server 状态',
        'page.status.not-registered': '未配置（至少填一个服务的 URL 和 Token）',
        'page.status.waiting-credentials': '等待凭据',
        'page.status.connecting': '连接中…',
        'page.status.connected': '已连接',
        'page.status.reconnecting': '重连中…',
        'page.status.closed': '已关闭',
        'page.status.disabled': '已停用',
        'page.status.failed': '失败',
        'page.status.unavailable': '不可用',
        'page.status.unknown': '未知',
        'page.serverName': '工具前缀',
        'page.command': '启动命令',
        'page.uvHint': '如果状态显示启动失败，请确认 Host 上已安装 uv（提供 uvx），例如：curl -LsSf https://astral.sh/uv/install.sh | sh',
        'page.authHint': 'Jira/Confluence Cloud 用邮箱 + API token；Server/Data Center 用 Personal Access Token（用户名留空）。',
        'page.lastError': '错误',
      },
      en: {
        'section.title': 'Atlassian MCP',
        'page.help': 'Connects Jira and Confluence through the open-source mcp-atlassian server (Python, started with uvx). URLs and tokens live in the Host credential store, not in configuration; saving re-registers the MCP server.',
        'page.jira': 'Jira',
        'page.confluence': 'Confluence',
        'page.url': 'URL',
        'page.urlPlaceholder': 'https://example.atlassian.net',
        'page.confluenceUrlPlaceholder': 'https://example.atlassian.net/wiki',
        'page.username': 'Username / email',
        'page.usernamePlaceholder': 'Leave empty to use a personal access token',
        'page.token': 'Token',
        'page.tokenPlaceholder': 'Enter a new token',
        'page.tokenStored': 'Saved (leave empty to keep it)',
        'page.save': 'Save',
        'page.saving': 'Saving…',
        'page.saved': 'Saved and re-registered the MCP server.',
        'page.reload': 'Reconnect',
        'page.loading': 'Loading settings…',
        'page.loadError': 'Could not load the settings.',
        'page.saveError': 'Could not save the settings.',
        'page.retry': 'Retry',
        'page.status': 'MCP server status',
        'page.status.not-registered': 'Not configured (fill a URL and token for at least one service)',
        'page.status.waiting-credentials': 'Waiting for credentials',
        'page.status.connecting': 'Connecting…',
        'page.status.connected': 'Connected',
        'page.status.reconnecting': 'Reconnecting…',
        'page.status.closed': 'Closed',
        'page.status.disabled': 'Disabled',
        'page.status.failed': 'Failed',
        'page.status.unavailable': 'Unavailable',
        'page.status.unknown': 'Unknown',
        'page.serverName': 'Tool prefix',
        'page.command': 'Command',
        'page.uvHint': 'If the status reports a startup failure, make sure uv (which provides uvx) is installed on the Host: curl -LsSf https://astral.sh/uv/install.sh | sh',
        'page.authHint': 'Jira/Confluence Cloud use an email plus API token; Server/Data Center uses a personal access token (leave the username empty).',
        'page.lastError': 'Error',
      },
    }

    const CSS =
      '.dma-page{box-sizing:border-box;display:flex;justify-content:center;min-height:100%;padding:10px 10px 14px}' +
      '.dma-panel{display:flex;flex-direction:column;gap:12px;width:100%;max-width:720px;min-width:0}' +
      '.dma-title{margin:0;font-size:16px;font-weight:600;color:var(--dsw-alias-label-primary);font-family:inherit}' +
      '.dma-help{margin:0;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary);font-family:inherit}' +
      '.dma-card{box-sizing:border-box;display:flex;flex-direction:column;gap:8px;padding:12px;' +
      'border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-layer-1)}' +
      '.dma-card-title{margin:0;font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary);font-family:inherit}' +
      '.dma-field{display:flex;flex-direction:column;gap:4px;min-width:0}' +
      '.dma-label{font-size:12px;color:var(--dsw-alias-label-secondary);font-family:inherit}' +
      '.dma-input{box-sizing:border-box;width:100%;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;' +
      'background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;padding:6px 8px;min-width:0}' +
      '.dma-input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}' +
      '.dma-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}' +
      '.dma-btn{height:30px;padding:0 14px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;' +
      'background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;cursor:pointer}' +
      '.dma-btn:hover:enabled{background:var(--dsw-alias-bg-layer-2)}' +
      '.dma-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}' +
      '.dma-btn:disabled{opacity:.5;cursor:default}' +
      '.dma-btn-primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:#fff}' +
      '.dma-note{margin:0;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary);font-family:inherit}' +
      '.dma-status{margin:0;display:flex;gap:6px;align-items:baseline;font-size:12px;font-family:inherit;color:var(--dsw-alias-label-primary)}' +
      '.dma-status-label{color:var(--dsw-alias-label-secondary)}' +
      '.dma-error{margin:0;padding:8px 10px;border:1px solid var(--dsw-alias-state-error-primary);border-radius:8px;' +
      'color:var(--dsw-alias-state-error-primary);font-size:12px;font-family:inherit;word-break:break-word}' +
      '.dma-ok{margin:0;font-size:12px;color:var(--dsw-alias-state-success-primary,var(--dsw-alias-label-secondary));font-family:inherit}'

    let injected = false
    function ensureStyle() {
      if (injected || typeof document === 'undefined') return
      injected = true
      const tag = document.createElement('style')
      tag.id = 'dsh-mcp-atlassian/settings.css'
      tag.textContent = CSS
      document.head.appendChild(tag)
    }

    function emptyForm() {
      return {
        jiraUrl: '',
        jiraUsername: '',
        jiraToken: '',
        confluenceUrl: '',
        confluenceUsername: '',
        confluenceToken: '',
      }
    }

    function McpAtlassianSettings(props) {
      ensureStyle()
      const t = typeof props.t === 'function' ? props.t : key => key
      const [phase, setPhase] = React.useState('loading')
      const [error, setError] = React.useState('')
      const [notice, setNotice] = React.useState('')
      const [snapshot, setSnapshot] = React.useState(null)
      const [form, setForm] = React.useState(emptyForm)
      const [busy, setBusy] = React.useState(false)

      function applySnapshot(value) {
        setSnapshot(value)
        setForm(current => ({
          jiraUrl: value.jiraUrl || '',
          jiraUsername: value.jiraUsername || '',
          jiraToken: current.jiraToken,
          confluenceUrl: value.confluenceUrl || '',
          confluenceUsername: value.confluenceUsername || '',
          confluenceToken: current.confluenceToken,
        }))
      }

      const load = React.useCallback(() => {
        setPhase('loading')
        setError('')
        fetch(API_PATH + '/status', { credentials: 'same-origin', cache: 'no-store' })
          .then(async response => {
            const payload = await response.json().catch(() => null)
            if (!response.ok || payload === null || payload.ok !== true || payload.value === null) {
              throw new Error((payload && payload.error) || ('HTTP ' + String(response.status)))
            }
            applySnapshot(payload.value)
            setPhase('ready')
          })
          .catch(cause => {
            console.warn('[mcp-atlassian] could not load the settings', cause)
            setError(String(cause && cause.message ? cause.message : cause))
            setPhase('error')
          })
      }, [])

      React.useEffect(() => {
        load()
      }, [load])

      function setField(name, value) {
        setForm(current => ({ ...current, [name]: value }))
      }

      function save() {
        if (busy) return
        setBusy(true)
        setError('')
        setNotice('')
        const body = {}
        if (form.jiraUrl.trim() !== '') body.jiraUrl = form.jiraUrl
        if (form.jiraUsername.trim() !== '') body.jiraUsername = form.jiraUsername
        if (form.jiraToken.trim() !== '') body.jiraToken = form.jiraToken
        if (form.confluenceUrl.trim() !== '') body.confluenceUrl = form.confluenceUrl
        if (form.confluenceUsername.trim() !== '') body.confluenceUsername = form.confluenceUsername
        if (form.confluenceToken.trim() !== '') body.confluenceToken = form.confluenceToken
        if (Object.keys(body).length === 0) {
          setBusy(false)
          setError(t('page.saveError'))
          return
        }
        fetch(API_PATH + '/settings', {
          method: 'PUT',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        })
          .then(async response => {
            const payload = await response.json().catch(() => null)
            if (!response.ok || payload === null || payload.ok !== true || payload.value === null) {
              throw new Error((payload && payload.error) || ('HTTP ' + String(response.status)))
            }
            applySnapshot(payload.value)
            setForm(current => ({ ...current, jiraToken: '', confluenceToken: '' }))
            setNotice(t('page.saved'))
          })
          .catch(cause => {
            console.warn('[mcp-atlassian] could not save the settings', cause)
            setError(String(cause && cause.message ? cause.message : cause))
          })
          .finally(() => setBusy(false))
      }

      function reconnect() {
        if (busy) return
        setBusy(true)
        setError('')
        setNotice('')
        fetch(API_PATH + '/reload', { method: 'POST', credentials: 'same-origin' })
          .then(async response => {
            const payload = await response.json().catch(() => null)
            if (!response.ok || payload === null || payload.ok !== true || payload.value === null) {
              throw new Error((payload && payload.error) || ('HTTP ' + String(response.status)))
            }
            applySnapshot(payload.value)
          })
          .catch(cause => {
            console.warn('[mcp-atlassian] could not reload the server', cause)
            setError(String(cause && cause.message ? cause.message : cause))
          })
          .finally(() => setBusy(false))
      }

      if (phase === 'loading') {
        return h('div', { className: 'dma-page' }, h('div', { className: 'dma-panel' },
          h('h2', { className: 'dma-title' }, t('section.title')),
          h('p', { className: 'dma-state dma-help' }, t('page.loading')),
        ))
      }
      if (phase === 'error') {
        return h('div', { className: 'dma-page' }, h('div', { className: 'dma-panel' },
          h('h2', { className: 'dma-title' }, t('section.title')),
          h('p', { className: 'dma-error' }, t('page.loadError') + ' ' + error),
          h('div', { className: 'dma-actions' }, h('button', { type: 'button', className: 'dma-btn', onClick: load }, t('page.retry'))),
        ))
      }

      const server = snapshot !== null && typeof snapshot === 'object' && snapshot.server !== null && typeof snapshot.server === 'object'
        ? snapshot.server
        : {}
      const statusKey = typeof server.state === 'string' ? 'page.status.' + server.state : 'page.status.unknown'
      const statusText = t(statusKey)
      const lastError = typeof server.lastError === 'string' ? server.lastError : ''

      function field(name, label, placeholder, value, type) {
        return h('label', { className: 'dma-field', key: name },
          h('span', { className: 'dma-label' }, label),
          h('input', {
            className: 'dma-input',
            type: type || 'text',
            value,
            placeholder,
            autoComplete: 'off',
            onChange: event => setField(name, event.target.value),
          }),
        )
      }

      return h('div', { className: 'dma-page' }, h('div', { className: 'dma-panel' },
        h('h2', { className: 'dma-title' }, t('section.title')),
        h('p', { className: 'dma-help' }, t('page.help')),

        h('div', { className: 'dma-card' },
          h('h3', { className: 'dma-card-title' }, t('page.jira')),
          field('jiraUrl', t('page.url'), t('page.urlPlaceholder'), form.jiraUrl),
          field('jiraUsername', t('page.username'), t('page.usernamePlaceholder'), form.jiraUsername),
          field('jiraToken', t('page.token'), snapshot.jiraTokenConfigured ? t('page.tokenStored') : t('page.tokenPlaceholder'), form.jiraToken, 'password'),
        ),

        h('div', { className: 'dma-card' },
          h('h3', { className: 'dma-card-title' }, t('page.confluence')),
          field('confluenceUrl', t('page.url'), t('page.confluenceUrlPlaceholder'), form.confluenceUrl),
          field('confluenceUsername', t('page.username'), t('page.usernamePlaceholder'), form.confluenceUsername),
          field('confluenceToken', t('page.token'), snapshot.confluenceTokenConfigured ? t('page.tokenStored') : t('page.tokenPlaceholder'), form.confluenceToken, 'password'),
        ),

        h('div', { className: 'dma-actions' },
          h('button', { type: 'button', className: 'dma-btn dma-btn-primary', disabled: busy, onClick: save }, busy ? t('page.saving') : t('page.save')),
          h('button', { type: 'button', className: 'dma-btn', disabled: busy, onClick: reconnect }, t('page.reload')),
        ),

        error !== '' ? h('p', { className: 'dma-error' }, error) : null,
        notice !== '' ? h('p', { className: 'dma-ok' }, notice) : null,

        h('p', { className: 'dma-status' },
          h('span', { className: 'dma-status-label' }, t('page.status') + ':'),
          h('span', null, statusText),
        ),
        lastError !== '' ? h('p', { className: 'dma-error' }, t('page.lastError') + ': ' + lastError) : null,
        h('p', { className: 'dma-note' }, t('page.serverName') + ': ' + String(snapshot.serverName || '') + ' · ' + t('page.command') + ': ' + String(snapshot.command || '') + ' ' + (Array.isArray(snapshot.args) ? snapshot.args.join(' ') : '')),
        h('p', { className: 'dma-note' }, t('page.authHint')),
        h('p', { className: 'dma-note' }, t('page.uvHint')),
      ))
    }

    function SectionIcon() {
      return h('span', { 'aria-hidden': 'true', style: { display: 'inline-block', fontSize: '16px', lineHeight: 1 } }, '◎')
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICTS), 'dsh-mcp-atlassian: dictionaries')
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: SECTION_ID,
          order: 29,
          locale: NS,
          label: () => ctx.locale.bind(NS)('section.title'),
        }, McpAtlassianSettings))
        ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
          name: 'settings.section.icon',
          id: SECTION_ID,
        }, SectionIcon))
      },
    }
  },
})
