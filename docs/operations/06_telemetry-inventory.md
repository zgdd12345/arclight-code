# 遥测清单

本页记录代码库里会把使用数据、诊断数据或设备标识发出本机的功能：默认是否外发、发往哪里、怎么关。最后列出不属于遥测、但会暴露安装或使用情况的自动外联。

审计日期 2026-12-02，基线为 Arclight `ce89e021f8`。第三方依赖的遥测不在本次关闭范围内。增删上报、升级本页列出的 SDK、改动发布或更新来源时，同步更新本页并重跑[复查](#复查方法)。

用户说明见 [Product usage data](../user/telemetry.md)，数据边界见 [Product analytics](../internals/08_product-analytics.md)，自建观测见 [Observability](./04_observability.md) 和 [Relay observability](./05_relay-observability.md)。

## Arclight 构建

产品事件、客户端和 Relay 追踪、移动端崩溃上报、OpenTelemetry 导出、Agent 反馈投递和任务缓存遥测均关闭。旧设置和环境变量不能重新启用这些路径。本地诊断、已保存的历史反馈和使用记录仍可读取。

### 历史基线

以下记录来自 2026-12-01 对 `3ed650f999` 和当时未提交改动的实测。

服务端实测（隔离目录启动 75 秒，非本机连接只记录、不放行；`PATH` 里没有供应商 CLI，所以不含供应商版本检查和额度查询）：

| 场景                                                                             | 尝试连接的外部主机                                                |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| 默认                                                                             | 仅 `raw.githubusercontent.com`（模型清单）                        |
| 只设 `T3CODE_TELEMETRY_ENABLED=true`                                             | 同上                                                              |
| 显式开启并配置接收端                                                             | 同上，外加配置的接收端                                            |
| 显式开启并配置接收端，再加 `DO_NOT_TRACK=1`                                      | 仅 `raw.githubusercontent.com`                                    |
| 只有 `OTEL_EXPORTER_OTLP_ENDPOINT`                                               | `raw.githubusercontent.com`，外加该 OTLP 接收端                   |
| `OTEL_EXPORTER_OTLP_ENDPOINT` 或 `T3CODE_OTLP_TRACES_URL`，再加 `DO_NOT_TRACK=1` | 仅 `raw.githubusercontent.com`                                    |
| 同上，再加 `T3CODE_OTEL_SDK_DISABLED=false`                                      | `raw.githubusercontent.com`，外加该 OTLP 接收端                   |
| 重建后的 `apps/server/dist`，默认                                                | 仅 `raw.githubusercontent.com`                                    |
| 关闭前构建的 `apps/server/dist`，默认（对照）                                    | `raw.githubusercontent.com`，外加 `ingest.t3.codes`（6 次）       |
| `arclight update`，源码和重建后的 `dist`                                         | 仅 `api.github.com/repos/zgdd12345/arclight-code/releases`        |
| `arclight update 9.9.9`，源码和重建后的 `dist`                                   | 仅 `github.com/zgdd12345/arclight-code/releases/download/v9.9.9/` |

开发工具用同样的方法对照：`astro build` 和 `expo config` 关闭前分别连 `telemetry.astro.build` 和 `cdp.expo.dev`，关闭后没有外联。网页和移动端按构建配置求值验证：只给接收端、不显式开启时，产物里没有追踪地址和令牌，移动端上报地址是 `https://observe.invalid`，OTA 检查是关闭的。移动端和桌面端没有做真机抓包。

## 第三方依赖和开发工具

以下项目按用户要求保持原行为，不纳入 Arclight 自有遥测关闭范围。

### 供应商和第三方组件自带

仓库没有替任何供应商关闭遥测。产品遥测的开关和 managed policy 不会传给子进程，只有服务端的环境变量会被子进程继承。

| 组件                                                              | 默认                                                                 | 发往                                | 内容                                                                                                     | 怎么关                                                                                                                             |
| ----------------------------------------------------------------- | -------------------------------------------------------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 1. Claude Code CLI                                                | 供应商默认启用，遥测开                                               | Anthropic 及其日志服务商            | 使用指标；符合条件的账号还有错误报告。本仓库另传 `CLAUDE_CODE_ENTRYPOINT=t3-code`                        | 在服务端环境或供应商实例环境设 `DISABLE_TELEMETRY=1`、`DISABLE_ERROR_REPORTING=1`，或 `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` |
| 2. Codex CLI                                                      | 会话用的 `codex app-server` 关；生成标题等文本用的 `codex exec` 开   | OpenAI                              | 匿名用量和健康指标。本仓库另传 originator `T3 Code`                                                      | `~/.codex/config.toml` 写 `[analytics]` `enabled = false`                                                                          |
| 3. Cursor SDK                                                     | 供应商默认停用；启用后开                                             | `api2.cursor.sh`                    | 7 种 `sdk.*` 事件，含 SDK 版本、系统、架构，用 Cursor 账号令牌鉴权；内置的 Statsig 已被 SDK 自己禁用网络 | SDK 没有开关，只能不启用 Cursor                                                                                                    |
| 4. Grok、OpenCode、Antigravity、Kiro、Pi、Muse Code、fx、ACP 代理 | 供应商默认停用；各 CLI 的遥测默认值未核实                            | 各供应商                            | 取决于供应商                                                                                             | 按供应商文档在环境里设置                                                                                                           |
| 5. `gh`、`glab`、`az`                                             | 装了才用；`gh` 官方默认开，另两个官方页面未写默认值                  | GitHub、所用 GitLab 实例、Microsoft | 命令使用数据                                                                                             | `GH_TELEMETRY=false`、`GLAB_SEND_TELEMETRY=false`、`AZURE_CORE_COLLECT_TELEMETRY=false`                                            |
| 6. Google ML Kit（Android）                                       | 随包链接，官方说明会发送指标                                         | Google                              | 设备和应用信息、按安装生成的标识、性能与错误指标；官方称输入内容在设备上处理                             | 官方没有给出关闭方法。只能不链接：去掉 expo-camera 的条码和文档扫描，以及 GenAI 语音识别                                           |
| 7. Clerk SDK                                                      | 没配 Clerk 就不加载；配 `pk_test_` 开发密钥时开，`pk_live_` 时事件关 | `clerk-telemetry.com`               | SDK 名称与版本、publishable key、组件挂载等事件                                                          | 用 `pk_live_`，或给 `ClerkProvider` 传 `telemetry={false}`。日志通道没有这个判断，是否产生日志未实测                               |

### 开发工具

8. **Alchemy**：本地部署 `infra/*` 时默认向 `otel.alchemy.run` 上报，relay 的 CI 已关。用 `ALCHEMY_TELEMETRY_DISABLED=1` 或 `DO_NOT_TRACK=1` 关闭。

## 构建与运行时控制

### 更新和安装入口

上游版本默认把产品事件发往 `ingest.t3.codes`，所以任何会装回上游版本的入口都等于重新打开遥测。现在的来源：

| 入口                                                                          | 来源                                                                                                                                                                                    |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `arclight update`、应用内更新服务端、`arclight service install`、SSH 远程环境 | `zgdd12345/arclight-code` 的 GitHub Releases，坐标在 [`arclightProduct.ts`](../../packages/shared/src/arclightProduct.ts) 和 [`cliRelease.ts`](../../packages/shared/src/cliRelease.ts) |
| WSL 环境                                                                      | 桌面安装包内置的 Linux 归档，不下载                                                                                                                                                     |
| `install.sh`、`install.ps1`、npm 启动器                                       | 同一仓库，脚本里各写了一份                                                                                                                                                              |
| 网页给出的手动更新命令                                                        | npm 包 `@zgdd12345/arclight-code`，或所连服务端自己的启动器；见 [`versionSkew.ts`](../../apps/web/src/versionSkew.ts)                                                                   |
| 桌面端、移动端和切换更新轨道时提示的命令                                      | `arclight …`，不再是 `t3 …` 或 `npx t3`                                                                                                                                                 |
| 切换更新轨道时的版本查询                                                      | npm 上的 `@zgdd12345/arclight-code`，走本机 npm 配置的源，没有 npm 时走 `registry.npmjs.org`                                                                                            |
| 桌面自动更新                                                                  | 打包时的 `T3CODE_DESKTOP_UPDATE_REPOSITORY` 或 `GITHUB_REPOSITORY`，都没有就没有更新源                                                                                                  |
| AUR                                                                           | `publish-aur.yml` 限定在上游仓库运行，本仓库不会发布                                                                                                                                    |

- `T3CODE_RELEASE_BASE_URL` 和 managed policy 的更新镜像可以改下载地址，不要指向上游。
- 从 Arclight 客户端更新一台上游 T3 服务端时，下载由那台服务端完成，来源仍是上游。
- 首次发布前确认 npm 的 `@zgdd12345` 归自己所有。别人占用这个名字的话，界面给出的 `npx` 命令会运行对方的代码。

### 产品事件与连接追踪

服务端运行时装配空分析实现，并停止读取用于遥测的安装者标识。新客户端不再往 WebSocket URL 附加遥测专用的客户端元数据和设备、账号哈希。Relay 追踪的地址和令牌不进入 Web、桌面服务端和移动端产物。

### 移动端崩溃、错误与性能

移动应用在 iOS 和 Android 的原生模块链接阶段排除 Expo Observe，并移除 JS 上报入口。旧原生客户端使用保留地址 `https://observe.invalid`。发布流水线关闭用于崩溃报告的符号文件上传。

### 移动端 OTA 检查

`expo-updates` 每次检查会向 `u.expo.dev` 发送持久的 `EAS-Client-ID`、平台、运行时版本、当前更新 ID，以及上次致命错误的文本（最多 1024 字符）。原生指纹一致时还会运行该 EAS 项目推送的 JS 包，所以默认关闭，关闭时配置里也没有更新地址。构建时设 `T3CODE_MOBILE_UPDATES_ENABLED=1` 和自己的 `ARCLIGHT_EXPO_PROJECT_ID` 才开启，[`app.config.ts`](../../apps/mobile/app.config.ts) 会拒绝上游的项目 ID。关闭期间，设置 → 诊断里的启动崩溃记录不可用，因为它读的是 `expo-updates` 的日志。

### OTLP 导出

Arclight 构建不向用户配置的 OTLP 接收端发送。服务端和桌面端忽略保存的端点、桌面启动参数以及 `T3CODE_OTLP_*_URL` 和 `OTEL_EXPORTER_OTLP_*` 的配置。端点测试和旧版浏览器的追踪上传接口均停止发送。

### Agent 反馈

Agent feedback 在 Arclight 构建中固定关闭，有效设置固定为关闭。MCP 工具、旧待审批卡片和 `arclight feedback` 的发送入口不能提交报告。已保存的历史报告可通过 `arclight feedback list` 在本机读取。

### T3 Connect 的活动推送和设备登记

没有配置 relay 地址和 Clerk 密钥的构建不含这些功能，源码里没有内置地址。配置并链接账号后：

- 服务端登记环境名称（可能是机器名）、系统、版本、能力和公钥。
- 用户在设置中开启活动发布后，移动通知依赖项目和线程标题、模型名以及运行状态。
- 移动端登记设备名、系统版本、应用版本和推送令牌。没有 `google-services.json` 时 FCM 不可用。
- `.env.example` 里没有 relay 地址和 Clerk 密钥的取值，复制成 `.env` 也不会连到上游的 relay。要用就按 [T3 Connect setup](./02_connect-setup.md) 填自己的。

### 仓库自带的基础设施和工具

| 项                                            | 状态                                                                                                                                                                                                                                        |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`infra/relay`](../../infra/relay/)           | Arclight Worker 关闭 Axiom 和 Cloudflare 观测以及移动端诊断转发。                                                                                                                                                                           |
| [`infra/task-cache`](../../infra/task-cache/) | 安装钩子停止采集任务摘要。Worker 拒收旧版遥测并关闭 Axiom 和 Cloudflare 观测。                                                                                                                                                              |
| e2e 场景测试                                  | 工具默认向 PostHog 上报；`vp run scenarios` 和 `scenarios:prove` 已设 `E2E_TELEMETRY_DISABLED=1`，直接运行 `e2e` 不受保护                                                                                                                   |
| TanStack Source CLI                           | 调用时已设 `SRC_NO_TELEMETRY=1`                                                                                                                                                                                                             |
| Astro CLI                                     | 默认向 `telemetry.astro.build` 上报，不认 `DO_NOT_TRACK`。[`astro.config.mjs`](../../apps/marketing/astro.config.mjs) 默认设 `ASTRO_TELEMETRY_DISABLED=1`，直接运行 `astro` 也有效。加载配置之前出错时的错误事件不受保护                    |
| Expo CLI                                      | 默认向 `cdp.expo.dev` 上报，不认 `DO_NOT_TRACK`。`apps/mobile` 的脚本和 `scripts/mobile-*` 已设 `EXPO_NO_TELEMETRY=1`。直接运行 `npx expo`，以及 CI 里的 `npx expo config` 不受保护                                                         |
| CI 和发布工作流                               | 没有任何工作流设置 `T3CODE_TELEMETRY_ENABLED`，所以产物默认不上报。`release.yml` 会把仓库里配置的追踪地址和令牌带进产物，限定在 `zgdd12345/arclight-code` 且变量 `ARCLIGHT_RELEASE_ENABLED` 为 `true` 时运行；`vp run dev` 默认设为 `false` |

## 与上游的差异

下面是本仓库相对上游 `3ed650f999` 改掉的默认行为。合并上游时逐项确认没有被改回去，再重跑[复查](#复查方法)。

| 项             | 上游默认                                            | 本仓库                                   | 改动位置                                                                                                                                                                                                                                                                                                                  |
| -------------- | --------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 产品事件       | 开发和 CI 以外默认开，内置 `ingest.t3.codes` 和令牌 | 没有内置接收端，三个变量齐备才上报       | [`AnalyticsService.ts`](../../apps/server/src/telemetry/AnalyticsService.ts)                                                                                                                                                                                                                                              |
| 中继追踪       | CI 以外默认开                                       | Arclight 产品开关固定关闭                | [`otelEnvironment.ts`](../../packages/shared/src/otelEnvironment.ts)、[`vite.config.ts`](../../apps/web/vite.config.ts)、[`window.ts`](../../apps/desktop/src/ipc/methods/window.ts)                                                                                                                                      |
| 移动端崩溃上报 | 配了 relay 地址就开                                 | Arclight 构建固定关闭                    | [`app.config.ts`](../../apps/mobile/app.config.ts)、[`observe.ts`](../../apps/mobile/src/features/observability/observe.ts)                                                                                                                                                                                               |
| OTLP 导出      | 不受 `DO_NOT_TRACK` 影响                            | Arclight 产品开关固定关闭                | [`otelEnvironment.ts`](../../packages/shared/src/otelEnvironment.ts)                                                                                                                                                                                                                                                      |
| 移动端 OTA     | 启动时检查上游的 EAS 项目                           | 默认关，只接受自己的项目                 | [`app.config.ts`](../../apps/mobile/app.config.ts)                                                                                                                                                                                                                                                                        |
| 更新和安装入口 | `pingdotgg/t3code`                                  | `zgdd12345/arclight-code`                | [`arclightProduct.ts`](../../packages/shared/src/arclightProduct.ts)、[`install.sh`](../../scripts/install.sh)、[`install.ps1`](../../scripts/install.ps1)、[`npm-launcher`](../../scripts/npm-launcher/)                                                                                                                 |
| 界面给出的命令 | `npx t3`、`npm install … t3`、`t3 update`           | `@zgdd12345/arclight-code`、`arclight …` | [`versionSkew.ts`](../../apps/web/src/versionSkew.ts)、[`updateEverything.logic.ts`](../../apps/web/src/components/sidebar/updateEverything.logic.ts)、[`DesktopHomeOwner.ts`](../../apps/desktop/src/backend/DesktopHomeOwner.ts)、移动端 [`useStartTriage.ts`](../../apps/mobile/src/features/triage/useStartTriage.ts) |
| Astro CLI      | 上报                                                | 关                                       | [`astro.config.mjs`](../../apps/marketing/astro.config.mjs)                                                                                                                                                                                                                                                               |
| Expo CLI       | 上报                                                | 脚本里关                                 | [`package.json`](../../apps/mobile/package.json)、`scripts/mobile-*`                                                                                                                                                                                                                                                      |

没有改的默认行为见[第三方依赖和开发工具](#第三方依赖和开发工具)。服务端仍从上游仓库取模型清单，见[不算遥测的自动外联](#不算遥测的自动外联)。

## 仍会在本机生成的标识和记录

这些数据不发往第三方，排查问题或写隐私说明时需要知道：

- 配对和会话继续传递管理设备所需的客户端信息。WebSocket 不再附带产品遥测字段。
- 网页每 25 秒向所连服务端报告一次可见和焦点状态，用于调度后台任务。
- 本地文件：`server.trace.ndjson`、`desktop.trace.ndjson`、`event-loop-stalls.ndjson`、`renderer-history.ndjson`、堆快照、供应商事件日志、`usage-host-id`、`agent_feedback` 表。资源监控和桌面端的 `DesktopTelemetryPublisher` 只在本机进程间传递。
- 没有启用 Electron `crashReporter`，没有 Sentry、PostHog、GA、Vercel Analytics 等 SDK，也没有 service worker 推送。`react-grab` 只引入 `primitives`，不含它的版本上报。

## 不算遥测的自动外联

| 请求             | 目标                                                                  | 触发                                                 | 带出的信息                                       | 怎么关                                                        |
| ---------------- | --------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------- |
| 模型清单         | `raw.githubusercontent.com` 的上游仓库                                | 服务端启动和供应商刷新，缓存 1 小时                  | IP                                               | 设置 → 维护 → 供应商更新检查                                  |
| 供应商版本检查   | `registry.npmjs.org`、`downloads.claude.ai`、`releases.openai.com` 等 | 已启用且已安装的供应商刷新，缓存 1 小时              | 包名、IP                                         | 同上                                                          |
| 供应商状态和额度 | `api.anthropic.com` 等供应商接口                                      | 供应商健康检查                                       | 用户自己的登录令牌、CLI 版本                     | 停用该供应商                                                  |
| 外链图标         | `www.google.com/s2/favicons`                                          | 聊天里出现外部链接；内置浏览器标签没抓到图标时       | 链接的公网域名、IP                               | 无开关                                                        |
| 站点图标         | 被访问站点的 `/favicon.ico`、`github.githubassets.com`                | 工具活动和预览                                       | IP                                               | 无开关                                                        |
| PR 和 Issue 头像 | 代码托管平台返回的头像地址                                            | 打开列表或详情                                       | IP                                               | 无开关                                                        |
| ACP 图标         | `cdn.agentclientprotocol.com`                                         | 显示 ACP 供应商                                      | IP                                               | 无开关                                                        |
| Star 检查        | GitHub `user/starred/zgdd12345/arclight-code`                         | 发送超过 5 条消息后，每次会话一次                    | 服务端的 GitHub 账号                             | 关掉提示后不再检查                                            |
| 模型价格表       | `raw.githubusercontent.com/BerriAI/litellm`，失败时 `api.github.com`  | 打开用量页，缓存 24 小时                             | IP                                               | 无开关                                                        |
| 桌面自动更新     | 构建时写入的 GitHub Releases                                          | 启动 15 秒后，之后每 4 小时                          | 持久 ID（`.updaterId`）、IP                      | 本地构建没有更新源，不发送；`T3CODE_DISABLE_AUTO_UPDATE=true` |
| 拼写检查词典     | `redirector.gvt1.com`                                                 | Windows 和 Linux 桌面端，Electron 默认行为（未实测） | 语言、IP                                         | 代码里没有关闭；需设 `spellcheck: false`                      |
| 隧道可达性       | `1.1.1.1` 的 DNS over HTTPS、隧道域名、Cloudflare 边缘                | 仅在启用 T3 Connect 托管隧道后                       | 隧道域名、IP                                     | 取消链接                                                      |
| 移动端发布查询   | `github.com/zgdd12345/arclight-code/releases`                         | 用户在环境详情里检查更新                             | IP                                               | 不使用                                                        |
| 命令行更新查询   | `api.github.com/repos/zgdd12345/arclight-code/releases`               | 用户运行 `arclight update`                           | IP；设了 `GH_TOKEN` 或 `GITHUB_TOKEN` 时带该令牌 | 不使用                                                        |
| 上游托管页面     | `app.t3.codes`                                                        | 用户打开线程、提示词或授权链接                       | 链接内容、IP                                     | `T3CODE_HOSTED_APP_URL`、`VITE_HOSTED_APP_URL`                |
| 营销站下载页     | `api.github.com/repos/zgdd12345/arclight-code/releases/latest`        | 访问 `/download`                                     | 访问者 IP                                        | 无开关                                                        |

所有走 Effect `HttpClient` 的请求默认带 `traceparent` 和 `b3` 头（随机 span ID，不含安装 ID），第三方主机也会收到。只有 Codex、文本生成和云端语音的调用点关掉了它。

下载语音模型、云端语音、无头浏览器、主题搜索、`arclight triage`、访客链接、OTLP 连通性测试都由用户主动触发，不逐项列出。

## 复查

- 运行 `vp run scenarios --target web scenarios/telemetry-stays-disabled.e2e.ts`。用例验证浏览器和服务端不向回环地址发送，旧版请求无外发，诊断页仍能查看本地数据。
- 跑共享配置、服务端、桌面和移动端的定向测试，分别覆盖显式开启、构建配置、历史设置和身份数据。
- 对发布产物用测试接收地址和令牌构建一次，检查最终产物中没有测试地址和令牌。通过 Expo autolinking 的 `resolve --json --platform android` 和 `--platform apple` 确认 `expo-observe` 未链接。
- 功能请求包括更新检查、模型清单以及启用的远程连接、移动通知和 OTA。供应商工具及第三方 SDK 遵循各自的设置。

## 没能确认的部分

- npm 的 `@zgdd12345` 归谁所有、`zgdd12345/arclight-code` 有没有可下载的发行包，都没有联网核实。
- 各供应商 CLI 以二进制安装，不在仓库里。第 1 项依据官方文档和本机 Claude Code 2.1.332 里的判断，第 2 项依据本机 Codex 的帮助文本和官方文档，第 5、6 项依据官方文档。
- Clerk 的 iOS 和 Android 原生 SDK、ML Kit、Play 服务和 firebase-messaging 的内部行为不在仓库里。
- Electron 内置的组件更新、domain reliability 等 Chromium 网络功能是否生效，需要对安装包抓包。
- EAS 托管的环境变量、Vercel 控制台里的 Analytics 开关，以及全局安装的 `vp`、`eas-cli`、Vercel CLI 和按需安装的 `expo-device-hub`。

## 隐私说明

官网法律索引收录 T3 Tools 的上游政策。Arclight 的遥测说明见[用户文档](../user/telemetry.md)。
