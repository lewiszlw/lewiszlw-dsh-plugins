# dsh-mcp-atlassian

DSH 插件：用开源的 [sooperset/mcp-atlassian](https://github.com/sooperset/mcp-atlassian)（MIT）
把 Jira / Confluence 接进 DSH，并提供一个设置页把服务 URL 与 token 存进 **credentials**，
而不是配置文件。

插件本身不实现 Jira/Confluence API，也不自己写 MCP 协议：它把上游 `mcp-atlassian`
当作 stdio MCP server，通过 `ctx.mcpManager.register()` 注册到 Host。

## 工作方式

```
Settings 页 ──PUT /api/mcp-atlassian/settings──▶ Host：写 credentials
                                                   │
                                                   ▼
                                   ctx.mcpManager.register('atlassian', {
                                     transport: 'stdio',
                                     command: 'uvx',
                                     args: ['--with', 'httpx[socks]', 'mcp-atlassian@0.24.10'],
                                     env: { JIRA_URL, JIRA_API_TOKEN | JIRA_PERSONAL_TOKEN, ... },
                                     toolLoading: 'on-demand'
                                   })
                                                   │
                                                   ▼
                          工具以 mcp__atlassian__<tool> 出现在 Agent 工具列表
```

- 每次保存都会用新凭据重新注册 server（旧实例先卸载），无需重启 DSH。
- 只有 Jira、Confluence 都未配置（URL+Token 不全）时不注册，状态显示“未配置”。
- 用户名留空 → 用 `JIRA_PERSONAL_TOKEN` / `CONFLUENCE_PERSONAL_TOKEN`（Server/Data Center）；
  填了用户名 → 用 `JIRA_USERNAME` + `JIRA_API_TOKEN`（Cloud）。

## 安装前提

Host 上需要有 **uv**（提供 `uvx`）：

```sh
curl -LsSf https://astral.sh/uv/install.sh | sh
# 或：pip install uv
```

`uvx --with 'httpx[socks]' mcp-atlassian@0.24.10` 首次运行会自动从 PyPI 下载并缓存；不需要手动
clone 上游仓库。额外装 `httpx[socks]` 是为了让上游的 httpx 能解析 `ALL_PROXY=socks://…`。
如果 Host 上没有 uv，设置页的状态会显示启动失败，并提示安装方式。

## 配置

插件行默认：

```yaml
- id: mcp-atlassian
  name: 'dsh-mcp-atlassian'
  config: {}
```

可选字段（通常不用改）：

| 字段 | 默认 | 说明 |
|---|---|---|
| `command` | `uvx` | stdio 启动命令 |
| `args` | `['--with', 'httpx[socks]', 'mcp-atlassian@0.24.10']` | 固定版本；`httpx[socks]` 让上游能解析 `socks://` 代理 |
| `serverName` | `atlassian` | 工具前缀 `mcp__<serverName>__*`，`[A-Za-z0-9_-]{1,32}` |
| `toolLoading` | `on-demand` | 工具多，按需加载避免撑大 prompt |
| `startupTimeoutMs` | `120000` | 首次 uvx 下载依赖较慢 |

## Credentials 键

| 键 | 必填 | 说明 |
|---|---|---|
| `MCP_ATLASSIAN_JIRA_URL` | Jira 用 | 如 `https://company.atlassian.net` 或自建地址 |
| `MCP_ATLASSIAN_JIRA_USERNAME` | 否 | 留空表示用 PAT |
| `MCP_ATLASSIAN_JIRA_TOKEN` | Jira 用 | API token 或 PAT |
| `MCP_ATLASSIAN_CONFLUENCE_URL` | Confluence 用 | 如 `https://company.atlassian.net/wiki` |
| `MCP_ATLASSIAN_CONFLUENCE_USERNAME` | 否 | 留空表示用 PAT |
| `MCP_ATLASSIAN_CONFLUENCE_TOKEN` | Confluence 用 | API token 或 PAT |

设置页只会回显 URL/用户名与“token 是否已保存”，**从不回显 token 值**；token 输入框留空表示保持原值。
清空 URL 并保存会删除对应键。

## 设置页

**设置 → Atlassian MCP**：

- 填 Jira / Confluence 的 URL、用户名（可选）、Token；
- 保存 → 写 credentials 并重新注册 MCP server；
- “重新连接”只重注册，不修改凭据；
- 显示 server 状态（未配置 / 连接中 / 已连接 / 失败）与最近错误。

路由（Host 鉴权，仅本机已认证 Peer）：

| 方法 | 路径 | 作用 |
|---|---|---|
| GET | `/api/mcp-atlassian/status` | 回显 URL/用户名、token 是否已存、server 状态 |
| PUT | `/api/mcp-atlassian/settings` | 写 credentials 并重新注册 |
| POST | `/api/mcp-atlassian/reload` | 用当前凭据重新注册 |

## 限制

- **依赖 uv**：Host 需要 `uvx`；不支持 Python 3.9 以下（上游要求 ≥3.10）。
- **仅 token 认证**：上游 mcp-atlassian 不支持 Atlassian Cloud 的 OAuth 2.1；需要 OAuth 时用
  `@lornatang/dsh-atlassian` 的 Cloud 模式（官方远端 MCP server）。
- **stdio 在 Host 运行**：MCP server 跑在 dsh 进程所在机器，不是会话的 SSH/远程执行环境。
- **工具集由上游决定**：升级 `args` 里的版本会改变工具名/参数；请按需固定版本。
- 不支持在设置页切换版本/命令（改 `config` 需要重载插件行）。

## 结构

```
dsh-mcp-atlassian/
├── package.json
├── index.js        # Host：credentials 读写、mcpManager 注册、/api/mcp-atlassian 路由
├── client.js       # 设置页（settings.section）
├── locale/{zh,en}.json
├── icon.svg
└── README.md
```
