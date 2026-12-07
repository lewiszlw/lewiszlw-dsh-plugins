/**
 * Client half of dsh-session-panel-git-branch: one Session-panel Environment row showing the
 * git branch of the directory the Session's tool calls run in.
 *
 * The row asks the Host once on mount, when the Session's directory changes,
 * and then every 30 seconds, so a checkout inside the Session updates the row.
 * No branch (not a repository, no live Session, or a remote environment without
 * the environment registry) renders nothing.
 */
window.__ModuleLoader__.load({
  id: 'dsh-session-panel-git-branch',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'session-panel-git-branch'
    const API_PATH = '/api/session-panel-git-branch'
    const REFRESH_MS = 30000

    const DICTS = {
      zh: {
        'row.label': 'Git 分支',
        'row.detached': 'detached HEAD（显示短哈希）',
      },
      en: {
        'row.label': 'Git branch',
        'row.detached': 'Detached HEAD (short hash)',
      },
    }

    /**
     * Read one Session's branch, re-reading when its directory changes and
     * periodically while the row is mounted.
     * @param sessionId - the Session the row belongs to.
     * @param path - the Session's directory, used as the dependency that tells us to re-read.
     * @returns the latest route value, or null.
     */
    function useBranch(sessionId, path) {
      const [value, setValue] = React.useState(null)
      React.useEffect(() => {
        if (path === undefined) return undefined
        let cancelled = false
        let timer = null
        const load = async () => {
          try {
            const response = await fetch(API_PATH + '?sessionId=' + encodeURIComponent(sessionId), {
              credentials: 'same-origin',
              cache: 'no-store',
            })
            const payload = await response.json().catch(() => null)
            if (!response.ok || payload === null || payload.ok !== true) {
              throw new Error('HTTP ' + String(response.status))
            }
            if (!cancelled) setValue(payload.value)
          } catch (error) {
            if (!cancelled) setValue(null)
            console.warn('[session-panel-git-branch] could not read the branch', error)
          }
        }
        void load()
        timer = setInterval(() => {
          void load()
        }, REFRESH_MS)
        return () => {
          cancelled = true
          clearInterval(timer)
        }
      }, [sessionId, path])
      return value
    }

    /** Plain branch glyph, drawn with the row ink. */
    function BranchIcon() {
      return h('svg', {
        width: 16,
        height: 16,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      },
      h('circle', { cx: 7, cy: 5.5, r: 2.3 }),
      h('circle', { cx: 7, cy: 18.5, r: 2.3 }),
      h('circle', { cx: 17, cy: 8, r: 2.3 }),
      h('path', { d: 'M7 7.8v8.4' }),
      h('path', { d: 'M17 10.3c0 3.1-3.4 3.6-7 4.2' }))
    }

    /**
     * The Environment-section row. It follows the working-folder row's path
     * sources so it appears with the same Session directory.
     */
    function GitBranchRow(props) {
      const t = typeof props.t === 'function' ? props.t : key => key
      const sessionId = props.sessionId
      const current = typeof props.useProjection === 'function' ? props.useProjection('workingDirectory') : undefined
      const createdIn = typeof props.useSessions === 'function'
        ? props.useSessions(snapshot => snapshot.byId[sessionId]?.cwd)
        : undefined
      const workspacePath = typeof props.useWorkspaces === 'function'
        ? props.useWorkspaces(snapshot => snapshot.items.find(item => item.sessionIds.includes(sessionId))?.path)
        : undefined
      const path = current ?? createdIn ?? workspacePath
      const value = useBranch(sessionId, path)
      if (path === undefined || value === null || typeof value.branch !== 'string' || value.branch === '') return null
      const title = [t('row.label') + ': ' + value.branch]
      if (value.detached === true) title.push(t('row.detached'))
      if (typeof value.root === 'string' && value.root !== '') title.push(value.root)
      return h('div', { 'data-session-panel-row': '', 'data-session-panel-git-branch': '' },
        h('span', { 'data-row-part': 'body' },
          h('span', { 'data-row-part': 'icon', 'aria-hidden': true }, h(BranchIcon)),
          h('span', { 'data-row-part': 'content', title: title.join('\n') }, value.branch)))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICTS), 'dsh-session-panel-git-branch: dictionaries')

        ctx.slots.inject('conversation.session.panel.environment.row', () => ctx.slots.register({
          name: 'conversation.session.panel.environment.row',
          id: 'session-panel-git-branch',
          order: 5,
          locale: NS,
        }, GitBranchRow))
      },
    }
  },
})
