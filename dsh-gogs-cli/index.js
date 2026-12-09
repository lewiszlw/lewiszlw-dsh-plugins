/**
 * Host half of dsh-gogs-cli.
 *
 * The plugin ships gogs-cli, the gh-style Python CLI from pi-gogs-cli (MIT),
 * under skills/gogs-cli, and registers it as the runtime skill `gogs-cli`.
 * The skill's base directory lets the agent run `python3 scripts/gogs-cli ...`
 * with the bash tool; the CLI itself handles the Gogs API and the headless
 * pull-request web forms. No tools are registered: the capability reaches the
 * model as skill instructions plus the CLI.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const inject = ['skills']

/** Directory the skill instructions resolve their relative resources against. */
const SKILL_DIR = dirname(fileURLToPath(new URL('./skills/gogs-cli/SKILL.md', import.meta.url)))

/** Drop the YAML frontmatter; name and description are registered separately. */
function bodyOf(text) {
  const match = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(text)
  return match === null ? text : text.slice(match[0].length)
}

/**
 * Register the bundled gogs-cli skill for this profile.
 * @param ctx - plugin context with the skills registry.
 */
export function apply(ctx) {
  const content = bodyOf(readFileSync(join(SKILL_DIR, 'SKILL.md'), 'utf8'))
  ctx.effect(() => ctx.skills.register({
    name: 'gogs-cli',
    description: 'gh-style Gogs CLI (Python, shipped with this skill): repositories, issues, and labels over the Gogs API; pull requests have no API, so list/create/merge/close/reopen use headless Web forms and pr comment uses the issues comments API, with every write verified through the API. Run it from the project directory by absolute path: python3 <skill-base>/scripts/gogs-cli.',
    whenToUse: 'Any Gogs read or write task: viewing repositories, listing or filing issues, labels, and pull requests.',
    content,
    source: 'runtime',
    resourceBase: { kind: 'directory', path: SKILL_DIR },
  }), 'dsh-gogs-cli: gogs-cli skill')
}
