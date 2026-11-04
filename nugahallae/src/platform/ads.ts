import {
  TossAds,
  getOperationalEnvironment,
  getPlatformOS,
  getTossAppVersion,
  loadFullScreenAd,
  showFullScreenAd,
} from '@apps-in-toss/web-framework'
import type { TossAdsAttachBannerOptions } from '@apps-in-toss/web-framework'

// 이 파일이 앱에서 광고 SDK를 만지는 유일한 곳이다. 어떤 함수도 throw하지 않는다.
// 광고 그룹 ID는 빌드할 때 VITE_AD_GROUP_ID로 넣는다(콘솔에서 발급). 비어 있으면 광고를 쓰지 않는다.

/** 고정형 배너 권장 높이(WebView SDK 3.0.5 이상) */
export const BANNER_HEIGHT = 102

export function getAdGroupId(): string {
  const id: unknown = import.meta.env.VITE_AD_GROUP_ID
  return typeof id === 'string' ? id.trim() : ''
}

/** 확인용 빌드(AD_TEST=1)에서만 true: 광고 상태를 화면 맨 위에 글자로 보여 준다 */
export function isAdDebug(): boolean {
  return import.meta.env.VITE_AD_DEBUG === '1'
}

// ---- 진단용 상태(확인용 빌드의 화면 표시에만 쓴다) ----
let status = '광고 준비 전'
const listeners = new Set<() => void>()

function setStatus(text: string): void {
  status = text
  listeners.forEach((f) => f())
}

export function getAdStatus(): string {
  return status
}

export function subscribeAdStatus(cb: () => void): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

/** 광고 원인 찾기 빌드(AD_TEST=probe)에서만 true: 옵션이 다른 배너 여러 개를 한 화면에 놓고 각각 결과를 보여 준다 */
export function isAdProbe(): boolean {
  return import.meta.env.VITE_AD_PROBE === '1'
}

/** 전면·리워드 광고가 되는지 보는 빌드(AD_TEST=fullscreen)에서만 true */
export function isFullscreenProbe(): boolean {
  return import.meta.env.VITE_AD_PROBE === 'fs'
}

/** 확인용: 전면/리워드 테스트 광고를 하나씩 불러오고(load) 보여 주며(show), 모든 이벤트를 글자로 알려 준다 */
export function probeFullscreen(adGroupId: string, step: 'load' | 'show', report: (text: string) => void): void {
  try {
    if (step === 'load') {
      if (!loadFullScreenAd.isSupported()) {
        report('불러오기 미지원(앱 버전 5.247.0 이상 필요)')
        return
      }
      report('불러오는 중…')
      loadFullScreenAd({
        options: { adGroupId },
        onEvent: (e) => {
          logAd('fs load event', e)
          report(`불러오기 이벤트: ${e.type}`)
        },
        onError: (e) => {
          logAd('fs load error', String(e))
          report(`불러오기 실패: ${String(e)}`)
        },
      })
    } else {
      showFullScreenAd({
        options: { adGroupId },
        onEvent: (e) => {
          logAd('fs show event', e)
          report(`보여주기 이벤트: ${e.type}`)
        },
        onError: (e) => {
          logAd('fs show error', String(e))
          report(`보여주기 실패: ${String(e)}`)
        },
      })
    }
  } catch (e) {
    report(`오류: ${e instanceof Error ? e.message : ''}`)
  }
}

/**
 * 확인용: 광고 그룹 ID와 옵션을 직접 정해 배너를 붙이고, 결과를 글자(report)로 알려 준다.
 * 제출용 빌드에서는 쓰지 않는다(같은 화면에 같은 형식 배너 여러 개는 정책 위반).
 */
export function probeAttach(
  target: HTMLElement,
  adGroupId: string,
  options: TossAdsAttachBannerOptions | undefined,
  report: (text: string) => void,
): () => void {
  report(`부착 시도(칸 ${target.clientWidth}×${target.clientHeight})`)
  logAd('probe attach', { adGroupId, options, width: target.clientWidth, height: target.clientHeight })
  try {
    const slot = TossAds.attachBanner(adGroupId, target, {
      ...options,
      callbacks: {
        onAdRendered: (p) => {
          logAd('probe rendered', p)
          report('광고 그려짐')
        },
        onAdImpression: (p) => {
          logAd('probe impression', p)
          report('광고 노출됨')
        },
        onNoFill: (p) => {
          logAd('probe noFill', p)
          report('광고 없음(noFill)')
        },
        onAdFailedToRender: (e) => {
          logAd('probe failed', e)
          report(`그리기 실패: ${e?.error?.code ?? ''} ${e?.error?.message ?? ''}`)
        },
      },
    })
    return () => {
      try {
        slot.destroy()
      } catch {
        // 무시
      }
    }
  } catch (e) {
    report(`부착 오류: ${e instanceof Error ? e.message : ''}`)
    return () => {}
  }
}

/** 확인용 빌드의 화면 표시용: 실행 환경(토스/샌드박스), 토스 앱 버전, OS, 광고 그룹 ID */
export function getAdDebugInfo(): string {
  let env = '환경 확인 불가'
  try {
    env = `${getOperationalEnvironment()} · 토스 ${getTossAppVersion()} · ${getPlatformOS()}`
  } catch {
    // 토스 밖: 그대로 둔다
  }
  return `${env} · ID ${getAdGroupId()}`
}

function logAd(name: string, payload?: unknown): void {
  // 토스 앱의 웹 디버그 툴즈(더보기 → 웹 디버그 툴즈 → Log)에서 볼 수 있다
  try {
    console.log(`[ad] ${name}`, payload === undefined ? '' : JSON.stringify(payload))
  } catch {
    // 로그 실패는 무시
  }
}

/** 광고를 쓸 수 없는 이유(쓸 수 있으면 빈 문자열) */
function unsupportedReason(): string {
  if (getAdGroupId() === '') return '광고 그룹 ID가 비어 있음'
  try {
    if (!TossAds.initialize.isSupported()) return '이 환경은 광고 미지원(토스 앱 안이 아니거나 앱 버전이 낮음)'
    if (!TossAds.attachBanner.isSupported()) return '배너 부착 미지원'
  } catch {
    return '광고 지원 확인 중 오류'
  }
  return ''
}

/** 광고 그룹 ID가 있고, 지금 환경(토스 앱 5.241.0 이상)이 배너 광고를 지원할 때만 true */
export function adsSupported(): boolean {
  return unsupportedReason() === ''
}

let initPromise: Promise<boolean> | null = null

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/**
 * 광고 SDK를 앱에서 한 번만 초기화한다. 성공하면 true.
 * 토스 앱이 광고 기능을 늦게 넣어 줄 수 있어서, 지원 확인이 실패해도 supportWaitMs 동안 다시 확인한다.
 */
export function initAds(supportWaitMs = 3000): Promise<boolean> {
  if (initPromise) return initPromise
  initPromise = (async () => {
    let waited = 0
    while (!adsSupported() && waited < supportWaitMs) {
      await sleep(200)
      waited += 200
    }
    const reason = unsupportedReason()
    if (reason !== '') {
      setStatus(`사용 불가: ${reason}`)
      return false
    }
    setStatus('초기화 중')
    return new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => setStatus('초기화 응답 없음(6초)'), 6000)
      try {
        TossAds.initialize({
          callbacks: {
            onInitialized: () => {
              clearTimeout(timer)
              setStatus('초기화 완료')
              resolve(true)
            },
            onInitializationFailed: (e) => {
              clearTimeout(timer)
              setStatus(`초기화 실패: ${e?.message ?? ''}`)
              resolve(false)
            },
          },
        })
      } catch (e) {
        clearTimeout(timer)
        setStatus(`초기화 오류: ${e instanceof Error ? e.message : ''}`)
        resolve(false)
      }
    })
  })()
  return initPromise
}

/**
 * 배너를 target 요소에 붙인다(요소 안은 비워 둔다). 광고가 없거나 실패하면 onUnavailable을 부른다.
 * 돌려주는 함수를 부르면 배너를 걷어 낸다.
 */
export function attachBanner(target: HTMLElement, onUnavailable: () => void): () => void {
  setStatus(`배너 부착 시도(칸 ${target.clientWidth}×${target.clientHeight})`)
  logAd('attach', { adGroupId: getAdGroupId(), width: target.clientWidth, height: target.clientHeight })
  try {
    const slot = TossAds.attachBanner(getAdGroupId(), target, {
      theme: 'light',
      tone: 'blackAndWhite',
      variant: 'expanded',
      callbacks: {
        onAdRendered: (p) => {
          logAd('rendered', p)
          setStatus('광고 그려짐')
        },
        onAdImpression: (p) => {
          logAd('impression', p)
          setStatus('광고 노출됨')
        },
        onNoFill: (p) => {
          logAd('noFill', p)
          setStatus('표시할 광고 없음(noFill)')
          onUnavailable()
        },
        onAdFailedToRender: (e) => {
          logAd('failed', e)
          setStatus(`그리기 실패: ${e?.error?.code ?? ''} ${e?.error?.message ?? ''}`)
          onUnavailable()
        },
      },
    })
    return () => {
      try {
        slot.destroy()
      } catch {
        // 이미 걷힌 배너: 무시
      }
    }
  } catch (e) {
    setStatus(`부착 오류: ${e instanceof Error ? e.message : ''}`)
    onUnavailable()
    return () => {}
  }
}

/** 테스트용: 초기화 상태를 처음으로 되돌린다 */
export function resetAdsForTest(): void {
  initPromise = null
  status = '광고 준비 전'
}
