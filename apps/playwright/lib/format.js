'use strict';

// ---------------------------------------------------------------------------
// 纯文本格式化
// 每题格式：题干 / A / B / C / D，题目之间用分割线隔开
// ---------------------------------------------------------------------------

const SEPARATOR = '--------';

function cleanText(s) {
  return String(s == null ? '' : s)
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * @param {Array<{stem: string, options: Array<{label: string, text: string}>}>} questions
 * @returns {string}
 */
function toPlainText(questions) {
  const blocks = questions.map((q) => {
    const lines = [cleanText(q.stem)];
    for (const opt of q.options || []) {
      const label = cleanText(opt.label);
      const text = cleanText(opt.text);
      lines.push(text ? `${label}. ${text}` : label);
    }
    return lines.filter((l) => l !== '').join('\n');
  });
  return blocks.join(`\n${SEPARATOR}\n`);
}

/**
 * 错题解析纯文本：与题目文件按题号顺序一一对应
 * 每题包含：题号 / 正确答案 / 我的答案 / 考点 / 官方解析 / 来源
 * @param {Array<object>} questions parser 产出的错题数组
 * @returns {string}
 */
function toAnalysisText(questions) {
  const blocks = questions.map((q, i) => {
    const lines = [`第 ${i + 1} 题`];

    const answerParts = [];
    if (q.correctAnswerText) answerParts.push(`正确答案：${cleanText(q.correctAnswerText)}`);
    if (q.userAnswerText) answerParts.push(`我的答案：${cleanText(q.userAnswerText)}`);
    if (answerParts.length) lines.push(answerParts.join('　'));

    const keypoints = (q.keypoints || []).map(cleanText).filter(Boolean).join('、');
    if (keypoints) lines.push(`考点：${keypoints}`);

    lines.push('解析：');
    const solution = cleanText(q.solutionText);
    lines.push(solution || '（暂无文字解析）');

    const source = cleanText(q.source);
    if (source) lines.push(`来源：${source}`);

    return lines.filter((l) => l !== '').join('\n');
  });
  return blocks.join(`\n${SEPARATOR}\n`);
}

/**
 * 把题干/选项/解析里的 [图片] 占位替换为已保存的图片文件名
 * @param {object} question parser 产出的单题
 * @param {Array<string|null>} filenames 题干+选项图片，与占位顺序一一对应
 * @param {Array<string|null>} [solutionFilenames] 解析图片，与解析正文占位顺序一一对应
 */
function applyImageRefs(question, filenames, solutionFilenames) {
  let idx = 0;
  const replace = (text) =>
    String(text == null ? '' : text).replace(/\[图片\]/g, () => {
      const f = filenames[idx++];
      return f || '[图片]';
    });

  let solIdx = 0;
  const replaceSolution = (text) =>
    String(text == null ? '' : text).replace(/\[图片\]/g, () => {
      const f = (solutionFilenames || [])[solIdx++];
      return f || '[图片]';
    });

  return {
    ...question,
    stem: replace(question.stem),
    options: (question.options || []).map((o) => ({ ...o, text: replace(o.text) })),
    solutionText: replaceSolution(question.solutionText),
  };
}

module.exports = { toPlainText, toAnalysisText, applyImageRefs, SEPARATOR };
