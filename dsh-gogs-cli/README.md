# dsh-gogs-cli

DSH（DeepSeek Harness）插件：把 [summerway/pi-gogs-cli](https://github.com/summerway/pi-gogs-cli)
以**同样的 skill + CLI 形式**引入 DSH。

插件不注册 Agent 工具，而是：

1. 随包附带 `gogs-cli`（Python 3 stdlib，MIT，代码原样取自 pi-gogs-cli）；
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
gogs-cli pr    list|view|create|merge|close|reopen
```

- 仓库 / Issue / 标签使用 Gogs API；PR 没有 API，list/create/merge/close/reopen 通过无头 Web
  表单提交，并在报告成功前用 API 复核。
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
- 未包装仓库/标签管理操作；`issue develop` 是 CLI 的本地建分支命令。

## 来源与许可

- CLI：`skills/gogs-cli/scripts/gogs_cli.py`、`scripts/gogs-cli` 与上游
  [summerway/pi-gogs-cli](https://github.com/summerway/pi-gogs-cli) 的 main 分支**逐字节一致**
  （sha256 校验），MIT License，见 [`LICENSE`](LICENSE)。
- `references/gogs-api.md` 原样保留；`SKILL.md` 只调整了 Setup 一段（从“在 PATH 上”改为
  “从 skill base directory 用 python3 调用”），其余内容与上游一致。

## 结构

```
dsh-gogs-cli/
├── package.json
├── index.js                          # 注册 gogs-cli skill（resourceBase 指向 skills/gogs-cli）
├── skills/gogs-cli/
│   ├── SKILL.md                      # 上游 skill 说明（Setup 小节已适配 DSH）
│   ├── scripts/gogs-cli              # 入口（上游）
│   ├── scripts/gogs_cli.py           # CLI 实现（上游，MIT）
│   └── references/gogs-api.md        # 端点映射（上游）
├── LICENSE                           # 上游 MIT 许可
├── locale/{zh,en}.json
├── icon.svg
└── README.md
```
