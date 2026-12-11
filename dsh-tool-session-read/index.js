/**
 * Host half of dsh-tool-session-read.
 *
 * One read-only tool, `session_read`, that returns the conversation history of
 * any Session on this Host — live or persisted, in this workspace or another —
 * without resuming it. It reads the complete raw log through the public
 * `ctx.sessionQuery.readSession` service, so it needs no storage backend of its
 * own and never starts an Agent.
 *
 * The output is deliberately narrow: only the text of user and assistant
 * messages. System/developer instructions and tool calls/results are never
 * returned, because this tool exists to read history, not to reconstruct a
 * prompt or a tool trace.
 *
 * Unlike the experimental `dsh-tool-session-query` tools, this one applies no
 * workspace/cwd authority check: it is the "read any session" capability the
 * user asked for. Callers still need the Session id, and every call is bounded
 * by `offset`/`limit`, a per-message character cap, and a rendered-size cap.
 */
export const inject = ['tools', 'sessionQuery']

/** Default and maximum page sizes, in messages. */
const DEFAULT_LIMIT = 40
const MAX_LIMIT = 200
/** Per-message and total rendered-text caps. */
const DEFAULT_MAX_CHARS = 2000
const MAX_MAX_CHARS = 20000
const MAX_RENDER_CHARS = 60000

/** The only event types this tool returns: plain conversation turns. */
const MESSAGE_TYPES = new Set(['user/message', 'assistant/message'])

/** Clip text to a character budget with an explicit marker. */
function clip(value, max) {
  const text = typeof value === 'string' ? value : ''
  return text.length <= max ? text : text.slice(0, max) + `\n… (${text.length - max} more chars)`
}

/** The message object of one event (user messages carry it directly, assistant messages nest it). */
function messageOf(event) {
  const data = event?.data
  if (data !== null && typeof data === 'object') {
    if (data.message !== null && typeof data.message === 'object') return data.message
    return data
  }
  return {}
}

/** Concatenate the text blocks of one event, dropping tool calls and other non-text blocks. */
function textOf(event) {
  const content = messageOf(event).content
  if (!Array.isArray(content)) return ''
  return content
    .filter(block => block !== null && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string')
    .map(block => block.text)
    .join('\n')
    .trim()
}

/** ISO timestamp from epoch milliseconds, or an empty string when absent. */
function isoOf(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? new Date(value).toISOString() : ''
}

/**
 * Convert message-producing events to user/assistant text records.
 * Messages with no text (tool-only or empty turns) are skipped.
 * @param events - surface or raw events, ascending seq.
 * @param maxChars - per-message text cap.
 * @returns conversation records.
 */
function toRecords(events, maxChars) {
  const records = []
  for (const event of events) {
    if (event === null || typeof event !== 'object' || !MESSAGE_TYPES.has(event.type)) continue
    const text = textOf(event)
    if (text === '') continue
    records.push({
      seq: typeof event.seq === 'number' ? event.seq : 0,
      kind: event.type === 'user/message' ? 'user' : 'assistant',
      text: clip(text, maxChars),
    })
  }
  return records
}

/** Render one transcript page as model-facing text. */
function renderTranscript(session, window, total) {
  const lines = []
  const title = session.title !== '' ? session.title : '(untitled)'
  lines.push(`Session ${session.id} — ${title}`)
  if (session.cwd !== '') lines.push(`cwd: ${session.cwd}`)
  if (session.createdAt !== '') lines.push(`created: ${session.createdAt}`)
  lines.push(`showing ${String(window.length)} of ${String(total)} messages` +
    (window.length > 0 ? ` (seq ${String(window[0].seq)}–${String(window.at(-1).seq)})` : ''))
  lines.push('')
  if (window.length === 0) {
    lines.push('(no messages in this range)')
    return lines.join('\n')
  }
  for (const record of window) {
    lines.push(`--- seq ${String(record.seq)} [${record.kind}] ---`)
    lines.push(record.text)
    lines.push('')
  }
  return clip(lines.join('\n'), MAX_RENDER_CHARS)
}

/**
 * Build the tool definition from the host's `defineTool`.
 *
 * The registration helper is injected rather than imported so the definition
 * stays testable outside a DSH process (a plain Node run cannot resolve the
 * host's package tree).
 * @param defineTool - `@deepseek-ai/dsh-tools`'s defineTool.
 * @param ctx - plugin context with the session query service.
 * @returns the `session_read` tool definition.
 */
export function createSessionReadTool(defineTool, ctx) {
  return defineTool({
    name: 'session_read',
    description: [
      'Read the conversation history of any DSH Session on this Host, live or persisted, without resuming it and without a working-directory restriction.',
      'Returns only the text of user and assistant messages; system instructions, tool calls, and tool results are never included.',
      'Reads the complete raw log, including messages a later compaction or replacement removed.',
      'Paged with offset/limit; long texts are clipped.',
    ].join(' '),
    parameters: {
      session_id: {
        type: 'string',
        required: true,
        description: 'Session id to read, for example from list_session.',
      },
      offset: {
        type: 'number',
        description: 'Zero-based position of the first message to return (default 0).',
      },
      limit: {
        type: 'number',
        description: `Maximum messages to return (default ${String(DEFAULT_LIMIT)}, at most ${String(MAX_LIMIT)}).`,
      },
      max_chars: {
        type: 'number',
        description: `Per-message character cap (default ${String(DEFAULT_MAX_CHARS)}, at most ${String(MAX_MAX_CHARS)}).`,
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          ok: { type: 'boolean' },
          session: {
            type: 'object',
            additionalProperties: false,
            properties: {
              id: { type: 'string' },
              title: { type: 'string', description: 'Folded title; empty when the Session has none.' },
              cwd: { type: 'string', description: 'Session working directory; empty when absent.' },
              createdAt: { type: 'string', description: 'ISO creation time; empty when absent.' },
              live: { type: 'boolean' },
            },
          },
          offset: { type: 'number' },
          limit: { type: 'number' },
          total: { type: 'number', description: 'User/assistant message count before pagination.' },
          hasMore: { type: 'boolean' },
          events: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                seq: { type: 'number' },
                kind: { type: 'string', enum: ['user', 'assistant'] },
                text: { type: 'string' },
              },
            },
          },
          error: {
            type: 'object',
            additionalProperties: false,
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
            },
          },
        },
      },
      render: (_args, value) => {
        if (value.ok !== true) {
          const error = value.error ?? {}
          return [{ type: 'text', text: `session_read failed: ${error.code ?? 'error'} — ${error.message ?? ''}` }]
        }
        const session = value.session ?? { id: '', title: '', cwd: '', createdAt: '', live: false }
        const window = Array.isArray(value.events) ? value.events : []
        return [{ type: 'text', text: renderTranscript(session, window, value.total ?? 0) }]
      },
    },
    environment: 'independent',
    async execute(args, exec) {
      const id = typeof args.session_id === 'string' ? args.session_id.trim() : ''
      if (id === '') return { ok: false, error: { code: 'bad-request', message: 'session_id is required' } }
      const offset = Number.isFinite(args.offset) && args.offset > 0 ? Math.floor(args.offset) : 0
      const limit = Number.isFinite(args.limit) && args.limit > 0 ? Math.min(Math.floor(args.limit), MAX_LIMIT) : DEFAULT_LIMIT
      const maxChars = Number.isFinite(args.max_chars) && args.max_chars > 0
        ? Math.min(Math.floor(args.max_chars), MAX_MAX_CHARS)
        : DEFAULT_MAX_CHARS

      try {
        const snapshot = await ctx.sessionQuery.readSession(id)
        const header = snapshot.session ?? {}
        let title = ''
        try {
          const observation = (await ctx.sessionQuery.readTitleSnapshots([id]))[0]
          if (observation !== undefined && observation.status === 'fulfilled' && typeof observation.value?.title === 'string') {
            title = observation.value.title
          }
        } catch {
          /* a missing title never fails a history read */
        }
        let live = false
        try {
          live = ctx.get('sessions')?.get?.(id) !== undefined
        } catch {
          /* availability is informational only */
        }

        const records = toRecords(Array.isArray(snapshot.events) ? snapshot.events : [], maxChars)
        const window = records.slice(offset, offset + limit)
        return {
          ok: true,
          session: {
            id: typeof header.id === 'string' ? header.id : id,
            title,
            cwd: typeof header.cwd === 'string' ? header.cwd : '',
            createdAt: isoOf(header.createdAt),
            live,
          },
          offset,
          limit,
          total: records.length,
          hasMore: offset + window.length < records.length,
          events: window,
        }
      } catch (error) {
        const message = error !== null && typeof error === 'object' && typeof error.message === 'string'
          ? error.message
          : String(error)
        const code = error !== null && typeof error === 'object' && typeof error.code === 'string'
          ? error.code
          : 'session/read-failed'
        return { ok: false, error: { code, message } }
      }
    },
  })
}

/**
 * Register the tool, loading the host's `defineTool` lazily so plugin load in a
 * non-DSH process fails soft instead of throwing at import time.
 * @param ctx - plugin context with tools and the session query service.
 */
export async function apply(ctx) {
  let defineTool
  try {
    ({ defineTool } = await import('@deepseek-ai/dsh-tools'))
  } catch (error) {
    ctx.logger?.warn?.('dsh-tool-session-read: defineTool unavailable: %s', String(error))
    return
  }
  if (typeof defineTool !== 'function') {
    ctx.logger?.warn?.('dsh-tool-session-read: defineTool is not a function')
    return
  }
  ctx.effect(() => ctx.tools.register(createSessionReadTool(defineTool, ctx)), 'dsh-tool-session-read: session_read')
}

export default { inject, apply }
