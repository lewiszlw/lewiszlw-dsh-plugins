# lewiszlw-dsh-plugins

一个 DSH（DeepSeek Harness）profile bundle 仓库。当前包含一个插件：

| 插件 | 版本 | 作用 |
| --- | --- | --- |
| `dsh-magpie-connect` | `0.9.2` | 把 Magpie 网关上的模型接进 DSH 模型选择器（原生 LLM 适配器） |

## 结构

```
lewiszlw-dsh-plugins/
├── package.json       # 声明 dsh.bundle.patch，并把 dsh-magpie-connect@0.9.2 列为依赖
├── cordis.patch.yml   # bundle 层：插入 dsh-magpie-connect 插件行
└── README.md
```

`package.json` 里的 `dependencies` 决定装哪个版本，`cordis.patch.yml` 里的插入行决定
插件怎么挂载。插件行 `name` 与 bundle 依赖同名，app-boot 会把该行绑定到本 bundle 自己的
那份 `dsh-magpie-connect` 副本上，所以安装本 bundle 后不需要再单独安装该插件。

## 安装

```sh
dsh plugin --profile <profile> add /home/linwei/workspace/lewiszlw-dsh-plugins
```

或者在 Web 界面 **Plugins** > **Add plugin** 里选择这个本地目录。装完重启 `dsh web`。

需要 Node.js ≥ 20，并且能访问 Magpie 网关。

## 配置

安装后打开 **设置 → Magpie 网关**，填 **API 地址**（带版本段，默认
`http://127.0.0.1:3425/v1`）和 **API Key**，保存后用「测试连接」验证。模型白名单、
网页搜索切换、MCP 服务接入都在同一页配置，详见
[`dsh-magpie-connect` 的 README](https://github.com/bitxeno/dsh-magpie-connect#readme)。

## 注意

- 同一个 profile 里**不要**同时选中本 bundle 和 `dsh-magpie-connect` 自己的 bundle：两者
  都会插入同一个 `dsh-magpie-connect` 行 id，Loader 会因 id 重复而挂载失败。已经直接装过
  该插件的 profile，请先移除那份直接安装（`dsh plugin --profile <profile> remove
  dsh-magpie-connect`）再装本 bundle。
- `engines.dsh` 固定为 `^0.2.3-alpha.4`（当前运行版本）。升级 DSH 到 0.3.x 前要同步放宽
  这个范围，否则安装会被拒绝。
- 升级插件：把 `package.json` 里的依赖版本改成目标版本（例如 `0.9.3`），重新安装本
  bundle 即可；`engines.dsh` 也跟着 DSH 版本一起更新。
