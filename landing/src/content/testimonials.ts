/**
 * 真實見證資料。
 *
 * 只能放入「真正用過服務、並已書面同意公開」的內容。
 * 不得虛構、改寫或由 AI 生成。在取得之前保持空陣列，
 * 並維持 show_testimonials = false。
 */
export interface Testimonial {
  /** 經同意公開的原話 */
  quote: string
  /** 姓名縮寫／身分，例如「L.／兩個孩子的媽媽」 */
  attribution: string
  /** 同意紀錄編號，供內部追溯 */
  consentRef: string
}

export const testimonials: Testimonial[] = []
