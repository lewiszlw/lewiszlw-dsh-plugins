# dsh-tool-session-telecom

DSH 会话通话 **Agent 工具**（裁剪版），基于
[ltmroberthk915/dsh-session-telecom](https://github.com/ltmroberthk915/dsh-session-telecom) `1.5.0`。

与上游的区别：

- **只保留 Host 侧的模型工具 `session_telecom`**（list / read / send）；
- **移除了客户端半**：会话列表右键菜单「发送消息到会话…」、发送对话框、toast、
  重启确认框/设置页以及仅供它们使用的 Web RPC；
- 不包含客户端 bundle（`dsh.client`），因此不会在 Web 会话列表里增加任何菜单项。

跨目录、跨项目的两条 DSH 会话仍然可以像上游一样直接收发消息；投递规则、`wake:"tool"`、
`expectReply`、只读查看、用量摘要都保留。

## 工具

```json
{"action":"list","limit":20}
{"action":"read","sessionId":"目标会话完整 ID","last":5,"mode":"summary"}
{"action":"send","targetSessionId":"目标会话完整 ID","text":"请继续这项工作"}
{"action":"send","targetSessionId":"目标会话完整 ID","text":"先把结论给我","wake":"tool"}
```

- `list`：列出现存会话（ID / 标题 / cwd / 最近活动 / 在线回答摘要 / 用量）；
- `read` / `peek`：只读查看已有内容，不唤醒目标；`mode` 支持 `summary` / `tail` / `raw`；
- `send`：直接投递（默认 `steer`：目标运行中就在下一个 step 领取，空闲就直接开一轮）；
  `wake:"tool"` 可结束目标当前正在执行的那次工具调用，让消息立刻被领取；
  `expectReply:true` 会附上回信通道。
- 仅限同一 DSH 宿主可见的会话；子代理 / teammate 会话由内核统一拒收（用内置
  `send_message`）；不支持跨主机或外部会话。

## 与上游的关系

- 上游：`dsh-session-telecom@1.5.0`，MIT，见 [`LICENSE`](LICENSE)。
- 本包在其 `lib/` 基础上：移除 `client/`、`lib/web-rpc.js`，去掉 `dsh.client` 与
  `./client` 导出、`webServer`/`connection` 注入，以及仅供客户端使用的 RPC 挂载；
  工具与投递逻辑未改。
- 如果同时启用上游 `dsh-session-telecom` 和本包，会出现两个同名 `session_telecom` 工具；
  请只启用其中一个。需要右键菜单/发送对话框时用上游；只需要工具时用本包。

## 结构

```
dsh-tool-session-telecom/
├── package.json
├── lib/                    # Host 侧：tool / deliver / session-reader / wake / restart
├── LICENSE                 # 上游 MIT
└── README.md
```
