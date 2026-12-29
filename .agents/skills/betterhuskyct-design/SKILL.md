---
name: betterhuskyct-design
description: 在 BetterHuskyCT 中新建、改版或评审页面、组件和交互时使用。读取项目设计规范，使用 Fluent 2 语义变量，运行应用并检查中英双语、多尺寸、明暗主题和操作前后的真实截图。纯数据处理无需本流程。
---

# BetterHuskyCT 前端设计

从包含 `package.json` 的项目根目录运行。先读 [DESIGN.md](../../../DESIGN.md) 和 [AGENTS.md](../../../AGENTS.md)，然后检查 [基础变量](../../../src/app/design-tokens.css)、[明暗色板](../../../src/app/globals.css) 与目标页面。查阅本机 Next.js 文档中相关的布局、样式和测试章节。

## 改动之前

- 说明学生在这页要完成的首要任务、常用设备和现有阻碍。确认数据与操作来自哪些组件、哪些状态由浏览器保存。复用现有组件和中英文字典。
- 修改现有页面时先保存基线。使用 Node 24 和已安装的项目依赖。缺失时按锁文件安装。截图脚本按顺序尝试 Chrome、Edge、Playwright Chromium。缺少浏览器时可以运行 `npx playwright install chromium`。
- 选取项目外的独立输出目录。以下示例中 `../review` 代表本次评审目录，按实际任务替换。每个路由、每一版使用独立子目录。

```sh
npm run build
npm run design:capture -- --route / --out ../review/today-before
```

## 实现

- 使用 DESIGN.md 中的变量与尺寸。按内容换行和分栏，保留键盘顺序、触控命中区、深色与减少动效偏好。页面改版限定在当前范围，共享组件通过显式选项或局部选择器启用新样式。
- 沿用数据提供器、权限、存储、路由和事件处理。在真实组件中检查加载、无数据、长文本、异常与成功反馈。新增 src 文件同步补充两份 README 的结构列表。
- 沿用已确认的今天页风格。先检查 [共用样式](../../../src/app/workspace.css) 和 [页头组件](../../../src/components/page-header.tsx)。课程内嵌列表复用同一个课程标题，保持全页只有一个 h1。

## 实际验证

运行相关测试及 `npm run lint`。变更后重新生产构建，再用 `npx tsc --noEmit --incremental false` 做完整类型检查。对照基线运行同一条截图命令，替换输出目录。示例覆盖今天页的常用状态。

```sh
npm run build
npm run design:capture -- --route / --out ../review/today-after --exercise
npm run design:capture -- --route / --out ../review/today-after --theme dark --lang en
npm run design:capture -- --route / --out ../review/today-after --state long --widths 320,390,1024
npm run design:capture -- --route / --out ../review/today-after --state demo
npm run design:capture -- --route / --out ../review/today-after --state empty
```

[截图脚本](scripts/capture.mjs) 默认临时启动本地生产服务器，使用隔离浏览器和 2026-10-14 美东时间 10 点的虚构数据，依次保存 390、820、1440px 三张 PNG。`--port` 可连接已启动的本机实例，`--browser` 可指定浏览器通道。`--state inbox` 提供课程变化和截止时间，`demo` 为首次访问，`empty` 为已同步的空数据，`long` 用长标题压测。`--exercise` 只对首页有数据的场景执行勾选、标为已读、重载持久化检查。其他路由要针对其主要交互另做操作验证，必要时在隔离上下文增加虚构数据。

逐张打开截图，检查首要内容、视觉层级、换行、横向滚动、底栏遮挡和滚动后的菜单。用键盘和触摸复测。出现问题时修复并重新构建、截图、比较。交付对比图和检查结论，标明尚未验证的场景。
