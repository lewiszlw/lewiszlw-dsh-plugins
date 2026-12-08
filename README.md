# lewiszlw-dsh-plugins

一个 DSH（DeepSeek Harness）profile bundle 仓库，当前 bundle 包含五个插件：

| 插件 | 版本 | 作用 |
| --- | --- | --- |
| `dsh-magpie-connect` | `0.9.2` | 把 Magpie 网关上的模型接进 DSH 模型选择器（原生 LLM 适配器） |
| `dsh-quick-commands` | `0.1.0` | 输入框上方固定一排快捷指令按钮，支持通用指令与按工作区分组的指令 |
| `dsh-session-panel-git-branch` | `0.1.0` | 在会话面板的“环境”区块显示当前环境的 git 分支名 |
| `dsh-gogs-cli` | `0.1.0` | Gogs skill：附带 gh 风格的 `gogs-cli`（Python），注册为 `gogs-cli` skill，覆盖仓库/Issue/标签/PR |
| `dsh-tool-session-telecom` | `0.1.0` | 跨目录 DSH 会话通话 Agent 工具（裁剪版）：保留 `session_telecom`，移除会话列表右键菜单与客户端 UI |

`dsh-quick-commands`、`dsh-session-panel-git-branch`、`dsh-gogs-cli`、`dsh-tool-session-telecom` 都是本 bundle 的依赖，不是需要单独安装的 bundle。

## 结构

```
lewiszlw-dsh-plugins/
├── package.json          # 本 bundle：dsh.bundle.patch；依赖 dsh-magpie-connect、zod 和四个 link: 插件
├── cordis.patch.yml      # 本 bundle 层：插入 dsh-magpie-connect、quick-commands、session-panel-git-branch、gogs、session-telecom-tool 行
├── README.md
├── dsh-quick-commands/   # 快捷指令插件（本 bundle 的依赖，不是独立 bundle）
│   ├── package.json      # dsh.client（web）；zod 依赖 + storage-domain peer，没有 dsh.bundle
│   ├── index.js          # Host 半边：quick_commands storage domain + /api/quick-commands
│   ├── client.js         # 指令行 + 设置页
│   ├── locale/{zh,en}.json
│   ├── icon.svg
│   └── README.md
├── dsh-session-panel-git-branch/  # Git 分支插件（本 bundle 的依赖，不是独立 bundle）
│   ├── package.json      # dsh.client（web）+ zod 依赖，没有 dsh.bundle
│   ├── git.js            # 读取 .git/HEAD（本地与远程共用）
│   ├── index.js          # Host 半边：/api/session-panel-git-branch
│   ├── client.js         # 会话面板 Environment 行
│   ├── locale/{zh,en}.json
│   ├── icon.svg
│   └── README.md
├── dsh-gogs-cli/         # Gogs skill 插件（本 bundle 的依赖，不是独立 bundle）
│   ├── package.json      # Host 插件；没有 dsh.bundle
│   ├── index.js          # 注册 gogs-cli 运行时 skill（resourceBase 指向 skills/gogs-cli）
│   ├── skills/gogs-cli/  # SKILL.md + scripts/gogs-cli（Python）+ references/gogs-api.md
│   ├── LICENSE           # 上游 pi-gogs-cli 的 MIT 许可
│   ├── locale/{zh,en}.json
│   ├── icon.svg
│   └── README.md
└── dsh-tool-session-telecom/  # 会话通话工具（本 bundle 的依赖，不是独立 bundle）
    ├── package.json      # Host 插件；没有 dsh.bundle、没有 dsh.client
    ├── lib/              # session_telecom 工具 + 投递/读取/唤醒逻辑
    ├── LICENSE           # 上游 dsh-session-telecom 的 MIT 许可
    └── README.md
```

`package.json` 里的 `dependencies` 决定装哪些插件，`cordis.patch.yml` 里的插入行决定它们怎么挂载。
插件行 `name` 与 bundle 依赖同名，app-boot 会把行绑定到本 bundle 自己的那份副本上（Host 与 Web
客户端模块图都从该副本加载），所以安装本 bundle 后不需要再单独安装这些插件。

## 安装

```sh
# 先在仓库里装依赖（dsh-magpie-connect 的副本 + 两个 link: 插件）
pnpm install --dir /home/linwei/workspace/lewiszlw-dsh-plugins

# 再把本 bundle 装进 profile
dsh plugin --profile <profile> add /home/linwei/workspace/lewiszlw-dsh-plugins
```

也可以在 Web 界面 **Plugins** > **Add plugin** 里选择仓库根目录。装完刷新页面。

需要 Node.js ≥ 20；Magpie 还需要能访问网关。

## 配置

- **Magpie 网关**：安装后打开 **设置 → Magpie 网关**，填 **API 地址**（带版本段，默认
  `http://127.0.0.1:3425/v1`）和 **API Key**，保存后用「测试连接」验证。模型白名单、网页搜索
  切换、MCP 服务接入都在同一页，详见
  [`dsh-magpie-connect` 的 README](https://github.com/bitxeno/dsh-magpie-connect#readme)。
- **快捷指令**：打开 **设置 → 快捷指令**，增删改指令（名称、内容、范围、顺序）。回到会话点
  输入框上方的按钮即可使用；输入框为空时直接发送，已有内容时插入光标处。指令是 Host 数据，
  保存在 `$DSH_HOME/storages/quick_commands.json`，同一台 Host 的所有浏览器共享，细节见
  [`dsh-quick-commands/README.md`](dsh-quick-commands/README.md)。
- **Git 分支**：无需配置。打开会话面板（会话头部的面板开关），在 **环境** 区块即显示当前
  工作目录（或所选执行环境）的 git 分支；每 30 秒刷新，非 git 仓库不显示。细节见
  [`dsh-session-panel-git-branch/README.md`](dsh-session-panel-git-branch/README.md)。
- **Gogs**：skill + CLI 形式，配置沿用 gogs-cli。在进程环境（如 `$DSH_HOME/.env`）、
  `<repo>/.gogs.local.env` 或 `~/.config/gogs-cli/config` 里设置 `GOGS_BASE_URL`、`GOGS_TOKEN`；
  PR 的列表与写操作还需要 `GOGS_USERNAME`、`GOGS_PASSWORD`（无头 Web 表单）。Agent 加载
  `gogs-cli` skill 后，从项目目录用绝对路径运行 `python3 <skill-base>/scripts/gogs-cli ...`。细节见
  [`dsh-gogs-cli/README.md`](dsh-gogs-cli/README.md)。

## 注意

- 不要再单独安装 `dsh-quick-commands/`：它现在只是本 bundle 的依赖，没有自己的 bundle 层。
- `dsh-session-panel-git-branch` 同样只是本 bundle 的依赖；它需要会话处于活动状态，远程执行环境还需要
  profile 里的 `environments` 服务（Web profile 的 Environment bundle 提供）。
- `dsh-gogs-cli` 同样只是本 bundle 的依赖；它注册 `gogs-cli` skill（不是工具），CLI 位于
  `dsh-gogs-cli/skills/gogs-cli/scripts/`，运行环境需要 **Python 3**（stdlib）；远程执行环境需要
  同步该目录或切回本地主机运行。
- `dsh-tool-session-telecom` 是上游 `dsh-session-telecom` 的裁剪 fork：只有 Host 侧
  `session_telecom` 工具，没有会话列表右键菜单/发送对话框/重启 UI。不要和上游
  `dsh-session-telecom` 同时启用（同名工具会重复）；需要 UI 时用上游。
- `dsh-quick-commands` 的 Host 半边使用 profile 的 `storage-domain`（Web profile 默认有），
  `zod` 由本 bundle 的 `pnpm install` 装进 `node_modules`。
- 同一个 profile 里**不要**同时选中本 bundle 和 `dsh-magpie-connect` 自己的 bundle：两者都会
  插入同一个 `dsh-magpie-connect` 行 id，会因 id 重复而挂载失败。
- 本 bundle 的 `engines.dsh` 固定为 `^0.2.3-alpha.4`（当前运行版本）。升级 DSH 到 0.3.x 前要
  同步放宽这个范围，否则安装会被拒绝。
- 升级 Magpie：把根 `package.json` 里的依赖版本改成目标版本，在仓库里重新 `pnpm install`，再在
  Plugins 页对该行点一次启用（触发重载）或重启 `dsh web`。
