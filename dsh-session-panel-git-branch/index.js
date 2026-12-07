/**
 * Host half of dsh-session-panel-git-branch.
 *
 * Answers the browser's branch lookup for one Session: the directory is the
 * Session's working directory for the local environment, or the directory the
 * Session selected on a non-local execution environment. The same
 * `readGitBranch` function reads both, locally through node:fs and remotely
 * through `ctx.environments`.
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { z } from 'zod'
import { readGitBranch } from './git.js'

/** Exact route the Client half calls with the page's own credentials. */
const API_PATH = '/api/session-panel-git-branch'

/** Shape every run returns, whether it ran here or on another machine. */
const branchSchema = z.object({
  branch: z.string().nullable(),
  root: z.string().nullable(),
  detached: z.boolean(),
})

/**
 * JSON response.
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

export const inject = ['agents', 'workingDirectory', 'connection']

/**
 * Register the authenticated branch route.
 * @param ctx - plugin context with the Session, directory, and connection services.
 */
export function apply(ctx) {
  let remoteRunner = null

  /**
   * The environment runner for non-local selections, defined on first use so a
   * profile without the environment registry keeps working locally.
   * @returns the runner, or null when the registry is not mounted.
   */
  function runnerFor() {
    if (remoteRunner !== null) return remoteRunner
    const environments = ctx.get('environments')
    if (environments === undefined) return null
    remoteRunner = environments.define(readGitBranch, { result: branchSchema })
    return remoteRunner
  }

  /**
   * Read one Session's branch in the environment its tool calls use.
   * @param sessionId - the Session id from the query.
   * @param signal - aborts the remote run when the request goes away.
   * @returns the branch facts, or null when nothing can be read.
   */
  async function branchOf(sessionId, signal) {
    const agent = ctx.agents.get(sessionId)
    if (agent === undefined) return null
    const session = agent.session
    const remote = ctx.workingDirectory.environment(session)
    if (remote === undefined) {
      return readGitBranch({ cwd: ctx.workingDirectory.get(session) }, { fs, path })
    }
    const runner = runnerFor()
    if (runner === null) return null
    return runner(remote.id, { cwd: remote.cwd }, { signal })
  }

  ctx.effect(() => ctx.connection.fetch.register({
    path: API_PATH,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: async (request) => {
      const sessionId = new URL(request.url).searchParams.get('sessionId') ?? ''
      if (sessionId === '') return json(400, { ok: false, error: 'missing-session' })
      try {
        return json(200, { ok: true, value: await branchOf(sessionId, request.signal) })
      } catch (error) {
        ctx.logger?.warn?.('dsh-session-panel-git-branch: could not read the branch: %s', String(error))
        return json(200, { ok: true, value: null })
      }
    },
  }), 'dsh-session-panel-git-branch: branch route')
}
