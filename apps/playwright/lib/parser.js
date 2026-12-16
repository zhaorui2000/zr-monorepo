'use strict';

// ---------------------------------------------------------------------------
// 解析练习数据，提取错题
// status === -1 表示答错；1 表示答对；未作答不导出
// ---------------------------------------------------------------------------

const NAMED_ENTITIES = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  ldquo: '“',
  rdquo: '”',
  lsquo: '‘',
  rsquo: '’',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  middot: '·',
};

function decodeEntities(text) {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, code) => {
    if (code[0] === '#') {
      const num = code[1] && code[1].toLowerCase() === 'x'
        ? parseInt(code.slice(2), 16)
        : parseInt(code.slice(1), 10);
      return Number.isFinite(num) ? String.fromCodePoint(num) : whole;
    }
    const key = code.toLowerCase();
    return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, key) ? NAMED_ENTITIES[key] : whole;
  });
}

function htmlToText(html) {
  if (!html) return '';
  let text = String(html);
  text = text.replace(/<\s*br\s*\/?>/gi, '\n');
  // 表格单元格之间加分隔符，避免材料里的表格各列文字粘连
  text = text.replace(/<\s*\/\s*(td|th)\s*>/gi, ' | ');
  text = text.replace(/<\s*\/\s*(p|div|li|tr|h[1-6]|section|article)\s*>/gi, '\n');
  text = text.replace(/<\s*img[^>]*>/gi, '[图片]');
  text = text.replace(/<[^>]+>/g, '');
  text = decodeEntities(text);
  return text
    .replace(/\r/g, '')
    .replace(/(?:[ \t]*\|[ \t]*)+(?=\n)/g, '') // 行尾残留的单元格分隔符
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function letter(index) {
  return String.fromCharCode(65 + index);
}

// 答案字段里的 choice 是 0 基选项索引：单选形如 "2"，多选可能是 "0,2" 或数组
// 个别题型也可能直接给字母，原样兜底
function choiceToLetters(choice, optionCount) {
  if (choice == null) return '';
  const tokens = Array.isArray(choice)
    ? choice.map((c) => String(c))
    : String(choice).split(/[,，\s]+/).filter(Boolean);
  return tokens
    .map((token) => {
      if (/^[A-Za-z]$/.test(token)) return token.toUpperCase();
      const n = Number(token);
      if (Number.isInteger(n) && n >= 0 && optionCount > 0 && n < optionCount) return letter(n);
      return token;
    })
    .join('、');
}

// 考点字段可能是字符串数组，也可能是 {name} 对象数组
function normalizeKeypoints(keypoints) {
  return (keypoints || [])
    .map((k) => {
      if (typeof k === 'string') return k.trim();
      if (k && typeof k === 'object') return String(k.name || k.title || k.keypoint || '').trim();
      return '';
    })
    .filter(Boolean);
}

// 提取 HTML 中的图片地址（按出现顺序），与 htmlToText 里的 [图片] 占位一一对应
function extractImages(html) {
  const urls = [];
  if (!html) return urls;
  const re = /<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi;
  let m;
  while ((m = re.exec(html))) {
    const src = m[1];
    if (src) urls.push(src);
  }
  return urls;
}

// 按 card 顺序收集题目 key，并记录题目所属材料
function collectQuestionNodes(card, materialMap) {
  const nodes = [];
  const walk = (node, inheritedMaterials) => {
    if (!node) return;
    let materials = inheritedMaterials;
    if (Array.isArray(node.materialKeys) && node.materialKeys.length) {
      materials = node.materialKeys;
    } else if (node.key && node.nodeType !== 2 && materialMap.has(node.key)) {
      materials = [node.key];
    }
    if (node.nodeType === 2 && node.key) {
      nodes.push({ key: node.key, materialKeys: materials });
      return;
    }
    for (const child of node.children || []) walk(child, materials);
  };
  walk(card, []);
  return nodes;
}

function buildMaterialMap(staticData) {
  const map = new Map();
  for (const m of staticData.materials || []) {
    const key = m.key || m.materialKey || m.globalId;
    if (key) map.set(key, m);
  }
  return map;
}

function questionToText(question, materialMap, materialKeys) {
  const parts = [];
  for (const key of materialKeys || []) {
    const material = materialMap.get(key);
    if (material && material.content) parts.push(htmlToText(material.content));
  }
  const stem = htmlToText(question.content);
  if (stem) parts.push(stem);
  return parts.join('\n');
}

function parseWrongQuestions(solution, staticData) {
  const answers = solution.userAnswers || {};
  const solutions = staticData.solutions || [];
  const materialMap = buildMaterialMap(staticData);

  let ordered = collectQuestionNodes(staticData.card || {}, materialMap);
  if (!ordered.length) {
    // card 缺失时退回 solutions 顺序，材料关联信息直接取自题目数据
    ordered = solutions.map((s) => ({
      key: s.globalId,
      materialKeys: s.materialKeys || (s.materialKey ? [s.materialKey] : []),
    }));
  }

  const byKey = new Map(solutions.map((s) => [s.globalId, s]));
  const questions = [];
  let wrongCount = 0;
  let unansweredCount = 0;

  for (const node of ordered) {
    const item = byKey.get(node.key);
    if (!item) continue;
    const ua = answers[node.key];
    const status = ua ? Number(ua.status) : 0;
    if (status === -1) wrongCount += 1;
    if (!ua || status === 0) unansweredCount += 1;
    if (status !== -1) continue;

    const accessory = (item.accessories || []).find(
      (a) => Array.isArray(a.options) && a.options.length
    );
    const optionTexts = accessory ? accessory.options : [];
    const options = optionTexts.map((text, i) => ({
      label: letter(i),
      text: htmlToText(text),
    }));

    // 图片顺序：材料 → 题干 → 选项，与文本中的 [图片] 占位顺序一致
    const images = [];
    for (const key of node.materialKeys || []) {
      const material = materialMap.get(key);
      if (material && material.content) images.push(...extractImages(material.content));
    }
    images.push(...extractImages(item.content));
    for (const text of optionTexts) images.push(...extractImages(text));

    // 解析里的图片（解析示意图、公式小图）按出现顺序收集，
    // 顺序必须与 solutionText 里的 [图片] 占位一一对应，因此不做去重
    const solutionImages = extractImages(item.solution);

    const correctChoice = item.correctAnswer ? item.correctAnswer.choice : null;
    const userChoice = ua.answer ? ua.answer.choice : null;

    questions.push({
      stem: questionToText(item, materialMap, node.materialKeys),
      options,
      images,
      solutionImages,
      correctAnswerText: choiceToLetters(correctChoice, options.length),
      userAnswerText: choiceToLetters(userChoice, options.length),
      solutionText: htmlToText(item.solution),
      keypoints: normalizeKeypoints(item.keypoints),
      source: item.source ? htmlToText(item.source) : '',
    });
  }

  return {
    name: staticData.name || solution.name || solution.exerciseId || '错题',
    total: ordered.length,
    wrongCount,
    unansweredCount,
    questions,
  };
}

module.exports = { parseWrongQuestions, htmlToText };
