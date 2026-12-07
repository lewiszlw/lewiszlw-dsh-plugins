# dsh-session-panel-git-branch

DSH（DeepSeek Harness）插件：在**会话面板**的“环境”区块显示当前环境的 git 分支名。

本插件是 `lewiszlw-dsh-plugins` bundle 的一部分，随该 bundle 一起安装。

## 显示位置

打开会话后，点会话头部的面板开关（Session 面板），在 **Environment / 环境** 分组里，
工作目录行下方会多出一行 **Git 分支**：

```
项目目录
Git 分支        main
执行环境        Local
```

## 行为

- 读取的是**当前会话工具调用所在环境**的目录：
  - 本地环境：会话的工作目录（与“项目目录”行同一个目录）；
  - 非本地执行环境（如 SSH）：该环境里会话选中的目录。
- 直接读 `.git/HEAD`（支持普通仓库、worktree/submodule 的 `.git` 文件），不依赖 `git` 可执行文件。
- detached HEAD 显示 12 位短提交哈希。
- 不是 git 仓库、会话没有可用目录、或环境不可用时，这一行不显示。
- 挂载后立即读取一次，之后每 30 秒刷新；切到别的目录会重新读取。
- 悬停可看到完整分支名与仓库根目录。

## 实现

- Host 半边：[index.js](index.js) 在 `ctx.connection.fetch` 上注册鉴权路由
  `GET /api/session-panel-git-branch?sessionId=<id>`；用 `ctx.agents` 找到会话，
  `ctx.workingDirectory.environment(session)` 判断本地/远程，本地用 node:fs 读，
  远程通过 `ctx.environments.define` 在目标环境里跑同一份 [git.js](git.js)。
- Client 半边：[client.js](client.js) 向会话面板的
  `conversation.session.panel.environment.row` 槽位注册一行，按会话工作目录拉取并轮询。

## 限制

- 需要会话仍处于活动状态（`ctx.agents` 里有对应 Agent）；已归档/未打开的会话没有这一行。
- 远程环境依赖 profile 里的 `environments` 服务（Web profile 的 Environment bundle 提供）；
  没有该服务时远程会话显示为空，本地照常。
- 只显示当前目录所在的仓库，不显示 upstream/ahead/behind。
