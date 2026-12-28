// Checks intentionally favour specific, explainable patterns over guessing an IELTS score.
export type LanguageCheck = {
  kind: string
  reason: string
  start: number
  fragment: string
  replacement?: string
}
type Rule = [RegExp, string, string, ((match: RegExpMatchArray) => string)?]
const rules: Rule[] = [
  [
    /\b(people|children|they|we|you)\s+is\b/gi,
    '主谓一致',
    '这个主语通常搭配 are。确认句子主语后再修改。',
    (m) => m[1] + ' are',
  ],
  [/\b(people|children|they|we|you)\s+has\b/gi, '主谓一致', '这个主语通常搭配 have。', (m) => m[1] + ' have'],
  [
    /\b(he|she|it)\s+(have|are|do)\b/gi,
    '主谓一致',
    '一般现在时的第三人称单数须与动词一致。检查是否为虚拟语气。',
    (m) => m[1] + ' ' + { have: 'has', are: 'is', do: 'does' }[m[2].toLowerCase()],
  ],
  [
    /\bcan\s+(helps|makes|improves|reduces|causes|provides|brings|leads|increases|decreases)\b/gi,
    '动词形式',
    '情态动词 can 后用动词原形。',
    (m) => m[0].slice(0, -1),
  ],
  [
    /\b(informations|advices|equipments|homeworks|furnitures)\b/gi,
    '名词单复数',
    '这个词在常见语境下不可数。如需强调数量，可用 pieces of。',
    (m) => m[0].slice(0, -1),
  ],
  [
    /\bmore\s+(better|worse|easier|faster|cheaper|higher|bigger|lower)\b/gi,
    '比较级',
    '该词已经是比较级，不用再加 more。',
    (m) => m[1],
  ],
  [
    /\ba\s+(important|essential|effective|increasing|interesting|excellent|economic|opportunity|example|advantage)\b/gi,
    '冠词',
    '单词以元音音素开头时，前面用 an。',
    (m) => m[0][0] + 'n ' + m[1],
  ],
  [
    /\ban\s+(university|unique|useful|European|user)\b/gi,
    '冠词',
    '这个词以辅音音素 /j/ 开头，前面用 a。',
    (m) => m[0][0] + ' ' + m[1],
  ],
  [/\b(discuss|discussed|discussing)\s+about\b/gi, '介词搭配', 'discuss 后可以直接接讨论对象。', (m) => m[1]],
  [
    /\b(depend|depends|depended|depending)\s+of\b/gi,
    '介词搭配',
    '表示“取决于”通常用 depend on。',
    (m) => m[1] + ' on',
  ],
  [
    /\b(the|a|an|is|are|of|to|in|and|but|for|we|it|I)\s+\1\b/gi,
    '重复用词',
    '相邻的词重复了，请核对是否需要保留。',
    (m) => m[1],
  ],
]
const spokenRules: Rule[] = [
  [
    /\b(uh+|um+|erm+|er+|you know|I mean)\b/gi,
    '口头停顿',
    '回听这一处。若只是填补空白，试着停顿半秒，直接说出下一句。',
  ],
  [
    /\b(very|really|actually|like|basically)(?:\s*,?\s+\1)+\b/gi,
    '重复表达',
    '回听时核对是否有意强调。也可以试着只说一次。',
    (m) => m[1],
  ],
]

export function languageChecks(text: string, spoken = false) {
  const checks: LanguageCheck[] = []
  for (const [pattern, kind, reason, replace] of spoken ? [...rules, ...spokenRules] : rules) {
    for (const m of text.matchAll(pattern)) {
      // A nearby noun may be inside “the number of people”, not the subject.
      // In questions, an auxiliary can license the base form after he/she/it.
      if (kind === '主谓一致') {
        const prefix = text.slice(Math.max(0, m.index! - 80), m.index)
        if (
          /^(people|children)$/i.test(m[1]) &&
          /\b(of|for|with|among|by|to|in|about|affecting|helping|supporting|teaching)(?:\s+[\w-]+){0,3}\s+$/i.test(
            prefix
          )
        )
          continue
        if (
          /^(he|she|it)$/i.test(m[1]) &&
          /\b(did|does|can|could|might|must|may|will|should|would|let|make)\s+$/i.test(prefix)
        )
          continue
      }
      const fragment = m[0]
      const suggestion = replace?.(m)
      checks.push({
        kind,
        reason,
        start: m.index!,
        fragment,
        replacement:
          suggestion && /^[A-Z]/.test(fragment)
            ? suggestion[0].toUpperCase() + suggestion.slice(1)
            : suggestion,
      })
    }
  }
  return checks.sort((a, b) => a.start - b.start)
}

export function applyCheck(text: string, check: LanguageCheck) {
  const { start, fragment, replacement } = check
  if (!replacement || text.slice(start, start + fragment.length) !== fragment) return text
  return text.slice(0, start) + replacement + text.slice(start + fragment.length)
}

// Sample each submitted paper once per issue type. Editing a second draft
// must not change the baseline for the same submission.
export function recurringChecks(essays: string[]) {
  const counts = new Map<string, number>()
  for (const text of essays) {
    for (const name of new Set(languageChecks(text).map((c) => c.kind)))
      counts.set(name, (counts.get(name) || 0) + 1)
  }
  return [...counts]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
}

export function writingFocus(text: string, part: number, general: boolean) {
  const paragraphs = text.split(/\n+/).filter((s) => s.trim())
  const focus = []
  if (paragraphs.length === 1) focus.push('只有一段。按观点或信息分组，在换重点时另起一段。')
  if (part === 2) {
    focus.push('对照题目，检查每个问题有没有直接回答。读一遍开头和结尾，确认立场一致。')
    focus.push('挑一个主体段，找出论点、解释和具体例子。补上从例子推回论点的一句话。')
  } else if (general) {
    focus.push('第一段说明写信目的了吗？对照题目逐项勾选要求，并检查称呼和语气是否匹配收信人。')
  } else {
    focus.push('指出概述句，再核对两个最重要的变化或对比。描述流程图时检查起点、终点和关键步骤。')
  }
  const long = text.split(/[.!?\n]+/).find((line) => (line.match(/\b[A-Za-z]+\b/g)?.length || 0) > 36)
  if (long) focus.push('检查以“' + long.trim().slice(0, 38) + '…”开头的长句。先找主干，再决定是否拆成两句。')
  return focus
}
