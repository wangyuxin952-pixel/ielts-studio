# IELTS Studio · 我的雅思自习室

一套中文界面的雅思 A 类学习工具。使用 React、TypeScript 和 Vite，界面适配手机与电脑。网站没有预填的学习成绩。

[打开雅思自习室](https://wangyuxin952-pixel.github.io/ielts-studio/)

## 日常使用

1. 打开首页，在「调整计划」中设置两库各自的每日新词目标和分组大小。可以隐藏任务、重新排序或只学某一级。进入「个人设置」可以更改首页称呼、分数目标与口音偏好。
2. 点击「添加单词」，每行输入一个英文单词或短语。检查中文释义，可以展开补充搭配、笔记、例句、近义表达。没有释义的词保存到「待补释义」，填写后才进入学习。
3. 在「单词学习」中选择系统或个人词库。两库重名词条独立保存。看词先回忆，翻卡自评，再做一轮应用题。卡片上的 1–4 键可快速自评。在任一页面按 ⌘ K 或 Ctrl K 可查词。
4. 首次答错或模糊的词次日再复习，之后按表现分配 3、7、14、30 天的间隔。错题按能力保留，复习会优先训练薄弱题型。仅有例句或搭配的词可练语境填空，仅有近义表达的词可练同义替换。测验交卷后展示答案。
5. 在听读专项中选词加入个人词库，提交后查看原文依据、标记错因。在「我的积累」中管理笔记、重练错题。口语支持录音、回放、下载，写作支持计时、自动记住草稿和版本对照。模拟考试使用站内原创短题，成绩仅用于自测。
6. 学习中心展示当日、近 7 天及近 30 天的数据。学习时长按练习页实际在前台停留时间估算。词义卡以自评统计，其余练习按答案统计。隔日首次答对率只计算对应词初学之后、统计期内第一次再答的结果。

## 本机使用和迁移

配套的 IELTS-Studio.html 已将程序、插画、释义和题库放入同一个文件中。用新版 Chrome 整页打开，允许保存网站数据。录音需麦克风权限，语音合成依赖设备的英语语音包。外部学习材料需联网。

访客记录保存在当前浏览器。清理浏览器、移动文件或更换浏览器前，从「个人设置 → 导出 JSON」保存完整备份。在新浏览器选择「恢复备份」合并。录音只在本地保存或随备份手动迁移。备份含个人笔记和录音，请勿上传到代码仓库。CSV 仅导出个人词汇，不含进度。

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

- 3,000 个分级词条，初版中 100 个配有原创双语例句、搭配和语境近义表达。英汉查询索引超过 11 万条，包含短语和部分词形。中文释义经自动筛选与部分复核，生僻词、多义词或特殊用法请核对语境。
- 词典来自 [ECDICT](https://github.com/skywind3000/ECDICT)，MIT 许可见 public/lexicon-license.txt。等级是本站分类。图文练习与短测为独立练习材料。British Council 与 IELTS 材料链接到原站。
- 浏览器语音合成不等同于自然人录音。在听力「今日拓展」可打开原站收听自然英语，也可以载入本地音频进行变速和 A–B 循环练习，文件不会上传。没有启用付费 AI 服务或官方评分。
