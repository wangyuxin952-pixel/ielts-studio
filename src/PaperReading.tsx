import { useEffect, useRef, useState } from 'react'
import { Bookmark, Check, ChevronLeft, ChevronRight, Flag, X } from 'lucide-react'
import { Dialog } from './ui'
import { sourceId, skillOf, groupFor } from './review'
import { answerDoc, readKey, sharedGroups } from './localGrading'
import PaperAudio from './PaperAudio'
import PaperPdf from './PaperPdf'
import { docs, supplementId, isGeneral, indexedBook, isBook, type Paper, type PaperProps } from './papers'
import {
  gradeStats,
  markAnswers,
  parseAnswerKey,
  selectAnswers,
  questionRange,
  type AnswerKey,
  type Marks,
  type Responses,
} from './paperGrading'
import './paperReading.css'
import { Supplement } from './Supplement'

const reasons = ['定位错误', '同义替换', '长难句', '判断依据', '拼写或单复数', '字数限制', '时间不足', '其他']
const trueFalse = ['TRUE', 'FALSE', 'NOT GIVEN']
const letters = (count: number) => Array.from('ABCDEFGHI'.slice(0, count))

// Page numbers and response formats are metadata. Question text and keys stay in the source document.
function materials(paper: Paper, n: number): { text?: number[]; questions?: number[]; passage?: number } {
  const book = indexedBook(paper.doc)
  if (book) return book.pages(paper, n)
  if (paper.doc === 'lfull') {
    const part = Math.ceil(n / 10)
    const section = [4, 5, 6].map((x) => x + 3 * (part - 1))
    const current = 4 + [5, 7, 10, 14, 19, 20, 24, 26, 30, 34, 38, 40].findIndex((end) => n <= end)
    return { text: [current, ...section.filter((x) => x !== current)], passage: part }
  }
  if (paper.id === 'l-s8') return { text: n < 17 ? [29, 30] : [30, 29] }
  if (paper.doc === 'rtext') {
    const passage = n < 14 ? 1 : n < 27 ? 2 : 3
    const text = [[], [2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]][passage]
    const page = 4 + [6, 10, 13, 18, 20, 22, 26, 30, 35, 39, 40].findIndex((last) => n <= last)
    // Some prompts and their option lists span two pages.
    const questions = n < 27 || n > 37 ? [page] : [page, n <= 33 ? 23 - page : 25 - page]
    return { text, questions, passage }
  }
  if (paper.doc === 'rskills' && paper.pages) {
    const pages = paper.pages
    const questionFirst = paper.id === 'r-s5'
    return {
      text: questionFirst ? pages.slice(1) : pages.slice(0, -1),
      questions: questionFirst ? pages.slice(0, 1) : pages.slice(-1),
    }
  }
  return { text: paper.pages }
}

function options(paper: Paper, n: number) {
  const book = indexedBook(paper.doc)
  if (book) return book.options(paper, n)
  if (paper.doc === 'lfull') {
    if ((n >= 11 && n <= 20) || n === 31 || n === 32) return letters(3)
    if (n === 25 || n === 26) return letters(5)
    if (n >= 39) return letters(6)
  }
  if (paper.id === 'l-s2' || paper.id === 'l-s5') return letters(3)
  if (paper.id === 'l-s6') return letters(5)
  if (paper.id === 'l-s7') return letters(9)
  if (paper.doc === 'rtext') {
    if (n <= 6) return trueFalse
    if (n <= 13) return
    if (n <= 18) return ['YES', 'NO', 'NOT GIVEN']
    if (n <= 22) return letters(5)
    if (n <= 26) return
    if (n <= 33) return letters(4)
    if (n <= 37) return letters(8)
    return letters(n <= 39 ? 5 : 4)
  }
  switch (paper.id) {
    case 'r-s1':
      return letters(5)
    case 'r-s4':
      return trueFalse
    case 'r-s5':
      return ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii']
    case 'r-s6':
      return letters(6)
    case 'r-s7':
      return letters(n < 3 ? 7 : 6)
    case 'r-s8':
      return letters(4)
    case 'r-s11':
      return letters(7)
  }
}

function hint(paper: Paper, n: number) {
  const book = indexedBook(paper.doc)
  if (book) return book.hint(paper, n)
  if (paper.kind === 'listening') return '按题目要求填写，注意拼写和字数'
  if (paper.doc === 'rtext') {
    if (n >= 7 && n <= 13) return '限填一个单词'
    if (n === 24 || n === 25) return '各填最多两个单词，第 24、25 题顺序不限'
    if (n >= 23 && n <= 26) return '最多填写两个单词'
  }
  if (paper.doc === 'rskills') {
    if (['r-s2', 'r-s13'].includes(paper.id)) return '最多填写三个单词'
    if (['r-s3', 'r-s12'].includes(paper.id)) return '最多填写两个单词'
    return '限填一个单词'
  }
  return '填写答案，多选题每个题号填一项'
}

function useReadingKey(owner: string, paper: Paper, done: boolean) {
  const [pdfKey, setPdfKey] = useState<AnswerKey>()
  const [message, setMessage] = useState('')
  const [version, refresh] = useState(0)
  const keyDoc = answerDoc(paper)
  useEffect(() => {
    if (!done || !keyDoc) return
    let active = true
    function changed(e: Event) {
      const detail = (e as CustomEvent).detail
      if (!detail || (detail.owner === owner && detail.doc === keyDoc)) refresh((v) => v + 1)
    }
    window.addEventListener('paperfiles', changed)
    setPdfKey(undefined)
    setMessage('正在核对本机答案…')
    readKey(owner, paper)
      .then((key) => {
        if (!active) return
        if (key) setPdfKey(key)
        setMessage(
          key
            ? ''
            : isBook(paper.doc)
              ? '可在真题训练导入带判分数据的个人资料包，或打开答案册自行核对。'
              : '答案页未能完整识别，请对照原件手动判分。'
        )
      })
      .catch((error) => {
        if (active) setMessage(error instanceof Error ? error.message : '无法读取本机答案。')
      })
    return () => {
      active = false
      window.removeEventListener('paperfiles', changed)
    }
  }, [owner, paper, done, keyDoc, version])
  return { pdfKey, keyDoc, message }
}

function PasteKey({
  first,
  last,
  ids,
  apply,
  close,
}: {
  first: number
  last: number
  ids: number[]
  apply: (key: AnswerKey) => void
  close: () => void
}) {
  const gaps = ids.length !== last - first + 1
  const [raw, setRaw] = useState('')
  const [error, setError] = useState(false)
  function submit() {
    const all = parseAnswerKey(raw, first, last) ?? parseAnswerKey(raw, 1, 40)
    const key = all && selectAnswers(all, ids)
    if (key) apply(key)
    else setError(true)
  }
  return (
    <Dialog title="按参考答案核对" close={close}>
      <div className="pread-dialog">
        <p>
          {gaps
            ? '请粘贴完整的 40 题答案，系统只核对可作答的 ' + ids.length + ' 题。'
            : '第 ' + first + '–' + last + ' 题。'}
          每行一题，按顺序粘贴或注明题号。可接受的不同写法用「 / 」隔开。
        </p>
        <small>
          若两题顺序不限，合写成一行，例如「{first} &amp; {first + 1} X, Y」。
        </small>
        <textarea
          autoFocus
          aria-label="粘贴参考答案"
          rows={7}
          maxLength={50000}
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value)
            setError(false)
          }}
          placeholder={first + '. example\n' + (first + 1) + '. centre / center'}
        />
        {error && (
          <p className="pread-alert" role="alert">
            请核对题号与答案数量，避免重复题号、空行或额外说明。
          </p>
        )}
        <small>仅在此页核对，离开后保留判分结果和手动改判，不保存粘贴内容。</small>
        <div className="pr-actions">
          <button onClick={close}>取消</button>
          <button className="pr-primary" disabled={!raw.trim()} onClick={submit}>
            核对 {ids.length} 题
          </button>
        </div>
      </div>
    </Dialog>
  )
}

export default function PaperReading(props: PaperProps) {
  return <ReadingSession key={props.p.userKey + ':' + props.attempt.id} {...props} />
}

function ReadingSession(props: PaperProps) {
  const { p, paper, attempt, patch, finish } = props
  const listening = paper.kind === 'listening'
  const [transcript, toggleTranscript] = useState(false)
  const { values } = attempt
  const first = paper.first ?? 1,
    last = paper.last ?? 40
  const ids = paper.questionIds || questionRange(first, last)
  const [reviewCursor, point] = useState(props.initialQuestion)
  useEffect(() => point(props.initialQuestion), [props.initialQuestion])
  const n =
    attempt.done && reviewCursor && ids.includes(reviewCursor)
      ? reviewCursor
      : ids.includes(values.cursor)
        ? values.cursor
        : first
  const book = indexedBook(paper.doc)
  const block = book?.block(paper, n)
  const warning = book?.warning(paper, n)
  const done = Boolean(attempt.done)
  const answers: Responses = values.answers || {}
  const flags: Marks = values.flags || {}
  const overrides: Marks = values.overrides || {}
  const answer = answers[n] || ''
  const flagged = ids.filter((i) => flags[i])
  const blank = ids.filter((i) => !answers[i]?.trim())
  const [side, setSide] = useState('text')
  const [dialog, setDialog] = useState<'finish' | 'paste'>()
  const [pasted, setPasted] = useState<AnswerKey>()
  const [showKey, setShowKey] = useState(false)
  const entry = useRef<HTMLDivElement>(null)
  const { pdfKey, keyDoc, message } = useReadingKey(p.userKey, paper, done)
  const manual = Boolean(pasted || values.pasted)
  const key = manual ? pasted : pdfKey
  const auto: Marks = key ? markAnswers(key, answers) : values.marks || {}
  const marks = { ...auto, ...overrides }
  const { checked, total, correct, wrong } = gradeStats(ids, marks)
  const pending = ids.filter((i) => marks[i] === undefined)
  const marked = marks[n]
  const { passage, text, questions } = materials(paper, n)
  const choices = options(paper, n)
  const pair =
    book?.paired(paper, n) ||
    paper.id === 'r-s7' ||
    paper.id === 'l-s3' ||
    (paper.id === 'l-s1' && (n === 6 || n === 7)) ||
    (paper.doc === 'lfull' && [25, 26, 39, 40].includes(n)) ||
    (paper.doc === 'rtext' && ((n >= 19 && n <= 22) || n === 38 || n === 39))
  const reason = values.reasons?.[n] || ''
  const pdfProps = {
    owner: p.userKey,
    addWord: p.addWord,
    notify: p.notify,
    title: paper.title,
    study: { paperId: sourceId(paper), number: n, review: done, timed: attempt.mode === 'timed' },
  }

  // Timed attempts may have been submitted outside this view. Persist only verdicts,
  // never the key. Preserve previous marks when opening a different device without files.
  useEffect(() => {
    if (!done) return
    const changed = key && (values.pasted !== manual || ids.some((i) => values.marks?.[i] !== auto[i]))
    const complete = checked === total
    const score = complete ? correct : undefined
    if (
      changed ||
      score !== attempt.score ||
      (complete && total !== attempt.total) ||
      wrong.join() !== (attempt.wrong || []).join()
    ) {
      patch(changed ? { marks: auto, pasted: manual, groups: sharedGroups(key!) } : {}, {
        score,
        total,
        wrong,
      })
    }
  })

  function go(i: number, scroll = false) {
    if (!ids.includes(i)) return
    if (done) point(i)
    else patch({ cursor: i })
    if (scroll) entry.current?.scrollIntoView({ block: 'nearest' })
  }
  function jump(list: number[]) {
    go(list.find((i) => i > n) ?? list[0], true)
  }
  function respond(value: string) {
    if (!done) patch({ answers: { ...answers, [n]: value } })
  }
  function regrade(result?: boolean) {
    const next = { ...overrides }
    if (result === undefined) delete next[n]
    else next[n] = result
    patch({ overrides: next })
  }

  const byType = new Map<string, number[]>()
  if (done && checked === total) {
    for (const id of ids) {
      const type = skillOf(paper, id)
      if (!byType.has(type)) byType.set(type, [])
      byType.get(type)!.push(id)
    }
  }

  return (
    <div className="pread">
      {listening && <PaperAudio {...props} attempt={{ ...attempt, values: { ...values, cursor: n } }} />}
      {warning && <p className="ps-alert">{warning}</p>}
      {docs[supplementId(paper)] && (done || attempt.mode === 'study') && (
        <details className="pr-panel">
          <summary>补充页 · 手动对照，不计入本卷成绩</summary>
          <Supplement {...pdfProps} doc={supplementId(paper)} />
        </details>
      )}
      {done && paper.transcriptPages && (
        <section className="pr-panel pread-result">
          <div className="pr-row">
            <b>听力复盘</b>
            <button aria-expanded={transcript} onClick={() => toggleTranscript(!transcript)}>
              {transcript ? '收起听力原文' : '查看听力原文'}
            </button>
          </div>
          {transcript && (
            <PaperPdf
              {...pdfProps}
              positionKey={paper.id + '-script'}
              doc={isBook(paper.doc) ? paper.doc + 'key' : paper.doc}
              pages={paper.transcriptPages}
            />
          )}
        </section>
      )}
      {done && (
        <div className="pr-panel pread-result">
          <div className="pr-row">
            <h3 aria-live="polite">
              {checked === total
                ? '答对 ' +
                  correct +
                  ' / ' +
                  total +
                  ' 题 · 正确率 ' +
                  Math.round((correct / total) * 100) +
                  '%'
                : '已核对 ' + checked + ' / ' + total + ' 题'}
            </h3>
            <div className="pr-actions">
              <a href="#notes/wrong">错题本</a>
              {keyDoc && (
                <button className="pr-small" aria-expanded={showKey} onClick={() => setShowKey(!showKey)}>
                  {showKey ? '收起答案页' : pdfKey || isBook(paper.doc) ? '查看答案页' : '导入答案 PDF'}
                </button>
              )}
              <button onClick={() => setDialog('paste')}>粘贴参考答案</button>
            </div>
          </div>
          {byType.size > 1 && (
            <div className="pr-actions ps-breakdown" aria-label="分题型正确数">
              <small>按题型复盘</small>
              {Array.from(byType, ([type, group]) => {
                const errors = group.filter((id) => !marks[id])
                return (
                  <button
                    key={type}
                    className="pr-small"
                    onClick={() => jump(errors.length ? errors : group)}
                  >
                    {type} {group.length - errors.length}/{group.length}
                  </button>
                )
              })}
            </div>
          )}
          {manual ? (
            <div className="pr-actions">
              <small>{pasted ? '已按粘贴内容判分。' : '保留了上次判分结果。再次粘贴可查看参考答案。'}</small>
              {pdfKey && (
                <button
                  className="pr-small"
                  onClick={() => {
                    setPasted(undefined)
                    patch({ pasted: false })
                  }}
                >
                  按本机 PDF 重新核对
                </button>
              )}
            </div>
          ) : (
            !pdfKey && (
              <p>
                {keyDoc ? message : '请对照自备教材核对。'}{' '}
                {checked === total ? '已保留上次判分结果。' : '也可粘贴答案或逐题判分。'}
              </p>
            )
          )}
          {showKey && keyDoc && (
            <PaperPdf {...pdfProps} positionKey={paper.id + '-key'} doc={keyDoc} pages={paper.answerPages} />
          )}
        </div>
      )}

      {questions && (
        <div className="pr-tabs pread-switch">
          <button
            className={side === 'text' ? 'selected' : ''}
            aria-pressed={side === 'text'}
            onClick={() => setSide('text')}
          >
            文章
          </button>
          <button
            className={side === 'questions' ? 'selected' : ''}
            aria-pressed={side === 'questions'}
            onClick={() => setSide('questions')}
          >
            题目
          </button>
        </div>
      )}
      <div className={'pread-columns' + (questions ? '' : ' pread-book')}>
        <section className={'pr-panel pread-source' + (questions && side !== 'text' ? ' pread-hide' : '')}>
          <h3>
            {passage
              ? (listening ? 'Part ' : isGeneral(paper) ? 'Section ' : 'Passage ') + passage
              : listening
                ? '听力题目'
                : questions
                  ? '阅读文章'
                  : '教材与题目'}
          </h3>
          <PaperPdf {...pdfProps} positionKey={paper.id + '-text'} doc={paper.doc} pages={text} />
        </section>
        <section className="pr-panel pread-answer">
          {questions && (
            <div className={'pread-source' + (side !== 'questions' ? ' pread-hide' : '')}>
              <h3>
                {block?.type || '题目'} · 第 {n} 题
              </h3>
              <PaperPdf
                {...pdfProps}
                positionKey={paper.id + '-questions'}
                doc={paper.doc === 'rtext' ? 'rquestions' : paper.doc}
                pages={questions}
              />
            </div>
          )}
          <div className="pread-entry" ref={entry}>
            <div className="pr-row">
              <h3>
                第 {n} 题
                {done && (
                  <span className={marked === false ? 'pread-alert' : ''}>
                    {marked === undefined ? ' · 待核对' : marked ? ' · 正确' : ' · 错误'}
                  </span>
                )}
              </h3>
              <button
                className={flags[n] ? 'selected' : 'pr-small'}
                aria-pressed={!!flags[n]}
                onClick={() => patch({ flags: { ...flags, [n]: !flags[n] } })}
              >
                <Flag fill={flags[n] ? 'currentColor' : 'none'} /> {flags[n] ? '已标记' : '标记本题'}
              </button>
            </div>
            {done ? (
              <>
                <div className="pread-verdict">
                  <div>
                    我的答案 <b>{answer.trim() || '未作答'}</b>
                  </div>
                  {key && (
                    <div>
                      参考答案{' '}
                      <b>
                        {key[n].ids
                          .map((i) =>
                            key[i].accepted.length > 6
                              ? key[i].accepted.slice(0, 3).join(' / ') + ' 等'
                              : key[i].accepted.join(' / ')
                          )
                          .join('、')}
                      </b>
                      {key[n].ids.length > 1 && <small>（第 {key[n].ids.join('、')} 题，顺序不限）</small>}
                    </div>
                  )}
                </div>
                <div className="pr-actions">
                  <button className={overrides[n] === true ? 'selected' : ''} onClick={() => regrade(true)}>
                    <Check /> 判对
                  </button>
                  <button className={overrides[n] === false ? 'selected' : ''} onClick={() => regrade(false)}>
                    <X /> 判错
                  </button>
                  {overrides[n] !== undefined && (
                    <button className="pr-small" onClick={() => regrade()}>
                      撤销改判
                    </button>
                  )}
                </div>
                <div className="pr-actions">
                  {marked === false && (
                    <select
                      aria-label="错因"
                      value={reason}
                      onChange={(e) => patch({ reasons: { ...values.reasons, [n]: e.target.value } })}
                    >
                      <option value="">记录错因</option>
                      {(listening
                        ? ['没听清', '同义替换', '干扰信息', '拼写或单复数', '数字或日期', '字数限制', '其他']
                        : reasons
                      ).map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  )}
                  <button
                    className="pr-small"
                    onClick={() =>
                      p.collect(
                        '',
                        paper.title + ' · 第 ' + n + ' 题',
                        '同义替换',
                        marked === false && reason ? '错因：' + reason : ''
                      )
                    }
                  >
                    <Bookmark /> 记入我的积累
                  </button>
                </div>
              </>
            ) : choices ? (
              <>
                {block?.hint && <small>{block.hint}</small>}
                {listening && groupFor(sourceId(paper), n).length > 2 ? (
                  <small>本组选择 {groupFor(sourceId(paper), n).length} 项，每题选一项，顺序不限。</small>
                ) : (
                  pair && <small>本组选择两项，每个题号选一项。</small>
                )}
                <div className="pr-actions pread-choices" role="group" aria-label={'第 ' + n + ' 题答案'}>
                  {choices.map((choice) => (
                    <button
                      key={choice}
                      aria-pressed={choice === answer}
                      className={choice === answer ? 'selected' : ''}
                      onClick={() => respond(choice === answer ? '' : choice)}
                    >
                      {choice}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <input
                value={answer}
                aria-label={'第 ' + n + ' 题答案'}
                maxLength={180}
                autoCapitalize="off"
                spellCheck={false}
                autoComplete="off"
                placeholder={hint(paper, n)}
                onChange={(e) => respond(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) go(ids[ids.indexOf(n) + 1])
                }}
              />
            )}
            <div className="pr-row">
              <button disabled={n === first} onClick={() => go(ids[ids.indexOf(n) - 1])}>
                <ChevronLeft /> 上一题
              </button>
              <button disabled={n === last} onClick={() => go(ids[ids.indexOf(n) + 1])}>
                下一题 <ChevronRight />
              </button>
            </div>
          </div>
        </section>
      </div>

      <section className="pr-panel pread-sheet">
        <div className="pr-row">
          <h3>
            答题卡 · 已答 {total - blank.length} / {total}
          </h3>
          <div className="pr-actions">
            {flagged.length > 0 && (
              <button className="pr-small" onClick={() => jump(flagged)}>
                标记题 {flagged.length}
              </button>
            )}
            {!done && !!blank.length && (
              <button className="pr-small" onClick={() => jump(blank)}>
                未答 {blank.length}
              </button>
            )}
            {done && !!pending.length && (
              <button className="pr-small" onClick={() => jump(pending)}>
                待核对 {pending.length}
              </button>
            )}
            {done && !!wrong.length && (
              <button className="pr-small pread-alert" onClick={() => jump(wrong)}>
                错题 {wrong.length}
              </button>
            )}
            {!done && (
              <button className="pr-primary" onClick={() => setDialog('finish')}>
                提交答卷
              </button>
            )}
          </div>
        </div>
        <div className="pread-grid">
          {ids.map((i) => {
            const status = done
              ? marks[i] === undefined
                ? 'pending'
                : marks[i]
                  ? 'right'
                  : 'wrong'
              : answers[i]?.trim()
                ? 'answered'
                : 'empty'
            const label = {
              pending: '待核对',
              right: '正确',
              wrong: '错误',
              answered: '已答',
              empty: '未答',
            }[status]
            return (
              <button
                key={i}
                data-status={status}
                className={flags[i] ? 'flagged' : ''}
                aria-label={'第 ' + i + ' 题，' + label + (flags[i] ? '，已标记' : '')}
                aria-current={i === n ? 'step' : undefined}
                onClick={() => go(i, true)}
              >
                {i}
              </button>
            )
          })}
        </div>
      </section>

      {!done && dialog === 'finish' && (
        <Dialog title="确认提交答卷？" close={() => setDialog(undefined)}>
          <div className="pread-dialog">
            <p>
              {blank.length ? '还有 ' + blank.length + ' 题未答。' : '全部题目已作答。'}
              {flagged.length ? '有 ' + flagged.length + ' 道标记题。' : ''}提交后不能再修改作答。
            </p>
            <div className="pr-actions">
              <button onClick={() => setDialog(undefined)}>继续检查</button>
              <button
                className="pr-primary"
                onClick={() => {
                  setDialog(undefined)
                  finish()
                }}
              >
                确认交卷
              </button>
            </div>
          </div>
        </Dialog>
      )}
      {done && dialog === 'paste' && (
        <PasteKey
          ids={ids}
          first={first}
          last={last}
          close={() => setDialog(undefined)}
          apply={(key) => {
            for (const id of ids) {
              const group = groupFor(sourceId(paper), id)
              if (group.length > 1 && group.every((n) => key[n])) key[id] = { ...key[id], ids: group }
            }
            setPasted(key)
            setDialog(undefined)
          }}
        />
      )}
    </div>
  )
}
