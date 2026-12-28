import { useEffect, useState } from 'react'
import { Check, Plus, Trash2, ChevronDown, ChevronUp } from 'lucide-react'
import type { Word, WordSkill } from './types'
import { wordSkills, skillLabels, skillsOf, mergeSources } from './wordTags'
import './wordTags.css'
import { lookup } from './words'
import { norm } from './model'
import { Dialog, Say } from './ui'

export type Seed = { word?: string; source?: string; skills?: WordSkill[]; example?: string; edit?: Word }
type Props = {
  seed: Seed
  mine: Word[]
  save: (words: Word[]) => void
  close: () => void
  notify: (s: string) => void
}
const combine = (a?: string, b?: string) => (!a ? b : !b || a.includes(b) ? a : a + ' / ' + b)
export default function Add({ mine, seed, save, close, notify }: Props) {
  const [text, set] = useState(seed.edit?.word || seed.word || '')
  const [src, setSrc] = useState(seed.edit?.source || seed.source || '自主添加')
  const [chosen, selectSkills] = useState<WordSkill[] | undefined>(seed.edit?.skills ?? seed.skills)
  const tags = skillsOf({ source: src, skills: chosen })
  const [rows, show] = useState<Word[]>([])
  const [waiting, wait] = useState(false)
  const [open, expand] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const seen = new Set<string>()
    const terms = text
      .split(/[\n,，;；]+/)
      .map((s) => s.trim())
      .filter((s) => {
        if (!s || seen.has(norm(s))) return false
        seen.add(norm(s))
        return true
      })
    show([])
    setError('')
    wait(!!terms.length)
    if (!terms.length) return
    if (terms.length > 200 || terms.some((s) => s.length > 120)) {
      setError('每次最多 200 项，每个单词或短语最多 120 个字符。')
      wait(false)
      return
    }
    const timer = setTimeout(
      async () => {
        let failed = false
        const found = await Promise.all(
          terms.map(async (word) => {
            const item = mine.find((w) => norm(w.word) === norm(word))
            const hit = await lookup(word).catch(() => {
              failed = true
              return {} as Partial<Word>
            })
            const w: Word = {
              id: 'personal:' + norm(word),
              word,
              zh: '',
              ...hit,
              ...item,
              added: item?.added || Date.now(),
            }
            if (seed.example && norm(word) === norm(seed.word || '') && !seed.edit) {
              if (w.example && item && w.example !== seed.example) w.note = combine(w.note, w.example)
              if (w.example !== seed.example) w.translation = ''
              w.example = seed.example
            }
            return w
          })
        )
        if (active) {
          show(found)
          wait(false)
          expand(found.length === 1 ? found[0].id : '')
          if (failed) setError('部分词典数据未能加载，可填写释义或稍后补充。')
        }
      },
      seed.edit ? 0 : 240
    )
    return () => {
      clearTimeout(timer)
      active = false
    }
  }, [text])
  const update = (w: Word, patch: Partial<Word>) =>
    show((list) => list.map((v) => (v.id === w.id ? { ...v, ...patch } : v)))
  const submit = () => {
    if (!rows.length || waiting) return
    save(
      rows.map((w) => ({
        ...w,
        zh: w.zh.trim(),
        source: mergeSources(seed.edit ? undefined : w.source, src),
        skills: seed.edit ? tags : Array.from(new Set([...skillsOf(w), ...tags])),
      }))
    )
  }
  const known = rows.filter((w) => mine.some((m) => m.id === w.id)).length
  return (
    <Dialog title={seed.edit ? '编辑我的单词' : '添加到我的单词库'} close={close} wide>
      {!seed.edit && (
        <>
          <label className="field">
            英文单词或短语
            <textarea
              autoFocus
              value={text}
              rows={3}
              placeholder={'输入英文自动查词，批量导入请每行一个\nsubstantial\nin terms of'}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <div className="hint">自动合并重复输入。已收录的单词会保留原有学习进度。</div>
        </>
      )}
      <label className="field">
        来源
        <input
          value={src}
          placeholder="例如 12 月阅读、听力第一节"
          maxLength={100}
          onChange={(e) => setSrc(e.target.value)}
        />
      </label>
      <fieldset className="word-skills">
        <legend>练习分类 · 可多选</legend>
        <div className="row wrap">
          {wordSkills.map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={tags.includes(key)}
                onChange={(e) =>
                  selectSkills(e.target.checked ? [...tags, key] : tags.filter((item) => item !== key))
                }
              />
              {skillLabels[key]}
            </label>
          ))}
        </div>
        <small>
          {seed.edit ? '取消全部勾选可移到未分类。' : '根据来源预选，可自行调整。重复录入会保留原有分类。'}
        </small>
      </fieldset>
      {waiting && <p className="muted">正在查词…</p>}
      {error && <p role="alert">{error}</p>}
      {!!rows.length && (
        <div className="row spread hint">
          <strong>待保存 {rows.length} 项</strong>
          <span>
            {known} 项已收录 · {rows.filter((w) => !w.zh.trim()).length} 项待补释义
          </span>
        </div>
      )}
      {rows.map((w) => (
        <div className="wordedit" key={w.id}>
          <div className="row spread">
            <div className="row wrap">
              <strong>{w.word}</strong>
              <Say word={w.word} notify={notify} />
              <span className="muted">{w.phonetic && '/' + w.phonetic + '/'}</span>
            </div>
            <div className="row">
              {mine.some((m) => m.id === w.id) && <span className="tag">已收录</span>}
              <button
                className="icon"
                aria-label="编辑例句与笔记"
                onClick={() => expand(open === w.id ? '' : w.id)}
              >
                {open === w.id ? <ChevronUp /> : <ChevronDown />}
              </button>
              {rows.length > 1 && (
                <button
                  className="icon"
                  aria-label="移出预览"
                  onClick={() => show(rows.filter((r) => r.id !== w.id))}
                >
                  <Trash2 />
                </button>
              )}
            </div>
          </div>
          <textarea
            aria-label={w.word + ' 中文释义'}
            value={w.zh}
            rows={w.zh.length > 50 ? 3 : 2}
            placeholder="未查到中文释义，可手动填写或留空待补"
            onChange={(e) => update(w, { zh: e.target.value })}
          />
          {open === w.id && (
            <div className="fields">
              {(
                [
                  ['example', '英文例句'],
                  ['translation', '例句翻译'],
                  ['collocation', '常用搭配'],
                  ['synonym', '近义表达'],
                  ['derivatives', '词族与派生'],
                  ['usage', '读写提示'],
                  ['topic', '话题'],
                  ['note', '个人笔记'],
                ] as const
              ).map(([k, title]) => (
                <label className="field" key={k}>
                  {title}
                  <input value={w[k] || ''} onChange={(e) => update(w, { [k]: e.target.value })} />
                </label>
              ))}
            </div>
          )}
        </div>
      ))}
      <div className="actions">
        <button className="sub" onClick={close}>
          取消
        </button>
        <button className="primary" disabled={!rows.length || waiting} onClick={submit}>
          {seed.edit ? <Check /> : <Plus />}
          {seed.edit ? '保存修改' : rows.length > 1 ? '保存 ' + rows.length + ' 项' : '保存到我的单词库'}
        </button>
      </div>
    </Dialog>
  )
}
