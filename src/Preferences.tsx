import { useEffect, useState } from 'react'
import {
  Cloud,
  Download,
  Upload,
  Settings2,
  BookOpen,
  User,
  SlidersHorizontal,
  FileSpreadsheet,
  LogIn,
  RefreshCw,
  LogOut,
} from 'lucide-react'
import { cloud, loadState, type Store } from './store'
import { day, merge, validate, type State, type Plan } from './model'
import { download } from './words'
import { exportClips, importClips } from './Practice'
import type { LibProps } from './Library'
import { Dialog } from './ui'
import license from './license.txt?raw'
export default function Preferences({
  store,
  p,
  change,
  edit,
  account,
  loginFailed,
}: {
  store: Store
  p: LibProps
  change: (next: Plan) => void
  edit: () => void
  account: string
  loginFailed: boolean
}) {
  const { s, books, notify } = p
  const [form, modify] = useState(s.plan),
    [show, display] = useState(false)
  const [restore, set] = useState<{ state: State; clips: any[] } | null>(null),
    [busy, wait] = useState(false)
  const local = store.user === 'local'
  useEffect(() => modify(s.plan), [s.plan])
  async function full() {
    wait(true)
    try {
      const clips = await exportClips(store.user)
      download('IELTS-Studio-' + day() + '.json', JSON.stringify({ state: store.value, clips }))
    } catch {
      if (confirm('无法读取本地录音。仍要导出文字和学习记录吗？'))
        download('IELTS-text-' + day() + '.json', JSON.stringify({ state: store.value, clips: [] }))
    } finally {
      wait(false)
    }
  }
  function csv() {
    const rows = [
      ['单词', '中文', '音标', '例句', '译文', '搭配', '近义表达', '来源', '日期', '话题', '笔记'],
      ...books.mine.map((w) => [
        w.word,
        w.zh,
        w.phonetic,
        w.example,
        w.translation,
        w.collocation,
        w.synonym,
        w.source,
        day(w.added),
        w.topic,
        w.note,
      ]),
    ]
    download(
      '我的单词库-' + day() + '.csv',
      '\uFEFF' +
        rows
          .map((r) =>
            r
              .map(
                (v) =>
                  '"' +
                  String(v || '')
                    .replace(/^[\s]*[=+@-]/, (x) => "'" + x)
                    .replaceAll('"', '""') +
                  '"'
              )
              .join(',')
          )
          .join('\r\n'),
      'text/csv;charset=utf-8'
    )
  }
  async function verify(file?: File) {
    if (!file) return
    try {
      const backup = JSON.parse(await file.text())
      if (!validate(backup?.state) || !Array.isArray(backup.clips)) throw Error()
      set(backup)
    } catch {
      notify('无法读取，请使用本站导出的 JSON 备份。')
    }
  }
  async function apply() {
    if (!restore) return
    try {
      wait(true)
      if (restore.clips.length) await importClips(store.user, restore.clips)
      store.update((v) => merge(v, restore.state))
      notify('备份已合并，较新的修改会保留。')
    } catch {
      notify('恢复失败，请检查备份格式和可用存储空间。')
    } finally {
      wait(false)
      set(null)
    }
  }
  async function login() {
    if (!cloud) return
    try {
      const { error } = await cloud.auth.signInWithOAuth({
        provider: 'github',
        options: { redirectTo: location.origin + location.pathname.replace(/index\.html$/, '') },
      })
      if (error) throw error
    } catch {
      notify('登录暂时不可用，请检查网络与登录配置。')
    }
  }
  return (
    <>
      <div className="row spread pagehead">
        <h1>个人设置</h1>
        <button className="sub" onClick={edit}>
          <SlidersHorizontal />
          调整计划
        </button>
      </div>
      <div className="prefgrid">
        <section className="panel inset">
          <h3 className="row">
            <User />
            我的资料
          </h3>
          <label className="field">
            首页称呼
            <input
              placeholder="填写昵称（选填）"
              value={form.name}
              maxLength={18}
              onChange={(e) => modify({ ...form, name: e.target.value })}
            />
          </label>
          <div className="fields">
            <label className="field">
              雅思目标
              <select value={form.band} onChange={(e) => modify({ ...form, band: e.target.value })}>
                {Array.from({ length: 13 }, (_, i) => (3 + i * 0.5).toFixed(1)).map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label className="field">
              发音偏好
              <select value={form.accent} onChange={(e) => modify({ ...form, accent: e.target.value })}>
                <option value="en-GB">英式英语</option>
                <option value="en-US">美式英语</option>
              </select>
            </label>
          </div>
          <p className="hint">朗读和听写使用设备的英语语音。发音效果取决于浏览器和已安装的语音包。</p>
          <button className="primary" onClick={() => change({ ...form, name: form.name.trim() })}>
            <Settings2 />
            保存设置
          </button>
        </section>
        <section className="panel inset">
          <h3 className="row">
            <Cloud />
            账户与同步
          </h3>
          <p className="row wrap" role="status">
            <span className={store.status === '已同步' || local ? 'tag' : 'tag grey'}>{store.status}</span>
            {!local && account && <span style={{ overflowWrap: 'anywhere' }}>GitHub · @{account}</span>}
          </p>
          {cloud ? (
            local ? (
              <>
                {loginFailed && (
                  <p role="alert">GitHub 登录未完成。你仍在使用本机记录，请在同一浏览器中重新登录。</p>
                )}
                <p>
                  用同一个 GitHub
                  账号登录后，可在手机和电脑上继续学习。登录前的记录会保留在此浏览器，可在登录后选择合并。
                </p>
                <button className="primary" onClick={login}>
                  <LogIn />
                  使用 GitHub 登录
                </button>
              </>
            ) : (
              <>
                {store.lastSync > 0 && (
                  <p className="hint">上次同步成功于 {new Date(store.lastSync).toLocaleString('zh-CN')}</p>
                )}
                <p>
                  账号已连接。两库、笔记和训练记录会自动同步，口语录音、听力音频、PDF 和页面标记仅保存在本机。
                </p>
                <p className="hint">登录前添加的词仍留在此浏览器。确认账号后，可选择「合并访客记录」上传。</p>
                <div className="row wrap">
                  <button className="sub" onClick={store.sync}>
                    <RefreshCw />
                    立即同步
                  </button>
                  <button
                    className="sub"
                    onClick={async () => {
                      try {
                        set({ state: await loadState('local'), clips: await exportClips('local') })
                      } catch {
                        notify('无法读取本地记录')
                      }
                    }}
                  >
                    合并访客记录
                  </button>
                  <button
                    className="link"
                    onClick={async () => {
                      if (store.pending && !confirm('仍有未同步的修改。将在此设备保留，确认退出？')) return
                      try {
                        const { error } = await cloud!.auth.signOut({ scope: 'local' })
                        if (error) throw error
                      } catch {
                        notify('退出未完成，请检查网络后重试。')
                      }
                    }}
                  >
                    <LogOut />
                    退出登录
                  </button>
                </div>
              </>
            )
          ) : (
            <>
              <p>
                当前使用本机模式。词库和学习记录保存在此浏览器中。清理网站数据或更换浏览器前，请先导出备份。
              </p>
              <p className="hint">
                {location.protocol === 'file:'
                  ? '此文件可以离线使用。使用同一份文件打开可保留本机记录。'
                  : '此站点尚未连接云端。'}{' '}
                跨设备自动同步需要在部署时配置 Supabase 和 GitHub 登录。
              </p>
            </>
          )}
        </section>
        <section className="panel inset">
          <h3 className="row">
            <Download />
            数据与备份
          </h3>
          <p>
            备份包含个人词汇、练习进度、答题记录、笔记和本机口语录音。听力音频、判分资料、PDF
            与页内标记不随备份迁移。文件未经加密，请妥善保管。
          </p>
          <div className="row wrap">
            <button className="sub" disabled={busy} onClick={full}>
              <Download />
              导出 JSON
            </button>
            <label className="sub file">
              <Upload />
              恢复备份
              <input
                type="file"
                accept=".json,application/json"
                disabled={busy}
                onChange={(e) => {
                  verify(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </label>
            <button className="sub" onClick={csv}>
              <FileSpreadsheet />
              导出个人词库 CSV
            </button>
          </div>
        </section>
        <section className="panel inset">
          <h3 className="row">
            <BookOpen />
            学习资料
          </h3>
          <p>
            系统词库包含 {books.system.length.toLocaleString()}{' '}
            个备考词条。分级基于常用程度与学习用途。日常听读题为原创练习。真题训练按来源标注，练习结果不换算为雅思成绩。
          </p>
          <button className="link" onClick={() => display(true)}>
            查看词典来源与许可
          </button>
        </section>
      </div>
      {show && (
        <Dialog title="数据来源与许可" close={() => display(false)}>
          <pre>{license}</pre>
        </Dialog>
      )}
      {restore && (
        <Dialog title="合并学习记录" close={() => set(null)}>
          <p>
            将合并 {Object.values(restore.state.mine).filter((w) => !w.removed).length} 个个人词条、
            {restore.state.history.length} 条答题记录和 {restore.clips.length}{' '}
            条录音。相同记录按最近修改保留，备份中已有的删除标记也会生效。
          </p>
          <div className="actions">
            <button className="sub" onClick={() => set(null)}>
              取消
            </button>
            <button className="primary" disabled={busy} onClick={apply}>
              确认合并
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}
