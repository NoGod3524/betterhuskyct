# BetterHuskyCT

![Just BETTER than HuskyCT.](./.github/betterhuskyct.svg)

**Your course inbox.** See what changed across your HuskyCT courses, then what is due next. Sync on demand, or let the browser extension check while the app is closed.

**你的课程收件箱。** 先看 HuskyCT 各门课有什么变化，再看接下来要交什么。可以手动同步，也可以让浏览器扩展在应用关闭时检查。

**English · 简体中文**　[中文单语版](./README.zh.md)

[**Live demo**](https://betterhuskyct.vercel.app/) · [Changelog](./CHANGELOG.md) · [Report an issue](https://github.com/NoGod3524/betterhuskyct/issues)

[**在线演示**](https://betterhuskyct.vercel.app/) · [更新日志](./CHANGELOG.md) · [反馈问题](https://github.com/NoGod3524/betterhuskyct/issues)

[![CI](https://github.com/NoGod3524/betterhuskyct/actions/workflows/ci.yml/badge.svg)](https://github.com/NoGod3524/betterhuskyct/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](./LICENSE) ![Price: free](https://img.shields.io/badge/price-free-brightgreen) ![No ads or tracking](https://img.shields.io/badge/ads%20%26%20tracking-none-brightgreen)

![BetterHuskyCT](./public/og.png)

<a id="the-promise"></a><a id="承诺"></a>

## The promise · 承诺

BetterHuskyCT is a free, open-source student project, and these are the things it promises.

BetterHuskyCT 是一个免费、开源的学生项目，它做出下面这些承诺。

- **Free.** No price, no paid tier, no ads, no sign-up. Nothing in it will be put behind payment.<br>
  **免费。** 没有价格、没有付费版本、没有广告、不需要注册。任何功能都不会被放到付费墙后面。
- **Open source.** The code is [MIT-licensed](./LICENSE). A version released under it stays open for everyone to use, change and run, whatever happens to this project afterwards.<br>
  **开源。** 代码采用 [MIT 许可证](./LICENSE)。按它发布过的版本，不论这个项目以后怎样，都永远对所有人开放：任何人都可以使用、修改和自己运行。
- **Yours.** What you collect stays in your browser. The helper delivers to your BetterHuskyCT tab; optional background readings wait in the extension until the app receives them. **Back up and restore** exports the app's saved data, so there is no account to lose. It does not export the extension's pending cache or preferences.<br>
  **数据是你的。** 你收集的内容只留在你的浏览器里。助手交给 BetterHuskyCT 标签页；可选的后台读取暂存在扩展中，等待应用接收。「备份与恢复」可导出应用已保存的数据，不包含扩展的待交付缓存和偏好设置，没有账号可丢。
- **No tracking, no selling.** The app adds no analytics, advertising or tracking, and nothing it holds is sold or shared. The one time text leaves your browser is when you press **Summarize** or turn on the AI dates; the [privacy page](./PRIVACY.md) says what goes where.<br>
  **不追踪，不出售。** 应用本身没有统计、广告和追踪，它持有的任何内容都不会被出售或共享。文字只有在你按下**总结**、或打开 AI 找日期时才会离开浏览器，什么内容发给谁，见[隐私页](./PRIVACY.md)。

**Service limits**

**使用限制**

- The AI features run on the free tiers of third-party services. Their limits, terms or availability can change, and the AI features are what would be limited first. Nothing else depends on them.<br>
  AI 功能用的是第三方服务的免费额度。它们的额度、条款或可用性可能变，到时候最先受限的就是 AI 功能；别的功能都不依赖它们。
- HuskyCT changes. When it does, the helper can stop working until it is fixed.<br>
  HuskyCT 会改版。改版后助手可能暂时失效，直到修好。
- One student maintains this in spare time. There is no support promise and no timetable.<br>
  这个项目由一个学生在业余时间维护，不承诺技术支持，也不承诺时间表。
- The site's address is `betterhuskyct.vercel.app`. If it ever moves, [run your own copy](#getting-started), and download a backup first: browser storage belongs to an address, and **Back up and restore** brings it to the new one.<br>
  站点地址是 `betterhuskyct.vercel.app`。如果将来换地址，可以[自己运行一份](#本地运行)，并且先下载一份备份：浏览器的存储是跟着地址走的，用「备份与恢复」就能把数据带到新地址。

It runs on free plans: the site on Vercel's free hosting, summaries on the free tiers of Z.ai, Google Gemini and Groq. If it ever cost real money, the AI summaries would be what scales back; everything else runs in your browser and costs nothing to serve. If donations are ever accepted, they will be optional and unlock nothing.

它靠免费方案运行：站点用 Vercel 的免费托管，总结用 Z.ai、Google Gemini 和 Groq 的免费额度。万一真要花钱，收缩的会是 AI 总结；其他功能都在你的浏览器里运行，不花服务器的钱。如果以后接受捐助，也是自愿的，并且不会解锁任何东西。

Don't take this on trust: the extension's package is built from this repository by GitHub, and every release carries a checksum and a build attestation anyone can check. See [tools/extension/VERIFY.md](./tools/extension/VERIFY.md). Written October 2026; the history of this section is in git.

别只听我说：扩展的安装包是由 GitHub 从这个仓库自动构建的，每个发布版本都带校验码和构建证明，任何人都能自己核对。见 [tools/extension/VERIFY.md](./tools/extension/VERIFY.md)。写于 2026 年 10 月，这一节的修改历史都在 git 里。

<a id="screenshots"></a><a id="界面截图"></a>

## Screenshots · 界面截图

**Overview** — press Sync, then the rolling week.

**总览**　点「同步」，查看未来七天的安排。

| English | 简体中文 |
| --- | --- |
| ![Overview route](./public/screenshots/overview.png) | ![总览页](./public/screenshots/overview.zh.png) |

**Tasks** — Today / Tomorrow / This week, with per-course filters and completion.

**安排**　按今天、明天和本周分组，可按课程筛选和勾选完成。

| English | 简体中文 |
| --- | --- |
| ![Tasks route](./public/screenshots/tasks.png) | ![安排页](./public/screenshots/tasks.zh.png) |

The same routes in Chinese: [`overview.zh.png`](./public/screenshots/overview.zh.png) · [`tasks.zh.png`](./public/screenshots/tasks.zh.png)<br>
中文界面　[`overview.zh.png`](./public/screenshots/overview.zh.png) · [`tasks.zh.png`](./public/screenshots/tasks.zh.png)

<a id="why"></a><a id="为什么做这个"></a>

## Why · 为什么做这个

Students track deadlines across an LMS, a syllabus, and email. BetterHuskyCT turns what HuskyCT already shows you into a single rolling 7-day list, so "what's due next" is one glance instead of a scavenger hunt.

课程截止日期分散在教学平台、课程大纲和邮件里。BetterHuskyCT 把 HuskyCT 里的安排汇总成一份滚动七天的清单，一眼就能看见接下来要交什么。

It is deliberately small and privacy-first: no NetID, no password, no account, and nothing leaves your browser except what you ask an AI model to read.

它刻意做得小而注重隐私：不需要 NetID、不需要密码、不需要注册账号，除了你主动让 AI 读的文字，什么都不会离开你的浏览器。

BetterHuskyCT was built at UConn against HuskyCT (Blackboard), which is the awkward case: it hands out **one feed per course**, and its assignment entries carry no course name. The browser helper reads it from your own signed-in session; see [Getting your deadlines in](#getting-your-deadlines-in).

BetterHuskyCT 最早为 UConn 的 HuskyCT（Blackboard）开发。它**每门课单独提供一个日历订阅**，作业条目里又没有课程名。浏览器助手会使用你自己的登录会话读取课程信息。详见[导入截止日期](#getting-your-deadlines-in)。

<a id="features"></a><a id="功能"></a>

## Features · 功能

- **Courses named for you** — a Blackboard feed titles a class meeting `Environmental Science` and never says which course it is, so the app looks the title up in UConn's public course catalogue and fills in `NRE 1000E` itself. Nothing to configure<br>
  **自动填上课程号** —— Blackboard 的订阅只写「Environmental Science」不写课号，所以 App 会去 UConn 公开的课程目录里查，自己填上 `NRE 1000E`。不用任何配置
- **Several calendars, several courses** — HuskyCT has a feed per course, and a sync brings them all; file each under a course (code plus LEC / DIS / LAB / SEM), and every task shows its course, whether it is a class meeting or an assignment, its room, and the exact due time — with a per-task picker for the rows the default gets wrong<br>
  **多个日历、多门课** —— HuskyCT 是每门课一条订阅，一次同步全部带回来；每条订阅归到一门课（课程代码 + LEC / DIS / LAB / SEM），任务行就会显示它属于哪门课、是「上课」还是「作业」、在哪个教室、精确到分钟的截止时间；默认不对的那条可以单独改
- **Rolling 7-day view** — Today / Tomorrow / This week, grouped and time-sorted<br>
  **滚动 7 天视图** —— 今天 / 明天 / 本周，分组并按时间排序
- **Due-soon reminders** — choose Off, 24 hours or 2 hours under System notifications. The desktop extension uses saved deadlines even with both sites closed. Without the extension, export an .ics file from To-do.<br>
  **到期提醒** —— 在系统通知下选择关闭、提前 24 小时或提前 2 小时。桌面扩展使用保存的截止时间，关掉两个网页也能提醒。没有扩展时，可在待办页导出 .ics 文件。
- **Works on a phone** — below 1024 px a bar along the bottom reaches every page (four main ones, and a *More* sheet with the rest), buttons and the completion checkbox are finger-sized on a touch screen, and the header fits the width<br>
  **手机导航**　屏幕宽度低于 1024 px 时，底栏直接显示四个常用页面，其余页面可以从「更多」打开。触屏按钮和复选框方便手指点按，页眉随屏幕宽度调整。
- **Installable and offline** — add it to a phone's home screen as a PWA and keep reading saved tasks without a connection<br>
  **可安装 + 离线** —— 作为 PWA 加到手机主屏幕，没网也能看已保存的任务
- **Announcements** — the browser helper brings your courses' announcements in on the same press as the deadlines, newest first and grouped by course<br>
  **课程公告**　同步截止日期时，浏览器助手也会带回公告，按课程分组，每门课最新的公告排在最前。
- **Recent changes** — one page for new or edited announcements, new or moved deadlines, grade changes, newly listed course files, and work HuskyCT marks done. The first reading establishes a baseline; later changes have unread dots and can be marked read. History stays in this browser and its backup, for up to 30 days and 500 entries. Course-file entries mean a file appeared in the directory; its download may still be pending<br>
  **最近的变化** —— 在一页里查看新公告、公告编辑、新增或移动的截止时间、成绩变化、新列出的课件和 HuskyCT 标记完成的作业。首次读取只建立基线，之后的变化带未读点，可单条或全部标记已读。历史只在本浏览器及备份中保留，最多 30 天、500 条。课件变化表示文件出现在课程目录里，下载可能还未完成
- **A course inbox at home** — the five newest unread changes appear above Today / Tomorrow / This week, with read controls and a link to the full history<br>
  **首页课程收件箱** —— 今天 / 明天 / 本周上方展示最新五条未读变化，可以标记已读或打开完整历史
- **Background checks** — the Chrome / Edge extension reads course metadata about every six hours while the browser is running, without opening a HuskyCT tab. New installations start enabled, with a first check after about one minute; an existing saved off setting is preserved. Use the **Sync** button at the top right of every page for an immediate check, and **Settings** (or the toolbar popup) to turn automatic checks off. It uses your existing session, pauses when sign-in expires, and saves updates locally until the app acknowledges them. In Materials, click an uncached file to save it here and download a copy. Full sync saves all available files for offline access. Optional system notifications start off, with a separate permission and per-kind controls; previews may show course names and item titles<br>
  **后台检查** —— Chrome / Edge 扩展在浏览器运行时约每六小时读取课程元数据，不打开 HuskyCT 标签页。新安装默认开启，首次检查安排在约一分钟后；原先已保存的关闭设置会保留。每个页面右上角的「同步」可以立即检查，「设置」页（或扩展弹窗）可关闭自动检查。使用已有登录会话，登录过期后暂停，数据先存本地，应用保存成功后才确认接收。在课件页点选尚未缓存的文件即可单独下载并保存到本地。完整同步可保存全部可获取的课件，供离线使用。系统通知默认关闭，另行申请权限，可按变化种类开关；通知预览可能显示课程名和条目标题
- **Course materials** — every course's files, lecture videos, links and tools, sent over by the browser helper and kept in this browser: browse by course and folder, open PDFs in place, download the rest. Nothing is uploaded; a folder the helper saved can be imported too. **Save to a folder** (Chrome, Edge) or **Download as ZIP** puts everything on your computer, by course and folder, so it can be opened in other programs and survives clearing the browser's data<br>
  **课程资料**　助手把各门课的文件、讲课视频、链接和工具保存在当前浏览器。按课程或文件夹浏览，直接打开 PDF 或下载其他文件。也可导入助手保存的文件夹，无需上传。用 Chrome 或 Edge 的「保存到文件夹」或选择「下载 ZIP」，即可按课程和文件夹保存到电脑，在其他程序中打开。清除浏览器数据后，导出的副本仍在。
- **Grades** — each course's gradebook, read by the browser helper and kept in this browser: what every item scored, and the points so far for the graded work. Scores that are new or different since you last looked are badged ("Newly graded", "Was 80 / 100") until you mark them seen. It says plainly that the total is not your course grade, since HuskyCT shows no weights or dropped scores. Nothing is uploaded<br>
  **成绩**　助手从各门课的成绩册读取单项分数和已评分作业的总得分，只保存在当前浏览器。新增和变动的成绩会标记「刚评分」或「上次 80 / 100」，确认看过后标记消失。HuskyCT 没有提供权重和免计项，所以页面会提醒你区分累计得分和课程总评。成绩不会上传。
- **Dark mode** — follows the device, or pick light or dark from the top bar; the choice is kept in this browser and applied before the page is drawn<br>
  **深色模式**　可跟随系统，也可在顶栏选择浅色或深色。偏好保存在当前浏览器，页面绘制前即生效。
- **Announcement summaries** — pick a course and one press turns its announcements into key points (deadlines, exams, moved or cancelled classes) in your language, on any device. Written by Z.ai's free GLM model, with Google Gemini's free tier, then Groq, covering when GLM is busy; the page names each, and what each does with the text, before you press — and nothing is sent until you do. A **Model** menu beside the button lets you pin it to Z.ai, Gemini or Groq only instead of the automatic order; a chosen model is the only one your text is sent to, with no quiet fallback, and the choice is kept in this browser<br>
  **公告总结** —— 选一门课，按一下就把它的公告浓缩成要点（截止日期、考试、调课停课），用你的界面语言，任何设备都能用。由 Z.ai 的免费 GLM 模型生成，GLM 忙时改用 Google Gemini 免费版，再忙改用 Groq；按下之前页面就写明每家分别会怎么处理这些内容，不按就什么都不发。按钮旁边的「模型」菜单可以把它固定为仅 Z.ai、仅 Gemini 或仅 Groq，代替自动顺序；选定的模型就是你的文本唯一会发给的那一家，不会悄悄改用另一家，这个选择只保存在这个浏览器里
- **Dates found by AI** — turned on from the to-do page, it reads the syllabus among your course files (a PDF or Word file named like one, and a separate schedule if there is one) once, and each new announcement once, and lists the exams, due dates, days off and things to do in them, each with the source's own words. You tick what to keep, change a date if it is wrong, and the rest is let go; nothing reaches the calendar before that. Dated ones become calendar events, so they are on the to-do list too; undated ones ("buy the textbook", an exam only placed in "Week 5") go in a **No date** group. A weekday that does not match the date — a syllabus copied from last year — and anything already in the calendar are pointed out. The same read sums each syllabus up — grading, exams, late work, attendance, AI rules — in your language, at the top of its course on the Materials page. Uses the same models and the same **Model** choice as the summaries<br>
  **AI 找日期** —— 在待办页开启后，它会读一次课件里的 syllabus（名字像 syllabus 的 PDF 或 Word 文件，另有单独的课程安排也一起读），每条新公告也读一次，列出里面的考试、截止日期、停课和要做的事，每项附上原文。你勾选要留下的，日期不对可以改，没勾的会被忽略；确认之前什么都不会进日历。有日期的变成日历事件，所以也会出现在待办里；没日期的（比如「买课本」、只写了「第 5 周」的考试）放进待办的 **无日期** 组。原文的星期几和日期对不上（多半是去年的 syllabus）、或者日历里已经有的，会标出来。同一次读取还会用你的界面语言总结每份 syllabus（成绩构成、考试、迟交、出勤、AI 使用规定），显示在课件页对应课程的最上面。用的是和公告总结同样的模型和 **Model** 选择
- **UConn's academic calendar on the calendar** — the Registrar's dates are laid over the month for everyone, no helper needed: breaks, the first and last day of classes, the add/drop, withdrawal and Pass/Fail deadlines, reading days and finals colour the whole day, and registration and the rest show quietly. Dates only for degree candidates and staff are left out. Read once a day on the server from registrar.uconn.edu, with a saved copy when the page cannot be read<br>
  **日历里的 UConn 校历** —— 教务处的日期直接叠加在月历上，所有人都有，不需要助手：假期、开课和最后一天上课、加退课、退课和 Pass/Fail 截止、复习日和期末考试会把整天标成醒目的颜色，选课开始等其余日期安静地显示。只和学位申请人、教职员工有关的日期不显示。服务器每天从 registrar.uconn.edu 读一次，读不到时用保存的备份
- **To-do that ticks itself** — every deadline still to hand in, overdue first, by course. Work HuskyCT's gradebook says is handed in ("1 attempt submitted") or graded is marked done for you, matched on course and whole title, and badged *Submitted* or *Graded*; it errs towards leaving a task open, and pressing the tick reopens one that is wrong. Anything else you tick yourself, and the state is saved in your browser<br>
  **自动勾选待办**　按课程列出未完成任务，逾期任务排在前面。HuskyCT 成绩册显示已提交（如「1 attempt submitted」）或已评分时，应用按课程和完整标题匹配，自动勾选并标注「已提交」或「已评分」。匹配不确定时保留待办。点一下就可重开误判的任务，其余任务手动勾选，状态保存在当前浏览器。
- **Each course in its HuskyCT colour** — the helper reads each course's colour from HuskyCT's course list on every sync and sends it with the deadlines; course chips on the to-do list, the dashboard and the calendar, and the to-do filters, use it. A course whose colour could not be read keeps the one this app picks<br>
  **课程用 HuskyCT 里的颜色** —— 助手每次同步时从 HuskyCT 的课程列表里读出每门课的颜色，随截止日期一起送过来；待办、仪表盘、日历里的课程标签和待办的课程筛选都用这个颜色。读不到颜色的课程保留本应用自己分配的颜色
- **Completion on the to-do list** — how much of the term's work is done, overall and per course<br>
  **待办完成率** —— 整学期的完成情况，总体与各课程
- **Term archives** — choose a term in Courses to browse, archive or restore it. The helper keeps reading the previous term for 21 days after each campus cutoff (January 1 and 22, June 1, August 1, Eastern time). Winter is separate. Archiving is manual, keeps the data on this device and leaves unclassified courses visible. The course-to-term map and archive choices travel in backups.<br>
  **学期归档** —— 在课程页选择学期，随时查看、归档或恢复。助手按美东时间在 1 月 1 日、1 月 22 日、6 月 1 日和 8 月 1 日切换学期，切换后继续读取上一学期 21 天，冬季学期单独识别。只有手动确认才会归档，数据仍保留在本机，学期不明的课程继续显示。备份包含课程所属学期和归档状态。
- **English / 简体中文** — one-click language toggle, remembered across visits<br>
  **English / 简体中文** —— 一键切换语言，选择会被记住
- **Local persistence** — syncing again preserves your completion state<br>
  **本地持久化** —— 再次同步，勾选状态会保留
- **Privacy by design** — no NetID, no password, no account. Everything the helper brings stays in this browser<br>
  **隐私优先设计** —— 不要 NetID、不要密码、不要账号。助手带来的一切只存在这个浏览器里

<a id="getting-your-deadlines-in"></a><a id="导入截止日期"></a><a id="怎么把-deadline-接进来"></a>

## Getting your deadlines in · 导入截止日期

Press **Sync** at the top right of any page. It shows when the last sync was; its panel holds the background check, the full sync and what the last sync read, course by course. If the desktop extension is missing, the panel links to its installation. Sign in to HuskyCT yourself; the extension uses that existing session and starts background checks on new installations. **Settings** (or the toolbar popup) can turn checks off, switch the optional notifications and pick which kinds of change they cover; the first time notifications are turned on, the browser's permission is asked in the extension's own panel. There is no separate Helper page; old `/helper` links redirect home. No password is given to BetterHuskyCT.

在任意页面右上角按**同步**。它显示上次同步的时间；展开的面板里有后台检查、完整同步，以及上次同步每门课读到了什么。桌面扩展未安装时，面板提供安装入口。请你自己登录 HuskyCT；扩展使用浏览器已有会话，新安装会自动开始后台检查。「设置」页（或扩展弹窗）可以关闭检查、开关默认关闭的系统通知并选择通知哪些变化；第一次开启通知时，浏览器的权限要在扩展自己的面板里授予。不再有独立助手页，旧 `/helper` 链接会跳转首页。BetterHuskyCT 不接收你的密码。

**On a phone**, import an `.ics` file exported from To-do on your computer into your calendar and check its alerts. For offline tasks, announcements and grades, transfer a JSON backup from your computer and import it under Backup. Course files are excluded. Both options require a fresh export and import to update. Manual userscript sync is under advanced options.

**手机上**，建议从电脑的待办页导出 `.ics` 文件，发到手机并导入系统日历，检查提醒是否开启。想离线查看任务、公告和成绩，可把电脑导出的 JSON 备份发到手机，在备份页导入。备份不含课件文件。两种方式都需要重新导出、导入才能更新。用户脚本手动同步在高级选项里。

<a id="how-well-does-the-date-finding-work"></a><a id="日期识别的准确度"></a><a id="日期识别到底准不准"></a>

## How well does the date finding work? · 日期识别的准确度

Each announcement has one review path. When AI date finding is on, queued and read announcements show their status and link to To-do for review. Local rules handle announcements outside the reading window and take over if AI is off, unavailable or fails. Adding or ignoring an item carries across both views. A changed date on a linked task needs your confirmation before anything moves.

每条公告只在一个地方请你确认待办。开启 AI 找日期后，已排队或已读的公告显示处理状态，有待确认事项时可以直接跳到待办页。AI 关闭、不可用、读取失败或公告超出读取范围时，继续用本地规则。已添加或忽略的事项在两边都生效。老师改期时，已有任务会保留，等你确认后再移动。

The “Possible to-dos in this announcement” panel uses local rules. [`scripts/eval-announcements`](./scripts/eval-announcements/README.md) holds the method and the totals.

公告页「这条公告里可能的待办」使用本地规则。方法和汇总数字在 [`scripts/eval-announcements`](./scripts/eval-announcements/README.md)。

- **Data:** 88 real announcements from five courses (85 distinct texts), cut into 800 sentences. A language model labelled them twice with two differently worded instructions; the 17 sentences where the two passes differed were decided by hand, and the rules were tuned on half the announcements and scored on the other half, whose errors were never read.<br>
  **数据：** 来自五门课的 88 条真实公告（去重后 85 条），切成 800 个句子。语言模型用两种不同措辞的指令各标注一遍；两遍不一致的 17 个句子由人工裁定。规则在一半公告上调，在另一半上打分，另一半的错误从没被看过。
- **Result, on the held-back half:** finding the right kind of event on the right day went from F1 54.8% to 69.0% (precision 44.4% to 66.7%, recall 71.4% to 71.4%) after fixing what the misses showed. The kind alone stayed about 70%.<br>
  **留出那一半上的结果：** 「事件类型和日期都对」的 F1 在按错误修规则之后从 54.8% 升到 69.0%（精确率 44.4% 到 66.7%，召回率 71.4% 不变）。只看类型仍是约 70%。
- **How far to trust it:** that half has 28 events. A bootstrap over announcements puts the day-level F1 at 69.0% with a 95% interval of 54.5% to 79.2%, and the gain over the old rules at +14.2 points [+4.3, +26.0]: unlikely to be chance, but the level itself is wide. The labels are a model's, checked by one reader (an assistant), not by the student, and not independent human labels. The two labelling passes agreed on 97.9% of sentences, but most sentences hold no event; on the events themselves they agreed with precision 87% and recall 93%. The rules read English only. It shows the rules are better than they were, not that 69% of a student's tasks come out right.<br>
  **能信到什么程度：** 这一半只有 28 个事件。按公告做 bootstrap，「事件类型和日期都对」的 F1 是 69.0%，95% 区间 54.5% 到 79.2%；比旧规则好的幅度是 +14.2 个百分点 [+4.3, +26.0]：不太像是巧合，但水平本身的区间很宽。标签是模型标的，由一个读者（一个助手）核对，不是学生本人，也不是独立的人工标注。两遍标注在 97.9% 的句子上一致，但大部分句子本来就没有事件；就事件本身而言，两遍的精确率是 87%、召回率是 93%。规则只认英文。它说明规则比以前好了，不说明学生 69% 的任务都能正确出来。

<a id="architecture"></a><a id="架构"></a>

## Architecture · 架构

This static Next.js app keeps course data in the browser. Its three server routes handle the requests below. The privacy table explains how AI responses are cached.

Next.js 应用将课程数据保存在浏览器里。服务端提供三个接口，AI 结果的缓存规则见下方隐私说明。

- `/api/announcements/summarize` and `/api/plan/extract` pass text you ask to be summarised or read to an AI service, and cache the answer by a hash of what was sent;<br>
  `/api/announcements/summarize` 和 `/api/plan/extract`：把你要求总结或读取的文字交给 AI 服务，并按发送内容的哈希缓存答案；
- `/api/academic-calendar` reads UConn's public Registrar page about once a day.<br>
  `/api/academic-calendar`：大约每天读一次 UConn 教务处的公开页面。

<a id="how-a-manual-file-sync-works"></a><a id="一次手动文件同步的流程"></a>

### How a manual file sync works · 一次手动文件同步的流程

1. You press **Sync**. The helper opens HuskyCT (or uses a tab already open) and reads, through HuskyCT's own data (no page is opened), your courses' deadlines, announcements, files and grades.<br>
   你点**同步**。助手打开 HuskyCT（或用已经开着的标签页），通过 HuskyCT 自己的接口（不打开任何页面）读取各门课的 deadline、公告、文件和成绩。
2. It sends them to this page with `postMessage`, and the page accepts them only from HuskyCT's own origins. Anything bigger than a message can carry (files) goes one at a time, each acknowledged.<br>
   它用 `postMessage` 发给这个页面，页面只接受来自 HuskyCT 自己域名的消息。一条消息装不下的（文件）逐个发送、逐个确认。
3. The page merges what arrived with what it already has, by stable keys, so syncing again never doubles anything and keeps your ticks, corrections and notes.<br>
   页面把收到的和已有的按稳定的键合并，所以再次同步不会重复，并保留你的勾选、修改和备注。
4. Everything is stored in `localStorage` and IndexedDB, versioned and checked on the way back in.<br>
   一切存在 `localStorage` 和 IndexedDB 里，带版本，读回来时会校验。

For background checks, the extension runs the same API reader in an offscreen document, stores metadata and bounded change history in trusted extension storage, and leases each delivery to one app tab. The app acknowledges only after every source saves successfully; interrupted deliveries can be retried without duplicating history. Checks can bring one likely syllabus per course (up to 5 MB each) within a bounded delivery. The extension makes no AI requests. The app reads cached syllabi for date extraction only when you enable that feature.

后台检查在离屏文档中运行同一个接口读取器，将元数据和有上限的变化历史存进仅扩展可信上下文可访问的存储，每次只租给一个应用标签页交付。应用在各来源保存成功后才确认，中断后可重试且不会重复历史。后台在投递容量允许时，每门课最多下载一份不超过 5 MB 的大纲。扩展不调用 AI，只有你开启「AI 找日期」后，应用才会读取本地大纲来提取日期。

<a id="privacy-model"></a><a id="隐私模型"></a>

## Privacy model · 隐私模型

| Data<br>数据 | Where it lives<br>存在哪 |
|---|---|
| Parsed events<br>解析后的事件 | `localStorage`, in your browser only<br>只在你浏览器的 `localStorage` |
| Course announcements<br>课程公告 | `localStorage`, in your browser only — sent over by the browser helper alongside your deadlines<br>只在你浏览器的 `localStorage`（由浏览器助手随 deadline 一起送来） |
| Background snapshots and pending changes<br>后台快照和待交付变化 | Trusted extension storage in your browser, separate from the site's data. Checks start enabled on new installations and can be turned off in the popup; existing saved off settings are preserved. Pending history is limited to 500 entries / 30 days; the latest metadata remains for the next delivery. Notifications start off and may display course names and titles when enabled<br>浏览器里的扩展可信存储，与站点数据分开。新安装的后台检查默认开启，可从扩展弹窗关闭；原先保存的关闭设置会保留。待交付历史最多 500 条、30 天；最新元数据保留到下次交付。系统通知默认关闭，开启后可能显示课程名和标题 |
| Course materials<br>课程资料 | IndexedDB, in your browser only — the app saves files received from the desktop extension or a manual HuskyCT sync<br>浏览器本地 IndexedDB，保存桌面扩展或手动同步从 HuskyCT 传来的文件 |
| Announcement summaries<br>公告总结 | Only when you press **Summarize**: that course's announcements (title, text, posted line — none of your details, no feed link), with email addresses, phone numbers and links replaced, go through BetterHuskyCT's own endpoint to an AI service when no reusable summary is cached. First [Z.ai](https://z.ai), which runs GLM from Singapore and states in its API terms that content is not saved. Z.ai is the international brand of Zhipu AI, a Chinese company that the U.S. Commerce Department added to its Entity List in January 2025 ([Federal Register](https://federalregister.gov/d/2025-00704)). That listing concerns export licensing, not what you may use; it is stated here so you can decide whether you are comfortable with that provider. If Z.ai is busy or failing, [Google Gemini's free tier](https://ai.google.dev/gemini-api/terms), whose terms let Google use the content to improve its models and let reviewers read it; it is never used for readers in the EEA, Switzerland or the UK. If both are busy, [Groq](https://console.groq.com/docs/your-data), a U.S. company whose terms say it does not train on what is sent and keeps it only while investigating abuse; it is sent only requests of up to about 8,000 tokens. The endpoint logs no text. Summaries are cached for up to 6 hours in server memory and, if configured, shared across instances through Upstash Redis. The shared cache stores only a SHA-256 hash key, summary, provider and original generation time; it stores no original announcements, IP addresses, request details or credentials<br>只在你按下「总结」且没有可复用的缓存时：这门课的公告（标题、正文、发布时间——不含你的信息和日历链接），把邮箱、电话、链接替换掉之后，经 BetterHuskyCT 自己的接口发给 AI 服务。先发给 [Z.ai](https://z.ai)：它在新加坡运行 GLM，API 条款写明不保存内容。Z.ai 是中国公司智谱 AI 的国际品牌，美国商务部于 2025 年 1 月将其列入实体清单（[联邦公报](https://federalregister.gov/d/2025-00704)）。该清单涉及的是出口许可，而不是限制你能用什么；写在这里，是为了让你自己判断是否放心使用这个提供方。Z.ai 忙或出错时改用 [Google Gemini 免费版](https://ai.google.dev/gemini-api/terms)：其条款允许 Google 用这些内容改进模型、人工审核员可能会看；来自欧洲经济区、瑞士、英国的请求绝不会交给它。两家都忙时改用 [Groq](https://console.groq.com/docs/your-data)：美国公司，条款写明不拿发送的内容训练，只在调查滥用时保存；只会发给它约 8000 token 以内的请求。接口不记录任何公告文本。总结在服务器内存里最多缓存 6 小时；配置 Upstash Redis 后，也会在服务实例之间共享。共享缓存只存 SHA-256 哈希键、总结、模型提供方和原始生成时间，不存原公告、IP 地址、请求明文或凭据 |
| Dates found by AI<br>AI 找日期 | Off until you turn it on. Then a syllabus's text is read in your browser and, with each new announcement, sent with email addresses, phone numbers and links replaced through BetterHuskyCT's own endpoint (`src/app/api/plan/extract`) to the same AI services as the summaries, under the same terms described above. The endpoint logs no text, and answers (dates and the syllabus summary) are cached like summaries, keyed by a hash of what was sent, for up to 120 days so a course's students share one read of its syllabus. The list and what you decided are kept in `localStorage`; events you add are kept like the ones you add on the calendar<br>默认关闭。开启后，syllabus 的文字在你的浏览器里读出，和每条新公告一起，先把邮箱、电话和链接替换掉，再经 BetterHuskyCT 自己的接口（`src/app/api/plan/extract`）发给和公告总结相同的 AI 服务，条款同上。接口不记录任何文字，结果（日期和 syllabus 要点）和总结一样按发送内容的哈希缓存，最多保存 120 天，这样同一门课的同学共用一次读取。清单和你的选择存在 `localStorage`；加进去的事件和你在日历上自己加的事件存法一样 |
| UConn's academic calendar<br>UConn 校历 | Nothing of yours: the server reads the Registrar's public page about once a day and every visitor gets the same dates; the last copy is kept in `localStorage` for offline<br>不涉及你的任何信息：服务器大约每天读一次教务处的公开页面，所有访客拿到的都一样；最近一份存在 `localStorage`，离线也能看 |
| Grades<br>成绩 | `localStorage`, in your browser only — read from each course's gradebook on HuskyCT by the helper and handed to this page tab to tab; the app accepts them only from HuskyCT's own pages, and never sends them anywhere<br>助手从各门课的成绩册读取，通过标签页传给应用，只保存在当前浏览器的 `localStorage`。应用仅接收来自 HuskyCT 页面的成绩，不向外发送 |
| Completed task IDs<br>已完成的任务 ID | `localStorage`, in your browser only<br>只在你浏览器的 `localStorage` |
| Language choice<br>语言选择 | `localStorage`, in your browser only<br>只在你浏览器的 `localStorage` |

No NetID, no password, no account, no analytics. Calendar data stays in your browser; the only optional server-side database is the summary cache described above. The **Clear saved data** button wipes the saved calendars and the completion state together.

没有 NetID、没有密码、没有账号、没有统计埋点。日历数据存在你的浏览器里；唯一可选的服务端数据库是上述总结缓存。「清空已保存数据」会把日历和勾选状态一起清掉。

<a id="tech-stack"></a><a id="技术栈"></a>

## Tech stack · 技术栈

| Layer<br>层 | Choice<br>选型 |
|---|---|
| Framework<br>框架 | Next.js 16 (App Router) |
| Language<br>语言 | TypeScript, with native type-stripping for tests<br>TypeScript，测试用原生类型擦除（type stripping） |
| UI<br>界面 | React 19, Tailwind CSS 4, lucide-react |
| Validation<br>校验 | Zod |
| Tests<br>测试 | Node's built-in test runner (`node --test`)<br>Node 内置测试运行器（`node --test`） |
| Hosting<br>部署 | Vercel |

<a id="project-structure"></a><a id="项目结构"></a>

## Project structure · 项目结构

```text
src/
├─ app/
│  ├─ api/academic-calendar/route.ts             # GET  UConn's academic calendar, read from the Registrar about once a day · GET UConn 校历，大约每天从教务处读一次
│  ├─ api/announcements/summarize/route.ts       # POST a course's announcements -> key points (hosted model, cached) · POST 一门课的公告 -> 要点（托管模型，带缓存）
│  ├─ api/plan/extract/route.ts                  # POST a syllabus or announcements -> dates and to-dos as JSON · POST 大纲或公告 -> JSON 形式的日期和待办
│  ├─ layout.tsx                                 # Metadata, theme setup, provider, persistent shell · 元数据、主题设置、提供者、常驻外壳
│  ├─ manifest.ts                                # Web app manifest (installable PWA) · Web App manifest（可安装的 PWA）
│  ├─ page.tsx                                   # /              Today: new changes, then what is due this week · / 今天：新变化，然后是本周要交的
│  ├─ tasks/page.tsx                             # /tasks         the to-do list · /tasks 待办列表
│  ├─ calendar/page.tsx                          # /calendar      the month · /calendar 月视图
│  ├─ announcements/page.tsx                     # /announcements course announcements · /announcements 课程公告
│  ├─ materials/page.tsx                         # /materials     course files, videos and links · /materials 课程文件、视频和链接
│  ├─ grades/page.tsx                            # /grades        gradebook rows and the points so far · /grades 各项成绩和目前得分
│  ├─ privacy/page.tsx                            # /privacy       what the helper reads and never does · /privacy 助手读什么、绝不做什么
│  ├─ backup/page.tsx                            # /backup        save everything as one file, and load it back · /backup 把全部数据存成一个文件，再读回来
│  ├─ about/page.tsx                             # /about         what the project promises and does not, and where to check · /about 项目承诺什么、不承诺什么，以及去哪里核对
│  ├─ changes/page.tsx                           # /changes       recent changes across courses · /changes 各门课程最近的变化
│  ├─ settings/page.tsx                          # /settings      language, theme, reminders, sync · /settings 语言、外观、提醒、同步
│  ├─ courses/page.tsx                           # /courses       every course · /courses 所有课程
│  ├─ courses/[slug]/page.tsx                    # /courses/cse-2050  one course, its tab in ?tab= · /courses/cse-2050 单门课，标签在 ?tab=
│  ├─ globals.css, icon.tsx                      # Styles; the app icon · 样式；应用图标
│  ├─ design-tokens.css, today.css               # Design tokens and Today styles · 设计变量与今天页样式
│  ├─ workspace.css                              # Shared page headers, panels, lists and controls · 共用页头、面板、列表和控件
├─ components/
│  ├─ calendar-provider.tsx                      # App state in the root layout: feeds, announcements, applying a sync · 根布局里的应用状态：订阅、公告、应用一次同步
│  ├─ use-course-book.ts                         # The courses the student named, and which task is whose · 学生命名的课程，以及每个任务属于哪门课
│  ├─ use-event-edits.ts                         # Hand corrections, own events, and moved-deadline notices · 手动修正、自己添加的事项、截止日期改动提示
│  ├─ use-task-status.ts                         # What is done: ticks, HuskyCT's gradebook, reopened tasks · 哪些已完成：勾选、HuskyCT 成绩册、重新打开的任务
│  ├─ term-picker.tsx, use-terms.ts              # Browse saved terms and archive or restore them locally · 按学期查看课程，在本机归档或恢复学期
│  ├─ use-reminders.ts                           # Share local deadline decisions with the extension · 把本机任务状态交给扩展安排提醒
│  ├─ use-course-catalogue.ts                    # Fetches the course catalogue when a task needs it · 有任务需要时才下载课程目录
│  ├─ app-shell.tsx                              # Sidebar, header with Sync and search, section tabs, footer · 侧栏、带同步和搜索的顶栏、分区标签、页脚
│  ├─ sub-nav.tsx                                # The current section's pages, as tabs at its top · 当前分区的各页，作为顶部标签
│  ├─ use-theme.ts                               # The theme choice, kept in step with storage · 主题选择，与存储保持同步
│  ├─ settings-section.tsx                       # Settings: language, theme, extension checks and notifications, reminders, courses, data · 设置：语言、外观、扩展检查与通知、提醒、课程、数据
│  ├─ app-footer.tsx                             # Version footer · 版本页脚
│  ├─ nav-items.ts                               # The four sections and the pages in each · 四个分区和各自的页面
│  ├─ mobile-nav.tsx                             # The phone's bottom bar of the four sections · 手机底栏的四个分区
│  ├─ search-palette.tsx                         # Ctrl+K search over tasks, announcements, files and grades · Ctrl+K，搜索任务、公告、文件和成绩
│  ├─ today-section.tsx                          # Today: first-run steps, new changes, what is due · 今天：首次使用步骤、新变化、要交的
│  ├─ page-header.tsx                            # Shared title, description and actions · 共用页面标题、说明与操作
│  ├─ courses-section.tsx                        # /courses: one card per course, with what is new and next · /courses：每门课一张卡片，显示新变化和下一个截止
│  ├─ course-page.tsx                            # One course's page: activity, work, announcements, files, grades · 单门课的页面：动态、作业、公告、课件、成绩
│  ├─ use-course-list.ts                         # Every course by code, gathered from all the data · 从所有数据里按课程代码汇总出的课程列表
│  ├─ course-outline-link.tsx                    # Link from a task or course to its HuskyCT content · 从任务卡片或课程页打开 HuskyCT 课程内容
│  ├─ helper-sync-button.tsx                     # The Sync button: opens HuskyCT and follows the helper's progress · 同步按钮：打开 HuskyCT 并跟随助手的进度
│  ├─ privacy-section.tsx                         # The helper's privacy policy, which the stores link to · 助手的隐私政策，商店页面会链接到它
│  ├─ backup-section.tsx                         # Download a backup; load one, merged or replacing · 下载备份；读入备份，合并或替换
│  ├─ changes-section.tsx, use-changes.ts         # Recent changes, unread counts and read decisions · 最近的变化、未读数量和已读状态
│  ├─ about-section.tsx                          # The about page: the promise, what it does not promise, costs, where to check · 关于页：承诺、不承诺的事、费用，以及去哪里核对
│  ├─ helper-deliveries.tsx                      # Receives what the helper sends: materials and grades · 接收助手发来的资料和成绩
│  ├─ background-deliveries.tsx                  # Validates and saves leased extension deliveries before acknowledging · 校验并保存扩展租用交付，成功后确认
│  ├─ background-sync-button.tsx               # Compact update check, installation fallback and session status · 紧凑的更新检查、安装入口和登录状态
│  ├─ sync-status-view.tsx                       # Last-sync status and collapsible per-course reading details · 同步状态与可折叠的各课程读取详情
│  ├─ phone-calendar.tsx                         # Calendar export and phone reminder guidance · 导出日历与手机提醒引导
│  ├─ sync-center.tsx                            # The header's Sync button and panel: the only place to sync · 顶栏的同步按钮和面板：唯一的同步入口
│  ├─ app-notice.tsx                             # What the last action said, at the top of every page · 上一个操作的结果，显示在每个页面顶部
│  ├─ demo-note.tsx                              # The "Demo preview" line on a Courses page before the first sync · 首次同步前课程区各页的「演示预览」提示
│  ├─ connect-section.tsx                        # Optional manual course labels and defaults · 手动课程标签与默认课程
│  ├─ todo-section.tsx                           # The to-do list: open work by when, done work apart · 待办列表：未完成的按时间，已完成的另放
│  ├─ task-card.tsx, task-actions.tsx            # Task details, notes, editing, hiding and the course link · 任务详情、备注、编辑、隐藏和课程链接
│  ├─ course-picker.tsx                          # Course selection in the task editor · 任务编辑器里的课程选择
│  ├─ task-overview.tsx                          # Seven-day filter for open deadlines · 未来七天待办数量与日期筛选
│  ├─ exam-list.tsx                              # The exams still ahead, with the days left · 还没到的考试和剩余天数
│  ├─ quick-add.tsx                              # Add a to-do from the overview · 在总览里加一条待办
│  ├─ undated-todo-list.tsx                      # To-dos with no date, as their own group · 没有日期的待办，单独成组
│  ├─ calendar-month-view.tsx                    # The month grid, editable in place · 月视图，可就地编辑
│  ├─ calendar-event-form.tsx                    # The form for adding or correcting one event · 添加或修正一个事项的表单
│  ├─ announcements-section.tsx                  # Course announcements, grouped, filterable, with the rules' to-dos · 课程公告：分组、可筛选，带规则找出的待办
│  ├─ announcement-actions-panel.tsx             # Possible to-dos in one announcement, to confirm · 一条公告里可能的待办，由你确认
│  ├─ announcement-changes-panel.tsx             # What changed in an announcement since it was first saved · 一条公告自首次保存以来改了什么
│  ├─ announcement-summary.tsx                   # Per-course summary, with the model choice · 按课程的总结，可选模型
│  ├─ materials-section.tsx                      # Course materials by course and folder; save to a folder or ZIP · 按课程和文件夹浏览资料；保存到文件夹或 ZIP
│  ├─ materials-parts.tsx, use-materials-export.ts# Its chips, folders and link groups; saving files to a folder or a ZIP · 它的筛选、文件夹和链接组；把文件存到文件夹或 ZIP
│  ├─ syllabus-summary.tsx                       # A syllabus summed up, on the Materials page · 资料页上的大纲总结
│  ├─ grades-section.tsx                         # Grades by course · 按课程的成绩
│  ├─ ai-plan-provider.tsx                       # State of the AI date finding: what is read, offered, decided · AI 找日期的状态：读了什么、提议了什么、定了什么
│  ├─ ai-plan-panel.tsx                          # The AI's finds, for the student to check before they reach the calendar · AI 找到的东西，加入日历之前由你核对
│  ├─ list-skeleton.tsx                          # Placeholders while saved data is read · 读取已保存数据时的占位
│  ├─ service-worker-registrar.tsx               # Registers the offline service worker (production only) · 注册离线 service worker（仅生产环境）
│  ├─ use-academic-calendar.ts, use-announcement-state.ts, use-seen.ts# Hooks over the academic calendar, announcement state and what is new · 校历、公告状态、「新」标记的 hooks
└─ lib/
   ├─ calendar-types.ts                          # Shared types: a task, a group, deadline vs class · 共用类型：任务、分组、deadline 与上课
   ├─ calendar-task.ts                           # Whether a stored or synced value is shaped like a task · 判断存储或同步来的值是不是任务
   ├─ calendar-view.ts                           # Grouping (Today / Tomorrow / This week) and formatting · 分组（今天 / 明天 / 本周）和格式化
   ├─ date-utils.ts, format-date.ts              # Local-date helpers; every day written yyyy/mm/dd · 本地日期工具；所有日期写成 yyyy/mm/dd
   ├─ clock.ts, use-in-browser.ts                # Keeps "now" moving; waits for the browser before showing times · 让「现在」持续走动；等浏览器加载后再显示时间
   ├─ subscriptions.ts                           # The list of calendars: cached events, names, course filing · 日历列表：缓存的事件、名字、归到哪门课
   ├─ event-overlay.ts, custom-events.ts, event-draft.ts # Hidden tasks, personal events and edits to individual fields · 隐藏任务、自建事项和单个字段的修改
   ├─ completion-storage.ts                      # Versioned localStorage for completed task IDs · 已完成任务 ID 的带版本存储
   ├─ courses.ts, course-catalogue.ts, course-colors.ts# Course list and overrides; UConn catalogue titles; each course's colour · 课程列表和覆盖；UConn 课程目录标题；各课程颜色
   ├─ todo.ts, task-overview.ts, exams.ts, undated-todos.ts# The to-do list's sections; daily deadlines; exams ahead; to-dos with no date · 待办的分组；每日截止任务；将到的考试；无日期待办
   ├─ task-status.ts                             # Which deadlines the gradebook says are done, and why · 成绩册说哪些 deadline 已经完成，以及原因
   ├─ terms.ts                                   # Course IDs, term boundaries and archived views · 课程 ID、学期边界与归档视图
   ├─ reminders.ts, quick-add.ts, search.ts, seen.ts# Deadline scheduling; the add form; search; what is new · 截止提醒调度、添加表单、搜索和「新」标记
   ├─ course-key.ts                              # A course's one name across sources, its address and tabs · 课程在各数据源里的统一名字、网址和标签
   ├─ course-outline.ts                          # Match HuskyCT course IDs across sources without guessing a section · 汇总各数据源中的 HuskyCT 课程 ID，避免同号课程跳错教学班
   ├─ export.ts                                  # CSV export · CSV 导出
   ├─ download.ts                                # Hands the browser a file to save · 让浏览器保存一个文件
   ├─ demo-content.ts                            # Example announcements, files and grades for the demo's courses · 演示课程的示例公告、课件和成绩
   ├─ sync-status.ts                             # What each sync read, course by course, and when each part was last read · 每次同步每门课读到了什么，以及各部分最后一次读到的时间
   ├─ background-sync.ts                         # Bounded extension messages, snapshots and request/reply bridge · 有大小限制的扩展消息、快照和请求回复桥接
   ├─ ics.ts                                     # Open deadlines as an .ics file, with reminders, for a calendar app · 把未完成的截止项导出成带提醒的 .ics 日历文件
   ├─ backup.ts, storage-batch.ts                # Backup and grouped storage writes with rollback on failure · 备份与成组存储写入，失败时回滚
   ├─ changes.ts, change-producers.ts, materials-changes.ts# Bounded change history, source comparisons and recoverable file-directory delivery · 有上限的变化历史、来源比较与可恢复的文件目录投递
   ├─ announcements.ts                           # Course announcements: derived ids, caps, storage · 课程公告：推导的 id、上限、存储
   ├─ announcement-actions.ts, announcement-dates.ts, announcement-sentences.ts# The rules: sentences, the dates in them, the to-dos they suggest · 规则：切句子、找日期、给出待办建议
   ├─ announcement-decisions.ts, announcement-versions.ts, announcement-todo.ts, announcement-text.ts, announcement-filters.ts# What the student decided; what each announcement said when saved; the add form; showing the text; filters · 学生的决定；公告每次保存时的内容；添加表单；文本展示；筛选
   ├─ announcement-plan.ts                       # Share announcement decisions between local rules and date suggestions · 让本地规则和 AI 找日期共用公告待办的处理记录
   ├─ announcement-summary.ts, summary-models.ts, summary-cache.ts, summary-choice.ts# Summaries: the page's side, the hosted models (fallback chain), the cache, the model choice · 总结：页面一侧、托管模型（回退链）、缓存、模型选择
   ├─ ai-plan.ts, ai-plan-match.ts, ai-plan-request.ts, plan-models.ts # Finding dates with a model: state; held against the calendar; the request; the checked answer · 用模型找日期：状态；与日历对照；请求；校验过的答案
   ├─ rate-limit.ts, request-body.ts             # Route rate limits and bounded request body reads · 接口限流与有大小、时间上限的请求体读取
   ├─ materials.ts, materials-store.ts, materials-export.ts# Materials: the helper's messages, checked and merged; IndexedDB; out to a folder or a ZIP · 资料：助手的消息（校验、合并）；IndexedDB；导出到文件夹或 ZIP
   ├─ material-download.ts                       # Shared syllabus selection, bounded file transfers and validation · 大纲识别、文件分块传输及校验
   ├─ syllabus.ts                                # Finding a course's syllabus among the files and reading its text · 在文件里找课程大纲并读出文字
   ├─ grades.ts, grades-store.ts, grades-export.ts# Grades: the helper's messages, totals, merging; storage; export · 成绩：助手的消息、合计、合并；存储；导出
   ├─ helper.ts, helper-bridge.ts, helper-sync.ts, tasks-sync.ts# Where to get the helper; its bridge; the Sync button's protocol; deadlines and announcements delivered tab to tab · 去哪儿拿助手；助手的桥；同步按钮的协议；标签页之间送达的 deadline 和公告
   ├─ sync.ts, sync-merge.ts, sync-apply.ts      # The sync payload: check it, merge it with what is here · 同步载荷：校验、与已有的合并
   ├─ moved-deadlines.ts                         # A deadline the teacher moved: ticks, notes and course choices follow it, and a notice says so · 老师改期的截止项：勾选、备注和课程选择跟着走，并给出提示
   ├─ academic-calendar.ts                       # UConn's academic calendar from the Registrar's page · 来自教务处页面的 UConn 校历
   ├─ content-hash.ts, is-record.ts              # A short text fingerprint; "is this a plain object" · 文字短指纹；「是不是普通对象」
   ├─ theme.ts, i18n.ts, i18n-zh.ts              # Light, dark or the device's; the English strings and lookup; the Chinese, fetched only when chosen · 浅色、深色或跟随设备；英文文案和查表；中文文案，选了中文才下载
public/
├─ sw.js                             # Offline app-shell service worker · 离线应用外壳的 service worker
├─ og.png, screenshots/              # Social preview and the README screenshots · 社交预览图和 README 截图
└─ icons/                            # PWA icons (192 / 512 / maskable) · PWA 图标（192 / 512 / maskable）
tools/
├─ huskyct-helper/                   # The userscript that reads HuskyCT in your own session · 在你自己的会话里读取 HuskyCT 的用户脚本
└─ extension/                        # The same helper as a Chrome / Edge extension (built into public/ before dev and build) · 同一个助手做成 Chrome / Edge 扩展（在 dev 和 build 之前打进 public/）
scripts/
├─ build-extension.mjs, build-course-map.mjs, publish-edge.ts
└─ eval-announcements/               # How well the date finding works: labelling, agreement, scoring · 日期识别准不准：标注、一致性、打分
tests/                               # node:test suites · node:test 测试
```

<a id="getting-started"></a><a id="本地运行"></a>

## Getting started · 本地运行

Requires **Node.js 22+** (the test script relies on native TypeScript type stripping).

需要 **Node.js 22+**（测试脚本依赖原生 TypeScript 类型擦除）。

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # helper messages, merging, grouping, rules, storage · 助手消息、合并、分组、规则与存储
npm run lint
npm run build
npm run course-map   # rebuild the UConn course catalogue (once a semester) · 每学期重建一次 UConn 课程目录
```

<a id="announcement-summaries-optional"></a><a id="公告总结可选"></a>

### Announcement summaries (optional) · 公告总结（可选）

Summaries use free models from up to three providers, tried in order. Set any of the keys; with none, the app works as before and simply shows no summary button.

总结功能按顺序使用最多三家的免费模型。配其中任意几个 key 都可以；一个都不配的话，应用照常工作，只是不显示总结按钮。

| Variable<br>环境变量 | Provider<br>服务方 | Model (override with)<br>模型（可用此变量替换） |
|---|---|---|
| `ZAI_API_KEY` | [Z.ai](https://z.ai) — tried first<br>[Z.ai](https://z.ai)——优先使用 | `glm-4.7-flash` (`ZAI_MODEL`) |
| `GEMINI_API_KEY` | [Google AI Studio](https://aistudio.google.com/apikey) — when Z.ai is busy or failing<br>[Google AI Studio](https://aistudio.google.com/apikey)——Z.ai 忙或出错时使用 | `gemini-3.5-flash-lite` (`GEMINI_MODEL`) |
| `GROQ_API_KEY` | [Groq](https://console.groq.com/keys) — when both are busy or failing; only requests of up to about 8,000 tokens<br>[Groq](https://console.groq.com/keys)——前两家都忙或出错时使用；只接收约 8000 token 以内的请求 | `openai/gpt-oss-120b` (`GROQ_MODEL`) |

1. Create the keys in each provider's console.<br>
   在所选服务商的控制台创建密钥。
2. Add them in Vercel under **Settings → Environment Variables**, or locally in `.env.local` (git-ignored).<br>
   在 Vercel 的 **Settings → Environment Variables** 里添加，或者本地写进 `.env.local`（已被 git 忽略）。
3. Redeploy (or restart `npm run dev`). The announcements page is prerendered, so keys are noticed at build time.<br>
   重新部署（或重启 `npm run dev`）。公告页是预渲染的，key 在构建时才会被识别。

Keys are read only on the server, by `src/app/api/announcements/summarize`, and never sent to the page. Cache hits reuse a summary without spending model quota. By default, each server instance keeps up to 500 summaries in memory for 6 hours. The optional shared cache below also works across instances and cold starts; simultaneous cache misses can still generate more than one summary. Request limits remain per instance, and Gemini's regional restrictions still apply.

key 只在服务端由 `src/app/api/announcements/summarize` 读取，从不发给页面。命中缓存会直接复用总结，不消耗模型额度。默认每个服务实例在内存里缓存最多 500 条总结，保留 6 小时。下面的可选共享缓存支持不同实例和冷启动复用；多个请求同时未命中时，仍可能生成多次总结。请求限流仍按实例执行，Gemini 的地区限制继续生效。

The same keys turn on **Dates found by AI** (`src/app/api/plan/extract`), which reads a syllabus or a course's announcements and answers in JSON. It is rationed to four requests a minute per person; a syllabus is sent once per course.

同样的 key 也会启用 **AI 找日期**（`src/app/api/plan/extract`），它读 syllabus 或一门课的公告，用 JSON 回答。每人每分钟最多 4 次请求；每门课的 syllabus 只发一次。

<a id="shared-summary-cache-optional"></a><a id="共享总结缓存可选"></a>

### Shared summary cache (optional) · 共享总结缓存（可选）

Create a Redis database in the [Upstash console](https://console.upstash.com), then copy its HTTPS REST URL and a token with write access (not the read-only token). See the [Upstash REST API guide](https://upstash.com/docs/redis/features/restapi).

在 [Upstash 控制台](https://console.upstash.com) 创建 Redis 数据库，再复制其 HTTPS REST URL 和有写权限的 token（不要用只读 token）。详见 [Upstash REST API 文档](https://upstash.com/docs/redis/features/restapi)。

| Variable<br>环境变量 | Value<br>值 |
|---|---|
| `UPSTASH_REDIS_REST_URL` | The database's HTTPS REST URL<br>数据库的 HTTPS REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | Its REST token with read and write access<br>有读写权限的 REST token |

Add both in Vercel under **Settings → Environment Variables**, or in the root `.env.local`, then redeploy or restart the development server. These are server-only secrets: do not prefix them with `NEXT_PUBLIC_` or commit them. With either variable missing, caching stays local. Upstash failures and short timeouts fall back to the local cache. Shared entries expire after 6 hours and contain only the hash key, summary, provider and original generation time.

把两个变量都添加到 Vercel 的 **Settings → Environment Variables**，或项目根目录的 `.env.local`，然后重新部署或重启开发服务器。它们是服务端凭据，不要加 `NEXT_PUBLIC_` 前缀，也不要提交到 git。缺少任一变量时继续使用本地缓存；Upstash 出错或短超时后自动回退本地缓存。共享缓存条目 6 小时后过期，只包含哈希键、总结、模型提供方和原始生成时间。

`npm run course-map` reads UConn's public class search — no login, no token — and rewrites `src/lib/ucc-courses.json`, which is what lets a class meeting named "Environmental Science" find its own course code. Course numbers and titles move slowly, so running it once a semester is plenty. Pass a term to limit it: `npm run course-map -- 1268`.

`npm run course-map` 读的是 UConn 公开的选课搜索——不需要登录、不需要 token——重写 `src/lib/ucc-courses.json`。这张表就是「Environmental Science 自动认出 NRE 1000E」的依据。课号和课名几年才变一次，每学期跑一次足够。也可以只抓某个学期：`npm run course-map -- 1268`。

<a id="design-decisions"></a><a id="设计取舍"></a>

## Design decisions · 设计取舍

- **Version every stored payload.** Each `localStorage` entry is a versioned, structurally validated object. Malformed data is dropped (and the user is told) instead of crashing the app.<br>
  **每个存储结构都带版本号。** 每条 `localStorage` 都是带版本、经过结构校验的对象；损坏的数据会被丢弃（并告知用户），而不是让页面崩溃。
- **Completion follows stable source identities.** A deadline with one source UID keeps its tick, note and course choice when it moves. Legacy records without a stable source identity are kept separately rather than guessed to be the same task.<br>
  **完成状态跟随稳定的来源身份。** 有唯一来源 UID 的截止时间移动后，会保留勾选、笔记和课程选择；没有稳定来源身份的旧记录会单独保留，不猜测它们是不是同一个作业。
- **A rolling 7 days, not a calendar week.** The question the app answers is "what's due next", not "what is on this week's grid".<br>
  **滚动 7 天，而不是自然周。** 这个应用回答的是「接下来要交什么」，不是「这周日历格子上有什么」。
- **No i18n library.** The string set is bounded and small; two dictionaries plus a lookup function were enough.<br>
  **不引入 i18n 库。** 字符串集合有限且不大，两份字典加一个查表函数就够了。
- **Background checks use the browser.** Deadline reminders start off. A local alarm follows the next deadline while the browser runs. It skips completed, hidden, archived and overdue work. Reopening the browser catches reminders for tasks still due. The extension's optional six-hour checks can notify about course changes. They use the existing HuskyCT session, pause on 401, and need no push server or stored account credentials.<br>
  **后台检查由浏览器运行。** 截止提醒默认关闭。浏览器运行时，扩展按下一个截止时间安排本地提醒，跳过已完成、隐藏、归档或逾期的任务。重启浏览器时只补发尚未截止的提醒。新安装的扩展默认开启六小时检查，系统通知默认关闭。扩展使用已有 HuskyCT 会话，收到 401 后暂停，不需要推送服务器或保存账号凭据。
- **Offline means the app shell, not the data.** The service worker serves navigations network-first (so a new deploy lands immediately) and hashed assets cache-first. The tasks themselves already live in `localStorage`.<br>
  **离线指的是应用外壳，不是数据。** Service Worker 对页面导航走网络优先（保证新部署立刻生效）、对带哈希的静态资源走缓存优先；任务数据本来就在 `localStorage` 里。

<a id="testing"></a><a id="测试"></a>

## Testing · 测试

`npm test` runs the `node:test` suite using Node's native TypeScript type stripping — no bundler or test framework needed. Coverage includes the helper's messages and how they are checked, merging, grouping, the announcement rules, and the versioned storage modules.

`npm test` 用 Node 原生的 TypeScript 类型擦除运行 `node:test` 测试，不需要打包器或测试框架。覆盖范围包括：助手的消息及其校验、合并、分组、公告规则，以及带版本的存储模块。

<a id="background"></a><a id="项目背景"></a>

## Background · 项目背景

BetterHuskyCT started as a personal tool. Deadlines were spread across HuskyCT, syllabi, and email, and the existing options either asked for a NetID or wanted more access than a simple "what's due next" view needs. This project is a narrow attempt to fix that: your own HuskyCT session in, one clear list out, and the data kept on your own device. Optional announcement summaries follow the privacy model above.

BetterHuskyCT 最初是一个自用工具。截止日期散落在 HuskyCT、课程大纲和邮件里，一些现有工具要求提供 NetID，或索取查看截止日期用不到的权限。这个项目用你已有的 HuskyCT 登录会话生成清单，数据留在自己的设备上。可选的公告总结遵循上面的隐私说明。

<a id="roadmap"></a><a id="路线图"></a>

## Roadmap · 路线图

- [x] CI: run `test` / `lint` / `build` on every pull request<br>
  CI：每个 Pull Request 自动跑 `test` / `lint` / `build`
- [x] To-do completion rate, overall and per course (replaces the Insights view)<br>
  待办页完成率：总体与各课程（取代原洞察页）
- [x] Installable PWA with an offline app shell<br>
  可安装的 PWA（含离线应用外壳）
- [x] Desktop extension reminders with the website closed<br>
  桌面扩展截止提醒（网页关闭后仍可用）
- [x] Export tasks to CSV<br>
  导出任务为 CSV
- [x] Course inbox with unread change history<br>
  课程收件箱与未读变化历史
- [x] Optional extension background checks and course-change notifications<br>
  可选扩展后台检查和课程变化通知

<a id="author"></a><a id="作者"></a>

## Author · 作者

Built by [Yinuo Xu](https://github.com/NoGod3524), a UConn student.

由 UConn 学生 [Yinuo Xu](https://github.com/NoGod3524) 开发。

<a id="disclaimer"></a><a id="免责声明"></a>

## Disclaimer · 免责声明

BetterHuskyCT is an independent student project. It is **not affiliated with, endorsed by, or supported by** the University of Connecticut, HuskyCT, or Blackboard Inc. "HuskyCT", "Blackboard" and "UConn" are named only to describe what the app reads.

BetterHuskyCT 是独立的个人学生项目，**与康涅狄格大学、HuskyCT、Blackboard 官方没有任何隶属、背书或支持关系**。文中提到这些名字，只是为了说明这个工具读取的是什么。

The helper reads HuskyCT through your own signed-in session and never sees or sends your password. The app stores no calendar or account data in a server-side database. An optional Upstash database holds summary cache entries for up to 6 hours.

助手通过你自己已登录的会话读取 HuskyCT，不会看到也不会发送你的密码。本应用不在服务端数据库存储日历或账号数据；可选的 Upstash 数据库只保存最多 6 小时的总结缓存。

<a id="author-and-license"></a><a id="作者与许可证"></a>

## Author and license · 作者与许可证

BetterHuskyCT and HuskyCT Helper are made by **Yinuo Xu** ([@NoGod3524](https://github.com/NoGod3524)). You may use, modify and redistribute the source under the [MIT licence](./LICENSE). Keep the 2026 copyright and permission notices in the licence file.

BetterHuskyCT 和 HuskyCT 助手由 **Yinuo Xu**（[@NoGod3524](https://github.com/NoGod3524)）制作。源码按 [MIT 许可证](./LICENSE) 开放，可使用、修改和再分发。请保留许可证中的 2026 年版权声明和许可文本。

If this helped you or you build on it, a star or a link back to [the repository](https://github.com/NoGod3524/betterhuskyct) is how people find it.

如果它帮到了你，或者你在它的基础上做了东西，点个 star 或者放一个[仓库](https://github.com/NoGod3524/betterhuskyct)的链接，别人才找得到它。
