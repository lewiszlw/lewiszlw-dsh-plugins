/**
 * Host half of dsh-quick-commands.
 *
 * The command list is durable Host data. It lives in the `quick_commands`
 * storage domain (`ctx.storageDomain`), which the profile's storage-domain row
 * routes to the JSON backend under $DSH_HOME/storages. The browser reads and
 * replaces the list through one authenticated route on `ctx.connection.fetch`,
 * so every browser and every session of this Host sees the same commands.
 *
 * The storage domain is the DSH-recommended home for plugin application data:
 * typed, validated at open, written atomically, and kept out of the Session log.
 */
import { defineDomain } from '@deepseek-ai/dsh-storage-domain'
import { z } from 'zod'

/** Exact route the Client half calls with the page's own credentials. */
const API_PATH = '/api/quick-commands'

/** One command as stored: an ordered list of these lives in the domain's global slot. */
const commandSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  text: z.string(),
  workspaceId: z.string().min(1).nullable(),
})

/** Durable ordered command list; the JSON backend writes it as one unit file. */
const quickCommandsDomain = defineDomain({
  name: 'quick_commands',
  version: 1,
  tables: {},
  global: {
    schema: z.object({ commands: z.array(commandSchema) }),
    initial: { commands: [] },
  },
})

/**
 * JSON response with the no-store header the settings page expects.
 * @param status - HTTP status.
 * @param payload - JSON-serializable body.
 * @returns the Fetch response.
 */
function json(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

/**
 * Keep only records the domain schema accepts and drop rows the user added but
 * never filled. The client already sends client-generated ids.
 * @param commands - untrusted list from the request body.
 * @returns the cleaned list.
 */
function sanitize(commands) {
  if (!Array.isArray(commands)) return []
  const kept = []
  for (const item of commands) {
    if (item === null || typeof item !== 'object') continue
    const id = typeof item.id === 'string' ? item.id.trim() : ''
    const text = typeof item.text === 'string' ? item.text : ''
    const label = typeof item.label === 'string' ? item.label : ''
    if (id === '' || (label.trim() === '' && text.trim() === '')) continue
    kept.push({
      id,
      label,
      text,
      workspaceId: typeof item.workspaceId === 'string' && item.workspaceId !== '' ? item.workspaceId : null,
    })
  }
  return kept
}

export const inject = ['storageDomain', 'connection']

/**
 * Open the durable list and expose it to the browser.
 * @param ctx - plugin context with the storage domain and connection services.
 */
export async function apply(ctx) {
  const domain = await ctx.storageDomain.open(quickCommandsDomain)
  ctx.effect(() => () => domain.close(), 'dsh-quick-commands: storage domain')

  ctx.effect(() => ctx.connection.fetch.register({
    path: API_PATH,
    methods: ['GET', 'PUT'],
    requestBody: 'buffered',
    fetch: async (request) => {
      if (request.method === 'GET') {
        return json(200, { ok: true, value: domain.global.get().commands })
      }
      let body
      try {
        body = await request.json()
      } catch {
        return json(400, { ok: false, error: 'invalid-json' })
      }
      if (body === null || typeof body !== 'object' || !Array.isArray(body.commands)) {
        return json(400, { ok: false, error: 'invalid-body' })
      }
      const commands = sanitize(body.commands)
      try {
        await domain.global.set({ commands })
      } catch (error) {
        ctx.logger?.warn?.('dsh-quick-commands: could not save commands: %s', String(error))
        return json(500, { ok: false, error: 'storage-write-failed' })
      }
      return json(200, { ok: true, value: commands })
    },
  }), 'dsh-quick-commands: command route')
}
