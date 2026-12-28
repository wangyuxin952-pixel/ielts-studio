import { useMemo, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  CopyPlus,
  Headphones,
  Keyboard,
  Languages,
  Layers3,
  NotebookPen,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SpellCheck,
  Target,
  Trash2,
  Waypoints,
  ArrowLeftRight,
} from 'lucide-react'
import type { Word, Library, SessionConfig, Mode } from './types'
import {
  day,
  offset,
  libraryNames,
  modeNames,
  norm,
  percent,
  shuffled,
  type State,
  type Progress,
  stats,
} from './model'
import { Say, Dialog, Switch } from './ui'
import { supportsMode } from './Session'
import type { Seed } from './Add'
import { hasContext, matchesTag, skillText, skillLabels, wordSkills, sourcesOf } from './wordTags'
export type Collections = Record<Library, Word[]>
export type Start = (
  lib: Library,
  kind: SessionConfig['kind'],
  words: Word[],
  mode?: Mode,
  seconds?: number
) => void
export type LibProps = {
  s: State
  books: Collections
  lib: Library
  setLib: (k: Library) => void
  seen: Record<Library, Record<string, Progress>>
  start: Start
  add: (seed: Seed) => void
  del: (w: Word) => void
  notify: (s: string) => void
  learn: (k: Library) => void
  resume: (k: Library) => void
  setup: (kind: 'practice' | 'test', mode?: Mode, range?: Word[]) => void
}
const modes = [
  ['card', Layers3, '翻卡回忆释义'],
  ['meaning', Languages, '看英文选中文'],
  ['english', ArrowLeftRight, '看释义选英文'],
  ['spell', Keyboard, '根据提示拼写'],
  ['listen', Headphones, '听发音写单词'],
  ['cloze', SpellCheck, '在语境中应用'],
  ['synonym', Waypoints, '找出近义表达'],
  ['mixed', Target, '多种题型轮换'],
] as const
export function LibraryView(p: LibProps) {
  const { s, books, lib, setLib, seen, start, add, del, notify, learn, resume, setup } = p
  const words = books[lib],
    info = seen[lib],
    mine = lib === 'mine'
  const [filter, change] = useState({
    query: '',
    status: '',
    level: '',
    topic: '',
    source: '',
    skill: '',
    context: '',
    time: '',
    date: day(),
    sort: '',
    page: 0,
  })
  const [detail, inspect] = useState<Word | null>(null)
  const [tab, setTab] = useState<'list' | 'practice' | 'report'>('list')
  const apply = (v: Partial<typeof filter>) => change({ ...filter, page: 0, ...v })
  const filtered = useMemo(
    () =>
      words
        .filter((w) => {
          const r = info[w.id],
            d = w.added ? day(w.added) : ''
          return (
            (!filter.query ||
              norm(
                [w.word, w.zh, w.note, w.collocation, w.synonym, w.derivatives, w.source].join(' ')
              ).includes(norm(filter.query))) &&
            (!filter.level || w.level === Number(filter.level)) &&
            (!filter.topic || w.topic === filter.topic) &&
            matchesTag(w, filter.skill, filter.source) &&
            (!filter.context || hasContext(w)) &&
            (!filter.time ||
              (filter.time === 'date' ? d === filter.date : d >= offset(1 - Number(filter.time)))) &&
            (!filter.status ||
              (
                {
                  new: !r && !!w.zh,
                  learned: !!r,
                  due: r?.due <= day(),
                  error: !!r?.errors,
                  weak: !!r?.weak.length,
                  mastered: r?.rank >= 3 && !r?.weak.length,
                  pending: !w.zh,
                } as Record<string, boolean>
              )[filter.status])
          )
        })
        .sort((a, b) =>
          filter.sort === 'error'
            ? (info[b.id]?.errors || 0) - (info[a.id]?.errors || 0)
            : filter.sort === 'az'
              ? a.word.localeCompare(b.word)
              : 0
        ),
    [words, info, filter]
  )
  const result = stats(words, info),
    count = result.studied.length
  const page = Math.min(filter.page, Math.max(0, Math.ceil(filtered.length / 25) - 1))
  const range = filtered.slice(page * 25, (page + 1) * 25)
  const report = s.reports
    .filter((r) => r.library === lib)
    .slice()
    .reverse()
  const all = (key: 'source' | 'topic') =>
    Array.from(
      new Set(
        key === 'source'
          ? words.flatMap((w) => sourcesOf(w.source || '自主添加'))
          : words.map((w) => w.topic).filter(Boolean)
      )
    )
      .sort()
      .map((v) => <option key={v}>{v}</option>)
  const read = (item: Word) => {
    inspect(null)
    start(lib, 'practice', [item], 'card')
  }
  return (
    <>
      <div className="pagehead row spread">
        <h1>单词学习</h1>
        <div className="row wrap">
          <button className="sub" onClick={() => setup('test')}>
            <ClipboardList />
            单词测试
          </button>
          <button className="primary" onClick={() => setup('practice', 'mixed')}>
            <Target />
            混合练习
          </button>
        </div>
      </div>
      <Switch lib={lib} change={setLib} />
      <div className={'summary panel ' + lib}>
        <div className="row wrap">
          <Cover lib={lib} />
          <div>
            <h2>{libraryNames[lib]}</h2>
            <div className="muted">
              {mine ? '按添加时间排列，保留你的例句和笔记' : '雅思学术类 · 常用词汇分级学习'}
            </div>
          </div>
        </div>
        <div className="numbers">
          {[
            [words.length, '词汇总量'],
            [count, '已学习'],
            [result.mastered, '已掌握'],
            [result.due.length, '待复习'],
          ].map(([n, l]) => (
            <div key={l}>
              <strong>{n}</strong>
              {l}
            </div>
          ))}
        </div>
        <div className="row wrap">
          {s.resume[lib] && (
            <button className="sub" onClick={() => resume(lib)}>
              继续上次
            </button>
          )}
          <button
            className="sub"
            onClick={() =>
              result.due.length
                ? start(lib, 'review', result.due.slice(0, s.plan.group))
                : count
                  ? start(lib, 'review', shuffled(result.studied).slice(0, s.plan.group))
                  : notify('还没有已学词汇，先学一组新词吧。')
            }
          >
            <RefreshCw />
            {result.due.length ? '今日复习' : '自由复习'}
          </button>
          <button className="primary" onClick={() => learn(lib)}>
            {mine && !words.length ? '录入新词' : '学习新词'}
            <ArrowRight />
          </button>
        </div>
      </div>
      <div className="tabs">
        {(['list', 'practice', 'report'] as const).map((k, i) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {['词库列表', '专项练习', '学习记录'][i]}
          </button>
        ))}
      </div>
      {tab === 'list' && (
        <>
          <div className="filters row wrap">
            <div className="inputSearch">
              <Search />
              <input
                aria-label="搜索词库"
                placeholder="查找词义、搭配或笔记"
                value={filter.query}
                onChange={(e) => apply({ query: e.target.value })}
              />
            </div>
            {mine ? (
              <>
                <select
                  aria-label="添加时间"
                  value={filter.time}
                  onChange={(e) => apply({ time: e.target.value })}
                >
                  <option value="">全部日期</option>
                  <option value="1">今天</option>
                  <option value="7">近 7 天</option>
                  <option value="30">近 30 天</option>
                  <option value="date">指定日期</option>
                </select>
                {filter.time === 'date' && (
                  <input
                    aria-label="指定日期"
                    type="date"
                    value={filter.date}
                    onChange={(e) => apply({ date: e.target.value })}
                  />
                )}
                <select
                  aria-label="来源"
                  value={filter.source}
                  onChange={(e) => apply({ source: e.target.value })}
                >
                  <option value="">所有来源</option>
                  {all('source')}
                </select>
                <select
                  aria-label="练习分类"
                  value={filter.skill}
                  onChange={(e) => apply({ skill: e.target.value })}
                >
                  <option value="">全部分类</option>
                  {wordSkills.map((skill) => (
                    <option key={skill} value={skill}>
                      {skillLabels[skill]}
                    </option>
                  ))}
                  <option value="none">未分类</option>
                </select>
              </>
            ) : (
              <select
                aria-label="分级"
                value={filter.level}
                onChange={(e) => apply({ level: e.target.value })}
              >
                <option value="">全部级别</option>
                {[1, 2, 3, 4, 5].map((v) => (
                  <option key={v} value={v}>
                    Level {v}
                  </option>
                ))}
              </select>
            )}
            <select
              aria-label="例句与用法"
              value={filter.context}
              onChange={(e) => apply({ context: e.target.value })}
            >
              <option value="">全部词条</option>
              <option value="complete">含例句与读写提示</option>
            </select>
            <select aria-label="话题" value={filter.topic} onChange={(e) => apply({ topic: e.target.value })}>
              <option value="">全部话题</option>
              {all('topic')}
            </select>
            <select
              aria-label="学习状态"
              value={filter.status}
              onChange={(e) => apply({ status: e.target.value })}
            >
              <option value="">全部状态</option>
              {Object.entries({
                new: '未学习',
                learned: '已学习',
                due: '今日复习',
                mastered: '已掌握',
                weak: '薄弱词',
                error: '错过的词',
                pending: '待补释义',
              }).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <select aria-label="排序" value={filter.sort} onChange={(e) => apply({ sort: e.target.value })}>
              <option value="">默认排序</option>
              <option value="error">错误次数</option>
              <option value="az">A – Z</option>
            </select>
          </div>
          <div className="row spread matches">
            <span>共 {filtered.length.toLocaleString()} 项</span>
            {!!filtered.length && (
              <div className="row">
                <button
                  className="link"
                  onClick={() => start(lib, 'learn', filtered.filter((w) => w.zh).slice(0, s.plan.group))}
                >
                  学习此范围
                </button>
                <button className="link" onClick={() => setup('test', 'mixed', filtered)}>
                  按筛选测试
                </button>
              </div>
            )}
          </div>
          <div className="panel wordlist">
            {range.map((w, i) => {
              const r = info[w.id]
              return (
                <div key={w.id} className="wordrow">
                  <div className="row">
                    <span className="serial">{1 + page * 25 + i}</span>
                    <button className="word" onClick={() => inspect(w)}>
                      {w.word}
                    </button>
                    <Say word={w.word} notify={notify} />
                  </div>
                  <button className="def" onClick={() => inspect(w)}>
                    {w.zh || '待补充释义'}
                    <small>
                      {mine
                        ? [w.added ? day(w.added) : '', skillText(w), w.source || '自主添加']
                            .filter(Boolean)
                            .join(' · ')
                        : 'Level ' + w.level + ' · ' + w.topic}
                      {r ? ' · 错 ' + r.errors + ' 次' : ''}
                    </small>
                  </button>
                  <div className="row end">
                    <span className={'tag ' + (!r ? 'grey' : '')}>
                      {!r
                        ? '未学习'
                        : r.due <= day()
                          ? '待复习'
                          : r.weak.length
                            ? '需加强'
                            : r.rank >= 3
                              ? '已掌握'
                              : '已学习'}
                    </span>
                    {mine ? (
                      <>
                        <button
                          className="icon"
                          aria-label={'编辑 ' + w.word}
                          onClick={() => add({ edit: w })}
                        >
                          <Pencil />
                        </button>
                        <button className="icon danger" aria-label={'删除 ' + w.word} onClick={() => del(w)}>
                          <Trash2 />
                        </button>
                      </>
                    ) : (
                      <button className="icon" onClick={() => inspect(w)} aria-label={'查看 ' + w.word}>
                        <ChevronRight />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
            {!filtered.length && (
              <div className="blank">
                <NotebookPen />
                <h3>{!words.length ? '从今天遇到的第一个单词开始' : '没有符合条件的词条'}</h3>
                {!words.length && (
                  <>
                    <p>输入英文，自动查出中文。一次可以添加多个词或短语。</p>
                    <button className="primary" onClick={() => add({})}>
                      <Plus />
                      添加单词
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
          {!!filtered.length && (
            <div className="pager row">
              <button
                className="icon"
                aria-label="上一页"
                disabled={!page}
                onClick={() => apply({ page: page - 1 })}
              >
                <ChevronLeft />
              </button>{' '}
              {page + 1} / {Math.ceil(filtered.length / 25)}{' '}
              <button
                className="icon"
                aria-label="下一页"
                disabled={(page + 1) * 25 >= filtered.length}
                onClick={() => apply({ page: page + 1 })}
              >
                <ChevronRight />
              </button>
            </div>
          )}
        </>
      )}
      {tab === 'practice' && (
        <div className="modemap">
          {modes.map(([k, Icon, desc]) => (
            <button key={k} className="panel mode" onClick={() => setup('practice', k)}>
              <Icon />
              <h3>{modeNames[k]}</h3>
              <div>{desc}</div>
            </button>
          ))}
        </div>
      )}
      {tab === 'report' && (
        <div className="panel wordlist">
          {!report.length && (
            <div className="blank">
              <CheckCircle2 />
              完成一组练习后，这里会显示你的记录。
            </div>
          )}
          {report.map((r) => (
            <div key={r.id} className="row spread report wrap">
              <div>
                <b>
                  {{ learn: '新词学习', review: '单词复习', practice: '专项练习', test: '单词测试' }[r.kind]}{' '}
                  · {modeNames[r.mode]}
                </b>
                <small>{new Date(r.at).toLocaleString('zh-CN')}</small>
              </div>
              <div>
                {r.hits} / {r.total} · {percent(r.hits, r.total)}%
              </div>
              {r.wrong.length > 0 && (
                <button
                  className="link"
                  onClick={() =>
                    start(
                      lib,
                      'practice',
                      words.filter((w) => r.wrong.includes(w.id)),
                      'mixed'
                    )
                  }
                >
                  重练错词
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {detail && (
        <Dialog title={libraryNames[lib]} close={() => inspect(null)}>
          <div className="row">
            <h1 className="english">{detail.word}</h1>
            <Say word={detail.word} notify={notify} />
          </div>
          <div className="muted">{detail.phonetic && '/' + detail.phonetic + '/'}</div>
          <p>{detail.zh || '待补释义'}</p>
          <div className="detail">
            {mine && (
              <p>
                <b>分类</b>
                {skillText(detail) || '未分类'}
              </p>
            )}
            {(
              [
                ['collocation', '搭配'],
                ['example', '例句'],
                ['translation', '句意'],
                ['synonym', '近义表达'],
                ['derivatives', '词族与派生'],
                ['usage', '读写提示'],
                ['note', '笔记'],
                ['source', '来源'],
              ] as const
            ).map(
              ([k, l]) =>
                detail[k] && (
                  <p key={k}>
                    <b>{l}</b>
                    {detail[k]}
                  </p>
                )
            )}
          </div>
          {info[detail.id] && (
            <p className="hint">
              答题 {info[detail.id].times} 次 · 计划复习 {info[detail.id].due}
            </p>
          )}
          <div className="actions">
            <button
              className="sub"
              onClick={() => {
                inspect(null)
                add(mine ? { edit: detail } : { word: detail.word, source: '系统词库' })
              }}
            >
              <CopyPlus />
              {mine ? '编辑单词' : '存入我的词库'}
            </button>
            <button className="primary" onClick={() => read(detail)}>
              <BookOpen />
              练一练
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}
export function Setup({
  p,
  kind,
  mode: initial,
  range,
  close,
}: {
  p: LibProps
  kind: 'test' | 'practice'
  mode?: Mode
  range?: Word[]
  close: () => void
}) {
  const [lib, choose] = useState(p.lib),
    [scope, set] = useState(range ? 'filter' : 'all'),
    [count, num] = useState(10),
    [time, limit] = useState(0),
    [mode, pick] = useState<Mode>(initial || 'mixed'),
    [date, when] = useState(day())
  const list = (scope === 'filter' && range ? range : p.books[lib]).filter((w) => {
    const r = p.seen[lib][w.id]
    if (!w.zh || !supportsMode(w, mode)) return false
    if (scope === 'day' || scope === 'week' || scope === 'date') {
      const start = scope === 'date' ? date : offset(scope === 'day' ? 0 : -6)
      const d = lib === 'mine' ? w.added : r?.first
      return !!d && day(d) >= start && day(d) <= (scope === 'date' ? date : day())
    }
    if (scope === 'learned') return !!r
    if (scope === 'wrong') return !!r?.errors
    if (scope === 'weak') return !!r?.weak.length
    return true
  })
  const test = kind === 'test'
  return (
    <Dialog title={test ? '单词测试' : '专项练习'} close={close}>
      <Switch
        lib={lib}
        change={(k) => {
          choose(k)
          set('all')
        }}
      />
      <label className="field">
        练习范围
        <select value={scope} onChange={(e) => set(e.target.value)}>
          {range && lib === p.lib && <option value="filter">已筛选的词条</option>}
          <option value="all">整个词库</option>
          <option value="learned">全部已学</option>
          <option value="wrong">历史错词</option>
          <option value="weak">薄弱词</option>
          {[
            ['day', '今天'],
            ['week', '近 7 天'],
            ['date', '指定日期'],
          ].map(([v, t]) => (
            <option key={v} value={v}>
              {t}
              {lib === 'mine' ? '新增' : '初学'}
            </option>
          ))}
        </select>
      </label>
      {scope === 'date' && <input type="date" value={date} onChange={(e) => when(e.target.value)} />}
      <label className="field">
        题型
        <select value={mode} onChange={(e) => pick(e.target.value as Mode)}>
          {modes
            .filter(([m]) => !test || m !== 'card')
            .map(([m]) => (
              <option key={m} value={m}>
                {modeNames[m]}
              </option>
            ))}
        </select>
      </label>
      <div className="fields">
        <label className="field">
          数量
          <input
            type="number"
            value={count || ''}
            min={1}
            max={500}
            onChange={(e) => num(Math.max(0, Math.min(500, Math.trunc(+e.target.value))))}
          />
        </label>
        {test && (
          <label className="field">
            时间
            <select value={time} onChange={(e) => limit(+e.target.value)}>
              {[0, 1, 3, 5, 10, 15, 30, 60].map((n) => (
                <option key={n} value={n}>
                  {n ? n + ' 分钟' : '不限时'}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <p className="hint">
        {list.length
          ? '此范围可用 ' +
            list.length +
            ' 词，随机抽取 ' +
            Math.min(count, list.length) +
            ' 词。' +
            (test ? '交卷后揭晓答案。' : '每题即时反馈。')
          : '此范围暂无可用词条。' +
            (mode === 'cloze'
              ? '请补充含该词的原句或搭配。'
              : mode === 'synonym'
                ? '请补充近义表达。'
                : '可以切换范围或先添加单词。')}
      </p>
      <div className="actions">
        <button className="sub" onClick={close}>
          取消
        </button>
        <button
          className="primary"
          disabled={!count || !list.length}
          onClick={() => {
            close()
            p.start(lib, kind, shuffled(list).slice(0, count), mode, time * 60)
          }}
        >
          {test ? '开始测试' : '开始练习'}
          <ArrowRight />
        </button>
      </div>
    </Dialog>
  )
}
export function Cover({ lib }: { lib: Library }) {
  return (
    <div className={'cover ' + lib} aria-hidden="true">
      <div>{lib === 'mine' ? <NotebookPen /> : <BookOpen />}</div>
    </div>
  )
}
