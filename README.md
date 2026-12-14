```markdown
# 🏡 SimArchive (模拟档案馆)

> 一个纯本地运行的《模拟人生3》世代家族史记录网站。无需服务器，无需登录，所有数据与图片均安全保存在您的浏览器本地。记录属于你的十代挑战、传奇家族与岁月变迁。

## ✨ 核心特性

- **🏠 全局数据看板**：自动统计在世成员、故事节点、住址数量，最新动态一目了然。
- **🌳 高自由度家族族谱**：
  - 支持拖拽排版、缩放、双击查看档案、右键快捷操作。
  - **💡 隐藏交互**：选中一名成员后，将鼠标悬停至另一名成员卡片上，会**实时显示两人之间的身份关系**（如父子、夫妻、兄妹等），梳理复杂人际关系的神器！
- **👤 极致详尽的人物档案**：
  - 支持录入特征、终生期望、终生奖励、大学学位、喜好等。
  - **深度职业系统**：完美还原 M3 职业树（大类 -> 分支 -> 1-10级头衔联动）。
  - **相貌变化**：独立记录婴儿、儿童、青年、成年、老年等不同阶段的照片。
  - **人物日志**：自动聚合该人物参与的所有家族故事。
- **📖 故事编年史**：
  - 以代际分组，时间线流式展示家族历史。
  - 支持标签分类，点击标签即可查看相关人物，快速跳转至人物信息界面。
- **🏘️ 住址变迁记录**：以时间线结合房屋图片，记录家族的每一次搬迁与装修升级。
- **⚙️ 高度可定制后台**：
  - 支持一键切换主题色（暖橙、蓝色、绿色、紫色）。
  - 内置全局字典管理：特征、大学学位、终生奖励、终生期望、星座、喜好颜色等均可自由增删改，适配不同资料片。
- **💾 安全无忧的数据管理**：支持一键导出 JSON 备份与导入恢复，防手滑清空浏览器缓存。

## 🛠️ 技术栈

- **前端框架**：[Vue 3](https://vuejs.org/) + [Vite](https://vitejs.dev/)
- **状态管理**：[Pinia](https://pinia.vuejs.org/) (结合 `pinia-plugin-persistedstate` 实现数据实时持久化)
- **UI 组件库**：[Element Plus](https://element-plus.org/)
- **本地存储**：[localforage](https://localforage.github.io/localForage/) (基于 IndexedDB，支持海量图片存储，突破 LocalStorage 容量限制)
- **图片处理**：[browser-image-compression](https://www.npmjs.com/package/browser-image-compression) (前端无损压缩，防止内存溢出)
- **树状图组件**：`vue3-tree-org`

## 🚀 本地运行指南

1. **克隆项目**
   ```bash
   git clone https://github.com/ChaYou0520/SimArchive.git
   cd SimArchive
   ```

2. **安装依赖**
   ```bash
   npm install
   ```

3. **启动开发服务器**
   ```bash
   npm run dev
   ```
   _浏览器访问终端提示的地址（通常是 `http://localhost:5173`）即可使用。_

4. **构建生产环境版本**
   ```bash
   npm run build
   ```
   _构建后可将 `dist` 文件夹部署到 GitHub Pages、Vercel 或直接作为本地静态网页打开（推荐使用 Live Server 插件启动，以解除跨域限制）。_

## ⚠️ 数据安全与注意事项

1. 本项目为**纯前端本地应用**，无任何后端服务。所有数据（包括 Base64 图片）均存储于您当前浏览器的 **IndexedDB** 中。
2. **请勿在“无痕/隐身模式”下使用**，否则关闭浏览器后数据将立刻丢失。
3. 清理浏览器缓存、更换电脑或更换浏览器会导致数据无法同步。
4. **强烈建议**：定期使用页面右上角的 **“导出存档”** 功能，将您的家族数据备份为 JSON 文件存至网盘或本地。

---

_Disclaimer: The Sims 3 is a trademark of Electronic Arts Inc. This project is a fan-made tool for personal record-keeping and is not affiliated with EA. (本项目为玩家自制记录工具，游戏版权归 EA 所有。)_
```