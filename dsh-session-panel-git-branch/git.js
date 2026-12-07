/**
 * Read the git branch of a working directory using only the supplied
 * environment APIs (`fs`, `path`), so the same function runs locally with
 * node:fs/promises + node:path and inside a selected execution environment
 * through `ctx.environments.define`.
 *
 * It walks up from the directory looking for `.git` (a directory, or a file
 * pointing at a worktree/submodule gitdir), reads `HEAD`, and reports the
 * branch name; a detached HEAD reports its short commit hash. No git process
 * runs, so this works without git installed.
 *
 * The function must stay self-contained: the environment registry sends its
 * source to the target machine.
 * @param args - the starting directory.
 * @param env - filesystem and path APIs of the machine to read.
 * @returns the branch name (or short hash), the repository root, and whether HEAD is detached.
 */
export async function readGitBranch(args, env) {
  let dir = args.cwd
  for (let depth = 0; depth < 64; depth += 1) {
    const dotGit = env.path.join(dir, '.git')
    let stats
    try {
      stats = await env.fs.stat(dotGit)
    } catch (error) {
      if (error === null || typeof error !== 'object' || error.code !== 'ENOENT') throw error
    }
    if (stats !== undefined) {
      const root = dir
      let gitDir = dotGit
      if (stats.isFile()) {
        let pointer
        try {
          pointer = await env.fs.readFile(dotGit, 'utf8')
        } catch (error) {
          if (error !== null && typeof error === 'object' && error.code === 'ENOENT') return { branch: null, root: null, detached: false }
          throw error
        }
        const match = /^gitdir:\s*(.+?)\s*$/m.exec(pointer)
        if (match === null) return { branch: null, root: null, detached: false }
        gitDir = env.path.resolve(env.path.dirname(dotGit), match[1])
      } else if (!stats.isDirectory()) {
        return { branch: null, root: null, detached: false }
      }
      let head
      try {
        head = (await env.fs.readFile(env.path.join(gitDir, 'HEAD'), 'utf8')).trim()
      } catch (error) {
        if (error !== null && typeof error === 'object' && error.code === 'ENOENT') return { branch: null, root: null, detached: false }
        throw error
      }
      const ref = /^ref:\s*refs\/heads\/(.+)$/.exec(head)
      if (ref !== null) return { branch: ref[1], root, detached: false }
      if (/^[0-9a-f]{40}$/i.test(head)) return { branch: head.slice(0, 12), root, detached: true }
      return { branch: null, root, detached: false }
    }
    const parent = env.path.dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return { branch: null, root: null, detached: false }
}
