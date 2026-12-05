# CineTrack（Rust / Tauri 2 重构版）

个人观影追踪应用，用 **Rust + Tauri 2** 重写了原 Electron 版本的外壳与全部后端能力，界面沿用原有 React 设计。

```
原版：Electron 39 + React 19        ≈150 MB 安装包，常驻内存 200 MB+
重构：Tauri 2 + Rust + React 19     单文件 exe ≈10 MB，常驻内存 60 MB 左右
```

## 为什么要换掉 Electron

| | Electron 版 | 本重构版 |
| --- | --- | --- |
| 运行时 | 自带一整个 Chromium + Node | 复用系统 WebView2，无 Node |
| 后端语言 | TypeScript（主进程） | Rust |
| 数据写入 | `fs.writeFile` + `rename`（Node） | `std::fs` 原子写 + 串行队列 |
| 网络请求 | 渲染进程 `fetch`，受 CORS 限制 | `reqwest`（rustls），无跨域问题 |
| 主色提取 | `colorthief`（JS + 完整图片下载） | Rust 解码 + median-cut 量化 |
| 文件对话框 | Electron `dialog` | `tauri-plugin-dialog`（系统原生） |
| 进程模型 | 主进程 + 渲染进程 + Node 线程 | 单进程 + WebView 线程 |

## 目录结构

```
rust/
├── src/                       # React 前端（沿用原设计，仅替换数据/服务层）
│   ├── lib/bridge.ts          # 唯一的前后端通道：invoke / listen / native
│   ├── utils.ts               # 数据访问层（内存缓存 + 串行落盘）
│   ├── services/tmdb.ts       # TMDB 薄封装 → Rust 命令
│   ├── services/aiService.ts  # AI 薄封装 + 进度事件订阅
│   ├── components/WindowControls.tsx  # 自绘窗口按钮（无边框窗口）
│   └── ...                    # 其余页面/组件与原版一致
├── src-tauri/
│   ├── src/
│   │   ├── lib.rs             # 应用入口、状态注册、命令清单
│   │   ├── storage.rs         # data.json / config.json、原子写、备份导入导出
│   │   ├── tmdb.rs            # 搜索 / 详情 / 分季
│   │   ├── ai.rs              # 合集整理、观影洞察、进度事件
│   │   └── color.rs           # 海报主色（median-cut）
│   ├── capabilities/          # 权限白名单（窗口控制 + 对话框）
│   └── tauri.conf.json        # 窗口、打包、图标
└── scripts/gen-icon.mjs       # 纯 Node 生成图标源图（无图形库依赖）
```

## Rust 侧命令一览

| 命令 | 作用 |
| --- | --- |
| `db_read` / `db_write` | 读写 `data.json`（整体快照） |
| `get_path_config` / `set_data_path` / `select_folder` | 数据目录查看、切换、系统选择框 |
| `save_backup` / `load_backup` | 备份导出/导入（系统另存为/打开对话框） |
| `tmdb_search` | 多类型搜索，过滤 movie/tv |
| `tmdb_details` | 详情 + 演职员 + 剧照 + 系列归属 |
| `tmdb_season` / `tmdb_season_summary` | 分季剧集列表 / 轻量季信息 |
| `ai_suggest_collections` | 分批分析全库，返回合并去重后的合集建议 |
| `ai_library_insights` | 本地聚合统计 + 一次 AI 调用生成观影报告 |
| `extract_color` | 海报主色提取，返回 `[r, g, b]` |

AI 任务执行期间会向渲染层推送 `ai://progress` 事件，前端用它驱动进度条。

## 开发与构建

```bash
cd rust
npm install

# 纯前端调试（浏览器里跑，数据落 localStorage）
npm run dev

# 桌面应用开发模式（Rust + 前端热更新）
npm run tauri:dev

# 生产构建：产出 dist/ 与 src-tauri/target/release/
npm run tauri:build
```

打包产物：

- 免安装：`src-tauri/target/release/cinetrack.exe`
- 安装包：`src-tauri/target/release/bundle/nsis/CineTrack_1.0.0_x64-setup.exe`

## 数据存放

```
%APPDATA%\com.cinetrack.app\
├── config.json          # 自定义数据目录（改过才有）
└── data\
    └── data.json        # movies / settings / theme 全量快照
```

**从旧版迁移**：两边 `data.json` 结构完全一致，直接把 Electron 版
`%APPDATA%\cinetrack\data\data.json` 复制到上面的 `data\` 目录即可；
也可以在旧版「设置 → 导出」，再在新版「设置 → 导入」用系统对话框恢复。

## 实现说明与取舍

- **统计聚合仍在 TypeScript**：Dashboard / Analysis 依赖同步取值的 `stats`，改到 Rust 会引入首屏空窗期，收益不抵风险，因此保留在前端 `useMemo` 中。
- **无边框窗口**：`decorations: false` 保留了原版的沉浸式标题栏，最小化/最大化/关闭由 `WindowControls` 调用 Tauri 窗口 API 实现；拖拽使用 `data-tauri-drag-region`（WebView2 不识别 `-webkit-app-region`）。
- **`alert` / `confirm`**：Windows WebView2 原生支持，因此保留原交互；若后续要统一视觉，可换成自绘确认框。
- **浏览器兜底**：`lib/bridge.ts` 会检测 `__TAURI_INTERNALS__`，在纯浏览器下自动退回 localStorage，方便只调 UI 时不必起 Rust。
