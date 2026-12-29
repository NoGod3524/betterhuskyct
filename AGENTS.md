## 页面开发与设计验收

新增、修改或评审 BetterHuskyCT 页面、组件、交互或样式前，先读取项目根目录的 [DESIGN.md](./DESIGN.md) 和 [前端设计工作流](./.agents/skills/betterhuskyct-design/SKILL.md)。使用项目设计变量，保持中英双语和明暗主题。涉及 Next.js 的改动还须遵循下方规则。

改版前先启动原页面并保存基线截图。完成后实际运行应用，使用相同的虚构数据、时间和主题，逐张检查手机、平板和桌面截图，并测试主要操作。修复发现的问题后重新截图，提供同尺寸的前后对比。新页面提供完成截图。首次试点为「今天」页，等用户确认后再将这套视觉改动推广到其他页面。

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
