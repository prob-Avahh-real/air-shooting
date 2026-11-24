# 空气射击 Air Shooting

用空中手势打靶：智能戒指瞄准，智能手杖开火与换弹。Capacitor 打包为手机 App，并适配手表小屏。

## 功能

- **武器**：手枪 / 步枪 / 霰弹（散布、后坐、弹匣不同）
- **靶场**：近场 / 中场 / 远场（风速与靶速不同）
- **玩法**：限时移动靶 · 环靶计分 · 弹匣换弹
- **Web Audio**：枪声、换弹、中靶脆响
- **可穿戴输入**
  - 戒指：绝对倾角瞄准 · 甩动静音
  - 手杖：敲击开火 · 挥动换弹
- **触控兜底**：拖动画布瞄准 · 开火 / 换弹按钮
- **手表适配**：`max-width: 280px` 或 `max-height: 300px` 紧凑布局

## 项目结构

```
air-shooting/
├── protocol/air-shooting.json   # 手势、武器与靶场协议
└── mobile/
    ├── index.html
    ├── capacitor.config.json
    ├── package.json
    ├── scripts/build-web.js
    ├── src/
    │   ├── app.js              # UI 与手势路由
    │   ├── audio-engine.js     # 开火 / 换弹 / 中靶音
    │   ├── weapons.js          # 武器与靶场定义
    │   ├── physics.js          # 瞄准 / 弹道 / 移动靶
    │   └── wearable-input.js   # 戒指 / 手杖
    └── test/
```

## 快速开始

```bash
cd mobile
npm install
npm run build          # → www/
npm test
```

浏览器预览：

```bash
npx serve www
```

## 打包 Android / iOS

```bash
cd mobile
npm install
npx cap add android    # 或 ios
npm run mobile:android
# 或 npm run mobile:ios
```

日常：改 `src/` 或 `index.html` → `npm run build` → `npx cap sync android` → 真机运行。

## 手势对照

| 设备 | 动作 | 效果 |
|------|------|------|
| 戒指 | 倾角（绝对） | 瞄准准星 |
| 戒指 | 甩动 > 20° | 切换静音 |
| 手杖 | 加速度尖峰 > 8 | 开火 |
| 手杖 | 挥动 > 3 | 换弹 |

桌面调试：鼠标移动瞄准，空格开火，`R` 换弹，`1`/`2`/`3` 换武器，`Q`/`E` 换靶场，`N` 新一轮，`M` 静音。
