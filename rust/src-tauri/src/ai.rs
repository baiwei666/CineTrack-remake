//! AI 服务：合集智能整理 + 全库观影洞察。
//!
//! 原来这些逻辑散落在 `src/services/aiService.ts`：分批、并发、去重、容错都在 JS 里。
//! 现在整体迁到 Rust，前端只负责订阅进度事件与渲染结果。

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::time::Duration;
use tauri::{AppHandle, Emitter, State};

use crate::AppState;

const BATCH_SIZE: usize = 30;
const PROGRESS_EVENT: &str = "ai://progress";

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiSettings {
    pub provider: String,
    #[serde(default)]
    pub api_key: String,
    #[serde(default)]
    pub model: String,
}

/// 送给模型的最小影片信息，避免把整条记录（含剧照数组）都塞进 prompt。
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiMovie {
    pub id: String,
    pub title: String,
    #[serde(default)]
    pub year: i64,
    #[serde(default)]
    pub director: Option<String>,
    #[serde(default)]
    pub collection_id: Option<i64>,
    #[serde(default)]
    pub collection_name: Option<String>,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub rating: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Suggestion {
    pub id: String,
    pub name: String,
    pub description: String,
    pub movie_ids: Vec<String>,
    pub reason: String,
    pub confidence: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Progress {
    pub current: usize,
    pub total: usize,
    pub status: String,
}

struct CompletionOpts {
    json_mode: bool,
    temperature: f64,
    max_tokens: u32,
}

impl Default for CompletionOpts {
    fn default() -> Self {
        Self {
            json_mode: false,
            temperature: 0.3,
            max_tokens: 4096,
        }
    }
}

fn endpoint(settings: &AiSettings) -> (String, bool) {
    match settings.provider.as_str() {
        "OpenAI" => ("https://api.openai.com/v1/chat/completions".into(), false),
        "DeepSeek" => ("https://api.deepseek.com/chat/completions".into(), false),
        _ => (
            format!(
                "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent?key={}",
                settings.model, settings.api_key
            ),
            true,
        ),
    }
}

/// 统一的对话补全调用，屏蔽三家服务商的报文差异。
async fn complete(
    state: &AppState,
    settings: &AiSettings,
    system: &str,
    user: &str,
    opts: CompletionOpts,
) -> Result<String, String> {
    let (url, is_gemini) = endpoint(settings);

    let body = if is_gemini {
        let mut config = json!({ "maxOutputTokens": opts.max_tokens });
        if opts.json_mode {
            config["responseMimeType"] = json!("application/json");
        }
        json!({
            "contents": [{ "parts": [{ "text": format!("{system}\n\n{user}") }] }],
            "generationConfig": config
        })
    } else {
        let mut body = json!({
            "model": settings.model,
            "messages": [
                { "role": "system", "content": system },
                { "role": "user", "content": user }
            ],
            "temperature": opts.temperature,
            "max_tokens": opts.max_tokens
        });
        if opts.json_mode {
            body["response_format"] = json!({ "type": "json_object" });
        }
        body
    };

    let mut request = state
        .http
        .post(&url)
        .timeout(Duration::from_secs(180))
        .header("Content-Type", "application/json");

    if !is_gemini {
        request = request.header("Authorization", format!("Bearer {}", settings.api_key));
    }

    let resp = request
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("AI 请求失败: {e}"))?;

    let status = resp.status();
    let payload: Value = resp
        .json()
        .await
        .map_err(|e| format!("解析 AI 响应失败: {e}"))?;

    if !status.is_success() {
        let message = payload
            .get("error")
            .and_then(|e| e.get("message"))
            .and_then(|m| m.as_str())
            .unwrap_or("未知错误");
        return Err(format!("{message}（HTTP {}）", status.as_u16()));
    }

    let text = if is_gemini {
        payload
            .pointer("/candidates/0/content/parts/0/text")
            .and_then(|t| t.as_str())
    } else {
        payload
            .pointer("/choices/0/message/content")
            .and_then(|t| t.as_str())
    };

    text.map(|t| t.to_string())
        .ok_or_else(|| "未获取到有效返回内容".to_string())
}

/// 模型偶尔会包一层 ```json 代码块，或前后带解释文字，这里做一次容错提取。
fn extract_json(text: &str) -> Result<Value, String> {
    let cleaned = text
        .replace("```json", "")
        .replace("```JSON", "")
        .replace("```", "");
    let trimmed = cleaned.trim();

    if let Ok(value) = serde_json::from_str::<Value>(trimmed) {
        return Ok(value);
    }

    let start = trimmed.find('{');
    let end = trimmed.rfind('}');
    if let (Some(s), Some(e)) = (start, end) {
        if e > s {
            if let Ok(value) = serde_json::from_str::<Value>(&trimmed[s..=e]) {
                return Ok(value);
            }
        }
    }

    Err("AI 返回内容不是合法 JSON".to_string())
}

fn emit_progress(app: &AppHandle, current: usize, total: usize, status: impl Into<String>) {
    let _ = app.emit(
        PROGRESS_EVENT,
        Progress {
            current,
            total,
            status: status.into(),
        },
    );
}

// ---------------------------------------------------------------------------
// 合集智能整理
// ---------------------------------------------------------------------------

const COLLECTION_SYSTEM_PROMPT: &str = "你是电影合集整理助手。根据电影列表建议合集分组。分组依据：1.同系列电影(collectionId相同) 2.相似标题(如星球大战1/2/3) 3.同导演作品(>=3部)。要求：每合集>=2部电影，优先用collectionId。返回JSON：{\"suggestions\":[{\"name\":\"名称\",\"description\":\"描述\",\"movieIds\":[\"id1\",\"id2\"],\"reason\":\"原因\",\"confidence\":95}]}。只返回JSON。";

async fn analyze_batch(
    state: &AppState,
    settings: &AiSettings,
    batch: &[AiMovie],
) -> Result<Vec<Suggestion>, String> {
    let payload: Vec<Value> = batch
        .iter()
        .map(|m| {
            json!({
                "id": m.id,
                "title": m.title,
                "year": m.year,
                "director": m.director,
                "collectionId": m.collection_id,
                "collectionName": m.collection_name,
            })
        })
        .collect();

    let user = format!(
        "分析这{}部电影：{}",
        batch.len(),
        serde_json::to_string(&payload).unwrap_or_default()
    );

    let text = complete(
        state,
        settings,
        COLLECTION_SYSTEM_PROMPT,
        &user,
        CompletionOpts::default(),
    )
    .await?;

    let parsed = extract_json(&text)?;
    let stamp = chrono::Local::now().timestamp_millis();

    let items = parsed
        .get("suggestions")
        .and_then(|s| s.as_array())
        .cloned()
        .unwrap_or_default();

    Ok(items
        .iter()
        .enumerate()
        .filter_map(|(index, s)| {
            let movie_ids: Vec<String> = s
                .get("movieIds")
                .and_then(|m| m.as_array())
                .map(|arr| {
                    arr.iter()
                        .filter_map(|v| v.as_str().map(|x| x.to_string()))
                        .collect()
                })
                .unwrap_or_default();

            if movie_ids.len() < 2 {
                return None;
            }

            Some(Suggestion {
                id: format!("ai-{stamp}-{index}"),
                name: s
                    .get("name")
                    .and_then(|v| v.as_str())
                    .unwrap_or("未命名合集")
                    .to_string(),
                description: s
                    .get("description")
                    .and_then(|v| v.as_str())
                    .unwrap_or_default()
                    .to_string(),
                movie_ids,
                reason: s
                    .get("reason")
                    .and_then(|v| v.as_str())
                    .unwrap_or_default()
                    .to_string(),
                confidence: s.get("confidence").and_then(|v| v.as_f64()).unwrap_or(0.0),
            })
        })
        .collect())
}

/// 按合集名（忽略大小写与首尾空格）合并多批结果，取并集与最高置信度。
fn merge_suggestions(all: Vec<Suggestion>) -> Vec<Suggestion> {
    let mut merged: HashMap<String, Suggestion> = HashMap::new();

    for suggestion in all {
        let key = suggestion.name.trim().to_lowercase();
        match merged.get_mut(&key) {
            Some(existing) => {
                for id in suggestion.movie_ids {
                    if !existing.movie_ids.contains(&id) {
                        existing.movie_ids.push(id);
                    }
                }
                existing.confidence = existing.confidence.max(suggestion.confidence);
            }
            None => {
                merged.insert(key, suggestion);
            }
        }
    }

    let mut result: Vec<Suggestion> = merged
        .into_values()
        .filter(|s| s.movie_ids.len() >= 2)
        .collect();

    result.sort_by(|a, b| {
        b.confidence
            .partial_cmp(&a.confidence)
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    result
}

#[tauri::command]
pub async fn ai_suggest_collections(
    app: AppHandle,
    state: State<'_, AppState>,
    movies: Vec<AiMovie>,
    settings: AiSettings,
) -> Result<Vec<Suggestion>, String> {
    if movies.is_empty() {
        return Ok(Vec::new());
    }
    if settings.provider == "Mock" || settings.api_key.trim().is_empty() {
        return Err("NO_AI_CONFIG".into());
    }

    let batches: Vec<&[AiMovie]> = movies.chunks(BATCH_SIZE).collect();
    let total = batches.len();
    let mut collected: Vec<Suggestion> = Vec::new();

    for (index, batch) in batches.iter().enumerate() {
        emit_progress(
            &app,
            index + 1,
            total,
            format!(
                "正在分析第 {}/{} 批 ({} 部电影)...",
                index + 1,
                total,
                batch.len()
            ),
        );

        match analyze_batch(&state, &settings, batch).await {
            Ok(items) => collected.extend(items),
            // 单批失败不阻断整体流程，与原实现保持一致
            Err(_) => continue,
        }

        if index + 1 < total {
            tokio::time::sleep(Duration::from_millis(500)).await;
        }
    }

    emit_progress(&app, total, total, "正在合并结果...");
    Ok(merge_suggestions(collected))
}

// ---------------------------------------------------------------------------
// 全库观影洞察
// ---------------------------------------------------------------------------

fn top_entries(counts: HashMap<String, usize>, limit: usize) -> Vec<(String, usize)> {
    let mut list: Vec<(String, usize)> = counts.into_iter().collect();
    list.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
    list.truncate(limit);
    list
}

#[tauri::command]
pub async fn ai_library_insights(
    app: AppHandle,
    state: State<'_, AppState>,
    movies: Vec<AiMovie>,
    settings: AiSettings,
) -> Result<Value, String> {
    if movies.is_empty() {
        return Err("没有足够的电影数据进行分析".into());
    }
    if settings.provider == "Mock" || settings.api_key.trim().is_empty() {
        return Err("NO_AI_CONFIG".into());
    }

    emit_progress(&app, 50, 100, "正在聚合全库数据...");

    // Map 阶段：本地聚合，省 token 也更快
    let mut genres: HashMap<String, usize> = HashMap::new();
    let mut directors: HashMap<String, usize> = HashMap::new();

    for movie in &movies {
        for tag in &movie.tags {
            *genres.entry(tag.clone()).or_insert(0) += 1;
        }
        if let Some(director) = &movie.director {
            if !director.trim().is_empty() {
                *directors.entry(director.clone()).or_insert(0) += 1;
            }
        }
    }

    let total = movies.len();
    let top_genres = top_entries(genres, 10)
        .iter()
        .map(|(name, count)| {
            let percent = ((*count as f64 / total as f64) * 100.0).round() as i64;
            format!("{name} ({percent}%)")
        })
        .collect::<Vec<_>>()
        .join(", ");

    let top_directors = top_entries(directors, 10)
        .iter()
        .map(|(name, _)| name.clone())
        .collect::<Vec<_>>()
        .join(", ");

    let sample = movies
        .iter()
        .take(20)
        .map(|m| format!("《{}》({}分, {})", m.title, m.rating, m.tags.join("/")))
        .collect::<Vec<_>>()
        .join("; ");

    let system = r#"你是一位专业的电影评论家和数据分析师。我将提供一位用户的观影统计数据和部分近期片单。请据此生成一份深度的观影分析报告。

返回 strict JSON 格式 (不要使用 Markdown):
{
  "profileKeywords": ["关键词1", "关键词2"], // 5-8个通过数据洞察出的用户画像关键词
  "genreDistribution": [{"genre": "类型名", "percentage": 0-100, "count": 数量}], // 前6-8个主要类型分布
  "directorAnalysis": [{"name": "导演名", "count": 数量, "style": "简短风格描述"}], // 前3-5位最常看导演
  "emotionalProfile": [{"emotion": "情绪名(如: 肾上腺素/治愈/深沉)", "percentage": 0-100, "color": "Hex颜色"}], // 估算的观影情绪分布
  "watchingHabits": ["习惯1", "习惯2"], // 3-5条观影习惯洞察
  "deepAnalysis": "一段300字左右的深度解读，分析用户的审美品味、潜在性格和观影哲学。",
  "recommendations": [{"title": "推荐电影", "reason": "推荐理由", "matchScore": 80-100}] // 5部推荐
}"#;

    let user = format!(
        "用户数据概览:\n- 总观影量: {total}部\n- 观看最多的类型: {top_genres}\n- 最常看导演: {top_directors}\n- 近期/高分电影样本: {sample}"
    );

    emit_progress(&app, 80, 100, "AI 正在深度解读...");

    let text = complete(
        &state,
        &settings,
        system,
        &user,
        CompletionOpts {
            json_mode: true,
            temperature: 0.5,
            max_tokens: 4096,
        },
    )
    .await?;

    let mut report = extract_json(&text)?;
    report["generatedAt"] = json!(chrono::Local::now().to_rfc3339());

    emit_progress(&app, 100, 100, "分析完成");
    Ok(report)
}
