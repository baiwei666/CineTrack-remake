//! 数据持久化层。
//!
//! 设计要点：
//! * `config.json` 常驻系统数据目录，记录用户自定义的数据存放路径；
//! * `data.json` 存放全部业务数据（movies / settings / theme），整体读写；
//! * 所有写入走「临时文件 + rename」的原子替换，避免进程中断产生半截 JSON；
//! * 读取到损坏的 JSON 时自动备份为 `data.json.bak.<时间戳>` 并返回空，而不是让应用崩溃。

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;

use crate::AppState;

const DATA_FILE: &str = "data.json";
const CONFIG_FILE: &str = "config.json";

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct AppConfig {
    #[serde(default, rename = "dataPath", skip_serializing_if = "Option::is_none")]
    pub data_path: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PathConfig {
    pub data_path: Option<String>,
    pub default_path: String,
}

fn unique_suffix() -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    format!("{nanos}")
}

fn timestamp() -> String {
    chrono::Local::now().format("%Y%m%d%H%M%S").to_string()
}

/// 原子写入：同目录写临时文件，再 rename 覆盖目标文件。
pub fn atomic_write(path: &Path, bytes: &[u8]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("创建目录失败: {e}"))?;
    }

    let mut tmp_name = path
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| "data".to_string());
    tmp_name.push_str(&format!(".tmp.{}", unique_suffix()));

    let tmp_path = path.with_file_name(tmp_name);

    fs::write(&tmp_path, bytes).map_err(|e| {
        let _ = fs::remove_file(&tmp_path);
        format!("写入临时文件失败: {e}")
    })?;

    fs::rename(&tmp_path, path).map_err(|e| {
        let _ = fs::remove_file(&tmp_path);
        format!("替换数据文件失败: {e}")
    })
}

pub fn config_path(base: &Path) -> PathBuf {
    base.join(CONFIG_FILE)
}

pub fn load_config(base: &Path) -> AppConfig {
    fs::read_to_string(config_path(base))
        .ok()
        .and_then(|raw| serde_json::from_str::<AppConfig>(&raw).ok())
        .unwrap_or_default()
}

pub fn save_config(base: &Path, cfg: &AppConfig) -> Result<(), String> {
    let raw = serde_json::to_vec_pretty(cfg).map_err(|e| e.to_string())?;
    atomic_write(&config_path(base), &raw)
}

pub fn default_data_dir(base: &Path) -> PathBuf {
    let dir = base.join("data");
    let _ = fs::create_dir_all(&dir);
    dir
}

/// 当前生效的数据目录：配置里的自定义路径优先，否则回落到默认目录。
pub fn data_dir(base: &Path) -> PathBuf {
    match load_config(base).data_path {
        Some(p) if !p.trim().is_empty() => {
            let dir = PathBuf::from(p);
            let _ = fs::create_dir_all(&dir);
            dir
        }
        _ => default_data_dir(base),
    }
}

pub fn data_file(base: &Path) -> PathBuf {
    data_dir(base).join(DATA_FILE)
}

pub fn read_db(base: &Path) -> Option<Value> {
    let path = data_file(base);
    let raw = fs::read_to_string(&path).ok()?;

    match serde_json::from_str::<Value>(&raw) {
        Ok(value) if value.is_object() || value.is_array() => Some(value),
        _ => {
            // 损坏数据先留档，再让上层当作「空库」处理
            let bak = path.with_file_name(format!("{DATA_FILE}.bak.{}", timestamp()));
            let _ = fs::rename(&path, bak);
            None
        }
    }
}

pub fn write_db(base: &Path, data: &Value) -> Result<(), String> {
    let raw = serde_json::to_vec_pretty(data).map_err(|e| format!("序列化失败: {e}"))?;
    atomic_write(&data_file(base), &raw)
}

// ---------------------------------------------------------------------------
// Tauri Commands
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn db_read(state: State<'_, AppState>) -> Option<Value> {
    read_db(&state.base_dir)
}

#[tauri::command]
pub fn db_write(state: State<'_, AppState>, data: Value) -> Result<bool, String> {
    write_db(&state.base_dir, &data)?;
    Ok(true)
}

#[tauri::command]
pub fn get_path_config(state: State<'_, AppState>) -> PathConfig {
    PathConfig {
        data_path: Some(data_dir(&state.base_dir).to_string_lossy().into_owned()),
        default_path: default_data_dir(&state.base_dir).to_string_lossy().into_owned(),
    }
}

#[tauri::command]
pub fn set_data_path(state: State<'_, AppState>, path: String) -> Result<bool, String> {
    let dir = PathBuf::from(&path);
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建目录 {path}: {e}"))?;

    let mut cfg = load_config(&state.base_dir);
    cfg.data_path = Some(path);
    save_config(&state.base_dir, &cfg)?;
    Ok(true)
}

#[tauri::command]
pub async fn select_folder(app: AppHandle) -> Result<Option<String>, String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    app.dialog().file().pick_folder(move |picked| {
        let _ = tx.send(picked);
    });

    match rx.await {
        Ok(Some(path)) => Ok(path
            .into_path()
            .ok()
            .map(|p| p.to_string_lossy().into_owned())),
        _ => Ok(None),
    }
}

/// 通过系统「另存为」对话框导出全量备份。
#[tauri::command]
pub async fn save_backup(app: AppHandle, data: Value) -> Result<Option<String>, String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    app.dialog()
        .file()
        .set_file_name(format!(
            "cinetrack_backup_{}.json",
            chrono::Local::now().format("%Y-%m-%d")
        ))
        .add_filter("JSON", &["json"])
        .save_file(move |picked| {
            let _ = tx.send(picked);
        });

    let Some(picked) = rx.await.map_err(|e| e.to_string())? else {
        return Ok(None);
    };
    let Some(path) = picked.into_path().ok() else {
        return Ok(None);
    };

    let raw = serde_json::to_vec_pretty(&data).map_err(|e| e.to_string())?;
    fs::write(&path, raw).map_err(|e| format!("写入备份失败: {e}"))?;
    Ok(Some(path.to_string_lossy().into_owned()))
}

/// 通过系统「打开」对话框读取备份文件。
#[tauri::command]
pub async fn load_backup(app: AppHandle) -> Result<Option<Value>, String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    app.dialog()
        .file()
        .add_filter("JSON", &["json"])
        .pick_file(move |picked| {
            let _ = tx.send(picked);
        });

    let Some(picked) = rx.await.map_err(|e| e.to_string())? else {
        return Ok(None);
    };
    let Some(path) = picked.into_path().ok() else {
        return Ok(None);
    };

    let raw = fs::read_to_string(&path).map_err(|e| format!("读取备份失败: {e}"))?;
    let value: Value = serde_json::from_str(&raw).map_err(|e| format!("备份文件不是合法 JSON: {e}"))?;
    Ok(Some(value))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn temp_base(tag: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("cinetrack-test-{tag}-{}", unique_suffix()));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn write_then_read_roundtrip() {
        let base = temp_base("roundtrip");
        let payload = json!({ "movies": [{ "id": "a", "title": "星际穿越" }], "theme": "dark" });

        write_db(&base, &payload).unwrap();
        let loaded = read_db(&base).expect("应当能读回刚写入的数据");

        assert_eq!(loaded["movies"][0]["title"], "星际穿越");
        assert_eq!(loaded["theme"], "dark");

        // 落盘后不应残留临时文件
        let leftovers: Vec<_> = fs::read_dir(data_dir(&base))
            .unwrap()
            .filter_map(|e| e.ok())
            .filter(|e| e.file_name().to_string_lossy().contains(".tmp."))
            .collect();
        assert!(leftovers.is_empty(), "临时文件未被清理: {leftovers:?}");

        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn missing_file_returns_none() {
        let base = temp_base("missing");
        assert!(read_db(&base).is_none());
        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn corrupt_json_is_backed_up_and_ignored() {
        let base = temp_base("corrupt");
        let dir = default_data_dir(&base);
        fs::write(dir.join("data.json"), "{ this is not json").unwrap();

        assert!(read_db(&base).is_none(), "损坏文件应当按空库处理");

        let backups: Vec<_> = fs::read_dir(&dir)
            .unwrap()
            .filter_map(|e| e.ok())
            .filter(|e| e.file_name().to_string_lossy().starts_with("data.json.bak."))
            .collect();
        assert_eq!(backups.len(), 1, "损坏文件应被留档备份");

        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn custom_data_path_takes_effect() {
        let base = temp_base("custom");
        let custom = base.join("custom-data");

        let mut cfg = load_config(&base);
        cfg.data_path = Some(custom.to_string_lossy().into_owned());
        save_config(&base, &cfg).unwrap();

        assert_eq!(data_dir(&base), custom);
        assert_eq!(data_file(&base), custom.join("data.json"));
        assert!(custom.exists(), "切换路径时应自动创建目录");

        let _ = fs::remove_dir_all(&base);
    }
}
