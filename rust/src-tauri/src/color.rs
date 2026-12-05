//! 海报主色提取。
//!
//! 原实现依赖 Node 端 `colorthief` + 一次完整图片下载。这里用纯 Rust 重写：
//! 拉取图片 → 解码 → 缩小采样 → 中位切分（median-cut）量化 → 取最大簇均色。

use std::time::Duration;
use tauri::State;

use crate::AppState;

type Pixel = [u8; 3];

/// 计算某一通道的取值跨度，用于决定往哪个方向切。
fn channel_range(pixels: &[Pixel], channel: usize) -> u8 {
    let mut min = 255u8;
    let mut max = 0u8;
    for p in pixels {
        let v = p[channel];
        if v < min {
            min = v;
        }
        if v > max {
            max = v;
        }
    }
    max.saturating_sub(min)
}

fn widest_channel(pixels: &[Pixel]) -> usize {
    let ranges = [
        channel_range(pixels, 0),
        channel_range(pixels, 1),
        channel_range(pixels, 2),
    ];
    let mut best = 0;
    for i in 1..3 {
        if ranges[i] > ranges[best] {
            best = i;
        }
    }
    best
}

/// 中位切分：反复切分「跨度 × 像素数」最大的色箱，直到达到目标数量。
fn median_cut(pixels: &[Pixel], target: usize) -> Vec<Vec<Pixel>> {
    let mut boxes: Vec<Vec<Pixel>> = vec![pixels.to_vec()];

    while boxes.len() < target {
        let mut best_index = None;
        let mut best_score = 0usize;

        for (index, group) in boxes.iter().enumerate() {
            if group.len() < 2 {
                continue;
            }
            let score = channel_range(group, widest_channel(group)) as usize * group.len();
            if score > best_score {
                best_score = score;
                best_index = Some(index);
            }
        }

        let Some(index) = best_index else { break };

        let mut group = boxes.swap_remove(index);
        let channel = widest_channel(&group);
        group.sort_by_key(|p| p[channel]);

        let mid = group.len() / 2;
        let right = group.split_off(mid);
        boxes.push(group);
        boxes.push(right);
    }

    boxes
}

fn average(pixels: &[Pixel]) -> Pixel {
    let len = pixels.len().max(1) as u64;
    let mut sums = [0u64; 3];
    for p in pixels {
        for c in 0..3 {
            sums[c] += p[c] as u64;
        }
    }
    [
        (sums[0] / len) as u8,
        (sums[1] / len) as u8,
        (sums[2] / len) as u8,
    ]
}

/// 从已解码的图像字节中取主色。
pub fn dominant_from_bytes(bytes: &[u8]) -> Option<Pixel> {
    let image = image::load_from_memory(bytes).ok()?;

    // 缩小采样范围，几百个像素就足够稳定，避免大图拖慢启动
    let thumb = image.resize(96, 96, image::imageops::FilterType::Triangle);
    let rgb = thumb.to_rgb8();

    let mut pixels: Vec<Pixel> = Vec::with_capacity((rgb.width() * rgb.height()) as usize);
    for pixel in rgb.pixels() {
        let [r, g, b] = pixel.0;
        let sum = r as u32 + g as u32 + b as u32;
        // 过滤纯黑纯白，海报留白和黑边会把主色带偏
        if sum < 36 || sum > 700 {
            continue;
        }
        pixels.push([r, g, b]);
    }

    if pixels.is_empty() {
        return None;
    }

    let boxes = median_cut(&pixels, 5);
    let dominant = boxes.iter().max_by_key(|group| group.len())?;

    Some(average(dominant))
}

#[tauri::command]
pub async fn extract_color(
    state: State<'_, AppState>,
    url: String,
) -> Result<Option<Vec<u8>>, String> {
    if url.trim().is_empty() {
        return Ok(None);
    }

    let resp = state
        .http
        .get(&url)
        .timeout(Duration::from_secs(15))
        .send()
        .await
        .map_err(|e| format!("下载海报失败: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("下载海报失败: HTTP {}", resp.status().as_u16()));
    }

    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("读取海报数据失败: {e}"))?;

    Ok(dominant_from_bytes(&bytes).map(|p| p.to_vec()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn average_of_single_color_is_itself() {
        let pixels = vec![[10, 20, 30]; 4];
        assert_eq!(average(&pixels), [10, 20, 30]);
    }

    #[test]
    fn widest_channel_detects_spread() {
        let pixels = vec![[0, 0, 0], [0, 0, 255]];
        assert_eq!(widest_channel(&pixels), 2);
    }
}
