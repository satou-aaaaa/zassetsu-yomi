// アプリのアイコン（icon-192.png・icon-512.png）を作る。紺の地に、豆まきの升と豆（節分）。
// 使い方: node tools/make-icons.cjs（qa/ の playwright を使う）
const path = require("path");
const { chromium } = require(path.join(__dirname, "..", "qa", "node_modules", "playwright"));
(async () => {
  const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  for (const s of [192, 512]) {
    const p = await b.newPage({ viewport: { width: s, height: s } });
    await p.setContent(`<body style="margin:0"><svg width="${s}" height="${s}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <rect width="100" height="100" fill="#123554"/><path d="M22 44 H78 L72 84 H28 Z" fill="#d8b27a" stroke="#fffdf7" stroke-width="3"/><rect x="20" y="40" width="60" height="8" rx="2" fill="#c49a5c" stroke="#fffdf7" stroke-width="3"/><g fill="#f6d77a"><circle cx="38" cy="34" r="6"/><circle cx="52" cy="30" r="6"/><circle cx="64" cy="35" r="6"/><circle cx="46" cy="22" r="5"/><circle cx="60" cy="20" r="5"/></g></svg></body>`);
    await p.screenshot({ path: path.join(__dirname, "..", `icon-${s}.png`), clip: { x: 0, y: 0, width: s, height: s } });
  }
  await b.close();
})();
