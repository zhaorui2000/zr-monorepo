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
 * 把题干/选项里的 [图片] 占位替换为已保存的图片文件名
 * @param {{stem: string, options: Array<{label: string, text: string}>}} question
 * @param {Array<string|null>} filenames 与占位顺序一一对应
 */
function applyImageRefs(question, filenames) {
  let idx = 0;
  const replace = (text) =>
    String(text == null ? '' : text).replace(/\[图片\]/g, () => {
      const f = filenames[idx++];
      return f || '[图片]';
    });
  return {
    ...question,
    stem: replace(question.stem),
    options: (question.options || []).map((o) => ({ ...o, text: replace(o.text) })),
  };
}

module.exports = { toPlainText, applyImageRefs, SEPARATOR };
