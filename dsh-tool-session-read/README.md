# dsh-tool-session-read

DSH 插件：注册一个只读工具 **`session_read`**，按会话 ID 读取本 Host 上**任意会话**的
**用户/助手消息文本**，不限于当前工作区，也不会唤醒/恢复会话。

只返回 user 与 assistant 的文本：system/developer 指令、工具调用与工具结果一律不返回。

实现只依赖公开的 `ctx.sessionQuery`：

- `readSession(id)` — 完整原始事件日志（包含被压缩/替换掉的历史消息）；
- `readTitleSnapshots([id])` — 可选，用于显示标题。

## 工具

```json
{"session_id":"session-…","offset":0,"limit":40}
{"session_id":"session-…","offset":40,"limit":100}
```

| 参数 | 默认 | 说明 |
|---|---|---|
| `session_id` | 必填 | 会话 ID（可用 `list_session` 获取） |
| `offset` | 0 | 从第几条消息开始 |
| `limit` | 40 | 返回条数上限（最大 200） |
| `max_chars` | 2000 | 单条消息文本上限（最大 20000） |

输出：`session`（id/标题/cwd/创建时间/live）、`offset`、`limit`、`total`、`hasMore`、
`events[]`（seq、kind 为 `user`/`assistant`、text）。只有文本没有内容的轮次会被跳过；
渲染为可读 transcript，总长度另有上限。

## 与官方工具的区别

| | `session_read`（本插件） | `dsh-tool-session-query` / `list_session` |
|---|---|---|
| 跨工作区读取 | ✅ 不限制 cwd | ❌ 要求目标 cwd 与调用者完全一致 |
| 恢复会话 | ❌ 从不 | ❌ 从不 |
| 原始日志 | ✅ 始终读完整原始日志 | 需 `session_event_read` 逐个事件 |
| 分页 | ✅ 按消息条数 | 按事件 / offset |

也就是说它刻意放宽了官方的 workspace 鉴权：**工具可用即拥有全 Host 会话历史的读权限**。
只在你信任所有可调用该工具的 agent 时启用。

## 限制

- 只读：不写入、不恢复、不唤醒会话。
- 只返回 user/assistant 的文本；system/developer 指令、工具调用、工具结果都不返回。
- 原始日志很大时会按页取用；单次渲染有 60k 字符上限。
- 需要组合中存在 `sessionQuery`（Web profile 默认提供）。

## 结构

```
dsh-tool-session-read/
├── package.json
├── index.js        # session_read 工具
├── locale/{zh,en}.json
├── icon.svg
└── README.md
```
