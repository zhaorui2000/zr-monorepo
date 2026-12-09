'use strict';

// ---------------------------------------------------------------------------
// 粉笔题库接口
// ---------------------------------------------------------------------------

const TIKU = 'https://tiku.fenbi.com/combine';
const COMMON = 'kav=125&av=127&hav=125&app=web&apcid=0&gav=2';

// 练习历史接口的参数（事考笔试 / 职测）
const HISTORY_COMMON = 'app=web&kav=131&av=139&hav=128&version=3.0.0.0&deviceId=&apcId=0&gav=2';
const HISTORY_DEFAULTS = { routecs: 'syzc', categoryId: 4, examcatid: 1000297 };

function parseExamUrl(input) {
  let u;
  try {
    u = new URL(input);
  } catch (e) {
    throw new Error('链接格式不正确：' + input);
  }
  const m = u.pathname.match(/\/solution\/([^/]+)/);
  if (!m) throw new Error('无法从链接中识别练习 key：' + input);
  return {
    key: decodeURIComponent(m[1]),
    routecs: u.searchParams.get('routecs') || 'syzc',
  };
}

async function fetchExercise(context, { key, routecs }) {
  const query = `${COMMON}&routecs=${routecs}`;

  const solRes = await context.request.get(
    `${TIKU}/exercise/getSolution?format=html&key=${encodeURIComponent(key)}&${query}`,
    { timeout: 30000 }
  );
  const solution = await solRes.json().catch(() => null);
  if (!solution || solution.code !== 1) {
    const msg = solution && solution.message ? solution.message : `HTTP ${solRes.status()}`;
    throw new Error('获取解析失败：' + msg);
  }

  const staticUrl = solution.data.staticUrl && solution.data.staticUrl.urls && solution.data.staticUrl.urls[0];
  if (!staticUrl) throw new Error('接口未返回题目数据地址');

  const stRes = await context.request.get(`${staticUrl}&${query}`, { timeout: 30000 });
  const raw = await stRes.text();
  let staticData;
  try {
    staticData = JSON.parse(raw);
  } catch (e) {
    throw new Error('题目数据解析失败（可能登录态无效）');
  }

  return { solution: solution.data, staticData };
}

// 读取最近的练习历史（按时间倒序，接口单次最多 20 条）
async function fetchExerciseHistory(context, options = {}) {
  const limit = Math.min(options.limit || 20, 20);
  const routecs = options.routecs || HISTORY_DEFAULTS.routecs;
  const categoryId = options.categoryId || HISTORY_DEFAULTS.categoryId;
  const examcatid = options.examcatid || HISTORY_DEFAULTS.examcatid;
  const url =
    `${TIKU}/exercise/getExerciseBriefHistory?limit=${limit}&cursor=` +
    `&categoryId=${categoryId}&examcatid=${examcatid}` +
    `&routecs=${routecs}&${HISTORY_COMMON}`;

  const res = await context.request.get(url, { timeout: 30000 });
  const data = await res.json().catch(() => null);
  if (!data || data.code !== 1) {
    const msg = data && data.message ? data.message : `HTTP ${res.status()}`;
    throw new Error('获取练习历史失败：' + msg);
  }
  return (data.data && data.data.historyItems) || [];
}

module.exports = { parseExamUrl, fetchExercise, fetchExerciseHistory };
