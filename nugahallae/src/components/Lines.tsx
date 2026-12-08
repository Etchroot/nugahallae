import { splitSentences } from '../domain/text'

/** 한글 문구를 문장마다 줄을 바꿔 보여 준다(마침표·느낌표·물음표 뒤에서 줄바꿈). */
export function Lines({ text, className, plain }: { text: string; className?: string; plain?: boolean }) {
  // plain: 개조식으로 보이게 줄 끝 마침표를 뗀다
  const parts = splitSentences(text).map((s) => (plain ? s.replace(/\.$/, '') : s))
  return (
    <span className={className}>
      {parts.map((s, i) => (
        <span key={i} style={{ display: 'block' }}>
          {s}
        </span>
      ))}
    </span>
  )
}
