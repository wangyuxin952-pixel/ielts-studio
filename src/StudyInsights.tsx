import { ArrowRight, SlidersHorizontal } from 'lucide-react'
import { day, offset, type State, type Plan } from './model'
import { kindLabel, observations, breakdown, mistakes } from './review'
import { bookProgress, labels, recommendations, weekStats, strength } from './recommend'

const bands = Array.from({ length: 13 }, (_, i) => (3 + i * 0.5).toFixed(1))
export function Targets({ plan, patch }: { plan: Plan; patch: (v: Partial<Plan>) => void }) {
  return (
    <>
      <div className="fields">
        <label className="field">
          考试日期（可选）
          <input
            type="date"
            value={plan.examDate || ''}
            onChange={(e) => patch({ examDate: e.target.value })}
          />
        </label>
        <label className="field">
          每天可用时间
          <select value={plan.minutes || 60} onChange={(e) => patch({ minutes: Number(e.target.value) })}>
            {[10, 15, 20, 30, 45, 60, 90, 120, 150, 180, 240].map((n) => (
              <option value={n} key={n}>
                {n} 分钟
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          总分目标
          <select value={plan.band} onChange={(e) => patch({ band: e.target.value })}>
            {bands.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      <details className="rv-targets">
        <summary>各科目标分</summary>
        <div className="fields">
          {labels.map((k) => (
            <label key={k} className="field">
              {kindLabel[k]}
              <select
                value={plan.targets?.[k] || ''}
                onChange={(e) => patch({ targets: { ...plan.targets, [k]: e.target.value } })}
              >
                <option value="">跟随总分</option>
                {bands.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </details>
    </>
  )
}
export function Suggested({
  plan,
  edit,
  planOfDay,
}: {
  plan: Plan
  edit: () => void
  planOfDay: ReturnType<typeof recommendations>
}) {
  const { cards, upcoming, remaining } = planOfDay
  return (
    <section className="panel rv-today">
      <div className="row spread wrap">
        <h3>今日建议</h3>
        <button className="link" onClick={edit}>
          <SlidersHorizontal />
          调整计划
        </button>
      </div>
      <p>
        {upcoming === undefined
          ? ''
          : upcoming < 0
            ? '考试日期已过 · '
            : upcoming === 0
              ? '今天考试 · '
              : '距考试 ' + upcoming + ' 天 · '}
        目标 {plan.band} · 每日 {plan.minutes || 60} 分钟 ·{' '}
        {remaining > 0 ? '还可安排 ' + remaining + ' 分钟' : '已达到今日时长'}
      </p>
      {!!cards.length && (
        <div className="rv-tasks">
          {cards.map(({ name, detail, cost, act }, i) => (
            <button key={name} onClick={act}>
              <span>{i + 1}</span>
              <div>
                <b>{name}</b>
                <small>
                  {cost > 0 ? '约 ' + cost + ' 分钟 · ' : ''}
                  {detail}
                </small>
              </div>
              <ArrowRight />
            </button>
          ))}
        </div>
      )}
      {!cards.length && <a href="#stats">查看学习周报 →</a>}
    </section>
  )
}
function rate(n: number, total: number) {
  return total
    ? n + ' / ' + total + (total < 5 ? ' · 样本少' : ' · ' + Math.round((n * 100) / total) + '%')
    : '暂无记录'
}
export function StudyInsights({ s }: { s: State }) {
  const all = observations(s.practice),
    rows = all.filter((x) => x.mode === 'standard'),
    errors = mistakes(all),
    today = day()
  const now = weekStats(s, rows),
    last = weekStats(s, rows, offset(-7), offset(-13))
  const weak = strength(
    rows.filter((x) => day(x.at) >= offset(-6)),
    s.plan
  )[0]
  const repeat = all.filter(
    (r) => day(r.at) >= offset(-6) && !r.first && ['retry', 'standard'].includes(r.mode)
  )
  const due = errors.filter((x) => !x.mastered && x.due <= today).length
  return (
    <section className="panel rv-report">
      <div className="row spread wrap">
        <h2>学习周报</h2>
        <small>
          {offset(-6)} 至 {today} · 学习 {now.days} 天
        </small>
      </div>
      <div className="rv-trends">
        {now.skills.map((x, i) => {
          const prev = last.skills[i],
            scored = x.kind === 'reading' || x.kind === 'listening'
          return (
            <div key={x.kind}>
              <span>
                {kindLabel[x.kind]} · 目标 {s.plan.targets?.[x.kind] || s.plan.band}
              </span>
              <strong>{scored ? rate(x.correct, x.total) : x.completed + ' 次提交'}</strong>
              <small>前 7 天　{scored ? rate(prev.correct, prev.total) : prev.completed + ' 次提交'}</small>
            </div>
          )
        })}
      </div>
      <p>听读只统计限时、未借助提示的首次作答。口语和写作按提交次数统计。跨模式做过的原题不再计入首答。</p>
      <details className="rv-details">
        <summary>查看分来源与辅助练习 · 近 7 天</summary>
        <div className="rv-metrics">
          {(['reading', 'listening'] as const).map((kind) => {
            const rows = all.filter((x) => x.kind === kind && day(x.at) >= offset(-6))
            return (
              <section key={kind}>
                <h3>{kindLabel[kind]}</h3>
                <table>
                  <tbody>
                    {[
                      '原创限时首答',
                      '剑桥限时首答',
                      '官方限时首答',
                      '自由与辅助',
                      '基础热身',
                      '重做与巩固',
                    ].map((label, index) => {
                      const picked = rows.filter(
                        (r) =>
                          [
                            r.mode === 'standard' && r.first && r.paper?.doc === 'original',
                            r.mode === 'standard' && r.first && r.paper?.source === '剑桥套题',
                            r.mode === 'standard' && r.first && r.paper?.source === '官方样题',
                            r.mode === 'assisted',
                            r.mode === 'warmup',
                            r.mode === 'retry' || (r.mode === 'standard' && !r.first),
                          ][index]
                      )
                      return (
                        <tr key={label}>
                          <td>{label}</td>
                          <td>{rate(picked.filter((r) => r.correct).length, picked.length)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </section>
            )
          })}
        </div>
      </details>
      <div className="rv-recap">
        <div>
          <span>近 7 天重做</span>
          <b>{rate(repeat.filter((r) => r.correct).length, repeat.length)}</b>
        </div>
        <div>
          <span>到期错题</span>
          <a href="#notes/wrong/due">{due} 道 →</a>
        </div>
        <div>
          <span>常见错因</span>
          <b>
            {now.ranking
              .slice(0, 3)
              .map(([reason, n]) => reason + ' × ' + n)
              .join('　') || '尚未标注'}
          </b>
        </div>
      </div>
      <div className="rv-advice">
        <b>下周建议</b>　{due > 0 ? '先复习到期错题。' : ''}
        {weak
          ? '优先练' +
            kindLabel[weak.kind] +
            '的「' +
            weak.label +
            '」，本周首答正确 ' +
            weak.correct +
            ' / ' +
            weak.total +
            '。隔天用新题检查是否掌握。'
          : !rows.filter((r) => r.first && day(r.at) >= offset(-6)).length
            ? '先做一次听力或阅读练习，核对后再看分项表现。'
            : '同类首答满 5 题后再判断薄弱项。可以用新题检验最近的掌握情况。'}
        {now.ranking[0] && '复盘时重点检查「' + now.ranking[0][0] + '」。'}
      </div>
      <details className="rv-details" open>
        <summary>分项表现 · 限时与重练</summary>
        <div className="rv-metrics">
          {(['reading', 'listening'] as const).map((kind) => {
            const entries = breakdown(
              all.filter((x) => x.mode === 'standard' || x.mode === 'retry'),
              kind
            )
            return (
              <section key={kind}>
                <h3>{kind === 'reading' ? '阅读题型' : '听力分节与日常题型'}</h3>
                {entries.length ? (
                  <table>
                    <thead>
                      <tr>
                        <th>项目</th>
                        <th>首答</th>
                        <th>重做</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entries.map((x) => (
                        <tr key={x.label}>
                          <td>{x.label}</td>
                          <td>{rate(x.correct, x.total)}</td>
                          <td>{rate(x.hits, x.again)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p>还没有已核对的{kindLabel[kind]}题目。</p>
                )}
              </section>
            )
          })}
        </div>
      </details>
      <details className="rv-details">
        <summary>剑桥真题进度 · 按原题去重</summary>
        {bookProgress(all).map(({ doc, total, graded, count, complete }) => (
          <div className="rv-progress" key={doc}>
            <a href={'#reading/papers/' + doc}>剑桥 {doc.slice(1)}</a>
            <progress value={graded} max={total} />
            <span>
              {graded} / {total} 题 · 核对完 {complete} / {count} 卷
            </span>
          </div>
        ))}
        <a href="#materials">检查本机资料与扫描缺页 →</a>
      </details>
    </section>
  )
}
