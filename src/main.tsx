import { useState, useEffect, useReducer, useMemo, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  FolderOpen,
  LayoutDashboard,
  BookOpen,
  LibraryBig,
  NotebookPen,
  Headphones,
  Mic,
  PenLine,
  Timer,
  ChartNoAxesColumn,
  Settings,
  Search,
  Menu,
  X,
  Plus,
  CloudCheck,
  HardDrive,
  ChevronRight,
  GraduationCap,
  CloudOff,
  Check,
  ArrowRight,
  AlertCircle,
} from 'lucide-react'
import './styles.css'
import { Dashboard, Statistics, PlanDialog } from './Dashboard'
import { LibraryView, Setup, type LibProps, type Start } from './Library'
import Add, { type Seed } from './Add'
import Practice from './Practice'
import MaterialsCenter from './MaterialsCenter'
import { useLocalGrades } from './localGrading'
import { expireExams, nextExamDeadline } from './exam'
import './review.css'
import { importPack } from './pdfFiles'
import { indexedBook, attemptsOf, expireAttempts, type PracticeData } from './papers'
import Session from './Session'
import { Dialog, Say } from './ui'
import { Store, useAccount } from './store'
import { system, lookup } from './words'
import { day, progress, stats, uid, norm, libraryNames, type Resume, type Plan } from './model'
import type { Word, SessionConfig, Library, Mode, Attempt } from './types'
import Preferences from './Preferences'
const nav = [
  ['home', '今日学习', LayoutDashboard],
  ['words', '单词学习', LibraryBig],
  ['listening', '听力训练', Headphones],
  ['reading', '阅读训练', BookOpen],
  ['speaking', '口语训练', Mic],
  ['writing', '写作训练', PenLine],
  ['mock', '模拟考试', Timer],
  ['notes', '我的积累', NotebookPen],
  ['stats', '学习中心', ChartNoAxesColumn],
  ['materials', '资料中心', FolderOpen],
  ['settings', '个人设置', Settings],
] as const
const pageOf = () => nav.find(([k]) => k === location.hash.slice(1).split('/')[0])?.[0] || 'home'
type Page = (typeof nav)[number][0]
function SearchBox({ p, close }: { p: LibProps; close: () => void }) {
  const [q, query] = useState(''),
    [found, reveal] = useState<Partial<Word> | null>(null),
    [busy, wait] = useState(false)
  const list = (['mine', 'system'] as Library[]).flatMap((k) =>
    p.books[k]
      .filter((w) => norm(w.word).includes(norm(q)) || w.zh.includes(q.trim()))
      .sort((a, b) => a.word.length - b.word.length)
      .slice(0, 5)
      .map((w) => ({ k, w }))
  )
  useEffect(() => {
    reveal(null)
    wait(!!q.trim())
    if (!q.trim()) return
    let active = true
    const t = setTimeout(
      () =>
        lookup(q)
          .then((hit) => {
            if (active) reveal(hit)
          })
          .catch(() => {
            if (active) p.notify('查词资源加载失败')
          })
          .finally(() => {
            if (active) wait(false)
          }),
      200
    )
    return () => {
      active = false
      clearTimeout(t)
    }
  }, [q])
  return (
    <Dialog title="查词与搜索" close={close}>
      <div className="inputSearch">
        <Search />
        <input
          aria-label="查询内容"
          autoFocus
          placeholder="输入英文查词，或输入中文搜词库"
          value={q}
          onChange={(e) => query(e.target.value)}
        />
      </div>
      {q.trim() ? (
        <>
          <div className="lookup">
            {found?.zh ? (
              <>
                <div className="row">
                  <b className="english">{q.trim()}</b>
                  <Say word={q} notify={p.notify} />
                </div>
                <p>{found.zh}</p>
              </>
            ) : (
              <p className="hint">{busy ? '正在查找…' : '未匹配到完整释义，可手动补充。'}</p>
            )}
            {/[a-z]/i.test(q) && (
              <button
                className="link"
                onClick={() => {
                  close()
                  p.add({ word: q.trim(), source: '查词' })
                }}
              >
                <Plus />
                加入我的单词库
              </button>
            )}
          </div>
          {list.map(({ k, w }) => (
            <button
              key={k + w.id}
              className="searchhit"
              onClick={() => {
                close()
                if (!w.zh) p.add({ edit: w })
                else p.start(k, 'practice', [w], 'card')
              }}
            >
              <div className="row spread">
                <b>{w.word}</b>
                <span className="tag">{libraryNames[k]}</span>
              </div>
              <small>{w.zh || '待补释义'}</small>
            </button>
          ))}
        </>
      ) : (
        <p className="hint">可以查单词和短语，例如 sustainable、in terms of。</p>
      )}
    </Dialog>
  )
}
function Studio({ user, label, failed }: { user: string; label: string; failed: boolean }) {
  const [, render] = useReducer((n) => n + 1, 0)
  const [store] = useState(() => new Store(user, render))
  const [page, setPage] = useState<Page>(pageOf)
  const [menu, toggle] = useState(false),
    [search, find] = useState(false),
    [editing, edit] = useState(false)
  const [seed, add] = useState<Seed | null>(null),
    [deleting, del] = useState<Word | null>(null)
  const [message, setMessage] = useState(''),
    messageTimer = useRef(0)
  const [lib, setLib] = useState<Library>('system'),
    [config, enter] = useState<SessionConfig | null>(null)
  const [setup, configure] = useState<{ kind: 'practice' | 'test'; mode?: Mode; range?: Word[] } | null>(null)
  const [replace, askReplace] = useState<SessionConfig | null>(null)
  const device = useRef(uid())
  const s = store.value,
    update = store.update
  function notify(text: string) {
    setMessage(text)
    clearTimeout(messageTimer.current)
    messageTimer.current = window.setTimeout(() => setMessage(''), 3500)
  }
  useEffect(() => {
    store.start()
    const pull = () => {
      if (!document.hidden) {
        render()
        store.sync()
      }
    }
    const timer = setInterval(pull, 30000)
    window.addEventListener('online', pull)
    window.addEventListener('focus', pull)
    document.addEventListener('visibilitychange', pull)
    function change() {
      enter(null)
      toggle(false)
      setPage(pageOf())
      window.scrollTo(0, 0)
    }
    function keys(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'k' &&
        !document.querySelector('dialog[open]')
      ) {
        e.preventDefault()
        find(true)
      }
      if (e.key === 'Escape') toggle(false)
    }
    window.addEventListener('hashchange', change)
    window.addEventListener('keydown', keys)
    return () => {
      store.close()
      clearInterval(timer)
      window.removeEventListener('online', pull)
      window.removeEventListener('focus', pull)
      document.removeEventListener('visibilitychange', pull)
      window.removeEventListener('hashchange', change)
      window.removeEventListener('keydown', keys)
    }
  }, [])
  useEffect(() => {
    if (!config && ['home', 'words', 'stats', 'settings', 'notes', 'materials'].includes(page)) return
    let tick = Date.now()
    function record() {
      const now = Date.now(),
        dt = Math.round((now - tick) / 1000)
      tick = now
      if (dt > 0 && dt < 70 && store.ready) {
        const k = day() + ':' + device.current
        update((v) => ({ ...v, time: { ...v.time, [k]: (v.time[k] || 0) + dt } }))
      }
    }
    const timer = setInterval(() => {
      if (!document.hidden) record()
      else tick = Date.now()
    }, 30000)
    const watch = () => {
      if (document.hidden) record()
      else tick = Date.now()
    }
    document.addEventListener('visibilitychange', watch)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', watch)
      if (!document.hidden) record()
    }
  }, [page, config])
  useEffect(() => {
    try {
      localStorage.setItem('studio-accent', s.plan.accent)
    } catch {}
  }, [s.plan.accent])
  const books = useMemo(
    () => ({
      system,
      mine: Object.values(s.mine)
        .filter((w) => !w.removed)
        .sort((a, b) => (b.added || 0) - (a.added || 0)),
    }),
    [s.mine]
  )
  const seen = useMemo(() => progress(s.history), [s.history])
  function changePractice(make: (data: PracticeData) => PracticeData) {
    update((v) => {
      const patch = make(v.practice)
      return {
        ...v,
        practice: { ...v.practice, ...patch },
        clocks: {
          ...v.clocks,
          ...Object.fromEntries(
            Object.keys(patch).map((k) => ['p:' + k, Math.max(Date.now(), (v.clocks['p:' + k] || 0) + 1)])
          ),
        },
      }
    })
  }
  const save = (patch: PracticeData) => changePractice(() => patch)
  useLocalGrades(user, s.practice, changePractice, store.ready)
  const deadline = useMemo(
    () =>
      Math.min(
        nextExamDeadline(s.practice),
        ...attemptsOf(s.practice).map((a) => (!a.done && a.deadline) || Infinity)
      ),
    [s.practice]
  )
  useEffect(() => {
    if (!Number.isFinite(deadline) || !store.ready) return
    function expire() {
      if (Date.now() < deadline) return
      changePractice((data) => {
        const now = Date.now(),
          changes = expireAttempts(data, now)
        return { ...changes, ...expireExams({ ...data, ...changes }, now) }
      })
    }
    const timer = window.setTimeout(expire, Math.max(0, deadline - Date.now()) + 10)
    document.addEventListener('visibilitychange', expire)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', expire)
    }
  }, [deadline, store.ready, store])
  if (!store.ready) return <div className="loading">{store.status}</div>
  function go(k: string) {
    toggle(false)
    enter(null)
    if (location.hash !== '#' + k) location.hash = k
    setPage(pageOf())
    window.scrollTo(0, 0)
  }
  function showSession(next: SessionConfig) {
    const { words, pool, ...meta } = next,
      k = next.library
    const item: Resume = { ...meta, ids: words.map((w) => w.id) }
    const previous = store.value.resume[k]
    if (previous && previous.id !== next.id)
      try {
        localStorage.removeItem('ielts-session:' + previous.id)
      } catch {}
    update((v) => ({
      ...v,
      resume: { ...v.resume, [k]: item },
      clocks: { ...v.clocks, ['r:' + k]: Date.now() },
    }))
    setLib(k)
    enter(next)
    window.scrollTo(0, 0)
  }
  const start: Start = (library, kind, words, mode = 'card', seconds = 0) => {
    const ready = words.filter((w) => w.zh.trim())
    if (!ready.length) {
      notify('此范围没有可练习的词条，请先补充释义。')
      return
    }
    const next: SessionConfig = {
      id: uid(),
      library,
      kind,
      words: ready,
      pool: books[library],
      mode,
      seconds,
      group: s.plan.group,
      weak: Object.fromEntries(ready.map((w) => [w.id, seen[library][w.id]?.weak || []])),
    }
    if (s.resume[library]) askReplace(next)
    else showSession(next)
  }
  function resume(k: Library) {
    const r = s.resume[k]
    if (!r) return
    const map = new Map(books[k].map((w) => [w.id, w]))
    const words = r.ids.map((id) => map.get(id)).filter((w): w is Word => !!w?.zh)
    if (!words.length) {
      notify('这组词条已移除，请重新选择。')
      update((v) => ({
        ...v,
        resume: { ...v.resume, [k]: null },
        clocks: { ...v.clocks, ['r:' + k]: Date.now() },
      }))
      return
    }
    showSession({ ...r, words, pool: books[k] })
  }
  const learn = (k: Library) => {
    if (s.resume[k]) return resume(k)
    const r = stats(books[k], seen[k])
    const list = r.fresh.filter((w) => k === 'mine' || !s.plan.level || w.level === s.plan.level)
    const count = Math.min(s.plan.group, Math.max(0, s.plan[k] - r.todayNew) || s.plan.group)
    if (!list.length) {
      if (k === 'mine' && !books[k].length) add({})
      else notify('没有可学新词，请调整级别、补充释义或复习已学单词。')
      return
    }
    start(k, 'learn', list.slice(0, count))
  }
  function finish(arr: Attempt[]) {
    if (!config) return
    const { library: k, kind, words, mode } = config
    const retry = !store.value.resume[k]
    const report = {
      id: uid(),
      at: Date.now(),
      library: k,
      kind: retry ? ('practice' as const) : kind,
      mode,
      total: !retry && kind === 'test' ? words.length : arr.length,
      hits: arr.filter((a) => a.correct).length,
      wrong: [...new Set(arr.filter((a) => !a.correct).map((a) => a.wordId))],
    }
    update((v) => ({
      ...v,
      resume: { ...v.resume, [k]: null },
      clocks: { ...v.clocks, ['r:' + k]: Date.now() },
      reports: [...v.reports, report],
    }))
  }
  function saveWords(list: Word[]) {
    update((v) => {
      const mine = { ...v.mine }
      for (const w of list)
        mine[w.id] = { ...w, changed: Math.max(Date.now(), (mine[w.id]?.changed || 0) + 1) }
      return { ...v, mine }
    })
    add(null)
    notify(seed?.edit ? '修改已保存' : '已保存 ' + list.length + ' 项到我的单词库')
    if (page === 'words' && !config) setLib('mine')
  }
  function remove(w: Word) {
    update((v) => {
      const mine = {
        ...v.mine,
        [w.id]: { id: w.id, word: w.word, zh: '', removed: true, changed: Date.now() },
      }
      if (!v.resume.mine?.ids.includes(w.id)) return { ...v, mine }
      localStorage.removeItem('ielts-session:' + v.resume.mine.id)
      return {
        ...v,
        mine,
        resume: { ...v.resume, mine: null },
        practice: { ...v.practice, sessionmine: null },
        clocks: { ...v.clocks, 'p:sessionmine': Date.now(), 'r:mine': Date.now() },
      }
    })
    del(null)
    notify('已从个人词库移除')
  }
  const p: LibProps = {
    s,
    books,
    lib,
    setLib,
    seen,
    learn,
    resume,
    add,
    del,
    start,
    notify,
    setup: (kind, mode, range) => configure({ kind, mode, range }),
  }
  const plan = (next: Plan) => {
    update((v) => ({ ...v, plan: next, clocks: { ...v.clocks, plan: Date.now() } }))
    edit(false)
    notify('设置已保存')
  }
  const title = nav.find(([k]) => k === page)?.[1]
  const local = user === 'local'
  const active = config ? 'words' : page
  const [g1, g2, g3, g4] = [nav.slice(0, 2), nav.slice(2, 7), nav.slice(7, 10), nav.slice(10)]
  return (
    <div className="app">
      {menu && <button className="shade" aria-label="关闭菜单" onClick={() => toggle(false)} />}
      <aside className={'rail ' + (menu ? 'shown' : '')}>
        <button className="brand row" onClick={() => go('home')}>
          <span className="brandLogo">
            <BookOpen size={25} strokeWidth={2.3} />
          </span>
          <strong>
            IELTS <span>Studio</span>
          </strong>
        </button>
        <nav>
          {[g1, g2, g3, g4].map((group, i) => (
            <div className={'navGroup group' + i} key={i}>
              {i > 0 && i < 3 && <div className="navLabel">{i === 1 ? '专项训练' : '学习管理'}</div>}
              {group.map(([k, label, Icon]) => (
                <button
                  key={k}
                  className={'navItem ' + (active === k ? 'selected' : '')}
                  onClick={() => go(k)}
                  aria-current={active === k ? 'page' : undefined}
                >
                  <Icon />
                  {label}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <button className="profile row" onClick={() => go('settings')}>
          <span className="avatar">{s.plan.name ? s.plan.name[0].toUpperCase() : <GraduationCap />}</span>
          <div>
            <strong>{s.plan.name || '我的账户'}</strong>
            <small>学术类 · 目标 {s.plan.band}</small>
          </div>
          <ChevronRight size={15} />
        </button>
      </aside>
      <div className="surface">
        <header>
          <div className="topin row spread">
            <div className="row">
              <button className="icon mobile" aria-label="打开导航" onClick={() => toggle(!menu)}>
                {menu ? <X /> : <Menu />}
              </button>
              <b>{config ? libraryNames[config.library] : title}</b>
            </div>
            <div className="row toolbar">
              <button className="lookupBtn row" aria-label="搜索单词" onClick={() => find(true)}>
                <Search />
                <span>搜索单词或短语</span>
                <kbd>⌘ K</kbd>
              </button>
              <button className="saveState row" onClick={() => go('settings')}>
                {local ? <HardDrive /> : store.status === '已同步' ? <CloudCheck /> : <CloudOff />}
                <span>{store.status}</span>
              </button>
              <button className="primary addTop" onClick={() => add({})}>
                <Plus />
                添加单词
              </button>
            </div>
          </div>
        </header>
        <main>
          {config ? (
            <Session
              key={config.id}
              config={config}
              notify={notify}
              exit={() => {
                if (!store.value.resume[config.library]) go('words')
                else {
                  enter(null)
                  window.scrollTo(0, 0)
                }
              }}
              onAnswer={(a) =>
                update((v) =>
                  v.history.some((x) => x.id === a.id) ? v : { ...v, history: [...v.history, a] }
                )
              }
              onFinish={finish}
              snapshot={s.practice['session' + config.library]}
              onSnapshot={(raw) => save({ ['session' + config.library]: raw })}
            />
          ) : page === 'home' ? (
            <Dashboard owner={user} p={p} go={go} edit={() => edit(true)} />
          ) : page === 'stats' ? (
            <Statistics p={p} go={go} edit={() => edit(true)} />
          ) : page === 'words' ? (
            <LibraryView key={lib} {...p} />
          ) : page === 'materials' ? (
            <MaterialsCenter
              owner={user}
              data={s.practice}
              notify={notify}
              addWord={(word, example, source) => add({ word, example, source })}
            />
          ) : page === 'settings' ? (
            <Preferences
              store={store}
              p={p}
              change={plan}
              edit={() => edit(true)}
              account={label}
              loginFailed={failed}
            />
          ) : (
            <Practice
              changePractice={changePractice}
              key={page + user}
              page={page}
              userKey={user}
              data={s.practice}
              save={save}
              notify={notify}
              addWord={(word, example, source) => add({ word, example, source })}
              accent={s.plan.accent}
            />
          )}
        </main>
      </div>
      {editing && <PlanDialog initial={s.plan} close={() => edit(false)} save={plan} />}
      {search && <SearchBox p={p} close={() => find(false)} />}
      {seed && <Add mine={books.mine} seed={seed} save={saveWords} close={() => add(null)} notify={notify} />}
      {setup && <Setup p={p} {...setup} close={() => configure(null)} />}
      {replace && (
        <Dialog title="上次练习还没完成" close={() => askReplace(null)}>
          <p>
            {libraryNames[replace.library]}
            有一组未完成的练习。开始新练习会替换这组进度，已提交的答题记录仍然保留。
          </p>
          <div className="actions">
            <button
              className="sub"
              onClick={() => {
                askReplace(null)
                resume(replace.library)
              }}
            >
              继续上次
            </button>
            <button
              className="primary"
              onClick={() => {
                showSession(replace)
                askReplace(null)
              }}
            >
              开始新练习
              <ArrowRight />
            </button>
          </div>
        </Dialog>
      )}
      {deleting && (
        <Dialog title="删除个人单词" close={() => del(null)}>
          <p>
            从我的单词库移除「{deleting.word}」？
            {s.resume.mine?.ids.includes(deleting.id) && '包含此词的未完成练习也将结束。'}
            系统单词库和历史答题记录会保留。
          </p>
          <div className="actions">
            <button className="sub" onClick={() => del(null)}>
              取消
            </button>
            <button className="primary delete" onClick={() => remove(deleting)}>
              确认删除
            </button>
          </div>
        </Dialog>
      )}
      {store.status.includes('保存失败') && (
        <div className="alert">
          <AlertCircle />
          {store.status}
        </div>
      )}
      {message && (
        <div className="toast row" role="status">
          <Check size={17} />
          {message}
        </div>
      )}
    </div>
  )
}
function App() {
  const account = useAccount()
  return account ? (
    <Studio user={account.id} key={account.id} label={account.label} failed={account.failed} />
  ) : (
    <div className="loading">正在加载学习记录…</div>
  )
}
// A personal offline copy can include a data-only pack. The public build and
// ordinary offline export never contain personal papers or grading keys.
async function boot() {
  const root = document.getElementById('root')!
  if (location.protocol === 'file:' && document.querySelector('script[data-local-pack]')) {
    const blocks = document.querySelectorAll<HTMLScriptElement>('script[data-local-pack]')
    const flag = 'studio-pack:' + location.pathname
    try {
      if (!localStorage.getItem(flag)) {
        const report = (s: string) => {
          root.textContent = s
        }
        root.className = 'loading'
        report('正在准备本机学习资料…')
        const chunks: Blob[] = []
        for (const block of blocks) {
          const raw = atob(block.textContent || '')
          const bytes = new Uint8Array(raw.length)
          for (let n = 0; n < bytes.length; n++) bytes[n] = raw.charCodeAt(n)
          chunks.push(new Blob([bytes]))
          block.remove()
          if (chunks.length % 8 === 0) await new Promise((resolve) => setTimeout(resolve, 0))
        }
        await importPack('local', new Blob(chunks), report)
        localStorage.setItem(flag, '1')
      }
    } catch (err) {
      alert('自动导入未完成，请在「真题训练」里选择个人资料包。' + (err instanceof Error ? err.message : ''))
    } finally {
      for (const block of blocks) block.remove()
      root.className = ''
      root.textContent = ''
    }
    if (!location.hash) {
      const book = blocks[0].dataset.localPack || ''
      location.hash = indexedBook(book) ? 'reading/papers/' + book : 'listening/papers'
    }
  }
  createRoot(root).render(<App />)
}
void boot()
