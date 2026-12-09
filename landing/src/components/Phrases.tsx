import { isSpace, phrases } from './segment'

/** 以詞為單位斷行的文字（見 segment.ts）。 */
export function Phrases({ text, hints }: { text: string; hints?: string[] }) {
  return (
    <>
      {phrases(text, hints).map((p, i) =>
        // 空格不包進不可斷行的 span，否則會被瀏覽器吃掉（例：「Richmond 中文」）
        isSpace(p) ? (
          <span key={i}>{p}</span>
        ) : (
          <span className="phrase" key={i}>
            {p}
          </span>
        ),
      )}
    </>
  )
}
