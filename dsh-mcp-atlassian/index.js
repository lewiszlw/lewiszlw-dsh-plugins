/**
 * Host half of dsh-mcp-atlassian.
 *
 * The plugin registers the open-source `mcp-atlassian` MCP server (Python,
 * started through `uvx`) on the Host's MCP manager, so its Jira/Confluence
 * tools reach every agent as `mcp__<serverName>__*`. Endpoint URLs and tokens
 * live in the credentials store, never in configuration: a Settings page
 * writes them and the server is re-registered with the new environment.
 *
 * There is no bundled MCP implementation here — `mcp-atlassian` owns the tools,
 * transports, and Jira/Confluence API calls.
 */
export const inject = ['credentials', 'mcpManager', 'connection']

/** Route prefix of the Settings page; the Host authenticates every peer. */
const API_PATH = '/api/mcp-atlassian'

/** Credential keys owned by this plugin. Usernames are optional: an empty one selects a personal access token. */
const REFS = Object.freeze({
  jiraUrl: 'MCP_ATLASSIAN_JIRA_URL',
  jiraUsername: 'MCP_ATLASSIAN_JIRA_USERNAME',
  jiraToken: 'MCP_ATLASSIAN_JIRA_TOKEN',
  confluenceUrl: 'MCP_ATLASSIAN_CONFLUENCE_URL',
  confluenceUsername: 'MCP_ATLASSIAN_CONFLUENCE_USERNAME',
  confluenceToken: 'MCP_ATLASSIAN_CONFLUENCE_TOKEN',
})

/**
 * Pinned upstream release plus `httpx[socks]`: an unpinned `uvx` would silently
 * change the tool surface, and the upstream server's HTTP client cannot parse a
 * `socks://` ALL_PROXY without the optional socks extra.
 */
const DEFAULT_ARGS = ['--with', 'httpx[socks]', 'mcp-atlassian@0.24.10']
const DEFAULT_COMMAND = 'uvx'

/** JSON response with the no-store header the Settings page expects. */
function json(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

/** Delay helper used between a server removal and its replacement registration. */
function delay(ms) {
  return new Promise(resolve => {
    setTimeout(resolve, ms)
  })
}

/** Non-empty string or ''. */
function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * Read the plugin configuration with defaults.
 * @param config - the Loader row's config object.
 * @returns resolved server settings.
 */
function settingsOf(config) {
  const input = config !== null && typeof config === 'object' ? config : {}
  const serverName = text(input.serverName)
  return {
    command: text(input.command) || DEFAULT_COMMAND,
    args: Array.isArray(input.args) && input.args.every(item => typeof item === 'string') && input.args.length > 0
      ? input.args.slice()
      : DEFAULT_ARGS.slice(),
    serverName: /^[A-Za-z0-9_-]{1,32}$/.test(serverName) ? serverName : 'atlassian',
    toolLoading: input.toolLoading === 'eager' ? 'eager' : 'on-demand',
    startupTimeoutMs: Number.isFinite(input.startupTimeoutMs) && input.startupTimeoutMs > 0
      ? Math.floor(input.startupTimeoutMs)
      : 120000,
  }
}

/**
 * Register the Atlassian MCP server and its Settings page.
 * @param ctx - plugin context with credentials, the MCP manager, and the connection.
 * @param config - Loader row configuration (command/args/serverName/toolLoading/startupTimeoutMs).
 */
export async function apply(ctx, config) {
  const settings = settingsOf(config)

  /** Read one credential; a missing key is the empty string. */
  async function read(ref) {
    const hit = await ctx.credentials.resolve(ref)
    return typeof hit?.value === 'string' ? hit.value : ''
  }

  /** Write one credential; an empty value removes the key instead of storing a blank. */
  async function write(ref, value) {
    if (typeof value !== 'string') return
    const value_ = value.trim()
    if (value_ === '') await ctx.credentials.unset(ref)
    else await ctx.credentials.set(ref, value_)
  }

  /**
   * Build the `mcp-atlassian` stdio entry from the stored credentials, or
   * undefined when no service has both a URL and a token. A username selects
   * Basic authentication; without one the server uses a personal access token.
   */
  async function buildEntry() {
    const jiraUrl = await read(REFS.jiraUrl)
    const jiraUser = await read(REFS.jiraUsername)
    const jiraToken = await read(REFS.jiraToken)
    const confluenceUrl = await read(REFS.confluenceUrl)
    const confluenceUser = await read(REFS.confluenceUsername)
    const confluenceToken = await read(REFS.confluenceToken)

    const env = {}
    if (jiraUrl !== '' && jiraToken !== '') {
      env.JIRA_URL = jiraUrl
      if (jiraUser !== '') {
        env.JIRA_USERNAME = jiraUser
        env.JIRA_API_TOKEN = jiraToken
      } else {
        env.JIRA_PERSONAL_TOKEN = jiraToken
      }
    }
    if (confluenceUrl !== '' && confluenceToken !== '') {
      env.CONFLUENCE_URL = confluenceUrl
      if (confluenceUser !== '') {
        env.CONFLUENCE_USERNAME = confluenceUser
        env.CONFLUENCE_API_TOKEN = confluenceToken
      } else {
        env.CONFLUENCE_PERSONAL_TOKEN = confluenceToken
      }
    }
    if (env.JIRA_URL === undefined && env.CONFLUENCE_URL === undefined) return undefined
    return {
      transport: 'stdio',
      command: settings.command,
      args: settings.args,
      env,
      startupTimeoutMs: settings.startupTimeoutMs,
      toolLoading: settings.toolLoading,
    }
  }

  let disposeServer = null
  let lastKey = ''

  /** Register, replace, or withdraw the MCP server to match the stored credentials. */
  async function syncServer(force = false) {
    const entry = await buildEntry()
    const key = JSON.stringify(entry ?? null)
    if (!force && key === lastKey) return
    lastKey = key
    const previous = disposeServer
    disposeServer = null
    if (previous !== null) {
      try {
        previous()
      } catch (error) {
        ctx.logger?.warn?.('dsh-mcp-atlassian: could not remove the previous server: %s', String(error))
      }
      // The manager unmounts the old instance asynchronously; wait before reusing the name.
      await delay(150)
    }
    if (entry === undefined) return
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        disposeServer = ctx.mcpManager.register(settings.serverName, entry)
        return
      } catch (error) {
        if (attempt === 2) {
          ctx.logger?.warn?.('dsh-mcp-atlassian: could not register the MCP server: %s', String(error))
          return
        }
        await delay(250)
      }
    }
  }

  ctx.effect(() => () => {
    try {
      disposeServer?.()
    } catch (error) {
      ctx.logger?.warn?.('dsh-mcp-atlassian: could not remove the MCP server: %s', String(error))
    }
  }, 'dsh-mcp-atlassian: MCP server')

  await syncServer(true)

  /** Runtime status of the registered server, or a plugin-level state. */
  function serverStatus() {
    let view
    try {
      view = ctx.mcpManager.list().find(item => item.name === settings.serverName)
    } catch (error) {
      return { state: 'unavailable', lastError: String(error) }
    }
    if (view === undefined || view.configured !== true) return { state: 'not-registered' }
    const status = view.status ?? {}
    const out = { state: typeof status.state === 'string' ? status.state : 'unknown' }
    if (typeof status.lastError === 'string' && status.lastError !== '') out.lastError = status.lastError
    if (typeof status.reason === 'string') out.reason = status.reason
    if (typeof status.attempt === 'number') out.attempt = status.attempt
    return out
  }

  /** Settings snapshot: URLs and usernames are readable, tokens are never returned. */
  async function snapshot() {
    const jiraToken = await read(REFS.jiraToken)
    const confluenceToken = await read(REFS.confluenceToken)
    return {
      jiraUrl: await read(REFS.jiraUrl),
      jiraUsername: await read(REFS.jiraUsername),
      jiraTokenConfigured: jiraToken !== '',
      confluenceUrl: await read(REFS.confluenceUrl),
      confluenceUsername: await read(REFS.confluenceUsername),
      confluenceTokenConfigured: confluenceToken !== '',
      server: serverStatus(),
      serverName: settings.serverName,
      command: settings.command,
      args: settings.args,
      toolLoading: settings.toolLoading,
    }
  }

  ctx.effect(() => ctx.connection.fetch.register({
    path: API_PATH + '/status',
    methods: ['GET'],
    fetch: async () => json(200, { ok: true, value: await snapshot() }),
  }), 'dsh-mcp-atlassian: status route')

  ctx.effect(() => ctx.connection.fetch.register({
    path: API_PATH + '/settings',
    methods: ['PUT'],
    requestBody: 'buffered',
    fetch: async (request) => {
      let body
      try {
        body = await request.json()
      } catch {
        return json(400, { ok: false, error: 'invalid-json' })
      }
      if (body === null || typeof body !== 'object') return json(400, { ok: false, error: 'invalid-body' })
      try {
        if (Object.hasOwn(body, 'jiraUrl')) await write(REFS.jiraUrl, body.jiraUrl)
        if (Object.hasOwn(body, 'jiraUsername')) await write(REFS.jiraUsername, body.jiraUsername)
        if (Object.hasOwn(body, 'jiraToken')) await write(REFS.jiraToken, body.jiraToken)
        if (Object.hasOwn(body, 'confluenceUrl')) await write(REFS.confluenceUrl, body.confluenceUrl)
        if (Object.hasOwn(body, 'confluenceUsername')) await write(REFS.confluenceUsername, body.confluenceUsername)
        if (Object.hasOwn(body, 'confluenceToken')) await write(REFS.confluenceToken, body.confluenceToken)
      } catch (error) {
        ctx.logger?.warn?.('dsh-mcp-atlassian: could not store credentials: %s', String(error))
        return json(500, { ok: false, error: 'credential-write-failed' })
      }
      await syncServer(true)
      return json(200, { ok: true, value: await snapshot() })
    },
  }), 'dsh-mcp-atlassian: settings route')

  ctx.effect(() => ctx.connection.fetch.register({
    path: API_PATH + '/reload',
    methods: ['POST'],
    fetch: async () => {
      await syncServer(true)
      return json(200, { ok: true, value: await snapshot() })
    },
  }), 'dsh-mcp-atlassian: reload route')
}
