/**
 * 图片地址与文件名工具。
 */

/**
 * 把 TMDB 的缩略图地址换成原图。
 * `https://image.tmdb.org/t/p/w500/abc.jpg` → `.../t/p/original/abc.jpg`
 * 非 TMDB 地址原样返回。
 */
export const toOriginalUrl = (url: string): string => {
    if (!url) return url;
    if (url.includes('image.tmdb.org/t/p/')) {
        return url.replace(/\/t\/p\/[^/]+\//, '/t/p/original/');
    }
    return url;
};

/** 生成安全的默认文件名，例如「星际穿越_still_3.jpg」 */
export const buildImageFileName = (title: string, index: number, url: string): string => {
    const ext = (url.split('?')[0].match(/\.(jpe?g|png|webp|gif)$/i)?.[1] || 'jpg').toLowerCase();
    const safe = (title || 'cinetrack').replace(/[\\/:*?"<>|]/g, '_').trim().slice(0, 40);
    return `${safe}_still_${index + 1}.${ext}`;
};
