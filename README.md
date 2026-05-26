# 🏢 Enterprise RAG - 企业知识库问答系统

基于 **Electron + React + Express** 的本地知识库问答桌面应用。支持手动选择文件夹作为知识库来源，通过 DeepSeek API 实现智能问答，无需联网即可在本机运行。

## ✨ 核心功能

- **📂 文件夹即知识库** — 选择包含 .txt/.md/.csv/.json 等文件的文件夹，自动解析部门结构
- **💬 智能问答** — 接入 DeepSeek API，基于知识库内容精准回答
- **🔌 微信集成** — 支持企业微信智能机器人、微信公众号测试号接入
- **🎨 现代化 UI** — Glassmorphism 暗色主题，Electron 桌面应用
- **🔍 本地检索** — 内置全文搜索，离线也能匹配文档内容

## 🚀 快速开始

### 安装

1. 下载最新安装包：`release-v4/Enterprise RAG Setup 1.0.0.exe`
2. 双击安装，完成后打开应用
3. 配置 DeepSeek API Key（设置 → LLM 配置）
4. 选择知识库文件夹 → 开始提问

### 开发

```bash
# 启动前后端开发模式
npm install
npm run dev

# 打包
npm run electron:build
```

## 📸 界面展示

### 初始化向导

首次启动时选择知识库文件夹：

![初始化向导](screenshots/01-wizard.png)

### 知识库主页

选择文件夹后，左侧展示部门结构和文档列表：

![知识库主页](screenshots/02-knowledge-base.png)

### 对话问答

基于知识库内容回答问题，支持多部门联合检索：

![对话问答](screenshots/03-chat.png)

## 🛠 技术栈

| 层 | 技术 |
|---|---|
| 桌面框架 | Electron 33 |
| 前端 | React 18 + TypeScript + Tailwind CSS |
| 后端 | Express + Node.js |
| 状态管理 | Zustand |
| 文件字符集 | iconv-lite + jschardet（自动检测编码） |
| 内网穿透 | Cloudflare Tunnel |

## 📁 知识库结构

```
你的文件夹/
  人力资源部/
    员工手册.txt
    招聘流程.txt
  市场部/
    品牌指南.txt
  技术研发部/
    开发规范.txt
```

应用会自动识别一级子目录作为"部门"，支持嵌套到 3 层深度。

## 🔧 支持的文档格式

`.txt` `.md` `.csv` `.json` `.log` `.xml` `.html` `.rst`

## 📄 License

MIT
