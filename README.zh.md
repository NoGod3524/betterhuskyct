# BetterHuskyCT

**你的课程收件箱。** 先看 HuskyCT 各门课有什么变化，再看接下来要交什么。可以手动同步，也可以让浏览器扩展在应用关闭时检查。

[English](./README.md) | **简体中文**

[**在线演示**](https://betterhuskyct.vercel.app/) · [更新日志](./CHANGELOG.md) · [反馈问题](https://github.com/NoGod3524/betterhuskyct/issues)

[![CI](https://github.com/NoGod3524/betterhuskyct/actions/workflows/ci.yml/badge.svg)](https://github.com/NoGod3524/betterhuskyct/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](./LICENSE) ![Price: free](https://img.shields.io/badge/price-free-brightgreen) ![No ads or tracking](https://img.shields.io/badge/ads%20%26%20tracking-none-brightgreen)

![BetterHuskyCT](./public/og.png)

## 承诺

BetterHuskyCT 是一个免费、开源的学生项目，它做出下面这些承诺。

- **免费。** 没有价格、没有付费版本、没有广告、不需要注册。任何功能都不会被放到付费墙后面。
- **开源。** 代码采用 [MIT 许可证](./LICENSE)。按它发布过的版本，不论这个项目以后怎样，都永远对所有人开放：任何人都可以使用、修改和自己运行。
- **数据是你的。** 你收集的内容只留在你的浏览器里。助手交给 BetterHuskyCT 标签页；可选的后台读取暂存在扩展中，等待应用接收。「备份与恢复」可导出应用已保存的数据，不包含扩展的待交付缓存和偏好设置，没有账号可丢。
- **不追踪，不出售。** 应用本身没有统计、广告和追踪，它持有的任何内容都不会被出售或共享。文字只有在你按下**总结**、或打开 AI 找日期时才会离开浏览器，什么内容发给谁，见[隐私页](./PRIVACY.md)。

下面这些**不是**承诺，写出来免得被当成更多的东西：

- AI 功能用的是第三方服务的免费额度。它们的额度、条款或可用性可能变，到时候最先受限的就是 AI 功能；别的功能都不依赖它们。
- HuskyCT 会改版。改版后助手可能暂时失效，直到修好。
- 这个项目由一个学生在业余时间维护，不承诺技术支持，也不承诺时间表。
- 站点地址是 `betterhuskyct.vercel.app`。如果将来换地址，可以[自己运行一份](#本地运行)，并且先下载一份备份：浏览器的存储是跟着地址走的，用「备份与恢复」就能把数据带到新地址。

它靠免费方案运行：站点用 Vercel 的免费托管，总结用 Z.ai、Google Gemini 和 Groq 的免费额度。万一真要花钱，收缩的会是 AI 总结；其他功能都在你的浏览器里运行，不花服务器的钱。如果以后接受捐助，也是自愿的，并且不会解锁任何东西。

别只听我说：扩展的安装包是由 GitHub 从这个仓库自动构建的，每个发布版本都带校验码和构建证明，任何人都能自己核对。见 [tools/extension/VERIFY.md](./tools/extension/VERIFY.md)。写于 2026 年 10 月，这一节的修改历史都在 git 里。

## 界面截图

**总览** —— 点「同步」，然后是滚动的本周视图。

![总览页](./public/screenshots/overview.zh.png)

**安排** —— 今天 / 明天 / 本周，可勾选完成。

![安排页](./public/screenshots/tasks.zh.png)

英文界面：[`overview.png`](./public/screenshots/overview.png) · [`tasks.png`](./public/screenshots/tasks.png)

## 为什么做这个

学生的 deadline 散落在教学平台、课程大纲和邮件里。BetterHuskyCT 把 HuskyCT 本来就摆在你面前的东西，变成一份滚动的未来 7 天任务清单——「接下来要交什么」一眼可见，不用到处翻。

它刻意做得小而注重隐私：不需要 NetID、不需要密码、不需要注册账号，除了你主动让 AI 读的文字，什么都不会离开你的浏览器。

BetterHuskyCT 是在 UConn 对着 HuskyCT（Blackboard）做的，而它恰好是最难搞的那一档：**一门课一条订阅**，而且作业条目完全不写课程名。浏览器助手在你自己已登录的会话里读取这些，见[怎么把 deadline 接进来](#怎么把-deadline-接进来)。

## 功能

- **自动填上课程号** —— Blackboard 的订阅只写「Environmental Science」不写课号，所以 App 会去 UConn 公开的课程目录里查，自己填上 `NRE 1000E`。不用任何配置
- **多个日历、多门课** —— HuskyCT 是每门课一条订阅，一次同步全部带回来；每条订阅归到一门课（课程代码 + LEC / DIS / LAB / SEM），任务行就会显示它属于哪门课、是「上课」还是「作业」、在哪个教室、精确到分钟的截止时间；默认不对的那条可以单独改
- **滚动 7 天视图** —— 今天 / 明天 / 本周，分组并按时间排序
- **到期提醒** —— 在系统通知下选择关闭、提前 24 小时或提前 2 小时。桌面扩展使用保存的截止时间，关掉两个网页也能提醒。没有扩展时，可在待办页导出 .ics 文件。
- **可安装 + 离线** —— 作为 PWA 加到手机主屏幕，没网也能看已保存的任务
- **课程公告** —— 浏览器助手在送 deadline 的同一按里把课程公告一起带来，按课程分组、最新的在最前
- **最近的变化** —— 在一页里查看新公告、公告编辑、新增或移动的截止时间、成绩变化、新列出的课件和 HuskyCT 标记完成的作业。首次读取只建立基线，之后的变化带未读点，可单条或全部标记已读。历史只在本浏览器及备份中保留，最多 30 天、500 条。课件变化表示文件出现在课程目录里，下载可能还未完成
- **首页课程收件箱** —— 今天 / 明天 / 本周上方展示最新五条未读变化，可以标记已读或打开完整历史
- **后台检查** —— Chrome / Edge 扩展在浏览器运行时约每六小时读取课程元数据，不打开 HuskyCT 标签页。新安装默认开启，首次检查安排在约一分钟后；原先已保存的关闭设置会保留。每个页面右上角的「同步」可以立即检查，「设置」页（或扩展弹窗）可关闭自动检查。使用已有登录会话，登录过期后暂停，数据先存本地，应用保存成功后才确认接收。在课件页点选尚未缓存的文件即可单独下载并保存到本地。完整同步可保存全部可获取的课件，供离线使用。系统通知默认关闭，另行申请权限，可按变化种类开关；通知预览可能显示课程名和条目标题
- **公告总结** —— 选一门课，按一下就把它的公告浓缩成要点（截止日期、考试、调课停课），用你的界面语言，任何设备都能用。由 Z.ai 的免费 GLM 模型生成，GLM 忙时改用 Google Gemini 免费版，再忙改用 Groq；按下之前页面就写明每家分别会怎么处理这些内容，不按就什么都不发。按钮旁边的「模型」菜单可以把它固定为仅 Z.ai、仅 Gemini 或仅 Groq，代替自动顺序；选定的模型就是你的文本唯一会发给的那一家，不会悄悄改用另一家，这个选择只保存在这个浏览器里
- **课程用 HuskyCT 里的颜色** —— 助手每次同步时从 HuskyCT 的课程列表里读出每门课的颜色，随截止日期一起送过来；待办、仪表盘、日历里的课程标签和待办的课程筛选都用这个颜色。读不到颜色的课程保留本应用自己分配的颜色
- **AI 找日期** —— 在待办页开启后，它会读一次课件里的 syllabus（名字像 syllabus 的 PDF 或 Word 文件，另有单独的课程安排也一起读），每条新公告也读一次，列出里面的考试、截止日期、停课和要做的事，每项附上原文。你勾选要留下的，日期不对可以改，没勾的会被忽略；确认之前什么都不会进日历。有日期的变成日历事件，所以也会出现在待办里；没日期的（比如「买课本」、只写了「第 5 周」的考试）放进待办的 **无日期** 组。原文的星期几和日期对不上（多半是去年的 syllabus）、或者日历里已经有的，会标出来。同一次读取还会用你的界面语言总结每份 syllabus（成绩构成、考试、迟交、出勤、AI 使用规定），显示在课件页对应课程的最上面。用的是和公告总结同样的模型和 **Model** 选择
- **日历里的 UConn 校历** —— 教务处的日期直接叠加在月历上，所有人都有，不需要助手：假期、开课和最后一天上课、加退课、退课和 Pass/Fail 截止、复习日和期末考试会把整天标成醒目的颜色，选课开始等其余日期安静地显示。只和学位申请人、教职员工有关的日期不显示。服务器每天从 registrar.uconn.edu 读一次，读不到时用保存的备份
- **完成勾选** —— 勾选任务；状态存在浏览器里，刷新不丢
- **待办完成率** —— 整学期的完成情况，总体与各课程
- **学期归档** —— 在课程页选择学期，随时查看、归档或恢复。助手按美东时间在 1 月 1 日、1 月 22 日、6 月 1 日和 8 月 1 日切换学期，切换后继续读取上一学期 21 天，冬季学期单独识别。只有手动确认才会归档，数据仍保留在本机，学期不明的课程继续显示。备份包含课程所属学期和归档状态。
- **English / 简体中文** —— 一键切换语言，选择会被记住
- **本地持久化** —— 再次同步，勾选状态会保留
- **隐私优先设计** —— 不要 NetID、不要密码、不要账号。助手带来的一切只存在这个浏览器里

## 怎么把 deadline 接进来

在任意页面右上角按**同步**。它显示上次同步的时间；展开的面板里有后台检查、完整同步，以及上次同步每门课读到了什么。桌面扩展未安装时，面板提供安装入口。请你自己登录 HuskyCT；扩展使用浏览器已有会话，新安装会自动开始后台检查。「设置」页（或扩展弹窗）可以关闭检查、开关默认关闭的系统通知并选择通知哪些变化；第一次开启通知时，浏览器的权限要在扩展自己的面板里授予。不再有独立助手页，旧 `/helper` 链接会跳转首页。BetterHuskyCT 不接收你的密码。

**手机上**，建议从电脑的待办页导出 `.ics` 文件，发到手机并导入系统日历，检查提醒是否开启。想离线查看任务、公告和成绩，可把电脑导出的 JSON 备份发到手机，在备份页导入。备份不含课件文件。两种方式都需要重新导出、导入才能更新。用户脚本手动同步在高级选项里。

## 日期识别到底准不准？

每条公告只在一个地方请你确认待办。开启 AI 找日期后，已排队或已读的公告显示处理状态，有待确认事项时可以直接跳到待办页。AI 关闭、不可用、读取失败或公告超出读取范围时，继续用本地规则。已添加或忽略的事项在两边都生效。老师改期时，已有任务会保留，等你确认后再移动。

公告页「这条公告里可能的待办」使用本地规则。方法和汇总数字在 [`scripts/eval-announcements`](./scripts/eval-announcements/README.md)。

- **数据：** 来自五门课的 88 条真实公告（去重后 85 条），切成 800 个句子。语言模型用两种不同措辞的指令各标注一遍；两遍不一致的 17 个句子由人工裁定。规则在一半公告上调，在另一半上打分，另一半的错误从没被看过。
- **留出那一半上的结果：** 「事件类型和日期都对」的 F1 在按错误修规则之后从 54.8% 升到 69.0%（精确率 44.4% 到 66.7%，召回率 71.4% 不变）。只看类型仍是约 70%。
- **能信到什么程度：** 这一半只有 28 个事件。按公告做 bootstrap，「事件类型和日期都对」的 F1 是 69.0%，95% 区间 54.5% 到 79.2%；比旧规则好的幅度是 +14.2 个百分点 [+4.3, +26.0]：不太像是巧合，但水平本身的区间很宽。标签是模型标的，由一个读者（一个助手）核对，不是学生本人，也不是独立的人工标注。两遍标注在 97.9% 的句子上一致，但大部分句子本来就没有事件；就事件本身而言，两遍的精确率是 87%、召回率是 93%。规则只认英文。它说明规则比以前好了，不说明学生 69% 的任务都能正确出来。

## 架构

一个把数据留在浏览器里的 Next.js 应用。服务端只有三个小接口，不存任何你的数据：

- `/api/announcements/summarize` 和 `/api/plan/extract`：把你要求总结或读取的文字交给 AI 服务，并按发送内容的哈希缓存答案；
- `/api/academic-calendar`：大约每天读一次 UConn 教务处的公开页面。

### 一次手动文件同步的流程

1. 你点**同步**。助手打开 HuskyCT（或用已经开着的标签页），通过 HuskyCT 自己的接口（不打开任何页面）读取各门课的 deadline、公告、文件和成绩。
2. 它用 `postMessage` 发给这个页面，页面只接受来自 HuskyCT 自己域名的消息。一条消息装不下的（文件）逐个发送、逐个确认。
3. 页面把收到的和已有的按稳定的键合并，所以再次同步不会重复，并保留你的勾选、修改和备注。
4. 一切存在 `localStorage` 和 IndexedDB 里，带版本，读回来时会校验。

后台检查在离屏文档中运行同一个接口读取器，将元数据和有上限的变化历史存进仅扩展可信上下文可访问的存储，每次只租给一个应用标签页交付。应用在各来源保存成功后才确认，中断后可重试且不会重复历史。后台在投递容量允许时，每门课最多下载一份不超过 5 MB 的大纲。扩展不调用 AI，只有你开启「AI 找日期」后，应用才会读取本地大纲来提取日期。

## 隐私模型

| 数据 | 存在哪 |
|---|---|
| 解析后的事件 | 只在你浏览器的 `localStorage` |
| 课程公告 | 只在你浏览器的 `localStorage`（由浏览器助手随 deadline 一起送来） |
| 后台快照和待交付变化 | 浏览器里的扩展可信存储，与站点数据分开。新安装的后台检查默认开启，可从扩展弹窗关闭；原先保存的关闭设置会保留。待交付历史最多 500 条、30 天；最新元数据保留到下次交付。系统通知默认关闭，开启后可能显示课程名和标题 |
| 公告总结 | 只在你按下「总结」且没有可复用的缓存时：这门课的公告（标题、正文、发布时间——不含你的信息和日历链接），把邮箱、电话、链接替换掉之后，经 BetterHuskyCT 自己的接口发给 AI 服务。先发给 [Z.ai](https://z.ai)：它在新加坡运行 GLM，API 条款写明不保存内容。Z.ai 是中国公司智谱 AI 的国际品牌，美国商务部于 2025 年 1 月将其列入实体清单（[联邦公报](https://federalregister.gov/d/2025-00704)）。该清单涉及的是出口许可，而不是限制你能用什么；写在这里，是为了让你自己判断是否放心使用这个提供方。Z.ai 忙或出错时改用 [Google Gemini 免费版](https://ai.google.dev/gemini-api/terms)：其条款允许 Google 用这些内容改进模型、人工审核员可能会看；来自欧洲经济区、瑞士、英国的请求绝不会交给它。两家都忙时改用 [Groq](https://console.groq.com/docs/your-data)：美国公司，条款写明不拿发送的内容训练，只在调查滥用时保存；只会发给它约 8000 token 以内的请求。接口不记录任何公告文本。总结在服务器内存里最多缓存 6 小时；配置 Upstash Redis 后，也会在服务实例之间共享。共享缓存只存 SHA-256 哈希键、总结、模型提供方和原始生成时间，不存原公告、IP 地址、请求明文或凭据 |
| AI 找日期 | 默认关闭。开启后，syllabus 的文字在你的浏览器里读出，和每条新公告一起，先把邮箱、电话和链接替换掉，再经 BetterHuskyCT 自己的接口（`src/app/api/plan/extract`）发给和公告总结相同的 AI 服务，条款同上。接口不记录任何文字，结果（日期和 syllabus 要点）和总结一样按发送内容的哈希缓存，最多保存 120 天，这样同一门课的同学共用一次读取。清单和你的选择存在 `localStorage`；加进去的事件和你在日历上自己加的事件存法一样 |
| UConn 校历 | 不涉及你的任何信息：服务器大约每天读一次教务处的公开页面，所有访客拿到的都一样；最近一份存在 `localStorage`，离线也能看 |
| 已完成的任务 ID | 只在你浏览器的 `localStorage` |
| 语言选择 | 只在你浏览器的 `localStorage` |

没有 NetID、没有密码、没有账号、没有统计埋点。日历数据存在你的浏览器里；唯一可选的服务端数据库是上述总结缓存。「清空已保存数据」会把日历和勾选状态一起清掉。

## 技术栈

| 层 | 选型 |
|---|---|
| 框架 | Next.js 16（App Router） |
| 语言 | TypeScript，测试用原生类型擦除（type stripping） |
| 界面 | React 19、Tailwind CSS 4、lucide-react |
| 校验 | Zod |
| 测试 | Node 内置测试运行器（`node --test`） |
| 部署 | Vercel |

## 项目结构

```text
src/
├─ app/
│  ├─ api/academic-calendar/route.ts             # GET  UConn 校历，大约每天从教务处读一次
│  ├─ api/announcements/summarize/route.ts       # POST 一门课的公告 -> 要点（托管模型，带缓存）
│  ├─ api/plan/extract/route.ts                  # POST 大纲或公告 -> JSON 形式的日期和待办
│  ├─ layout.tsx                                 # 元数据、主题设置、提供者、常驻外壳
│  ├─ manifest.ts                                # Web App manifest（可安装的 PWA）
│  ├─ page.tsx                                   # /              今天：新变化，然后是本周要交的
│  ├─ tasks/page.tsx                             # /tasks         待办列表
│  ├─ calendar/page.tsx                          # /calendar      月视图
│  ├─ announcements/page.tsx                     # /announcements 课程公告
│  ├─ materials/page.tsx                         # /materials     课程文件、视频和链接
│  ├─ grades/page.tsx                            # /grades        各项成绩和目前得分
│  ├─ privacy/page.tsx                            # /privacy       助手读什么、绝不做什么
│  ├─ backup/page.tsx                            # /backup        把全部数据存成一个文件，再读回来
│  ├─ about/page.tsx                             # /about         项目承诺什么、不承诺什么，以及去哪里核对
│  ├─ changes/page.tsx                           # /changes       各门课程最近的变化
│  ├─ settings/page.tsx                          # /settings      语言、外观、提醒、同步
│  ├─ courses/page.tsx                           # /courses       所有课程
│  ├─ courses/[slug]/page.tsx                    # /courses/cse-2050  单门课，标签在 ?tab=
│  ├─ globals.css, icon.tsx                      # 样式；应用图标
│  ├─ design-tokens.css, today.css               # 设计变量与今天页样式
│  ├─ workspace.css                              # 共用页头、面板、列表和控件
├─ components/
│  ├─ calendar-provider.tsx                      # 根布局里的应用状态：订阅、公告、应用一次同步
│  ├─ use-course-book.ts                         # 学生命名的课程，以及每个任务属于哪门课
│  ├─ use-event-edits.ts                         # 手动修正、自己添加的事项、截止日期改动提示
│  ├─ use-task-status.ts                         # 哪些已完成：勾选、HuskyCT 成绩册、重新打开的任务
│  ├─ term-picker.tsx, use-terms.ts              # 按学期查看课程，在本机归档或恢复学期
│  ├─ use-reminders.ts                           # 把本机任务状态交给扩展安排提醒
│  ├─ use-course-catalogue.ts                    # 有任务需要时才下载课程目录
│  ├─ app-shell.tsx                              # 侧栏、带同步和搜索的顶栏、分区标签、页脚
│  ├─ sub-nav.tsx                                # 当前分区的各页，作为顶部标签
│  ├─ use-theme.ts                               # 主题选择，与存储保持同步
│  ├─ settings-section.tsx                       # 设置：语言、外观、扩展检查与通知、提醒、课程、数据
│  ├─ app-footer.tsx                             # 版本页脚
│  ├─ nav-items.ts                               # 四个分区和各自的页面
│  ├─ mobile-nav.tsx                             # 手机底栏的四个分区
│  ├─ search-palette.tsx                         # Ctrl+K，搜索任务、公告、文件和成绩
│  ├─ today-section.tsx                          # 今天：首次使用步骤、新变化、要交的
│  ├─ page-header.tsx                            # 共用页面标题、说明与操作
│  ├─ courses-section.tsx                        # /courses：每门课一张卡片，显示新变化和下一个截止
│  ├─ course-page.tsx                            # 单门课的页面：动态、作业、公告、课件、成绩
│  ├─ use-course-list.ts                         # 从所有数据里按课程代码汇总出的课程列表
│  ├─ course-outline-link.tsx                    # 从任务卡片或课程页打开 HuskyCT 课程内容
│  ├─ helper-sync-button.tsx                     # 同步按钮：打开 HuskyCT 并跟随助手的进度
│  ├─ privacy-section.tsx                         # 助手的隐私政策，商店页面会链接到它
│  ├─ backup-section.tsx                         # 下载备份；读入备份，合并或替换
│  ├─ changes-section.tsx, use-changes.ts         # 最近的变化、未读数量和已读状态
│  ├─ about-section.tsx                          # 关于页：承诺、不承诺的事、费用，以及去哪里核对
│  ├─ helper-deliveries.tsx                      # 接收助手发来的资料和成绩
│  ├─ background-deliveries.tsx                  # 校验并保存扩展租用交付，成功后确认
│  ├─ background-sync-button.tsx               # 紧凑的更新检查、安装入口和登录状态
│  ├─ sync-status-view.tsx                       # 同步状态与可折叠的各课程读取详情
│  ├─ phone-calendar.tsx                         # 导出日历与手机提醒引导
│  ├─ sync-center.tsx                            # 顶栏的同步按钮和面板：唯一的同步入口
│  ├─ app-notice.tsx                             # 上一个操作的结果，显示在每个页面顶部
│  ├─ demo-note.tsx                              # 首次同步前课程区各页的「演示预览」提示
│  ├─ connect-section.tsx                        # 手动课程标签与默认课程
│  ├─ todo-section.tsx                           # 待办列表：未完成的按时间，已完成的另放
│  ├─ task-card.tsx, task-actions.tsx            # 任务详情、备注、编辑、隐藏和课程链接
│  ├─ course-picker.tsx                          # 任务编辑器里的课程选择
│  ├─ task-overview.tsx                          # 未来七天待办数量与日期筛选
│  ├─ exam-list.tsx                              # 还没到的考试和剩余天数
│  ├─ quick-add.tsx                              # 在总览里加一条待办
│  ├─ undated-todo-list.tsx                      # 没有日期的待办，单独成组
│  ├─ calendar-month-view.tsx                    # 月视图，可就地编辑
│  ├─ calendar-event-form.tsx                    # 添加或修正一个事项的表单
│  ├─ announcements-section.tsx                  # 课程公告：分组、可筛选，带规则找出的待办
│  ├─ announcement-actions-panel.tsx             # 一条公告里可能的待办，由你确认
│  ├─ announcement-changes-panel.tsx             # 一条公告自首次保存以来改了什么
│  ├─ announcement-summary.tsx                   # 按课程的总结，可选模型
│  ├─ materials-section.tsx                      # 按课程和文件夹浏览资料；保存到文件夹或 ZIP
│  ├─ materials-parts.tsx, use-materials-export.ts# 它的筛选、文件夹和链接组；把文件存到文件夹或 ZIP
│  ├─ syllabus-summary.tsx                       # 资料页上的大纲总结
│  ├─ grades-section.tsx                         # 按课程的成绩
│  ├─ ai-plan-provider.tsx                       # AI 找日期的状态：读了什么、提议了什么、定了什么
│  ├─ ai-plan-panel.tsx                          # AI 找到的东西，加入日历之前由你核对
│  ├─ list-skeleton.tsx                          # 读取已保存数据时的占位
│  ├─ service-worker-registrar.tsx               # 注册离线 service worker（仅生产环境）
│  ├─ use-academic-calendar.ts, use-announcement-state.ts, use-seen.ts# 校历、公告状态、「新」标记的 hooks
└─ lib/
   ├─ calendar-types.ts                          # 共用类型：任务、分组、deadline 与上课
   ├─ calendar-task.ts                           # 判断存储或同步来的值是不是任务
   ├─ calendar-view.ts                           # 分组（今天 / 明天 / 本周）和格式化
   ├─ date-utils.ts, format-date.ts              # 本地日期工具；所有日期写成 yyyy/mm/dd
   ├─ clock.ts, use-in-browser.ts                # 让「现在」持续走动；等浏览器加载后再显示时间
   ├─ subscriptions.ts                           # 日历列表：缓存的事件、名字、归到哪门课
   ├─ event-overlay.ts, custom-events.ts, event-draft.ts # 隐藏任务、自建事项和单个字段的修改
   ├─ completion-storage.ts                      # 已完成任务 ID 的带版本存储
   ├─ courses.ts, course-catalogue.ts, course-colors.ts# 课程列表和覆盖；UConn 课程目录标题；各课程颜色
   ├─ todo.ts, task-overview.ts, exams.ts, undated-todos.ts# 待办的分组；每日截止任务；将到的考试；无日期待办
   ├─ task-status.ts                             # 成绩册说哪些 deadline 已经完成，以及原因
   ├─ terms.ts                                   # 课程 ID、学期边界与归档视图
   ├─ reminders.ts, quick-add.ts, search.ts, seen.ts# 截止提醒调度、添加表单、搜索和「新」标记
   ├─ course-key.ts                              # 课程在各数据源里的统一名字、网址和标签
   ├─ course-outline.ts                          # 汇总各数据源中的 HuskyCT 课程 ID，避免同号课程跳错教学班
   ├─ export.ts                                  # CSV 导出
   ├─ download.ts                                # 让浏览器保存一个文件
   ├─ demo-content.ts                            # 演示课程的示例公告、课件和成绩
   ├─ sync-status.ts                             # 每次同步每门课读到了什么，以及各部分最后一次读到的时间
   ├─ background-sync.ts                         # 有大小限制的扩展消息、快照和请求回复桥接
   ├─ ics.ts                                     # 把未完成的截止项导出成带提醒的 .ics 日历文件
   ├─ backup.ts, storage-batch.ts                # 备份与成组存储写入，失败时回滚
   ├─ changes.ts, change-producers.ts, materials-changes.ts# 有上限的变化历史、来源比较与可恢复的文件目录投递
   ├─ announcements.ts                           # 课程公告：推导的 id、上限、存储
   ├─ announcement-actions.ts, announcement-dates.ts, announcement-sentences.ts# 规则：切句子、找日期、给出待办建议
   ├─ announcement-decisions.ts, announcement-versions.ts, announcement-todo.ts, announcement-text.ts, announcement-filters.ts# 学生的决定；公告每次保存时的内容；添加表单；文本展示；筛选
   ├─ announcement-plan.ts                       # 让本地规则和 AI 找日期共用公告待办的处理记录
   ├─ announcement-summary.ts, summary-models.ts, summary-cache.ts, summary-choice.ts# 总结：页面一侧、托管模型（回退链）、缓存、模型选择
   ├─ ai-plan.ts, ai-plan-match.ts, ai-plan-request.ts, plan-models.ts # 用模型找日期：状态；与日历对照；请求；校验过的答案
   ├─ rate-limit.ts, request-body.ts             # 接口限流与有大小、时间上限的请求体读取
   ├─ materials.ts, materials-store.ts, materials-export.ts# 资料：助手的消息（校验、合并）；IndexedDB；导出到文件夹或 ZIP
   ├─ material-download.ts                       # 大纲识别、文件分块传输及校验
   ├─ syllabus.ts                                # 在文件里找课程大纲并读出文字
   ├─ grades.ts, grades-store.ts, grades-export.ts# 成绩：助手的消息、合计、合并；存储；导出
   ├─ helper.ts, helper-bridge.ts, helper-sync.ts, tasks-sync.ts# 去哪儿拿助手；助手的桥；同步按钮的协议；标签页之间送达的 deadline 和公告
   ├─ sync.ts, sync-merge.ts, sync-apply.ts      # 同步载荷：校验、与已有的合并
   ├─ moved-deadlines.ts                         # 老师改期的截止项：勾选、备注和课程选择跟着走，并给出提示
   ├─ academic-calendar.ts                       # 来自教务处页面的 UConn 校历
   ├─ content-hash.ts, is-record.ts              # 文字短指纹；「是不是普通对象」
   ├─ theme.ts, i18n.ts, i18n-zh.ts              # 浅色、深色或跟随设备；英文文案和查表；中文文案，选了中文才下载
public/
├─ sw.js                             # 离线应用外壳的 service worker
├─ og.png, screenshots/              # 社交预览图和 README 截图
└─ icons/                            # PWA 图标（192 / 512 / maskable）
tools/
├─ huskyct-helper/                   # 在你自己的会话里读取 HuskyCT 的用户脚本
└─ extension/                        # 同一个助手做成 Chrome / Edge 扩展（在 dev 和 build 之前打进 public/）
scripts/
├─ build-extension.mjs, build-course-map.mjs, publish-edge.ts
└─ eval-announcements/               # 日期识别准不准：标注、一致性、打分
tests/                               # node:test 测试
```

## 本地运行

需要 **Node.js 22+**（测试脚本依赖原生 TypeScript 类型擦除）。

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # 解析、分组、URL 拦截、存储
npm run lint
npm run build
npm run course-map   # 重新抓取 UConn 课程目录（每学期一次）
```

### 公告总结（可选）

总结功能按顺序使用最多三家的免费模型。配其中任意几个 key 都可以；一个都不配的话，应用照常工作，只是不显示总结按钮。

| 环境变量 | 服务方 | 模型（可用此变量替换） |
|---|---|---|
| `ZAI_API_KEY` | [Z.ai](https://z.ai)——优先使用 | `glm-4.7-flash`（`ZAI_MODEL`） |
| `GEMINI_API_KEY` | [Google AI Studio](https://aistudio.google.com/apikey)——Z.ai 忙或出错时使用 | `gemini-3.5-flash-lite`（`GEMINI_MODEL`） |
| `GROQ_API_KEY` | [Groq](https://console.groq.com/keys)——前两家都忙或出错时使用；只接收约 8000 token 以内的请求 | `openai/gpt-oss-120b`（`GROQ_MODEL`） |

1. 分别在两家的控制台里创建 key。
2. 在 Vercel 的 **Settings → Environment Variables** 里添加，或者本地写进 `.env.local`（已被 git 忽略）。
3. 重新部署（或重启 `npm run dev`）。公告页是预渲染的，key 在构建时才会被识别。

key 只在服务端由 `src/app/api/announcements/summarize` 读取，从不发给页面。命中缓存会直接复用总结，不消耗模型额度。默认每个服务实例在内存里缓存最多 500 条总结，保留 6 小时。下面的可选共享缓存支持不同实例和冷启动复用；多个请求同时未命中时，仍可能生成多次总结。请求限流仍按实例执行，Gemini 的地区限制继续生效。

同样的 key 也会启用 **AI 找日期**（`src/app/api/plan/extract`），它读 syllabus 或一门课的公告，用 JSON 回答。每人每分钟最多 4 次请求；每门课的 syllabus 只发一次。

### 共享总结缓存（可选）

在 [Upstash 控制台](https://console.upstash.com) 创建 Redis 数据库，再复制其 HTTPS REST URL 和有写权限的 token（不要用只读 token）。详见 [Upstash REST API 文档](https://upstash.com/docs/redis/features/restapi)。

| 环境变量 | 值 |
|---|---|
| `UPSTASH_REDIS_REST_URL` | 数据库的 HTTPS REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | 有读写权限的 REST token |

把两个变量都添加到 Vercel 的 **Settings → Environment Variables**，或项目根目录的 `.env.local`，然后重新部署或重启开发服务器。它们是服务端凭据，不要加 `NEXT_PUBLIC_` 前缀，也不要提交到 git。缺少任一变量时继续使用本地缓存；Upstash 出错或短超时后自动回退本地缓存。共享缓存条目 6 小时后过期，只包含哈希键、总结、模型提供方和原始生成时间。

`npm run course-map` 读的是 UConn 公开的选课搜索——不需要登录、不需要 token——重写 `src/lib/ucc-courses.json`。这张表就是「Environmental Science 自动认出 NRE 1000E」的依据。课号和课名几年才变一次，每学期跑一次足够。也可以只抓某个学期：`npm run course-map -- 1268`。

## 设计取舍

- **每个存储结构都带版本号。** 每条 `localStorage` 都是带版本、经过结构校验的对象；损坏的数据会被丢弃（并告知用户），而不是让页面崩溃。
- **完成状态跟随稳定的来源身份。** 有唯一来源 UID 的截止时间移动后，会保留勾选、笔记和课程选择；没有稳定来源身份的旧记录会单独保留，不猜测它们是不是同一个作业。
- **滚动 7 天，而不是自然周。** 这个应用回答的是「接下来要交什么」，不是「这周日历格子上有什么」。
- **不引入 i18n 库。** 字符串集合有限且不大，两份字典加一个查表函数就够了。
- **后台检查由浏览器运行。** 截止提醒默认关闭。浏览器运行时，扩展按下一个截止时间安排本地提醒，跳过已完成、隐藏、归档或逾期的任务。重启浏览器时只补发尚未截止的提醒。新安装的扩展默认开启六小时检查，系统通知默认关闭。扩展使用已有 HuskyCT 会话，收到 401 后暂停，不需要推送服务器或保存账号凭据。
- **离线指的是应用外壳，不是数据。** Service Worker 对页面导航走网络优先（保证新部署立刻生效）、对带哈希的静态资源走缓存优先；任务数据本来就在 `localStorage` 里。

## 测试

`npm test` 用 Node 原生的 TypeScript 类型擦除运行 `node:test` 测试，不需要打包器或测试框架。覆盖范围包括：助手的消息及其校验、合并、分组、公告规则，以及带版本的存储模块。

## 项目背景

BetterHuskyCT 最初是一个自用工具。deadline 散落在 HuskyCT、课程大纲和邮件里，而现成的方案要么要交出 NetID，要么索取了远超「看一眼日历」所需的权限。这个项目想把这件事做到又窄又诚实：输入你自己的 HuskyCT 会话，得到一份清晰的清单，数据留在你自己的设备上。可选的公告总结遵循上面的隐私模型。

## 路线图

- [x] CI：每个 Pull Request 自动跑 `test` / `lint` / `build`
- [x] 待办页完成率：总体与各课程（取代原洞察页）
- [x] 可安装的 PWA（含离线应用外壳）
- [x] 桌面扩展截止提醒（网页关闭后仍可用）
- [x] 导出任务为 CSV
- [x] 课程收件箱与未读变化历史
- [x] 可选扩展后台检查和课程变化通知

## 作者

由 [Yinuo (NoGod3524)](https://github.com/NoGod3524) 构建，一名 UConn 学生。

## 免责声明

BetterHuskyCT 是独立的个人学生项目，**与康涅狄格大学、HuskyCT、Blackboard 官方没有任何隶属、背书或支持关系**。文中提到这些名字，只是为了说明这个工具读取的是什么。

助手通过你自己已登录的会话读取 HuskyCT，不会看到也不会发送你的密码。本应用不在服务端数据库存储日历或账号数据；可选的 Upstash 数据库只保存最多 6 小时的总结缓存。

## 作者与许可证

BetterHuskyCT 和 HuskyCT 助手由 **Yinuo**（[@NoGod3524](https://github.com/NoGod3524)）制作。源码以 [MIT](./LICENSE) 许可证开放，© 2026 Yinuo：可以使用、修改、分享，但请保留这份版权声明。

如果它帮到了你，或者你在它的基础上做了东西，点个 star 或者放一个[仓库](https://github.com/NoGod3524/betterhuskyct)的链接，别人才找得到它。
