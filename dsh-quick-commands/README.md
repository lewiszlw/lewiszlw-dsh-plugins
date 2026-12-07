# dsh-quick-commands

DSH（DeepSeek Harness）快捷指令插件：在会话输入框上方固定显示一排指令按钮。

本插件是 `lewiszlw-dsh-plugins` bundle 的一部分，随该 bundle 一起安装，不需要单独安装。

## 功能

- **通用指令**：在所有会话中显示。
- **工作区指令**：只在指定工作区的会话中显示。
- 点按指令：输入框为空时直接发送；输入框已有文字或附件时，插入到光标处，不覆盖已输入内容。
- 指令行固定位于输入框上方，不提供位置、外观等其他设置。
- 设置页只做一件事：编辑指令列表（名称、内容、范围、顺序、删除）。

## 使用

1. 打开 **设置 → 快捷指令**。
2. 点「添加指令」，填写：
   - **名称**：按钮上显示的文字（留空时取指令内容第一行）。
   - **指令内容**：点按后发送的文字，可以是 `/compact` 这类命令，也可以是一段提示词。
   - **范围**：`所有工作区` 为通用指令；选某个工作区则只在该工作区的会话中显示。
3. 回到会话，点输入框上方的指令按钮即可使用。

## 存储与限制

- 指令是 **Host 数据**：Host 半边把它们放在 `quick_commands` storage domain 里（由 profile 的
  `storage-domain` 行路由到 JSON 后端），落盘为 `$DSH_HOME/storages/quick_commands.json`。同一台
  Host 上的所有浏览器、所有会话共享这份列表，重启后保留。
- 浏览器通过鉴权路由 `GET/PUT /api/quick-commands` 读写，写入由 storage domain 原子落盘；浏览器
  本地不再保存。首次加载时，如果 Host 列表为空且浏览器里还有旧版本写在 `localStorage` 的
  `dsh-quick-commands.items.v1`，会把它迁移到 Host，成功后删除该旧键。
- 直接删除 `$DSH_HOME/storages/quick_commands.json` 即可清空指令（下次打开按空列表重建）。
- 工作区指令按会话所属工作区匹配；工作区被删除后，原来的工作区指令不再显示，可在设置中改回「所有工作区」。
- 与快捷短语插件（`dsh-quick-phrases`）互不依赖，可以同时安装。

## 安装与升级

```sh
# 在 bundle 仓库里装依赖（dsh-quick-commands 通过 link: 指回这个目录）
pnpm install --dir /home/linwei/workspace/lewiszlw-dsh-plugins

# 把 bundle 装进 profile；行由 bundle 的 cordis.patch.yml 插入
dsh plugin --profile <profile> add /home/linwei/workspace/lewiszlw-dsh-plugins
```

本插件没有自己的 `dsh.bundle`，单独把 `dsh-quick-commands/` 目录装成 bundle 不会插入任何行。
Host 半边依赖 profile 里的 `storage-domain` 行（Web profile 默认有），并把它作为 peer 声明；
`zod` 由 bundle 的 `pnpm install` 安装在本 bundle 的 `node_modules` 里。

## 结构

```
dsh-quick-commands/
├── package.json   # dsh.client（web）；zod 依赖 + @deepseek-ai/dsh-storage-domain peer
├── index.js       # Host 半边：storage domain + /api/quick-commands 路由
├── client.js      # 指令行 + 设置页
├── locale/{zh,en}.json
├── icon.svg
└── README.md
```
