//! 图片资源。
//!
//! 剧照等远程图片的「另存为」交给 Rust：走系统对话框 + 直接写盘，
//! 比在 WebView 里用 `<a download>` 更可靠（WebView2 对 blob 下载支持不一致）。

use std::fs;
use std::time::Duration;
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;

use crate::AppState;

/// 下载远程图片并通过系统「另存为」对话框保存。
/// 返回最终保存路径；用户取消则返回 None。
#[tauri::command]
pub async fn save_image(
    app: AppHandle,
    state: State<'_, AppState>,
    url: String,
    file_name: String,
) -> Result<Option<String>, String> {
    if url.trim().is_empty() {
        return Err("图片地址为空".into());
    }

    let resp = state
        .http
        .get(&url)
        .timeout(Duration::from_secs(30))
        .send()
        .await
        .map_err(|e| format!("下载图片失败: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("下载图片失败: HTTP {}", resp.status().as_u16()));
    }

    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("读取图片数据失败: {e}"))?;

    let (tx, rx) = tokio::sync::oneshot::channel();
    app.dialog()
        .file()
        .set_file_name(file_name)
        .add_filter("图片", &["jpg", "jpeg", "png", "webp", "gif"])
        .save_file(move |picked| {
            let _ = tx.send(picked);
        });

    let Some(picked) = rx.await.map_err(|e| e.to_string())? else {
        return Ok(None);
    };
    let Some(path) = picked.into_path().ok() else {
        return Ok(None);
    };

    fs::write(&path, &bytes).map_err(|e| format!("写入图片失败: {e}"))?;
    Ok(Some(path.to_string_lossy().into_owned()))
}
