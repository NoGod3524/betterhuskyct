# BetterHuskyCT 设计规范

## 从学生要完成的事出发

BetterHuskyCT 是给 UConn 学生的双语课程收件箱。学生课间用手机确认下一项截止时间，回到电脑后浏览课程变化、核对作业并勾选完成。首次访问要能分清演示数据和本人课程。离线、没有扩展、没有成绩或没有新变化时，页面也应说明当前状态。用虚构数据做设计评审，课程资料留在本机。

界面使用 Next.js App Router、React、TypeScript、Tailwind CSS 4、CSS 自定义属性及 Lucide。沿用本地提供的 Inter 字体、中文系统字体、明暗主题、课程颜色和既有交互组件。页面层负责展示，时间、课程、同步和勾选状态取自现有数据源。

### 选型

**唯一主参考为 Microsoft Fluent 2 Web。** 它用间距、字号和对齐来组织高密度列表，提供键盘与触控场景的规则。现有界面已经有分层色板、侧栏和底部导航，可直接用现有组件实现。保留 BetterHuskyCT 的配色和字形，不引入另一套组件库。

| 阅读材料 | 对本项目的判断 |
| --- | --- |
| [Apple HIG · Layout](https://developer.apple.com/design/human-interface-guidelines/layout) | 强调对齐、安全区和系统环境适配，产品还要照顾非 Apple 浏览器。 |
| [Fluent 2 · Layout](https://fluent2.microsoft.design/layout) | 同时覆盖紧凑的桌面操作、移动触控、跨设备分组和阅读顺序，适合作为主参考。 |
| [Primer React](https://github.com/primer/react) 和 [Primer 布局](https://primer.style/product/getting-started/foundations/layout/) | 有成熟的 React 界面与分栏模式。当前项目已有自己的表单、菜单与导航。 |
| [Material 3 · Canonical layouts](https://m3.material.io/foundations/layout/canonical-examples/overview) | 信息流、列表详情和辅助面板适合比较页面结构，完整采用会引入额外的组件表达。 |
| [Ant Design · Grid](https://ant.design/components/grid/) | 24 列栅格适合多条件表单，今天页只需处理一到两栏。 |
| [Carbon · Spacing](https://www.carbondesignsystem.com/building-blocks/foundations/spacing/overview) | 细分的间距级别适合控制密度，引入第二套间距变量会增加维护成本。 |

## 设计变量与使用方法

[globals.css](./src/app/globals.css) 维护现有明暗色板和字体，[design-tokens.css](./src/app/design-tokens.css) 维护共用尺寸与语义角色。[共用样式](./src/app/workspace.css) 定义页头、导航、筛选、任务与变化列表。[今天页样式](./src/app/today.css) 只处理首页的日期、摘要和分栏。遵循 Fluent [基础值与语义别名](https://fluent2.microsoft.design/design-tokens) 的分层方式。表中尺寸、品牌色和页面切换条件是项目落地值，后续调校从变量文件开始。

| 范围 | 应用规则 |
| --- | --- |
| [配色](https://fluent2.microsoft.design/color) | 使用中性色承托信息。背景、表面、正文、辅助文字和分隔线依次使用 `--canvas`、`--surface`、`--ink`、`--muted`、`--line`。蓝色主操作用 `--blue`，行内链接用 `--link`，浅强调区搭配 `--accent-soft` 和 `--accent-ink`。成功、警告、逾期使用 `--success`、`--warning`、`--danger` 和对应的浅底。状态同时给文字或图标。课程色只标识课程，保留课号。 |
| [字体](https://fluent2.microsoft.design/typography) | 使用现有 `--font-sans` 字体栈。用 `--bh-type-title`、`--bh-type-heading`、`--bh-type-body` 和 `--bh-type-caption` 区分层次。正文 14/20，辅助 12/16，小节 16/22，页面标题窄屏 24/32、宽屏 28/36。普通文字 400，标题和重点 600。用相对单位支持缩放，时间和数量用等宽数字。 |
| [间距](https://fluent2.microsoft.design/layout) | `--bh-space-*` 以 4px 为基准。图标与文字 4–8，行内元素 8–12，列表行 12–16，面板内边距 16–24，独立区块 20–32。相关内容比相邻分组靠得更近，用留白和对齐减少边框。 |
| [圆角与形状](https://fluent2.microsoft.design/shapes) | 小标签 2px，常规控件 4px，分组 8px，大容器 12px，使用 `--bh-radius-*`。重复列表行共用一块表面。细分隔线用于相邻条目，投影用于浮层。 |
| 布局 | 容器沿用 AppShell 的 1200px 上限、16/28/40px 页面边距和 224px 桌面导航。用 `minmax(0, 1fr)`、`min-width: 0` 和自然换行保护长标题。不要通过裁掉正文或隐藏页面横向溢出来修复越界。 |
| 视觉层级 | 一个页面一个 h1，主要区域用 h2，日期分组用 h3，条目用 h4。先让人识别今天、逾期和最近七天，再看任务与课程变化。日期沿用现有本地化函数。图标只辅助识别，纯装饰图标对读屏隐藏。 |
| [反馈](https://fluent2.microsoft.design/components/web/react/core/button/usage) 和 [动效](https://fluent2.microsoft.design/motion) | 同一区域只突出一个主要操作。链接和按钮有悬停、按下、禁用和清晰键盘焦点。按下后更新状态，失败保留可恢复的操作并读出错误。颜色过渡用 `--bh-duration`，减少动态效果时停用非必要过渡。非交互卡片不暗示整块可点击。 |
| [响应式](https://fluent2.microsoft.design/layout) 和 [无障碍](https://fluent2.microsoft.design/accessibility) | 用可用内容宽度决定分栏。今天页在内容区域达到 46rem 时并排展示任务与变化，否则按阅读顺序堆叠。导航继续在视口 1024px 切换。触控命中区至少 44×44 CSS px，键盘焦点环 2px，保留底部安全区。正文对比度至少 4.5∶1，重要图形和控件边界至少 3∶1。 |

### 今天页试点

原版在 390×844 的虚构课程场景中，三条未读变化将第一项作业推至页面顶部以下 884px。1440px 桌面同一组变化横跨内容区，第一项作业在 760px。把最近要交的任务放在阅读顺序前面，桌面让课程变化与任务并排。保留顶部「全部变化」入口、未读预览上限、标为已读、AI 建议、勾选、编辑、笔记和首次同步指引。逾期单列，今天属于未来七天，两数不能相加。

### 其他页面

- 页面外层用 `bh-page` 提供内容宽度查询和正文样式。[PageHeader](./src/components/page-header.tsx) 展示标题、说明和可选操作，课程详情的五个标签页共用课程标题。首页日历和其他页头共用 `bh-banner`。标签和筛选分别使用 `bh-tabs`、`bh-filter`，通过已有的 ARIA 状态标示选中项。
- 一组信息用 `bh-panel`。待办共用 TaskCard 和日期分组，课程变化与首页预览共用图标和行布局。宽屏把完成度和 AI 操作放在待办右侧，窄屏排在列表之后。课程和成绩摘要用可换行网格，文件名与数量可以分行。
- 设置、备份、关于与隐私正文宽度上限为 52rem。离线页保留独立静态样式和双语首页入口，更新色板时一并核对 `public/offline.html`。

## 开发与验收

1. 先读本文件及 [项目工作流](./.agents/skills/betterhuskyct-design/SKILL.md)，查看目标路由、数据来源、现有组件、中英文字典和测试。按 AGENTS.md 查阅当前安装的 Next.js 文档。
2. 修改前启动原版并截图。使用相同的浏览器、视口、日期、语言、主题和虚构记录复测，避免个人登录和真实数据进入截图。
3. 使用既有变量。新增通用角色时更新变量和本文件，局部样式限制在目标页面。核对加载、首次访问、有数据、空数据、异常和长文本状态。
4. 跑相关测试、类型检查、lint 与生产构建。实际打开应用，在 390×844、820×1080、1440×960 逐张检查，补测 320px、英文、深色、键盘、触摸和缩放。重点看首项可见性、换行、焦点、底栏遮挡及操作后的状态。
5. 发现问题先修复再重新截图。交付同尺寸前后对比、验证结果和仍有的限制。截图放在源代码目录之外，除非明确要求发布素材。
