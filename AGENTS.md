# Agent Notes

本仓库使用 [write-notes-like-deepseek](https://github.com/czm15053/write-notes-like-deepseek) 的决策留痕方法：非平凡改动先写方案稿，代码与笔记一起提交，被取代的旧决策归档封存。

## 目录

```
.agents/notes/
├── proposed/      # 动手前：背景、备选方案、验收标准
├── implemented/   # 已落地：只写现在时事实
├── rejected/      # 已否决：写明原因，防止重犯
└── archived/      # 已封存：只读，改动会被校验报警
```

每个状态下面固定六类，不允许自造：`feature`、`bug-fix`、`simplification`、`architecture`、`process`、`testing`。

文件命名：`yyyy-mm-dd-主题.md`。

## 什么时候必须写

命中任意一项就是非平凡改动：

- 行为变化
- 架构调整
- 跨文件契约
- 流程与工具链
- 测试策略
- 落盘 / 网络 / 配置格式

纯样式、格式化、不改行为的依赖补丁、常规 CRUD 不用写。

判断不准时问一句：只看代码和测试，后来的人能推导出为什么这样定吗？推导不出就写。

## 写作要求

1. 被放弃的方案，先写它最强的理由，再解释为什么不用。
2. 收益和代价都要写，没有代价的决策是挑选过的。
3. `## Decision` 只用现在时描述已经发生的事。
4. 写之前先全文检索 `.agents/notes/`，同主题就地更新，不重复造新篇。

## 安装 Skill（每台机器一次）

```bash
npx skills add czm15053/write-notes-like-deepseek
```

本仓库已安装在 `.agents/skills/write-notes-like-deepseek/`，该目录不入库（第三方代码未附许可证）。重新克隆后需重跑上面的命令，或从原仓库复制该目录。

## 校验

```bash
npm run verify-notes    # 目录结构、类别、文件名、链接、笔记骨架
npm run notes-board     # 生成单文件决策看板 board.html
```

提交前 `verify-notes` 必须为绿。
