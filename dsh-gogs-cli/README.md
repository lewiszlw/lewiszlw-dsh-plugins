# dsh-gogs-cli

DSH（DeepSeek Harness）插件：把 [summerway/pi-gogs-cli](https://github.com/summerway/pi-gogs-cli)
以**同样的 skill + CLI 形式**引入 DSH。

插件不注册 Agent 工具，而是：

1. 随包附带 `gogs-cli`（Python 3 stdlib，MIT，基于 pi-gogs-cli 并按本机实例做过修改）；
2. 把它注册成运行时 skill **`gogs-cli`**；
3. Agent 需要操作 Gogs 时先加载这个 skill，然后从**项目目录**用绝对路径运行：

```sh
python3 <skill-base>/scripts/gogs-cli <repo|issue|label|pr> ...
```

`skill` 工具会显示这个 skill 的 base directory。用绝对路径、保持 cwd 在项目目录，
CLI 才能按上游行为从项目 `origin` remote 推导默认 `OWNER/REPO`、读取项目里的
`.gogs.local.env`；不依赖 PATH 安装。

## 命令

与 gogs-cli 完全一致（`--json` 可用于机器可读输出）：

```
gogs-cli repo  view|list
gogs-cli issue list|view|create|edit|close|reopen|comment|develop
gogs-cli label list
gogs-cli pr    list|view|comment|create|merge|close|reopen
```

- 仓库 / Issue / 标签使用 Gogs API；PR 没有 API，list/create/merge/close/reopen 通过无头 Web
  表单提交，并在报告成功前用 API 复核；`pr comment` 走 issues comments API 并回读确认。
- `pr create` 的 `--base` 默认取仓库 `default_branch`（本实例为 `master`，失败回退 `develop`）；
  `--head` 会先校验非 detached、不等于 base、且远端分支存在，再打开 compare 表单。
- 默认 `OWNER/REPO` 来自当前目录的 `origin` remote，或显式传 `OWNER/REPO`。
- 完整说明与端点映射见 [`skills/gogs-cli/SKILL.md`](skills/gogs-cli/SKILL.md) 与
  [`skills/gogs-cli/references/gogs-api.md`](skills/gogs-cli/references/gogs-api.md)。

## 配置

与 gogs-cli 相同，按优先级：

1. 进程环境变量（DSH 会加载 `$DSH_HOME/.env`）；
2. `<repo>/.gogs.local.env`；
3. `~/.config/gogs-cli/config`（旧位置 `~/.codex/local/gogs-workflow/.env` 仍读取）。

| 变量 | 用途 |
|---|---|
| `GOGS_BASE_URL`（或 `GOGS_WEB_BASE_URL`） | Gogs Web/API 根地址 |
| `GOGS_FALLBACK_URLS` | 备用地址，空格/逗号分隔，依次探测 |
| `GOGS_TOKEN` | API Token（`<base>/user/settings/applications`） |
| `GOGS_USERNAME` / `GOGS_PASSWORD` | PR Web 表单登录 |
| `GOGS_API_BASE_URL` | 可选 API 根（默认 `<base>/api/v1`） |

## 限制

- CLI 需要运行环境里有 **Python 3**（stdlib 即可，无第三方依赖）。DSH 的 bash 工具在所选执行
  环境中运行：本地环境没问题；若会话切到 SSH/远程环境，需要把 `skills/gogs-cli/` 放到那台机器，
  或在本地环境运行（`change_host local`）。
- PR 列表依赖 Gogs Web UI 结构；Gogs 改版后需要更新 CLI（与上游 pi-gogs-cli 同源）。
- Gogs 0.11 的 `PATCH /issues/:n` 会接受但忽略 `labels`（实测），所以标签只在
  `issue create --label` 时生效，`issue edit` 不提供标签编辑。
- 本实例的 issues API 只返回 `merged`/`merged_at`，不返回 PR 的 base/head，因此
  `pr list --json` 中的 `base.ref`/`head.ref` 为空串；`html_url`、`user.login`、`merged` 正常。
- 未包装仓库/标签管理操作；`issue develop` 是 CLI 的本地建分支命令。

## 来源与许可

- 基于 [summerway/pi-gogs-cli](https://github.com/summerway/pi-gogs-cli)（MIT，见
  [`LICENSE`](LICENSE)）。上游代码不再逐字节一致，本地修改：
  - 修复缺 token 时的 `NameError`，改为打印配置指引；
  - `pr create` / `issue develop` 默认 base 改为仓库 `default_branch`，增加 head 预校验；
  - 新增 `pr comment`，`pr list --json` 补充 `html_url`/`user.login`/`merged` 等；
  - 同步 `SKILL.md` 与 `references/gogs-api.md` 到当前实例（Gogs 0.11.97.1116）。
- `scripts/gogs-cli` 入口未改；本地实例配置为 `http://192.168.0.164:13000`。

## 结构

```
dsh-gogs-cli/
├── package.json
├── index.js                          # 注册 gogs-cli skill（resourceBase 指向 skills/gogs-cli）
├── skills/gogs-cli/
│   ├── SKILL.md                      # skill 说明（Setup 适配 DSH，命令/限制已更新）
│   ├── scripts/gogs-cli              # 入口（上游）
│   ├── scripts/gogs_cli.py           # CLI 实现（基于上游修改，MIT）
│   └── references/gogs-api.md        # 端点映射（已更新到 Gogs 0.11.97.1116）
├── LICENSE                           # 上游 MIT 许可
├── locale/{zh,en}.json
├── icon.svg
└── README.md
```
