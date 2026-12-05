

# CineTrack 🎬

> 用 Rust 重写的个人观影追踪应用。记录看过的电影与剧集，用仪表盘、年度回顾和 AI 洞察，把零散的观影记忆变成可读的数据。

**技术栈：Rust · Tauri 2 · React 19 · TypeScript** ｜ 安装包约 2 MB，常驻内存 60 MB 左右

![数据仪表盘](docs/screenshots/dashboard.png)

## 下载

前往 [Releases](../../releases) 下载：

| 文件 | 说明 |
| --- | --- |
| `CineTrack_x.y.z_x64-setup.exe` | Windows 安装包（NSIS，安装到当前用户） |
| `cinetrack.exe` | 免安装单文件，双击即用 |

> 系统要求：Windows 10/11（依赖系统自带的 WebView2 运行时，Win11 已内置）。

## 特性

- **沉浸式视觉** —— 深墨夜景底 + 大半径柔光斑，毛玻璃面板随背景光折射，深色 / 浅色双主题
- **媒体库管理** —— 智能合集自动归类系列电影，支持类型、年份、标签多维度筛选与自定义智能视图
- **数据与统计** —— 年度类型分布、月度趋势、Top 导演 / 演员、年度回顾、观影日历热力图、分享长图
- **TMDB 元数据** —— 自动补全海报、剧照、分集剧情与演职员，悬停即可探索库中相关作品
- **剧照画廊** —— 网格浏览 + 灯箱查看原图，支持键盘切换与**原图下载**
- **AI 洞察** —— 接入 OpenAI / Gemini / DeepSeek，生成合集整理建议与深度观影画像
- **数据安全** —— 数据与程序分离、可自定义存储路径、全量备份与恢复（系统原生对话框）

## 截图

| 全部记录 | AI 观影画像 |
| --- | --- |
| ![记录列表](docs/screenshots/library.png) | ![AI 分析](docs/screenshots/analysis.png) |

| 剧照画廊 | 灯箱查看 |
| --- | --- |
| ![剧照网格](docs/screenshots/stills-grid.png) | ![灯箱](docs/screenshots/stills-lightbox.png) |

## 技术栈

| 层 | 技术 |
| --- | --- |
| 外壳 / 后端 | Rust 1.95、Tauri 2 |
| 前端 | React 19、TypeScript、Vite 6 |
| 样式与动画 | Tailwind CSS 3、Framer Motion |
| 图表 / 图标 | Recharts、Lucide |
| 网络 | reqwest（rustls） |

### 为什么不用 Electron

| | Electron | 本项目（Tauri） |
| --- | --- | --- |
| 运行时 | 自带 Chromium + Node | 复用系统 WebView2，无 Node |
| 安装包 | ~150 MB | ~2 MB |
| 后端语言 | TypeScript（主进程） | Rust |
| 网络请求 | 渲染进程 fetch，受 CORS 限制 | Rust 侧发起，无跨域问题 |
| 主色提取 | colorthief（JS） | Rust 解码 + median-cut 量化 |

## 架构

渲染层只负责界面，所有 IO、网络与文件操作都在 Rust：

| 模块 | 职责 |
| --- | --- |
| `storage.rs` | `data.json` / `config.json` 读写、临时文件 + rename 原子写、数据目录切换、备份导入导出 |
| `tmdb.rs` | 搜索、详情（含演职员与剧照）、分季剧集 |
| `ai.rs` | 合集整理（分批 + 合并去重）、观影洞察（本地聚合 + 单次模型调用），进度通过 `ai://progress` 事件推送 |
| `color.rs` | 海报主色提取（中位切分量化） |
| `media.rs` | 剧照下载与另存为 |

前端通过统一的 `invoke` 通道调用这些命令：

| 命令 | 作用 |
| --- | --- |
| `db_read` / `db_write` | 读写数据快照 |
| `get_path_config` / `set_data_path` / `select_folder` | 数据目录查看、切换、系统选择框 |
| `save_backup` / `load_backup` | 备份导出 / 导入 |
| `tmdb_search` / `tmdb_details` / `tmdb_season` / `tmdb_season_summary` | TMDB 元数据 |
| `ai_suggest_collections` / `ai_library_insights` | AI 合集建议 / 观影报告 |
| `extract_color` / `save_image` | 主色提取 / 图片另存 |

## 快速开始

```bash
git clone git@github.com:baiwei666/CineTrack-remake.git
cd CineTrack-remake/rust
npm install

npm run tauri:dev      # 桌面应用开发模式（Rust + 前端热更新）
npm run dev            # 仅前端（浏览器预览，数据存 localStorage）
npm run tauri:build    # 生产构建：exe + NSIS 安装包
```

构建产物：

- `src-tauri/target/release/cinetrack.exe`
- `src-tauri/target/release/bundle/nsis/CineTrack_<version>_x64-setup.exe`

## 配置

### TMDB API Key

自动补全海报、剧情、演职员需要 TMDB 的 API Key：

1. 注册 [The Movie Database (TMDB)](https://www.themoviedb.org/) 账号
2. 在账号设置中申请 API Key（v3 auth）
3. 打开应用 **设置 → TMDB API**，填入 Key 即可

未配置时应用仍可正常使用，只是搜索会走本地模拟数据。

### AI 分析

**设置 → AI 配置** 选择服务商（OpenAI / Gemini / DeepSeek）并填入 Key 与模型名。
Key 只保存在本机数据文件中，不会上传到任何服务器。

## 数据存储

```
%APPDATA%\com.cinetrack.app\
├── config.json          # 自定义数据目录（改过才有）
└── data\
    └── data.json        # movies / settings / theme 全量快照
```

可在 **设置 → 数据存储位置** 中改到任意目录（如网盘同步盘）。
所有写入都是「临时文件 + rename」的原子替换，进程中断不会产生半截 JSON；读到损坏文件会自动留档为 `data.json.bak.<时间戳>` 并降级为空库。

**从旧版迁移**：把旧版 `data.json` 复制到上述 `data\` 目录即可，格式完全一致；也可在设置中导出 / 导入。

## 设计系统

界面基于「玻璃拟态」规范实现，核心不是配色而是光学：

- 背景必须先有光——深墨底 + 三枚大半径柔光斑缓慢漂移，玻璃才有东西可模糊
- 面板只用 5%–12% 的白，配 `blur(40px) saturate(180%)`，绝不使用不透明填充
- 阴影三层叠加：外层深影 + 顶边 1px 白色内高光 + 底边 1px 深色内暗缘
- 全站唯一强调色是香槟金 `#e4b863`，只给主按钮与关键数字
- 过渡统一 `500ms cubic-bezier(0.16, 1, 0.3, 1)`

所有颜色、圆角、阴影都是 `src/index.css` 里的 CSS 变量，深浅主题各一套，组件只依赖语义类。

## 项目结构

```
CineTrack-remake/
├── rust/
│   ├── src/                    # React 界面
│   │   ├── lib/bridge.ts       # 唯一的前后端通道
│   │   ├── components/         # 玻璃面板、剧照画廊、弹窗等
│   │   └── pages/              # 仪表盘 / 记录 / 详情 / AI 分析
│   ├── src-tauri/
│   │   ├── src/                # Rust：storage / tmdb / ai / color / media
│   │   ├── capabilities/       # 权限白名单
│   │   └── tauri.conf.json
│   └── scripts/gen-icon.mjs    # 纯 Node 生成图标源图
├── docs/screenshots/
└── LICENSE
```

## 开发说明

- 渲染层在纯浏览器下会自动退回 localStorage，方便只调 UI 时不必启动 Rust
- 窗口为无边框（`decorations: false`），拖拽用 `data-tauri-drag-region`（WebView2 不识别 `-webkit-app-region`），最小化 / 最大化 / 关闭由自绘按钮调用窗口 API
- Rust 侧有数据层的单元测试：`cd rust/src-tauri && cargo test`

## License

[MIT](LICENSE)
