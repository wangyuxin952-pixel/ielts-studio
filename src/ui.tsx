import { useEffect, useRef, type ReactNode } from 'react'
import { X, Volume2, BookOpen, NotebookPen, Mic, Headphones, PenLine, Timer, LibraryBig } from 'lucide-react'
import { speak } from './words'
import type { Library } from './types'
export const taskIcons = {
  system: LibraryBig,
  mine: NotebookPen,
  reading: BookOpen,
  listening: Headphones,
  speaking: Mic,
  writing: PenLine,
  mock: Timer,
}
export function Dialog({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  const dlg = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const elem = dlg.current!
    elem.showModal()
    return () => elem.close()
  }, [])
  return (
    <dialog
      ref={dlg}
      className={'dlg' + (wide ? ' wide' : '')}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div>
        <div className="row spread dh">
          <h2>{title}</h2>
          <button type="button" className="icon" aria-label="关闭" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Say({ word, notify }: { word: string; notify: (s: string) => void }) {
  return (
    <button
      aria-label={'朗读 ' + word}
      title="播放发音"
      type="button"
      className="say icon"
      onClick={(e) => {
        e.stopPropagation()
        speak(word, notify)
      }}
    >
      <Volume2 size={17} />
    </button>
  )
}
export function Switch({ lib, change }: { lib: Library; change: (k: Library) => void }) {
  return (
    <div className="switch">
      {(['system', 'mine'] as Library[]).map((k) => (
        <button className={lib === k ? 'on' : ''} onClick={() => change(k)} key={k}>
          {k === 'mine' ? '我的单词库' : '系统单词库'}
        </button>
      ))}
    </div>
  )
}
