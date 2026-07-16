# 程序部署操作手册（三端）

技术栈：Vue3 + Vite + Canvas2D + Electron。纯单机离线，无网络请求。

## 一、环境准备
- Node.js ≥ 18（建议 20 LTS）
- 包管理器：npm
- 安装依赖：`npm install`（首次会拉取 vue / vite / electron 等）

## 二、网页端（PC Web）
```
npm run dev        # 本地开发，访问 http://localhost:5173
npm run build      # 产出 dist/（静态资源）
npm run preview    # 本地预览构建产物
```
部署：将 `dist/` 整体托管到任意静态服务器（Nginx / GitHub Pages / 对象存储）即可。
注意 `vite.config.js` 中 `base: './'` 已设为相对路径，可直接以子目录或 file:// 方式打开。

## 三、H5 手机移动端
- 同一套 `dist/` 已做视口自适应（`index.html` 含 `viewport` 与 `user-scalable=no`）。
- 用手机浏览器访问网页端地址即可；若需「添加到主屏幕」的 PWA 体验，可后续加 `manifest.json` + service worker（离线缓存）。
- 商城列表在 `max-width:640px` 下自动切单列；操作按钮在移动端加大点击区。

## 四、Windows 桌面客户端（Electron EXE）
```
npm run electron:dev   # 构建并启动桌面端（开发验证）
npm run pack           # 产出 release/ 下的 Windows 安装包（NSIS）
```
- 打包前务必先 `npm run build`（electron-builder 读取 `dist/`）。
- 安装包输出到 `release/`，图标见 `electron/icon.ico`（可自行替换）。
- 桌面端通过 `electron/preload.js` 暴露 `electron-store`，与网页端 `localStorage` 自动区分存储后端，三端数据互不干扰。

## 五、存档备份与修复
- 网页端：浏览器 `localStorage`（键 `mahjong_save_v1`）。清理浏览器数据会丢失，建议导出。
- 桌面端：`electron-store` 持久化于用户目录 `AppData/Roaming/雀神至尊/mahjong-save.json`。
- 存储抽象见 `src/store/storage.js`：读取失败自动回退备份（同键 `.bak`），并提供重置入口。

## 六、特效简化开关
设置页（大厅右上 ⚙）→「特效简化」：开启后关闭动态粒子循环，仅静态渲染牌桌，适配低配设备。开关状态随存档持久化。

## 七、常见报错修复
| 现象 | 原因 | 处理 |
|---|---|---|
| `npm run dev` 白屏 | 依赖未装 | `npm install` 后重试 |
| 桌面端打不开/空白 | 未先 `npm run build` | 先构建再 `electron:dev` |
| 切角色图片不显示 | 美术为占位图，路径为空 | 正常；精修美术接入后由 `config/characters.js` 的 `art` 字段加载 |
| 滚动条消失 | 误用 `display:none` | 全局检索禁用该规则；本工程已自定义半透明滚动条 |
| 存档损坏 | 手动改坏 JSON | 自动回退 `.bak`，或清空对应键重置 |
