import { useState, type ComponentProps } from 'react'
import PaperPdf from './PaperPdf'
export function Supplement(props: ComponentProps<typeof PaperPdf>) {
  const [open, set] = useState(false)
  return (
    <div className="rv-supplement">
      <button className="pr-small" onClick={() => set(!open)}>
        {open ? '收起补充资料' : '查看或导入补充 PDF'}
      </button>
      {open && <PaperPdf {...props} />}
    </div>
  )
}
