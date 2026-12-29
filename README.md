# IELTS Studio · 我的雅思自习室

一套中文界面的雅思 A 类学习工具。使用 React、TypeScript 和 Vite，界面适配手机与电脑。网站没有预填的学习成绩。

[打开雅思自习室](https://wangyuxin952-pixel.github.io/ielts-studio/)

## 日常使用

1. 打开首页，在「调整计划」中设置两库各自的每日新词目标和分组大小。可以隐藏任务、重新排序或只学某一级。进入「个人设置」可以更改首页称呼、分数目标与口音偏好。
2. 点击「添加单词」，每行输入一个英文单词或短语。检查中文释义，可以展开补充搭配、笔记、例句、近义表达。没有释义的词保存到「待补释义」，填写后才进入学习。
3. 在「单词学习」中选择系统或个人词库。两库重名词条独立保存。看词先回忆，翻卡自评，再做一轮应用题。卡片上的 1–4 键可快速自评。在任一页面按 ⌘ K 或 Ctrl K 可查词。
4. 首次答错或模糊的词次日再复习，之后按表现分配 3、7、14、30 天的间隔。错题按能力保留，复习会优先训练薄弱题型。仅有例句或搭配的词可练语境填空，仅有近义表达的词可练同义替换。测验交卷后展示答案。
5. 在听读专项中选词加入个人词库，提交后查看原文依据、标记错因。在「我的积累」中管理笔记、重练错题。口语支持录音、回放、下载，写作支持计时、自动记住草稿和版本对照。「模拟考试」提供连续限时真题和 8 分钟原创短测，成绩仅用于自测。
6. 学习中心展示当日、近 7 天及近 30 天的数据。学习时长按练习页实际在前台停留时间估算。词义卡以自评统计，其余练习按答案统计。隔日首次答对率只计算对应词初学之后、统计期内第一次再答的结果。

## 分篇阅读与分节听力

[阅读训练](https://wangyuxin952-pixel.github.io/ielts-studio/#reading) 有两套原创学术阅读，单篇限时 20 分钟，每套按 13、13、14 题分篇。[听力训练](https://wangyuxin952-pixel.github.io/ielts-studio/#listening) 有两套原创录音，每节 10 题。限时练习先预读 30 秒，再听一遍，最后预留 30 秒核对。以上是本站的分段训练安排。交卷后可标记错因、查看依据、复听、听写和跟读。自由练习与题型专项不计入限时首答正确率。

推荐会优先显示未完成的作答和到期错题，再参考过去 14 天内至少 5 道限时首答的表现选择未做材料。导入个人题册和判分资料后，完整的学术阅读分篇可参与推荐。听力还需在对应试卷的「分节设置」确认 4 条音轨的顺序或手动标注起止时间。完整套题默认留给模考，可在「真题来源与模考留卷」修改。原有短题和 B2 拓展仍在日常训练页下方。

原创脚本的合成录音随离线版提供。在线版首次进入准备页时下载单节录音，浏览器允许时在本机缓存。英美语音使用 [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M)，澳式语音使用 [en_AU-librivox-medium](https://huggingface.co/DataCraftsmanAustralia/piper-en_AU-librivox-medium)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)），在 en_GB-jenny_dioco-medium 基础上微调。基础数据集由 [Jenny (Dioco)](https://github.com/dioco-group/jenny-tts-dataset) 提供，澳式训练录音来自 LibriVox 志愿者的公有领域朗读。录音经合成、变速和分句处理，未使用或附带剑桥原版录音。

## 真题训练

进入 [口语](https://wangyuxin952-pixel.github.io/ielts-studio/#speaking/papers)、[学术阅读](https://wangyuxin952-pixel.github.io/ielts-studio/#reading/papers) 或 [学术写作](https://wangyuxin952-pixel.github.io/ielts-studio/#writing/papers) 下的「真题训练」。先选一道题，打开「本题资料」里的官方链接，下载原始 PDF，再导入本机。也可在「本机资料库」一次选中多份官方文件。原题、图片与答案页从本地文件读取，网站仅提供索引和工具。资料清单见 [src/papers.ts](src/papers.ts)。

- 口语有 9 张退役题卡和 3 组官方样题。Part 2 可用 1 分钟准备和 2 分钟回答，录音后按四项标准自评。官方 Part 2 样题与第 9 张题卡同主题，附追问与示例。
- 阅读使用官方公开的大字版学术样卷。整卷共 40 题、60 分钟，也可分成 3 篇。整卷与分篇共用文章册、题目册、答案册。13 组题型专项共用另一份 PDF。交卷后按本机答案核对，允许手动改判、记录错因。单篇与专项的时长为练习建议。
- 写作有 4 道退役真题和 5 道官方样题。可保存提纲、草稿与多个版本，样题交卷后可看考生答卷和考官点评。口语和写作采用自评。
- 剑桥雅思学术类 20、21 各 4 套练习需自备书或 PDF。自备版与扫描版可按实际页码定位。无法识别的阅读答案可粘贴或手动核对，粘贴内容只在本次页面使用。
- 「我的练习」可以继续作答、重练、查看收藏和复盘。限时模式在离开页面后继续计时，关闭网站后再打开会按截止时间交卷。作答记录随账号同步。PDF 和页面标记仅保存在当前浏览器及账号下，不进入云端或 JSON 备份。换设备请重新导入原文件。

### 日常备考与复盘

- 首页「调整计划」可设置考试日期、每日时长、总分和各科目标。今日建议优先列出计时中的练习、待核对答卷及到期错题。每天默认安排 60 分钟，可自行调整。学习中心对比近 7 天和此前 7 天的首答表现及口语、写作提交次数。分项首答不足 5 题时不用于薄弱项推荐。
- [错题本](https://wangyuxin952-pixel.github.io/ielts-studio/#notes/wrong) 合并日常与真题错题。整卷、分篇和专项各存一份答卷，同一原题共享复习进度。只统计有明确判定的题目。多选题整组重练。当天答对后依次间隔 1、3、7、14 天，提前答对不跳级，出错重新开始。
- [资料中心](https://wangyuxin952-pixel.github.io/ielts-studio/#materials) 可按册检查题册、答案、自动判分数据和录音。补充页只供手动比对，不改变成绩或模考资格。听力计时前须试听，交卷后可将 A–B 片段关联到题号，进行听写、回听和跟读。听力原版录音请自行准备。
- 用「框选英文」识别扫描件中的文字，核对并修正后保存依据、同义替换、长难句和分析。OCR 使用随站点提供的 Tesseract 英文模型，初次加载需等待。口语可手动转写和标注时间点。写作可保留原稿、修改二稿并查看四项反馈。英文转写与 AI 校对依赖浏览器设备端能力，可选用，结果仅供参考。
- [连续模考](https://wangyuxin952-pixel.github.io/ielts-studio/#mock) 顺序为听力 30 分钟、阅读 60 分钟、两篇作文共 60 分钟。刷新或离开仍计时，口语另练。当前扫描件可用剑桥 8 Test 1、2 和剑桥 9 Test 1、2、4，开始前需完成资料检查。未完整收录的卷仍可分项练习。

### 剑桥雅思 10

- 在[剑桥 10 阅读](https://wangyuxin952-pixel.github.io/ielts-studio/#reading/papers/c10)点「导入个人资料包」，选择本机的第 10 册 `.ielts` 文件。题册、答案页与自动判分数据在听说读写中共用。单独导入两份扫描 PDF 可看题并自行核对答案。
- 阅读可按整套、[分篇](https://wangyuxin952-pixel.github.io/ielts-studio/#reading/papers/c10/passages)或[题型](https://wangyuxin952-pixel.github.io/ielts-studio/#reading/papers/c10/skills)练习。共 6 套、18 篇或节、43 组、12 种题型。学术类 90 题，培训类 120 题。三种方式分别保存进度，可在交卷后按题型复盘。
- 本版题册有 112 页，答案册有 43 页。本次扫描缺少原书第 26–27、46–47、66–67 页，阅读 Test 1 跳过第 27–30、34–35、38–40 题，Test 2 跳过第 14–22、26 题，Test 3 跳过第 3–13 题。题干或作答依据不完整的题不计入成绩。Test 4 和培训类 A、B 可完整计时。
- [听力](https://wangyuxin952-pixel.github.io/ielts-studio/#listening/papers/c10)共 150 题。原书第 82–83 页缺失，Test 4 跳过第 11–20 题。录音需自备，交卷后可对照原文。[口语](https://wangyuxin952-pixel.github.io/ielts-studio/#speaking/papers/c10)和[写作](https://wangyuxin952-pixel.github.io/ielts-studio/#writing/papers/c10)各 12 项，写作交卷后可对照样文。
- 第 8、9、10 册的个人资料包分别导入，互不替换。请勿将个人资料包或含原卷的个人版网页上传到公开仓库。

### 剑桥雅思 9

- 在[剑桥 9 阅读](https://wangyuxin952-pixel.github.io/ielts-studio/#reading/papers/c9)选择整套练习、分篇练习或题型专项，可按学术类和培训类筛选。6 套题中可见 225 道阅读题，分为 18 篇或节、47 组、14 种题型。交卷后点击各题型的正确数即可定位错题。
- 当前 117 页扫描题册缺少学术类 Test 3 阅读第 33–40 题和培训类 Test B 阅读第 21–27 题。系统保留原题号，自动跳过缺题，不将它们记作错题。两套缺题的阅读只提供自由整套练习。
- 选择“导入个人资料包”一次导入第 9 册题册、答案与判分数据。原有第 8 册资料包仍可单独导入，彼此独立。单独导入扫描 PDF 时可以看题、核对答案页，自动判分需要本册资料包。两册的答案都是 44 页，已知版本按文档指纹匹配。
- 听力、口语和写作也可按第 9 册选题。听力原文和写作样文在提交后查看，听力录音需自行导入。私人资料请勿公开发布。

### 听力与剑桥 8

[听力真题训练](https://wangyuxin952-pixel.github.io/ielts-studio/#listening/papers) 的「从官网下载听力题册」会将所需的三份 PDF 保存到本机。录音在点击播放后从 IELTS 官网读取。官网临时不可用时可以自行导入对应资料。英国文化教育协会的练习在其网站完成，不与站内进度互通。

- [官方听力专项](https://ielts.org/cdn/Sample-tests/ielts-listening-sample-tasks-2023.pdf) 共 8 组，附音频、原文和答案。交卷后查看原文和判分结果。可变速、回退 5 秒或设置 A–B 循环。
- [大字版整卷](https://ielts.org/take-a-test/booking-your-test/access-arrangements) 属于无障碍官方样卷。每节听两遍，录音约 46 分钟，用于自由精听。标准考试每节只播放一次。
- [剑桥 8](https://wangyuxin952-pixel.github.io/ielts-studio/#listening/papers/c8) 支持 4 套听说读写和 2 套 G 类读写。现有页码对应 120 页题册和 44 页答案册。使用其他扫描版本时需检查页码与清晰度。阅读支持 6 套、18 篇或节与 49 个题型专项。第 20 页表格模糊。新卷跳过第 62 页缺失依据的阅读 Test 3 第 21–26 题及第 76 页重影的听力 Test 4 第 27–30 题，旧卷保留原题号及成绩。
- 本机「导入个人资料包」支持包含上述两册、配套判分数据及官方听力材料的 .ielts 文件。站点、源码与通用离线版不内置私人资料。单独导入扫描版 PDF 时仅提供看题和人工核对，自动判分需要相应的判分数据或粘贴答案。剑桥教材的原版录音需自备，可按套选择一个文件或多个按文件名排序的音频文件。练习时可标记、记录错因、手动改判，分数仅作自测。
- 资料包、听力录音、判分数据和页面标记仅保存在当前浏览器及账号下。清空网站数据或更换设备后需要重新导入。不要将个人资料包、个人离线版或试卷发到公开仓库。

## 本机使用和迁移

配套的 IELTS-Studio.html 已将程序、插画、释义和题库放入同一个文件中。用新版 Chrome 整页打开，允许保存网站数据。录音需麦克风权限，单词发音和基础热身依赖设备的英语语音包。从官方来源获取资料时需要联网。

访客记录保存在当前浏览器。清理浏览器、移动文件或更换浏览器前，从「个人设置 → 导出 JSON」保存学习记录。PDF、判分资料、页面标记与精读笔记、听力片段和口语转写等本机资料不随学习记录迁移，请另行保留原件。在新浏览器选择「恢复备份」合并。录音只在本地保存或随备份手动迁移。备份含个人笔记和录音，请勿上传到代码仓库。CSV 仅导出个人词汇，不含进度。

在启用云端同步的站点，登录后会返回「个人设置」。先核对两台设备的 GitHub 用户名是否一致，在保存过生词的浏览器选择「合并访客记录」，确认合并数量。看到「已同步」和最近成功的时间后，再从另一台设备点「立即同步」。如果仍显示「本机保存」，请继续使用 JSON 备份迁移。不要在共用电脑上合并其他人的访客记录。

## 本地开发

使用 Node.js 24 与 pnpm 11.25.0。从解压后的项目根目录执行。

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm dev
```

生产目录为 dist。用 pnpm offline 可重新生成 dist/IELTS-Studio.html。词典分片已包含在项目中，通常无需运行 scripts/lexicon.py。

## GitHub Pages 与云同步

1. 将项目根目录提交到独立仓库的 main 分支，保留 .github/workflows/pages.yml。在 Settings → Pages → Source 选择 GitHub Actions。手动执行 Deploy IELTS Studio，或推送一次 main。工作流会测试、打包、上传并发布 dist。参见 [GitHub Pages 工作流说明](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。
2. 需要自动同步时，在独立 Supabase 项目 SQL Editor 中执行 supabase/schema.sql。脚本创建 ielts_state 表，启用行级安全，将每条记录的访问权限限定给其所有者。使用测试账号验证跨账号无法读取或更新记录。参见 [行级安全文档](https://supabase.com/docs/guides/database/postgres/row-level-security)。
3. 将 Pages 实际站点地址（带仓库路径和末尾斜杠）填入 Supabase Auth 的 Site URL 和允许的 Redirect URLs。按 [GitHub 登录配置](https://supabase.com/docs/guides/auth/social-login/auth-github) 创建 GitHub OAuth App。GitHub 的 Authorization callback URL 填 Supabase 提供的回调地址。Client ID 和 Client Secret 仅在 Supabase 的 GitHub 提供商配置中填写。
4. 在 GitHub 仓库 Settings → Secrets and variables → Actions → Variables 下添加 VITE_SUPABASE_URL 和 VITE_SUPABASE_PUBLISHABLE_KEY，分别填写项目网址与 sb_publishable_ 开头的公开密钥。切勿填入管理员密钥、OAuth 私钥或数据库密码。重新运行构建。未配置时网页只用本机保存。双击本地文件始终只进入本机模式。
5. 在两个浏览器登录同一个账号。第一台添加词条，确认「已同步」，第二台回到前台或点击「立即同步」验证，再反向编辑。登录后可以手动合并该站点的访客记录。离线文件数据需通过 JSON 迁入。云端按账户保存进度和记录，恢复联网、回到前台及页面可见时定期重试。在两台设备离线编辑同一个词条或同一份作文草稿时，以较新的修改为准。避免在两台设备同时编辑同一内容或同时进行同一场测试。

## 学习材料与限制

- 3,000 个分级词条，其中 206 个配有双语例句、搭配、近义表达、词族及读写提示，个人词可按来源和听说读写分类。英汉查询索引超过 11 万条，包含短语和部分词形。中文释义经自动筛选与部分复核，生僻词、多义词或特殊用法请核对语境。
- 词典来自 [ECDICT](https://github.com/skywind3000/ECDICT)，MIT 许可见 public/lexicon-license.txt。等级是本站分类。图文练习与短测为独立练习材料。British Council 与 IELTS 材料链接到原站。
- 浏览器语音合成不等同于自然人录音。在听力「今日拓展」可打开原站收听自然英语，也可以载入本地音频进行变速和 A–B 循环练习，文件不会上传。没有启用付费 AI 服务或官方评分。
