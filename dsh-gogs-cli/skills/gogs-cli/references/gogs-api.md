# Gogs API Reference (authoritative for `gogs-cli`)

Source of truth for the `gogs-cli` command surface. Captured from the official
Gogs API docs (`https://gogs.io/api-reference/introduction`, full index
`https://gogs.io/llms.txt`) and verified against the local instance
**`http://192.168.0.164:13000` (Gogs 0.11.97.1116, probed 2026-12-09)**.

Any future change to `gogs-cli` commands MUST be justified against this map.
The official API docs at `https://gogs.io/api-reference/introduction` are the
sole interface reference; update this file when the API or the instance changes.

## Conventions

- Base path: `/api/v1`.
- Auth: `Authorization: token <TOKEN>`. The token is read from
  **`~/.config/gogs-cli/config`** (`GOGS_TOKEN`; never printed). The legacy
  location `~/.codex/local/gogs-workflow/.env` is still honored, and a
  `<repo-root>/.gogs.local.env` may override per repository.
- Web form credentials (`GOGS_USERNAME`/`GOGS_PASSWORD`) are read from the same
  files and are used **only** for the PR Web-UI form operations.
- `:owner/:repo` resolves from the `origin` git remote unless overridden.
- List endpoints paginate with `?page=N` (~10/page). Gogs ignores `limit`; the
  `type=` param (a Gitea feature) is also ignored. `state=all` is **not** honored
  — pass a concrete `state=open`/`closed` and combine them for "all".

## Configuration

| Key | Used by | Notes |
|---|---|---|
| `GOGS_BASE_URL` / `GOGS_WEB_BASE_URL` | API + webform | Probed live; `GOGS_FALLBACK_URLS` tries more addresses |
| `GOGS_TOKEN` | API | Required for repo/issue/label and `pr view`/`pr comment` |
| `GOGS_USERNAME` / `GOGS_PASSWORD` | webform | Required for `pr list/create/merge/close/reopen` |
| `GOGS_API_BASE_URL` | API | Optional override, default `<base>/api/v1` |

Canonical file: `~/.config/gogs-cli/config` (chmod 600). Legacy:
`~/.codex/local/gogs-workflow/.env`. Per-repo: `<repo-root>/.gogs.local.env`.

## Repository (API — read only is wrapped)

| Method | Path | Status | `gogs-cli` |
|---|---|---|---|
| GET | `/repos/:owner/:repo` | 200 | `repo view`; also `default_branch` for `pr create` / `issue develop` |
| GET | `/user/repos` | 200 | `repo list` (authenticated user) |
| GET | `/users/:username/repos` | 200 | `repo list --user <name>` |
| GET | `/repos/:owner/:repo/branches` | 200 | `pr create` head validation (paginated; all branches) |

`repo create/delete/fork/collaborators` are management endpoints — intentionally
**not** wrapped.

## Issues (API)

| Method | Path | Status | `gogs-cli` |
|---|---|---|---|
| GET | `/repos/:owner/:repo/issues` | 200 | `issue list` (supports `state`, `labels`, `assignee`) |
| GET | `/repos/:owner/:repo/issues/:number` | 200 | `issue view`, `pr view` (asserts `pull_request`) |
| POST | `/repos/:owner/:repo/issues` | 201 | `issue create` (body: `title`, `body`, `assignee`, `milestone`, `labels` IDs) |
| PATCH | `/repos/:owner/:repo/issues/:number` | 200 | `issue edit` / `issue close` / `issue reopen` (title/body/state) |
| GET | `/repos/:owner/:repo/issues/:number/comments` | 200 | comments read-back for `issue comment` / `pr comment` |
| POST | `/repos/:owner/:repo/issues/:number/comments` | 201 | `issue comment`, `pr comment` |

Notes:
- `labels` on **create** takes label IDs. `gogs-cli --label NAME` resolves names
  → IDs via `GET /repos/:owner/:repo/labels`.
- **Gogs 0.11 ignores `labels` on `PATCH /issues/:number`** (verified 2026-12-09:
  the request returns 200 but the label list is unchanged). Therefore
  `gogs-cli` does not expose label editing; labels are only set at creation.
- Closing = `PATCH /issues/:number {"state":"closed"}`; reopen =
  `{"state":"open"}`.
- A PR is an issue: `GET /issues/:number` carries a `pull_request` object.

## Labels (API)

| Method | Path | Status | `gogs-cli` |
|---|---|---|---|
| GET | `/repos/:owner/:repo/labels` | 200 | `label list` |

Only `label list` is wrapped (to support `--label` name resolution). Label
create/edit/delete are management ops — not wrapped.

## Pull Requests (NO API — Python stdlib webform)

| Path | Status | Conclusion |
|---|---|---|
| `GET /repos/:owner/:repo/pulls` | **404** | No PR list endpoint |
| `GET /repos/:owner/:repo/pulls/:number` | **404** | No PR get endpoint |
| `POST /repos/:owner/:repo/pulls` | **absent** | No PR create endpoint |
| merge/close/reopen | **absent** | No PR mutation endpoints |

Gogs registers **no PR API routes**, and the issues list **excludes** PRs
entirely (a PR is only observable via `GET /issues/:number`, which then carries a
`pull_request` key). Therefore in `gogs-cli`:

- **`pr view N`** — issues endpoint: asserts `pull_request` is present.
  Authoritative for `state`/`merged`; this Gogs returns only `merged` and
  `merged_at` in `pull_request` (no base/head/user inside it).
- **`pr list`** — no API; scrapes the Web UI
  `/pulls?type=all&state=<open|closed>&page=N` (Cookie login, paginated). After
  applying `--limit`, each displayed row gets **one** `GET /issues/:n` to add
  `html_url`, `user.login`, `merged`, and `base.ref`/`head.ref` (the latter two
  are empty on this instance because the issues API does not expose branch
  info). The closed tab groups merged PRs as "closed"; use `pr view N` for the
  precise merged state. `--base/--head` are not filterable here.
- **PR writes** (`pr create`, `pr merge`, `pr close`, `pr reopen`) use the
  **Python stdlib webform engine** (not ego-browser): a Cookie session logs in
  with `GOGS_USERNAME`/`GOGS_PASSWORD`, reads the `_csrf` meta token, and POSTs
  the Web UI forms (`/compare/...`, `/pulls/N`, `/pulls/N/merge`, and the
  comment form's hidden `status` field). No browser or OS dependency.
- **`pr create` branch rules** — `--base` defaults to the repository
  `default_branch` (fallback `develop`). Before opening the compare page,
  `--head` is validated: it must not be a detached `HEAD`, must differ from the
  base, and must exist in the remote branch list (paginated
  `GET /repos/:owner/:repo/branches`).
- **`pr comment`** — PRs are issues, so this POSTs
  `/issues/:number/comments` and reads the comment back through the issues
  comments API.
- **Verification**: every webform write is verified through the issues API
  (`pull_request.merged === true`, issue `state`, or the comment read-back)
  before reporting success — a submitted form alone is never reported as
  success.
- **`pr merge` nothing-to-merge detection**: when Gogs renders no merge button
  (empty-diff / nothing-to-merge, conflict, or already-merged), `gogs-cli` reads
  the page banner + the issues-API `merged` flag and returns a **non-zero warning
  (exit 2)** carrying `reason` (`empty_diff` · `conflict` · `already_merged` ·
  `not_mergeable`) and the raw banner text — distinct from a hard failure (exit 1).

## Token setup

When `GOGS_TOKEN` is missing, `gogs-cli` stops and instructs:

1. Log in to the Gogs Web UI.
2. Open `<base>/user/settings/applications`.
3. Generate a token (e.g. named `gogs-cli`).
4. Save to `~/.config/gogs-cli/config` as `GOGS_TOKEN=<token>` (chmod 600).
