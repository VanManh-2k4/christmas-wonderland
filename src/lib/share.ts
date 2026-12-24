import { copyText } from './clipboard'

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed'

export function siteUrl(): string {
  const { origin, pathname } = window.location
  return origin + pathname
}

/** Chia sẻ qua Web Share API, nếu không hỗ trợ thì sao chép liên kết. */
export async function shareLink(opts: { title: string; text: string; url: string }): Promise<ShareResult> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share(opts)
      return 'shared'
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled'
      // lỗi khác → fallback sao chép
    }
  }
  const ok = await copyText(opts.url)
  return ok ? 'copied' : 'failed'
}

export function canShareFiles(file: File): boolean {
  try {
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })
  } catch {
    return false
  }
}
