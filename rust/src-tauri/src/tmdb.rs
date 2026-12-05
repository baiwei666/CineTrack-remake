//! TMDB 客户端。
//!
//! 原来这部分跑在渲染进程里（`src/services/tmdb.ts`），受 WebView 的 CORS 与
//! 代理限制。现在统一由 Rust 侧发起请求，网络层不再受前端沙箱影响。

use serde::Serialize;
use serde_json::Value;
use tauri::State;

use crate::AppState;

const BASE_URL: &str = "https://api.themoviedb.org/3";
const IMAGE_BASE: &str = "https://image.tmdb.org/t/p/w500";

// ---------------------------------------------------------------------------
// 辅助取值
// ---------------------------------------------------------------------------

fn as_str(v: &Value, key: &str) -> Option<String> {
    v.get(key)
        .and_then(|x| x.as_str())
        .map(|x| x.to_string())
        .filter(|x| !x.is_empty())
}

fn as_i64(v: &Value, key: &str) -> Option<i64> {
    v.get(key).and_then(|x| {
        x.as_i64()
            .or_else(|| x.as_f64().map(|f| f as i64))
            .or_else(|| x.as_str().and_then(|s| s.parse().ok()))
    })
}

fn as_f64(v: &Value, key: &str) -> Option<f64> {
    v.get(key).and_then(|x| {
        x.as_f64()
            .or_else(|| x.as_i64().map(|i| i as f64))
            .or_else(|| x.as_str().and_then(|s| s.parse().ok()))
    })
}

fn year_of(date: Option<&str>) -> i32 {
    date.and_then(|d| d.get(0..4))
        .and_then(|y| y.parse::<i32>().ok())
        .unwrap_or(0)
}

// ---------------------------------------------------------------------------
// 数据结构
// ---------------------------------------------------------------------------

/// 搜索结果。字段名保持 TMDB 原生 snake_case，前端直接消费。
#[derive(Debug, Serialize)]
pub struct SearchItem {
    pub id: i64,
    pub media_type: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub poster_path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub release_date: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub first_air_date: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub overview: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub vote_average: Option<f64>,
}

/// 详情映射结果，字段与 `MovieRecord` 的局部结构一一对应。
#[derive(Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MoviePatch {
    pub tmdb_id: i64,
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub original_title: Option<String>,
    pub cover_url: String,
    pub year: i32,
    pub actors: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub director: Option<String>,
    pub duration: i64,
    pub tags: Vec<String>,
    pub overview: String,
    pub douban_rating: f64,
    pub episodes: i64,
    #[serde(rename = "type")]
    pub kind: String,
    pub images: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub collection_id: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub collection_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub season: Option<i64>,
}

#[derive(Debug, Serialize)]
pub struct Episode {
    pub episode_number: i64,
    pub name: String,
    pub overview: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub still_path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub air_date: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub runtime: Option<i64>,
}

#[derive(Debug, Serialize)]
pub struct SeasonDetail {
    pub season_number: i64,
    pub name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub poster_path: Option<String>,
    pub episodes: Vec<Episode>,
}

#[derive(Debug, Serialize)]
pub struct SeasonSummary {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub poster_path: Option<String>,
    pub overview: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub air_date: Option<String>,
    pub year: i32,
}

// ---------------------------------------------------------------------------
// 请求
// ---------------------------------------------------------------------------

async fn get_json(state: &AppState, url: &str) -> Result<Value, String> {
    let resp = state
        .http
        .get(url)
        .timeout(std::time::Duration::from_secs(20))
        .header("Accept", "application/json")
        .send()
        .await
        .map_err(|e| format!("网络请求失败: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!(
            "TMDB 返回 {}（请检查 API Key 是否正确）",
            resp.status().as_u16()
        ));
    }

    resp.json::<Value>()
        .await
        .map_err(|e| format!("解析 TMDB 响应失败: {e}"))
}

#[tauri::command]
pub async fn tmdb_search(
    state: State<'_, AppState>,
    api_key: String,
    query: String,
) -> Result<Vec<SearchItem>, String> {
    if query.trim().is_empty() || api_key.trim().is_empty() {
        return Ok(Vec::new());
    }

    let url = format!(
        "{BASE_URL}/search/multi?api_key={}&language=zh-CN&include_adult=false&query={}",
        urlencode(&api_key),
        urlencode(&query)
    );

    let data = get_json(&state, &url).await?;
    let results = data
        .get("results")
        .and_then(|r| r.as_array())
        .cloned()
        .unwrap_or_default();

    Ok(results
        .iter()
        .filter_map(|item| {
            let media_type = as_str(item, "media_type")?;
            if media_type != "movie" && media_type != "tv" {
                return None;
            }
            Some(SearchItem {
                id: as_i64(item, "id").unwrap_or(0),
                media_type,
                title: as_str(item, "title"),
                name: as_str(item, "name"),
                poster_path: as_str(item, "poster_path"),
                release_date: as_str(item, "release_date"),
                first_air_date: as_str(item, "first_air_date"),
                overview: as_str(item, "overview"),
                vote_average: as_f64(item, "vote_average"),
            })
        })
        .collect())
}

#[tauri::command]
pub async fn tmdb_details(
    state: State<'_, AppState>,
    api_key: String,
    id: i64,
    media_type: String,
) -> Result<Option<MoviePatch>, String> {
    if api_key.trim().is_empty() {
        return Ok(None);
    }

    let kind = if media_type == "tv" { "tv" } else { "movie" };
    let url = format!(
        "{BASE_URL}/{kind}/{id}?api_key={}&language=zh-CN&append_to_response=credits,images&include_image_language=zh,null",
        urlencode(&api_key)
    );

    let data = get_json(&state, &url).await?;

    let title = as_str(&data, "title")
        .or_else(|| as_str(&data, "name"))
        .unwrap_or_else(|| "Unknown".to_string());

    let original_title = as_str(&data, "original_title").or_else(|| as_str(&data, "original_name"));
    let date = as_str(&data, "release_date").or_else(|| as_str(&data, "first_air_date"));
    let year = year_of(date.as_deref());

    let cover_url = as_str(&data, "poster_path")
        .map(|p| format!("{IMAGE_BASE}{p}"))
        .unwrap_or_default();

    let credits = data.get("credits");

    let actors: Vec<String> = credits
        .and_then(|c| c.get("cast"))
        .and_then(|c| c.as_array())
        .map(|arr| {
            arr.iter()
                .take(5)
                .filter_map(|c| as_str(c, "name"))
                .collect()
        })
        .unwrap_or_default();

    let director = credits
        .and_then(|c| c.get("crew"))
        .and_then(|c| c.as_array())
        .and_then(|arr| {
            arr.iter()
                .find(|c| as_str(c, "job").as_deref() == Some("Director"))
                .and_then(|c| as_str(c, "name"))
        });

    let duration = as_i64(&data, "runtime")
        .filter(|v| *v > 0)
        .or_else(|| {
            data.get("episode_run_time")
                .and_then(|v| v.as_array())
                .and_then(|arr| arr.first())
                .and_then(|v| v.as_i64())
        })
        .unwrap_or(0);

    let tags: Vec<String> = data
        .get("genres")
        .and_then(|g| g.as_array())
        .map(|arr| arr.iter().filter_map(|g| as_str(g, "name")).collect())
        .unwrap_or_default();

    let images: Vec<String> = data
        .get("images")
        .and_then(|i| i.get("backdrops"))
        .and_then(|b| b.as_array())
        .map(|arr| {
            arr.iter()
                .take(10)
                .filter_map(|b| as_str(b, "file_path"))
                .map(|p| format!("{IMAGE_BASE}{p}"))
                .collect()
        })
        .unwrap_or_default();

    let collection = data.get("belongs_to_collection");

    Ok(Some(MoviePatch {
        tmdb_id: as_i64(&data, "id").unwrap_or(id),
        title,
        original_title,
        cover_url,
        year,
        actors,
        director,
        duration,
        tags,
        overview: as_str(&data, "overview").unwrap_or_default(),
        douban_rating: as_f64(&data, "vote_average").unwrap_or(0.0),
        episodes: if kind == "movie" {
            1
        } else {
            as_i64(&data, "number_of_episodes").unwrap_or(1)
        },
        kind: if kind == "movie" { "Movie" } else { "Series" }.to_string(),
        images,
        collection_id: collection.and_then(|c| as_i64(c, "id")),
        collection_name: collection.and_then(|c| as_str(c, "name")),
        season: if kind == "tv" { Some(1) } else { None },
    }))
}

#[tauri::command]
pub async fn tmdb_season(
    state: State<'_, AppState>,
    api_key: String,
    id: i64,
    season: i64,
) -> Result<Option<SeasonDetail>, String> {
    if api_key.trim().is_empty() {
        return Ok(None);
    }

    let url = format!(
        "{BASE_URL}/tv/{id}/season/{season}?api_key={}&language=zh-CN",
        urlencode(&api_key)
    );

    let data = get_json(&state, &url).await?;

    let episodes = data
        .get("episodes")
        .and_then(|e| e.as_array())
        .map(|arr| {
            arr.iter()
                .map(|e| Episode {
                    episode_number: as_i64(e, "episode_number").unwrap_or(0),
                    name: as_str(e, "name").unwrap_or_default(),
                    overview: as_str(e, "overview").unwrap_or_default(),
                    still_path: as_str(e, "still_path").map(|p| format!("{IMAGE_BASE}{p}")),
                    air_date: as_str(e, "air_date"),
                    runtime: as_i64(e, "runtime"),
                })
                .collect()
        })
        .unwrap_or_default();

    Ok(Some(SeasonDetail {
        season_number: as_i64(&data, "season_number").unwrap_or(season),
        name: as_str(&data, "name").unwrap_or_else(|| format!("第 {season} 季")),
        poster_path: as_str(&data, "poster_path").map(|p| format!("{IMAGE_BASE}{p}")),
        episodes,
    }))
}

/// 添加记录时用到的「轻量季信息」：只取封面 / 简介 / 年份。
#[tauri::command]
pub async fn tmdb_season_summary(
    state: State<'_, AppState>,
    api_key: String,
    id: i64,
    season: i64,
) -> Result<Option<SeasonSummary>, String> {
    if api_key.trim().is_empty() {
        return Ok(None);
    }

    let url = format!(
        "{BASE_URL}/tv/{id}/season/{season}?api_key={}&language=zh-CN",
        urlencode(&api_key)
    );

    let data = get_json(&state, &url).await?;
    let air_date = as_str(&data, "air_date");

    Ok(Some(SeasonSummary {
        poster_path: as_str(&data, "poster_path").map(|p| format!("{IMAGE_BASE}{p}")),
        overview: as_str(&data, "overview").unwrap_or_default(),
        year: year_of(air_date.as_deref()),
        air_date,
    }))
}

/// 极简的 URL 编码，避免为一次查询引入额外依赖。
fn urlencode(input: &str) -> String {
    let mut out = String::with_capacity(input.len() * 3);
    for byte in input.as_bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(*byte as char)
            }
            _ => out.push_str(&format!("%{byte:02X}")),
        }
    }
    out
}
