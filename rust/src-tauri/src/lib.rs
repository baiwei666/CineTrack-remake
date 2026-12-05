//! CineTrack —— Rust / Tauri 2 主进程。
//!
//! 分层：
//! * `storage` —— 数据落盘、路径配置、备份导入导出
//! * `tmdb`    —— TMDB 元数据抓取
//! * `ai`      —— 合集智能整理与观影洞察
//! * `color`   —— 海报主色提取
//!
//! 渲染层（React）只通过 `invoke` 调用这些命令，不再直接触碰文件系统与外部网络。

mod ai;
mod color;
mod media;
mod storage;
mod tmdb;

use std::path::PathBuf;
use std::time::Duration;
use tauri::Manager;

/// 全局共享状态：数据根目录 + 复用连接的 HTTP 客户端。
pub struct AppState {
    pub base_dir: PathBuf,
    pub http: reqwest::Client,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let base_dir = app
                .path()
                .app_data_dir()
                .unwrap_or_else(|_| PathBuf::from("."));
            std::fs::create_dir_all(&base_dir).ok();

            let http = reqwest::Client::builder()
                .user_agent("CineTrack/1.0 (Tauri)")
                .connect_timeout(Duration::from_secs(10))
                .pool_idle_timeout(Duration::from_secs(60))
                .build()
                .expect("构建 HTTP 客户端失败");

            app.manage(AppState { base_dir, http });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // 数据与路径
            storage::db_read,
            storage::db_write,
            storage::get_path_config,
            storage::set_data_path,
            storage::select_folder,
            storage::save_backup,
            storage::load_backup,
            // TMDB
            tmdb::tmdb_search,
            tmdb::tmdb_details,
            tmdb::tmdb_season,
            tmdb::tmdb_season_summary,
            // AI
            ai::ai_suggest_collections,
            ai::ai_library_insights,
            // 主色
            color::extract_color,
            // 图片
            media::save_image,
        ])
        .run(tauri::generate_context!())
        .expect("CineTrack 启动失败");
}
