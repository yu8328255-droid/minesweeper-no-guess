# 扫雷 · 无猜版 — Android APK 打包指南

本项目已完整配置好 **Capacitor + Android 图标资源 + GitHub Actions 云端自动构建**，支持两种方式生成可直接在安卓手机安装的 `.apk` 文件。

---

## 方式 A：GitHub 云端免费打包（推荐，本机免装任何开发环境）

你的电脑无需安装 Node.js、JDK 或 Android Studio，全程在浏览器完成：

1. 登录 [GitHub](https://github.com/)，点击右上角 **`+` → `New repository`**，新建一个仓库（例如 `minesweeper-no-guess`，公开或私有均可）。
2. 将 `e:\ai\minesweeper-no-guess\` 文件夹内的所有文件（注意包含隐藏目录 `.github/workflows/build-apk.yml`）上传到该仓库的 `main` 分支：
   - 如果用网页上传：在仓库页面点 `uploading an existing file`，把文件拖进去提交；然后点 `Add file → Create new file`，路径填 `.github/workflows/build-apk.yml`，把本地 `.github/workflows/build-apk.yml` 的内容粘贴进去并提交。
3. 点击仓库顶部的 **`Actions`** 标签页，可以看到 **`Build Android APK`** 工作流正在自动运行（也可点击右侧 `Run workflow` 手动触发）。
4. 等待约 **2~3 分钟** 变绿完成后，点进这次运行记录，拉到页面最底部的 **`Artifacts`**，点击 **`minesweeper-no-guess-apk`** 即可下载压缩包。
5. 解压后得到 `minesweeper-no-guess.apk`，发送到安卓手机点击安装即可（首次安装需允许「安装未知来源应用」）。

---

## 方式 B：本机打包（需安装 Node.js 18+ 与 Android Studio）

1. 在 `e:\ai\minesweeper-no-guess\` 目录打开终端，执行：
   ```bash
   npm install
   npm run android:init
   ```
2. 用 Android Studio 打开生成的项目：
   ```bash
   npm run android:open
   ```
3. 在 Android Studio 顶部菜单点击 **`Build` → `Build Bundle(s) / APK(s)` → `Build APK(s)`**。
4. 构建完成后，APK 位于 `android/app/build/outputs/apk/debug/app-debug.apk`。

> 以后如果修改了网页代码（`index.html` / `style.css` / `game.js` 等），只需运行 `npm run android:sync` 即可同步到 Android 工程。
