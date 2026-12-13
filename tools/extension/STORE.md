# Publishing the extension

What the Chrome Web Store and Microsoft Edge Add-ons ask for, ready to paste. The package is the same for both: `public/betterhuskyct-extension.zip`, made by `npm run build` (or `node scripts/build-extension.mjs`).

- Icons are in `icons/` (16, 48, 128) and in the manifest.
- Screenshots are in `store/`: the overview, to-do, announcements, grades and materials pages (five, the most Chrome takes), 1280×800 and 24-bit, English and 简体中文. They show made-up data (no real student's), loaded from a backup file into a local `npm run dev`; retake them whenever the pages change enough to look different.
- The privacy policy is the site's `/privacy` page, `https://betterhuskyct.vercel.app/privacy` (the same text as `PRIVACY.md` at the repository root). GitHub's own page for that file answers 503 to a checker when it is rate limited, which a store reads as an invalid address; `https://raw.githubusercontent.com/NoGod3524/betterhuskyct/main/PRIVACY.md` works as a fallback.
- A new version is the helper's `@version` raised, then the build, then **Upload new package** in each dashboard.

## Accounts

- **Chrome Web Store**: <https://chrome.google.com/webstore/devconsole>. One-time registration fee of US$5. Use a personal Google account, not a school one: the account owns the listing.
- **Microsoft Edge Add-ons**: <https://partner.microsoft.com/dashboard/microsoftedge/overview>. Free. Register as an individual.

## Listing

**Name:** BetterHuskyCT Helper

**Summary (132 characters at most):**
Reads your HuskyCT deadlines, announcements, grades and files in your own browser and hands them to BetterHuskyCT.

**Description:**

> BetterHuskyCT Helper connects UConn's HuskyCT (Blackboard Ultra) to BetterHuskyCT, a dashboard for your deadlines, announcements, grades and course files.
>
> HuskyCT shows these things on different pages, one course at a time. With the helper installed, press Check for updates on BetterHuskyCT and it reads your courses, to-do list and due dates, announcements, gradebook and course-file listings, using the session your browser already has, and hands them to BetterHuskyCT. Click a file in Materials to download just that file. Full sync saves available course files for offline use.
>
> Background checks start enabled on new installations, with the first check scheduled after about one minute, then about every six hours while your browser runs, even with both sites closed. Turn them off in the extension popup; an existing saved off setting is preserved on update. Course changes wait locally for your next visit. System notifications are separately optional and start off. If your HuskyCT session expires, checks pause and you are asked to sign in again. Checks can save one likely syllabus per course (up to 5 MB each) locally alongside the directory.
>
> Optional deadline reminders start off. Choose 24 hours or 2 hours in Settings or in the extension popup. With the browser running, reminders work even when both sites are closed. Reopening the browser can catch upcoming work that is still due. The extension uses saved deadlines and local task decisions, including when network checks are paused.
>
> Private by design: it never asks for or stores your NetID, password or cookies; it talks only to lms.uconn.edu; it has no analytics or tracking; and what it reads stays in your browser. It is free, open source (MIT), and has no ads, sign-up or tracking; every release can be checked against the public code.
>
> This is an unofficial tool and is not affiliated with the University of Connecticut or Blackboard.

**描述（简体中文）：**

> BetterHuskyCT Helper 把 UConn 的 HuskyCT（Blackboard Ultra）连到 BetterHuskyCT，一个汇总截止日期、公告、成绩和课件的仪表盘。
>
> HuskyCT 把这些内容分散在不同页面、一门课一门课地看。装上助手后，在 BetterHuskyCT 点「检查更新」，它会用你浏览器里已有的登录状态读取课程、待办和截止日期、公告、成绩和课件列表，并交给 BetterHuskyCT。在课件页点选文件即可单独下载。完整同步可保存全部可获取的课件，供离线使用。
>
> 新安装的后台检查默认开启，首次检查安排在约一分钟后，之后在浏览器运行时大约每六小时检查一次，即使两个站点都没打开。可以在扩展弹窗关闭；更新会保留原先已保存的关闭设置。课程变化先保存在本机，等下次打开网站时交给你。系统通知单独选择，默认关闭。HuskyCT 登录失效时会暂停检查，提示你重新登录。后台更新目录时，每门课还可保存一份不超过 5 MB 的大纲。
>
> 截止提醒默认关闭，可在设置或扩展弹窗里选择提前 24 小时或 2 小时提醒。浏览器运行时，关掉两个网站也能收到。重启浏览器只会补发尚未截止的提醒。即使暂停联网检查，扩展也可使用本机保存的截止时间和任务状态提醒。
>
> 隐私优先：不会索取或保存你的 NetID、密码和 cookie；只和 lms.uconn.edu 通信；没有统计和跟踪；读到的内容留在你的浏览器里。免费、开源（MIT），没有广告、不需注册、不追踪；每个发布版本都能对照公开代码核对。
>
> 这是非官方工具，与康涅狄格大学和 Blackboard 无关。

**Category:** Productivity (Chrome) / Productivity (Edge). **Language:** English, 中文 (简体).

## Chrome Web Store: privacy tab

**Single purpose:** Read the signed-in student's own HuskyCT data in the browser and hand it to the BetterHuskyCT dashboard.

**Permission justifications**

- `storage` and `unlimitedStorage`: keep what was read, including course files the student asks for, on the device. File contents can exceed the default storage quota.
- `scripting`: run the bundled helper in the HuskyCT and BetterHuskyCT pages (it needs the page's own session to read HuskyCT).
- `alarms`: schedule a first background check after about one minute, then about every six hours while the browser runs. Checks start enabled and can be turned off in the popup. A separate local alarm tracks the next deadline when reminders are enabled.
- `offscreen`: run the same bundled API reader in a document with DOM support while no HuskyCT page is open.
- `notifications` (optional): show local course updates, sign-in notices and deadline reminders after the student enables them. Update previews may contain course names and titles. Deadline reminders use counts. The extension stores task identifiers, times, local task status, archived term and course IDs and reminder history on this device. No push server is used.
- Host access to `https://lms.uconn.edu/*` and `https://huskyct.uconn.edu/*`: read HuskyCT. `https://betterhuskyct.vercel.app/*`: receive the result and start a sync from its Sync button.

**Remote code:** none. All code is in the package.

**Data use disclosures** (tick only what applies): *Personally identifiable information*, *Authentication information* no; *Personal communications* (course announcements) and *Website content* yes — and certify that it is not sold, not used for unrelated purposes, and not used for creditworthiness or lending. Say that it is not transmitted off the device by the extension.

## Edge Add-ons

The same package and text. Its "Notes for certification" field: *Sign-in to lms.uconn.edu needs a UConn NetID, so the reviewer cannot sign in; the helper reads only after sign-in. The source is at https://github.com/NoGod3524/betterhuskyct/tree/main/tools/extension and tools/huskyct-helper.*

A reviewer without a UConn account cannot see the helper work. Expect questions, or a rejection, over that; the answer is the open source and the privacy policy, and offering a short screen recording.
