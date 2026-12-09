/**
 * 触发浏览器下载 Blob 文件
 * @param {Blob} blob 文件内容
 * @param {string} name 下载文件名
 */
export default function downloadBlob(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
