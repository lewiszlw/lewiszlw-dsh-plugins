/**
 * Client half of dsh-quick-commands.
 *
 * One fixed row of command chips above the composer, plus a Settings page that
 * edits only that list. The list itself is Host data: the Host half stores it
 * in the `quick_commands` storage domain and serves `/api/quick-commands`, so
 * every browser of this Host reads and writes the same commands.
 *
 * A command with no workspace is general and shows in every session; a command
 * bound to one workspace shows only in that workspace's sessions. Click a chip
 * with an empty composer to send the command immediately; when the composer
 * already holds text or attachments, the command text is inserted at the caret
 * instead, so typing is never replaced.
 */
window.__ModuleLoader__.load({
  id: 'dsh-quick-commands',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'quick-commands'
    const SECTION_ID = 'quick-commands'
    const DOCK_ID = 'quick-commands-dock'
    const API_PATH = '/api/quick-commands'
    /** Key the previous browser-only version wrote; read once to migrate. */
    const LEGACY_KEY = 'dsh-quick-commands.items.v1'
    const EMPTY = []

    const DICTS = {
      zh: {
        'section.title': '快捷指令',
        'settings.help': '每行一条指令。“名称”显示在按钮上，“指令内容”是点按后发送的文字；范围选“所有工作区”即通用指令，选具体工作区则只在该工作区的会话中显示。',
        'settings.empty': '还没有快捷指令，点“添加指令”开始。',
        'settings.loading': '正在读取快捷指令…',
        'settings.loadError': '读取快捷指令失败。',
        'settings.saveError': '保存失败。',
        'settings.retry': '重试',
        'settings.label': '名称',
        'settings.labelPlaceholder': '显示在按钮上的名称',
        'settings.text': '指令内容',
        'settings.textPlaceholder': '点按后发送的内容，例如 /compact 或一段提示词',
        'settings.scope': '范围',
        'settings.general': '所有工作区',
        'settings.missingWorkspace': '工作区已删除',
        'settings.add': '添加指令',
        'settings.delete': '删除',
        'settings.deleteConfirm': '确认删除',
        'settings.moveUp': '上移',
        'settings.moveDown': '下移',
        'chip.untitled': '未命名指令',
      },
      en: {
        'section.title': 'Quick commands',
        'settings.help': 'One command per row. The name appears on the button and the command text is what a click sends; choose “All workspaces” for a general command, or one workspace to show it only in that workspace’s sessions.',
        'settings.empty': 'No quick commands yet. Use “Add command” to create one.',
        'settings.loading': 'Loading quick commands…',
        'settings.loadError': 'Could not load the quick commands.',
        'settings.saveError': 'Could not save the quick commands.',
        'settings.retry': 'Retry',
        'settings.label': 'Name',
        'settings.labelPlaceholder': 'Name shown on the button',
        'settings.text': 'Command text',
        'settings.textPlaceholder': 'What a click sends, such as /compact or a prompt',
        'settings.scope': 'Scope',
        'settings.general': 'All workspaces',
        'settings.missingWorkspace': 'Workspace deleted',
        'settings.add': 'Add command',
        'settings.delete': 'Delete',
        'settings.deleteConfirm': 'Confirm delete',
        'settings.moveUp': 'Move up',
        'settings.moveDown': 'Move down',
        'chip.untitled': 'Untitled command',
      },
    }

    const DOCK_CSS =
      '.dqc-inset{box-sizing:border-box;' +
      'width:calc(100% - var(--dsh-composer-side-clearance,16px) - var(--dsh-composer-side-clearance,16px) - var(--dsh-composer-dock-inset,8px) - var(--dsh-composer-dock-inset,8px));' +
      'max-width:calc(var(--dsh-composer-card-max-width,952px) - var(--dsh-composer-dock-inset,8px) - var(--dsh-composer-dock-inset,8px));' +
      'margin:0 auto;padding:0 var(--dsh-composer-dock-inset,8px)}' +
      '.dqc-dock{display:flex;align-items:center;flex-wrap:wrap;gap:6px;min-width:0;font-size:12px;line-height:18px;font-family:inherit}' +
      '.dqc-chip{box-sizing:border-box;display:inline-flex;align-items:center;flex:0 0 auto;height:24px;max-width:220px;padding:0 10px;' +
      'border:1px solid var(--dsw-alias-border-l2);border-radius:999px;background:var(--dsw-alias-bg-layer-1);' +
      'color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:1;cursor:pointer;white-space:nowrap;' +
      'overflow:hidden;text-overflow:ellipsis;transition:background-color .12s ease,color .12s ease}' +
      '.dqc-chip:hover:enabled{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}' +
      '.dqc-chip:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}' +
      '.dqc-chip:disabled{opacity:.5;cursor:default}'

    const SETTINGS_CSS =
      '.dqc-page{box-sizing:border-box;display:flex;justify-content:center;min-height:100%;padding:10px 10px 14px}' +
      '.dqc-panel{display:flex;flex-direction:column;gap:12px;width:100%;max-width:720px;min-width:0}' +
      '.dqc-title{margin:0;font-size:16px;font-weight:600;color:var(--dsw-alias-label-primary);font-family:inherit}' +
      '.dqc-help{margin:0;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary);font-family:inherit}' +
      '.dqc-empty{margin:0;padding:18px 12px;border:1px dashed var(--dsw-alias-border-l2);border-radius:10px;' +
      'color:var(--dsw-alias-label-secondary);font-size:13px;text-align:center;font-family:inherit}' +
      '.dqc-state{margin:0;padding:18px 12px;border:1px dashed var(--dsw-alias-border-l2);border-radius:10px;' +
      'color:var(--dsw-alias-label-secondary);font-size:13px;text-align:center;font-family:inherit;' +
      'display:flex;flex-direction:column;gap:10px;align-items:center}' +
      '.dqc-warn{margin:0;padding:8px 10px;border:1px solid var(--dsw-alias-state-error-primary);border-radius:8px;' +
      'color:var(--dsw-alias-state-error-primary);font-size:12px;display:flex;gap:8px;align-items:center;' +
      'justify-content:space-between;flex-wrap:wrap;font-family:inherit}' +
      '.dqc-warn-detail{opacity:.8;word-break:break-word;font-family:inherit}' +
      '.dqc-card{box-sizing:border-box;display:flex;flex-direction:column;gap:8px;padding:10px;' +
      'border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-layer-1)}' +
      '.dqc-card-head{display:flex;align-items:center;gap:8px;min-width:0}' +
      '.dqc-input,.dqc-select,.dqc-textarea{box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;' +
      'background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;padding:6px 8px;min-width:0}' +
      '.dqc-input{flex:1 1 auto}' +
      '.dqc-select{flex:0 1 auto;max-width:170px}' +
      '.dqc-textarea{width:100%;min-height:48px;line-height:1.5;resize:vertical;font-family:inherit}' +
      '.dqc-input:focus-visible,.dqc-select:focus-visible,.dqc-textarea:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}' +
      '.dqc-icon-btn{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;' +
      'border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);' +
      'font:inherit;font-size:14px;line-height:1;cursor:pointer}' +
      '.dqc-icon-btn:hover:enabled{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}' +
      '.dqc-icon-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}' +
      '.dqc-icon-btn:disabled{opacity:.4;cursor:default}' +
      '.dqc-icon-btn.dqc-danger{color:var(--dsw-alias-state-error-primary)}' +
      '.dqc-add{align-self:flex-start;height:30px;padding:0 14px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;' +
      'background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;cursor:pointer}' +
      '.dqc-add:hover{background:var(--dsw-alias-bg-layer-2)}' +
      '.dqc-add:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}' +
      '@media(max-width:520px){.dqc-card-head{flex-wrap:wrap}.dqc-select{max-width:none}}'

    /* ------------------------------------------------------------------ *
     * Store: the Host is authoritative. `snapshot.phase` drives the loading
     * and error states; local edits are optimistic and saved through the
     * authenticated route, never into localStorage (the old key is only read
     * once to migrate commands written by the browser-only version).
     * ------------------------------------------------------------------ */

    let snapshot = { phase: 'idle', items: [], error: null, saving: false, saveError: null }
    const listeners = new Set()
    let loading = null
    let saveTimer = null
    let saving = false
    let pendingSave = false
    let legacyPending = false

    function emit() {
      for (const listener of Array.from(listeners)) listener()
    }

    function subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    }

    function getSnapshot() {
      return snapshot
    }

    function setSnapshot(patch) {
      snapshot = { ...snapshot, ...patch }
      emit()
    }

    function newId() {
      return 'qc-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)
    }

    function firstLine(text) {
      const line = text.split('\n')[0].trim()
      return line.length > 24 ? line.slice(0, 24) + '…' : line
    }

    function sanitize(value) {
      if (!Array.isArray(value)) return []
      const result = []
      for (const item of value) {
        if (item === null || typeof item !== 'object') continue
        const text = typeof item.text === 'string' ? item.text : ''
        const rawLabel = typeof item.label === 'string' ? item.label.trim() : ''
        if (rawLabel === '' && text.trim() === '') continue
        result.push({
          id: typeof item.id === 'string' && item.id !== '' ? item.id : newId(),
          label: rawLabel,
          text,
          workspaceId: typeof item.workspaceId === 'string' && item.workspaceId !== '' ? item.workspaceId : null,
        })
      }
      return result
    }

    function readLegacy() {
      try {
        const raw = window.localStorage.getItem(LEGACY_KEY)
        return raw === null ? [] : sanitize(JSON.parse(raw))
      } catch (_error) {
        return []
      }
    }

    function clearLegacy() {
      try {
        window.localStorage.removeItem(LEGACY_KEY)
      } catch (_error) {
        // A browser that refuses the removal keeps the old copy; it is no longer read.
      }
    }

    function loadItems() {
      if (snapshot.phase === 'ready') return Promise.resolve()
      if (loading !== null) return loading
      setSnapshot({ phase: 'loading', error: null })
      loading = (async () => {
        try {
          const response = await fetch(API_PATH, { credentials: 'same-origin', cache: 'no-store' })
          const payload = await response.json().catch(() => null)
          if (!response.ok || payload === null || payload.ok !== true || !Array.isArray(payload.value)) {
            throw new Error('HTTP ' + String(response.status))
          }
          const items = sanitize(payload.value)
          const legacy = items.length === 0 ? readLegacy() : []
          if (legacy.length > 0) {
            legacyPending = true
            setSnapshot({ phase: 'ready', items: legacy, error: null })
            scheduleSave()
          } else {
            setSnapshot({ phase: 'ready', items, error: null })
          }
        } catch (error) {
          console.warn('[quick-commands] could not load the commands from the Host', error)
          setSnapshot({ phase: 'error', error: String(error && error.message ? error.message : error) })
        } finally {
          loading = null
        }
      })()
      return loading
    }

    function retryLoad() {
      if (loading !== null) return
      setSnapshot({ phase: 'idle', error: null })
      void loadItems()
    }

    function scheduleSave() {
      pendingSave = true
      if (saveTimer !== null) clearTimeout(saveTimer)
      saveTimer = setTimeout(() => {
        saveTimer = null
        void flushSave()
      }, 350)
    }

    function retrySave() {
      if (saving) return
      pendingSave = true
      void flushSave()
    }

    function flushSave() {
      if (saving || !pendingSave || snapshot.phase !== 'ready') return Promise.resolve()
      pendingSave = false
      saving = true
      setSnapshot({ saving: true, saveError: null })
      const commands = snapshot.items.filter(item => item.label.trim() !== '' || item.text.trim() !== '')
      return fetch(API_PATH, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ commands }),
      }).then(async (response) => {
        const payload = await response.json().catch(() => null)
        if (!response.ok || payload === null || payload.ok !== true) {
          throw new Error((payload && payload.error) || ('HTTP ' + String(response.status)))
        }
        if (legacyPending) {
          legacyPending = false
          clearLegacy()
        }
        setSnapshot({ saving: false, saveError: null })
        if (pendingSave) scheduleSave()
      }).catch((error) => {
        console.warn('[quick-commands] could not save the commands to the Host', error)
        pendingSave = true
        setSnapshot({ saving: false, saveError: String(error && error.message ? error.message : error) })
      }).finally(() => {
        saving = false
      })
    }

    function updateItems(next) {
      setSnapshot({ items: next })
      scheduleSave()
    }

    function useSnapshot() {
      const [value, setValue] = React.useState(getSnapshot)
      React.useEffect(() => {
        const off = subscribe(() => setValue(getSnapshot()))
        void loadItems()
        return off
      }, [])
      return value
    }

    /* ------------------------------------------------------------------ *
     * Shared helpers
     * ------------------------------------------------------------------ */

    function workspaceItems(props) {
      if (typeof props.useWorkspaces !== 'function') return EMPTY
      const items = props.useWorkspaces(snapshotValue => snapshotValue.items)
      return Array.isArray(items) ? items : EMPTY
    }

    function sessionCwd(props, sessionId) {
      if (typeof props.useSessions !== 'function' || sessionId === undefined) return undefined
      return props.useSessions((state) => {
        const row = state.byId[sessionId]
        return row === undefined ? undefined : row.cwd
      })
    }

    function workspaceIdFor(sessionId, workspaces, cwd) {
      for (const workspace of workspaces) {
        if (sessionId !== undefined && Array.isArray(workspace.sessionIds) && workspace.sessionIds.includes(sessionId)) {
          return workspace.workspaceId
        }
      }
      if (typeof cwd === 'string' && cwd !== '') {
        for (const workspace of workspaces) {
          if (workspace.path === cwd) return workspace.workspaceId
        }
      }
      return null
    }

    function chipLabel(t, item) {
      const label = typeof item.label === 'string' ? item.label.trim() : ''
      if (label !== '') return label
      return firstLine(item.text) || t('chip.untitled')
    }

    /**
     * Use one command: send it when the composer is empty, otherwise place it
     * at the caret. A failed insertion never replaces what the person typed.
     */
    function activate(item, inputActions, draft, attachmentCount, phase) {
      const text = typeof item.text === 'string' ? item.text : ''
      if (text.trim() === '' || phase !== 'plain') return
      if (inputActions === null || typeof inputActions !== 'object'
        || typeof inputActions.setDraft !== 'function') {
        console.warn('[quick-commands] the slot did not provide inputActions')
        return
      }
      try {
        if (draft.trim() === '' && attachmentCount === 0) {
          inputActions.setDraft(text)
          if (typeof inputActions.submit === 'function') inputActions.submit()
          return
        }
        if (typeof inputActions.captureInsertion === 'function' && typeof inputActions.insertText === 'function') {
          const inserted = inputActions.insertText(text, inputActions.captureInsertion())
          if (inserted === true) return
        }
        console.warn('[quick-commands] could not insert the command at the caret')
      } catch (error) {
        console.warn('[quick-commands] could not use the command', error)
      }
    }

    /* ------------------------------------------------------------------ *
     * Components
     * ------------------------------------------------------------------ */

    function QuickCommandDock(props) {
      const t = typeof props.t === 'function' ? props.t : key => key
      const store = useSnapshot()
      const workspaces = workspaceItems(props)
      const cwd = sessionCwd(props, props.sessionId)
      const draft = typeof props.useInput === 'function' ? props.useInput(snapshotValue => snapshotValue.draft) : ''
      const attachmentCount = typeof props.useInput === 'function'
        ? props.useInput(snapshotValue => snapshotValue.attachmentIds.length)
        : 0
      const phase = typeof props.useInput === 'function' ? props.useInput(snapshotValue => snapshotValue.phase) : 'plain'
      if (store.phase !== 'ready') return null
      const workspaceId = workspaceIdFor(props.sessionId, workspaces, cwd)
      const visible = store.items.filter(item => item.workspaceId === null
        || (workspaceId !== null && item.workspaceId === workspaceId))
      if (visible.length === 0) return null
      return h('div', { className: 'dqc-inset' },
        h('style', { key: 'style' }, DOCK_CSS),
        h('div', { className: 'dqc-dock', role: 'group', 'aria-label': t('section.title') },
          visible.map(item => h('button', {
            key: item.id,
            type: 'button',
            className: 'dqc-chip',
            title: item.text,
            disabled: phase !== 'plain',
            onClick: () => activate(item, props.inputActions, draft, attachmentCount, phase),
          }, chipLabel(t, item)))))
    }

    function QuickCommandsSettings(props) {
      const t = typeof props.t === 'function' ? props.t : key => key
      const store = useSnapshot()
      const workspaces = workspaceItems(props)
      const [confirmId, setConfirmId] = React.useState(null)

      function update(index, patch) {
        updateItems(store.items.map((item, position) => (position === index ? { ...item, ...patch } : item)))
      }

      function addItem() {
        setConfirmId(null)
        updateItems(store.items.concat({ id: newId(), label: '', text: '', workspaceId: null }))
      }

      function removeItem(index) {
        setConfirmId(null)
        updateItems(store.items.filter((_item, position) => position !== index))
      }

      function moveItem(index, delta) {
        const target = index + delta
        if (target < 0 || target >= store.items.length) return
        const next = store.items.slice()
        const moved = next.splice(index, 1)[0]
        next.splice(target, 0, moved)
        updateItems(next)
      }

      const knownWorkspace = (id) => workspaces.some(workspace => workspace.workspaceId === id)

      const children = [
        h('h2', { key: 'title', className: 'dqc-title' }, t('section.title')),
        h('p', { key: 'help', className: 'dqc-help' }, t('settings.help')),
      ]

      if (store.phase === 'idle' || store.phase === 'loading') {
        children.push(h('p', { key: 'loading', className: 'dqc-state' }, t('settings.loading')))
      } else if (store.phase === 'error') {
        children.push(h('div', { key: 'load-error', className: 'dqc-state' },
          h('span', null, t('settings.loadError')),
          store.error === null ? null : h('span', { className: 'dqc-warn-detail' }, store.error),
          h('button', { type: 'button', className: 'dqc-add', onClick: () => retryLoad() }, t('settings.retry'))))
      } else {
        if (store.saveError !== null) {
          children.push(h('div', { key: 'save-error', className: 'dqc-warn' },
            h('span', null, t('settings.saveError') + ' ' + String(store.saveError)),
            h('button', { type: 'button', className: 'dqc-add', onClick: () => retrySave() }, t('settings.retry'))))
        }
        if (store.items.length === 0) {
          children.push(h('p', { key: 'empty', className: 'dqc-empty' }, t('settings.empty')))
        }
        children.push(...store.items.map((item, index) => h('div', { key: item.id, className: 'dqc-card' },
          h('div', { className: 'dqc-card-head' },
            h('input', {
              className: 'dqc-input',
              type: 'text',
              value: item.label,
              placeholder: t('settings.labelPlaceholder'),
              'aria-label': t('settings.label'),
              spellCheck: false,
              onChange: (event) => update(index, { label: event.target.value }),
            }),
            h('select', {
              className: 'dqc-select',
              value: item.workspaceId === null ? '' : item.workspaceId,
              'aria-label': t('settings.scope'),
              title: t('settings.scope'),
              onChange: (event) => update(index, { workspaceId: event.target.value === '' ? null : event.target.value }),
            },
            h('option', { value: '' }, t('settings.general')),
            item.workspaceId !== null && !knownWorkspace(item.workspaceId)
              ? h('option', { value: item.workspaceId }, t('settings.missingWorkspace'))
              : null,
            workspaces.map(workspace => h('option', { key: workspace.workspaceId, value: workspace.workspaceId }, workspace.title))),
            h('button', {
              type: 'button',
              className: 'dqc-icon-btn',
              title: t('settings.moveUp'),
              'aria-label': t('settings.moveUp'),
              disabled: index === 0,
              onClick: () => moveItem(index, -1),
            }, '\u2191'),
            h('button', {
              type: 'button',
              className: 'dqc-icon-btn',
              title: t('settings.moveDown'),
              'aria-label': t('settings.moveDown'),
              disabled: index === store.items.length - 1,
              onClick: () => moveItem(index, 1),
            }, '\u2193'),
            h('button', {
              type: 'button',
              className: 'dqc-icon-btn' + (confirmId === item.id ? ' dqc-danger' : ''),
              title: confirmId === item.id ? t('settings.deleteConfirm') : t('settings.delete'),
              'aria-label': confirmId === item.id ? t('settings.deleteConfirm') : t('settings.delete'),
              onClick: () => {
                if (confirmId === item.id) removeItem(index)
                else setConfirmId(item.id)
              },
            }, confirmId === item.id ? '\u2713' : '\u2715')),
          h('textarea', {
            className: 'dqc-textarea',
            rows: 2,
            value: item.text,
            placeholder: t('settings.textPlaceholder'),
            'aria-label': t('settings.text'),
            spellCheck: false,
            onChange: (event) => update(index, { text: event.target.value }),
          }))))
        children.push(h('button', {
          key: 'add',
          type: 'button',
          className: 'dqc-add',
          onClick: addItem,
        }, '+ ' + t('settings.add')))
      }

      return h('div', { className: 'dqc-page' },
        h('style', { key: 'style' }, SETTINGS_CSS),
        h('div', { className: 'dqc-panel' }, children))
    }

    function SectionIcon(props) {
      const size = typeof props.size === 'number' ? props.size : 18
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      },
      h('path', { d: 'M5 7h9M5 12h6M5 17h4' }),
      h('path', { d: 'm16 9 4 3-4 3z', fill: 'currentColor', stroke: 'none' }))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICTS), 'dsh-quick-commands: dictionaries')

        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock',
          id: DOCK_ID,
          order: 5,
          locale: NS,
        }, QuickCommandDock))

        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: SECTION_ID,
          order: 27,
          locale: NS,
          label: () => ctx.locale.bind(NS)('section.title'),
        }, QuickCommandsSettings))

        ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
          name: 'settings.section.icon',
          id: SECTION_ID,
        }, SectionIcon))
      },
    }
  },
})
