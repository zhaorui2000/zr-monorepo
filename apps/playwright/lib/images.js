'use strict';

// ---------------------------------------------------------------------------
// 错题图片下载
// 保存到桌面：~/Desktop/粉笔/q{题号}_img{序号}.{ext}（解析图片为 q{题号}_sol_img{序号}.{ext}）
// 下载后做内容类型 + 字节 + 魔数校验，避免把拦截页/空文件当成图片
// ---------------------------------------------------------------------------

const fs = require('fs');
const path = require('path');
const os = require('os');

const DESKTOP_IMG_ROOT = path.join(os.homedir(), 'Desktop', '粉笔');

const KNOWN_EXT = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'];

function normalizeUrl(src) {
  if (!src) return null;
  const s = src.trim();
  if (s.startsWith('//')) return 'https:' + s;
  if (s.startsWith('http://') || s.startsWith('https://')) return s;
  if (s.startsWith('/')) return 'https://www.fenbi.com' + s;
  return 'https://' + s;
}

function extFrom(src, contentType) {
  const m = String(src || '').match(/\.([a-zA-Z0-9]+)(?:\?|$)/);
  let ext = m ? m[1].toLowerCase() : '';
  if (!KNOWN_EXT.includes(ext)) {
    const ct = String(contentType || '').toLowerCase();
    if (ct.includes('png')) ext = 'png';
    else if (ct.includes('jpeg') || ct.includes('jpg')) ext = 'jpg';
    else if (ct.includes('gif')) ext = 'gif';
    else if (ct.includes('webp')) ext = 'webp';
    else if (ct.includes('bmp')) ext = 'bmp';
    else ext = 'png';
  }
  return ext === 'jpeg' ? 'jpg' : ext;
}

// 校验是否为真实图片二进制
// 注意：解析里的公式小图可能只有一两百字节，不能用较大的字节下限
function looksLikeImage(buf) {
  if (!buf || buf.length < 30) return false;
  const hex = buf.slice(0, 4).toString('hex');
  return (
    hex.startsWith('89504e47') || // PNG
    hex.startsWith('ffd8') ||      // JPEG
    hex.startsWith('47494638') ||  // GIF
    hex.startsWith('52494646')     // WEBP (RIFF....WEBP)
  );
}

// 下载并校验单张图片，失败返回 null
async function fetchImage(context, src) {
  const url = normalizeUrl(src);
  if (!url) return null;
  let res;
  try {
    res = await context.request.get(url, { timeout: 20000 });
  } catch (e) {
    return null;
  }
  if (res.status() !== 200) return null;
  const ct = res.headers()['content-type'] || '';
  if (!/image\//i.test(ct)) return null;
  let buf;
  try {
    buf = await res.body();
  } catch (e) {
    return null;
  }
  if (!looksLikeImage(buf)) return null;
  return { buf, ct };
}

/**
 * 下载一组错题的图片（含解析图片）
 * @returns {{dir:string, filenames:Array<Array<string|null>>, solutionFilenames:Array<Array<string|null>>, totalSaved:number, solutionSaved:number}}
 */
async function downloadQuestionImages(context, questions) {
  const dir = DESKTOP_IMG_ROOT;
  fs.mkdirSync(dir, { recursive: true });

  const allFilenames = [];
  const allSolutionFilenames = [];
  let totalSaved = 0;
  let solutionSaved = 0;

  for (let qi = 0; qi < questions.length; qi++) {
    const question = questions[qi];
    const saved = [];
    const srcs = (question && question.images) || [];
    for (let oi = 0; oi < srcs.length; oi++) {
      const got = await fetchImage(context, srcs[oi]);
      if (!got) { saved.push(null); continue; }
      const ext = extFrom(srcs[oi], got.ct);
      const filename = `q${qi + 1}_img${oi + 1}.${ext}`;
      fs.writeFileSync(path.join(dir, filename), got.buf);
      totalSaved += 1;
      saved.push(filename);
    }
    allFilenames.push(saved);

    // 解析图片：q{题号}_sol_img{序号}，按解析中的出现序号命名；
    // 下载失败也在对应位置放 null，保证返回数组与 [图片] 占位顺序严格对齐
    const solSaved = [];
    const solSrcs = (question && question.solutionImages) || [];
    for (let si = 0; si < solSrcs.length; si++) {
      const got = await fetchImage(context, solSrcs[si]);
      if (!got) { solSaved.push(null); continue; }
      const ext = extFrom(solSrcs[si], got.ct);
      const filename = `q${qi + 1}_sol_img${si + 1}.${ext}`;
      fs.writeFileSync(path.join(dir, filename), got.buf);
      totalSaved += 1;
      solutionSaved += 1;
      solSaved.push(filename);
    }
    allSolutionFilenames.push(solSaved);
  }

  return {
    dir,
    filenames: allFilenames,
    solutionFilenames: allSolutionFilenames,
    totalSaved,
    solutionSaved,
  };
}

module.exports = { downloadQuestionImages, DESKTOP_IMG_ROOT };
