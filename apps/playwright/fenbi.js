#!/usr/bin/env node
'use strict';

// ---------------------------------------------------------------------------
// 粉笔错题导出工具 CLI
//   node fenbi.js login                  首次扫码登录
//   node fenbi.js latest [-o 文件]       导出最近一次含错题的练习
//   node fenbi.js export [解析页URL] [-o 文件] 导出指定解析页的错题
//
// export / latest 每次都会在题目 txt 的同目录额外生成一份「题目名_解析.txt」，
// 内容按相同题号顺序包含正确答案、我的答案、官方解析、考点与来源。
// ---------------------------------------------------------------------------

const fs = require('fs');
const path = require('path');
const { ROOT, ensureDir, launchLocalBrowser, waitForLogin, getCurrentUser } = require('./lib/browser');
const { saveAuth, loadAuth, restoreAuth } = require('./lib/auth');
const { parseExamUrl, fetchExercise, fetchExerciseHistory } = require('./lib/api');
const { parseWrongQuestions } = require('./lib/parser');
const { toPlainText, toAnalysisText, applyImageRefs } = require('./lib/format');
const { downloadQuestionImages, DESKTOP_IMG_ROOT } = require('./lib/images');

const DEFAULT_EXAM_URL =
  'https://spa.fenbi.com/ti/exam/solution/1_3e_2keikf5?routecs=syzc&examcatid=1000297';

const LOGIN_HOME = 'https://www.fenbi.com/';
const OUTPUT_DIR = path.join(ROOT, 'output');

function log(...args) {
  console.log(...args);
}

function sanitizeFilename(name) {
  return String(name)
    .replace(/[\\/:*?"<>|\s]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80) || '错题';
}

// 解析文件固定放在题目文件同目录，在题目文件名后追加 _解析 后缀
// 例：.../output/专项_2026-12-16.txt -> .../output/专项_2026-12-16_解析.txt
function companionAnalysisPath(questionFile) {
  const resolved = path.resolve(questionFile);
  const dir = path.dirname(resolved);
  const ext = path.extname(resolved) || '.txt';
  const base = path.basename(resolved, ext);
  return path.join(dir, `${base}_解析${ext}`);
}

async function cmdLogin() {
  const context = await launchLocalBrowser({ headless: false });
  const page = context.pages()[0] || (await context.newPage());
  await page.goto(LOGIN_HOME, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});

  log('已打开浏览器。请在窗口中点击「登录」并扫码/输入账号完成登录。');
  log('登录成功后脚本会自动继续，请勿关闭浏览器窗口。');

  const user = await waitForLogin(context);
  log('登录成功：', JSON.stringify(user).slice(0, 200));

  const auth = await saveAuth(context);
  log('登录态已保存：', auth.file);

  await context.close();
  log('完成。之后可直接运行 node fenbi.js export。');
}

function formatDate(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

async function openAuthorizedContext() {
  const context = await launchLocalBrowser({ headless: true });
  const auth = loadAuth();
  if (!auth) {
    await context.close();
    log('未找到登录态，请先运行：node fenbi.js login');
    process.exitCode = 2;
    return null;
  }
  await restoreAuth(context, auth);

  const user = await getCurrentUser(context);
  if (!user) {
    await context.close();
    log('登录态已失效，请重新运行：node fenbi.js login');
    process.exitCode = 2;
    return null;
  }
  return context;
}

async function exportExercise(context, exam, { outPath, filename } = {}) {
  log('正在读取练习数据：', exam.key);
  const { solution, staticData } = await fetchExercise(context, exam);

  const result = parseWrongQuestions(solution, staticData);

  const txtName = filename || sanitizeFilename(result.name) + '.txt';
  const file = outPath || path.join(OUTPUT_DIR, txtName);

  // 下载错题图片到桌面「粉笔」目录，文本里直接用图片文件名标记对应关系
  let imageDir = null;
  let totalImages = 0;
  let solutionImages = 0;
  const hasImages = result.questions.some(
    (q) => (q.images && q.images.length) || (q.solutionImages && q.solutionImages.length)
  );
  let solutionFilenamesByQuestion = [];
  if (hasImages) {
    const dl = await downloadQuestionImages(context, result.questions);
    imageDir = dl.dir;
    totalImages = dl.totalSaved;
    solutionImages = dl.solutionSaved;
    solutionFilenamesByQuestion = dl.solutionFilenames || [];
    result.questions = result.questions.map((q, i) =>
      applyImageRefs(q, dl.filenames[i], solutionFilenamesByQuestion[i])
    );
  }

  const resolvedFile = path.resolve(file);
  const text = toPlainText(result.questions);
  ensureDir(path.dirname(resolvedFile));
  fs.writeFileSync(resolvedFile, text ? text + '\n' : '', 'utf8');

  // 解析作为独立新文件写到题目文件同目录，不改动题目文件内容
  let analysisFile = null;
  let analysisText = '';
  if (result.questions.length) {
    analysisFile = companionAnalysisPath(resolvedFile);
    analysisText = toAnalysisText(result.questions);
    fs.writeFileSync(analysisFile, analysisText ? analysisText + '\n' : '', 'utf8');
  }

  log(`练习：${result.name}`);
  log(`题目总数：${result.total}，答错：${result.wrongCount}，未作答：${result.unansweredCount}`);
  log(`已导出错题：${result.questions.length} 题 -> ${resolvedFile}`);
  if (analysisFile) {
    log(`已导出错题解析：${result.questions.length} 题 -> ${analysisFile}`);
  }
  if (imageDir) {
    log(`已保存图片：${totalImages} 张（其中解析图片 ${solutionImages} 张，命名 q{题号}_sol_img{序号}）-> ${imageDir}`);
  } else {
    log(`本次错题及解析中没有图片（图片保存在：${DESKTOP_IMG_ROOT}）`);
  }
  if (result.questions.length) {
    log('------ 题目预览 ------');
    log(text.slice(0, 500));
    log('------ 解析预览 ------');
    log(analysisText.slice(0, 600));
  }
}

async function cmdExport(url, outPath) {
  const context = await openAuthorizedContext();
  if (!context) return;
  try {
    const exam = parseExamUrl(url || DEFAULT_EXAM_URL);
    await exportExercise(context, exam, { outPath });
  } finally {
    await context.close();
  }
}

async function cmdLatest(outPath) {
  const context = await openAuthorizedContext();
  if (!context) return;
  try {
    const items = await fetchExerciseHistory(context, { limit: 50 });
    const finished = items.filter((it) => Number(it.status) === 1 && it.questionCount > 0);
    const target = finished.find((it) => (it.correctCount || 0) < it.questionCount);

    if (!target) {
      log('最近 50 次已完成练习中没有找到含错题的练习。');
      return;
    }

    const wrong = target.questionCount - (target.correctCount || 0);
    log(
      `最近一次含错题的练习：${target.sheetName}（${formatDate(target.updatedTime)}，` +
        `${target.questionCount} 题，答错 ${wrong} 题）`
    );

    const filename = `${sanitizeFilename(target.sheetName)}_${formatDate(target.updatedTime)}.txt`;
    await exportExercise(
      context,
      { key: target.exerciseKey, routecs: 'syzc' },
      { outPath, filename }
    );
  } finally {
    await context.close();
  }
}

function parseArgs(argv) {
  const args = { cmd: argv[0], url: null, out: null };
  for (let i = 1; i < argv.length; i++) {
    const item = argv[i];
    if (item === '-o' || item === '--out') {
      args.out = argv[++i];
    } else if (!item.startsWith('-') && !args.url) {
      args.url = item;
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.cmd || !['login', 'latest', 'export'].includes(args.cmd)) {
    log('用法：');
    log('  node fenbi.js login                首次登录（浏览器扫码）');
    log('  node fenbi.js latest [-o 文件]     导出最近一次含错题的练习（同时生成 _解析.txt）');
    log('  node fenbi.js export [解析页URL] [-o 文件]  导出指定解析页的错题（同时生成 _解析.txt）');
    log('');
    log('export/latest 会在题目文件同目录额外写入「题目名_解析.txt」，内含答案与官方解析。');
    return;
  }
  if (args.cmd === 'login') return cmdLogin();
  if (args.cmd === 'latest') return cmdLatest(args.out);
  return cmdExport(args.url, args.out);
}

main().catch((err) => {
  console.error('执行失败：', err && err.message ? err.message : err);
  process.exit(1);
});
