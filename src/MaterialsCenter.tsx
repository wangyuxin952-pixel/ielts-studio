import { useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, FolderOpen } from 'lucide-react'
import { useFiles, Materials } from './PaperStudio'
import { audioCount } from './PaperAudio'
import { paperFile } from './pdfFiles'
import { Supplement } from './Supplement'
import { papers, docs, indexedBook, localBooks, supplementId, type PaperContext, type Paper } from './papers'
import { idsFor, kindLabel, observations, objective, sourceId } from './review'

type Props = Pick<PaperContext, 'data' | 'notify' | 'addWord'> & { owner: string }
const roots = papers.filter((p) => localBooks.includes(p.doc) && objective(p) && sourceId(p) === p.id)
const official = Object.keys(docs).filter((id) => docs[id].url && docs[id].pages)

export default function MaterialsCenter(props: Props) {
  const { owner, data } = props
  const files = useFiles(owner)
  const [doc, select] = useState(localBooks[0])
  const [keys, setKeys] = useState<string[]>([]),
    [verified, verify] = useState<string[]>([])
  const [sound, audio] = useState<Record<string, number>>({})
  const counts = useMemo(() => {
    const result = new Map<string, number>()
    for (const r of observations(data)) if (r.first) result.set(r.root, (result.get(r.root) || 0) + 1)
    return result
  }, [data])
  const pool = roots.filter((p) => p.doc === doc)
  useEffect(() => {
    let active = true
    setKeys([])
    verify([])
    audio({})
    if (!localBooks.includes(doc)) return
    async function read() {
      const [paper, key] = await Promise.all([paperFile(owner, doc), paperFile(owner, doc + 'key')])
      const tracks = await Promise.all(
        pool
          .filter((x) => x.kind === 'listening')
          .map(async (p) => [p.id, await audioCount(owner, p).catch(() => -1)] as const)
      )
      if (!active) return
      verify([paper?.verified ? doc : '', key?.verified ? doc + 'key' : ''])
      setKeys(Object.keys(key?.keys || {}))
      audio(Object.fromEntries(tracks))
    }
    read().catch(() => {
      if (active) props.notify('无法检查本机资料，请检查存储权限。')
    })
    return () => {
      active = false
    }
  }, [owner, doc, files])
  const status = (id: string) =>
    !files.includes(id) ? '未导入' : verified.includes(id) ? '已核验' : '请核对版本'
  function row(p: Paper) {
    const available = idsFor(p).length,
      n = counts.get(p.id) ?? 0,
      extra = supplementId(p),
      warning = indexedBook(p.doc)?.warning(p)
    return (
      <div className="rv-material" key={p.id}>
        <div className="rv-material-row">
          <strong>
            {kindLabel[p.kind]} · {available} 题
          </strong>
          <span className={keys.includes(p.id) ? 'rv-ok' : ''}>
            {keys.includes(p.id) ? '可自动判分' : '需手动核对'}
          </span>
          <span>
            {p.kind === 'listening'
              ? sound[p.id] > 0
                ? '本机录音 ' + sound[p.id] + ' 段'
                : sound[p.id] < 0
                  ? '录音读取失败'
                  : sound[p.id] === 0
                    ? '缺少录音'
                    : '检查录音中'
              : available === 40
                ? '题号完整'
                : '缺 ' + (40 - available) + ' 题'}
          </span>
          <span>
            已核对 {n} / {available}
          </span>
          <a href={'#' + p.kind + '/papers/start-' + p.id}>
            {p.kind === 'reading' ? '开始练习' : '导入与试听'} <ArrowUpRight />
          </a>
        </div>
        {warning && <p className="rv-warning">{warning}</p>}
        {docs[extra] && (
          <details>
            <summary>
              {files.includes(extra) ? '已添加补充页' : '补充缺页'} · 供手动对照，不改变原卷计分
            </summary>
            <Supplement
              owner={owner}
              doc={extra}
              notify={props.notify}
              addWord={props.addWord}
              title={p.title}
            />
          </details>
        )}
      </div>
    )
  }
  const parts = ['1', '2', '3', '4', 'a', 'b']
  return (
    <div className="pr-root">
      <div className="pr-header">
        <span className="pr-icon">
          <FolderOpen />
        </span>
        <div>
          <h1>资料中心</h1>
          <p>
            管理当前账号在此浏览器中的题册、答案和录音。个人资料包包含自动判分数据，单独导入扫描版答案只能手动核对。
          </p>
        </div>
      </div>
      <div className="pr-tabs">
        {[...localBooks, 'official'].map((id) => (
          <button
            key={id}
            className={doc === id ? 'selected' : ''}
            aria-pressed={doc === id}
            onClick={() => select(id)}
          >
            {id === 'official' ? '官方样题' : '剑桥 ' + id.slice(1)}
          </button>
        ))}
      </div>
      <Materials
        owner={owner}
        key={doc}
        items={doc === 'official' ? official : [doc, doc + 'key']}
        files={files}
        expand
      />
      {doc !== 'official' && (
        <>
          <div className="rv-summary">
            <span>
              题册 <b>{status(doc)}</b>
            </span>
            <span>
              答案与原文 <b>{status(doc + 'key')}</b>
            </span>
            <span>
              自动判分{' '}
              <b>
                {keys.length} / {pool.length} 份
              </b>
            </span>
            <span>
              含录音 <b>{pool.filter((p) => sound[p.id] > 0).length} / 4 套</b>
            </span>
          </div>
          <p>
            题数按当前扫描件中可作答的题目统计。跨整卷、分篇和专项去重，重练不会增加进度。录音需在开考前试听。
          </p>
          {parts.map((test) => {
            const prefix = doc + '-' + test + '-',
              units = pool.filter((p) => p.id.startsWith(prefix))
            if (!units.length) return null
            return (
              <section className="pr-panel rv-pack" key={prefix}>
                <div className="pr-row">
                  <h3>{units[0].title}</h3>
                  <div className="pr-actions">
                    <a href={'#reading/papers/' + doc + '/passages'}>分篇</a>
                    <a href={'#reading/papers/' + doc + '/skills'}>题型</a>
                    <a href={'#writing/papers/start-' + prefix + 'w1'}>写作</a>
                    {units.length > 1 && <a href={'#speaking/papers/start-' + prefix + 's1'}>口语</a>}
                  </div>
                </div>
                {units.map(row)}
              </section>
            )
          })}
        </>
      )}
    </div>
  )
}
