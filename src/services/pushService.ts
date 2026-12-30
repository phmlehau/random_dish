import { onValue, ref, set, Unsubscribe } from 'firebase/database'
import { getChatDatabase } from './chatService'

export interface PushConfig {
  oneSignalAppId: string
  pushWorkerUrl: string
}

declare global {
  interface Window {
    OneSignalDeferred?: Array<(OneSignal: any) => void | Promise<void>>
    OneSignal?: any
  }
}

const STORAGE_PUSH_CONFIG_KEY = 'chon_mon_push_config_v1'

// Built-in public defaults (non-secret App ID + Cloudflare Worker endpoint; REST API Key stays secret in Worker!)
const DEFAULT_PUSH_CONFIG: PushConfig = {
  oneSignalAppId:
    (import.meta.env.VITE_ONESIGNAL_APP_ID || '').trim() ||
    '7a53e403-7ae1-492e-874c-e69bfd8390d7',
  pushWorkerUrl:
    (import.meta.env.VITE_PUSH_WORKER_URL || '').trim() ||
    'https://chon-mon-push.phamhau1306.workers.dev',
}

let initializedAppId: string | null = null
let activePushConfig: PushConfig = loadLocalPushConfig()

export function loadLocalPushConfig(): PushConfig {
  try {
    const raw = localStorage.getItem(STORAGE_PUSH_CONFIG_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PushConfig>
      return {
        oneSignalAppId: (parsed.oneSignalAppId || DEFAULT_PUSH_CONFIG.oneSignalAppId || '').trim(),
        pushWorkerUrl: (parsed.pushWorkerUrl || DEFAULT_PUSH_CONFIG.pushWorkerUrl || '').trim(),
      }
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_PUSH_CONFIG }
}

export function getActivePushConfig(): PushConfig {
  return activePushConfig
}

export function isRemotePushConfigured(cfg: PushConfig = activePushConfig): boolean {
  return Boolean(cfg.oneSignalAppId && cfg.pushWorkerUrl)
}

export async function savePushConfig(cfg: PushConfig): Promise<void> {
  const clean: PushConfig = {
    oneSignalAppId: cfg.oneSignalAppId.trim(),
    pushWorkerUrl: cfg.pushWorkerUrl.trim().replace(/\/+$/, ''),
  }
  activePushConfig = clean
  try {
    localStorage.setItem(STORAGE_PUSH_CONFIG_KEY, JSON.stringify(clean))
  } catch {
    // ignore
  }

  // Sync non-secret App ID & Worker URL to Firebase so partner's phone receives it automatically!
  const db = getChatDatabase()
  if (db) {
    try {
      await set(ref(db, 'appConfig/push'), {
        oneSignalAppId: clean.oneSignalAppId,
        pushWorkerUrl: clean.pushWorkerUrl,
        updatedAt: Date.now(),
      })
    } catch {
      // ignore if Firebase rules don't include appConfig yet
    }
  }
}

export function subscribeSharedPushConfig(cb: (cfg: PushConfig) => void): Unsubscribe {
  const db = getChatDatabase()
  if (!db) return () => undefined

  return onValue(
    ref(db, 'appConfig/push'),
    (snap) => {
      const val = snap.val() as Partial<PushConfig> | null
      if (!val) return
      const next: PushConfig = {
        oneSignalAppId: (val.oneSignalAppId || activePushConfig.oneSignalAppId || '').trim(),
        pushWorkerUrl: (val.pushWorkerUrl || activePushConfig.pushWorkerUrl || '').trim(),
      }
      if (next.oneSignalAppId || next.pushWorkerUrl) {
        activePushConfig = next
        try {
          localStorage.setItem(STORAGE_PUSH_CONFIG_KEY, JSON.stringify(next))
        } catch {
          // ignore
        }
        cb(next)
      }
    },
    () => {
      // ignore permission errors on optional appConfig/push node
    }
  )
}

export function isIosBrowserNotInstalled(): boolean {
  if (typeof window === 'undefined') return false
  const ua = navigator.userAgent || ''
  const isIos = /iPad|iPhone|iPod/.test(ua)
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    Boolean((navigator as any).standalone)
  return isIos && !isStandalone
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  return Notification.permission
}

function getServiceWorkerOptions(): { serviceWorkerPath: string; scope: string } {
  const rawBase = import.meta.env.BASE_URL || '/'
  const scope = rawBase.endsWith('/') ? rawBase : `${rawBase}/`
  const trimmed = scope.replace(/^\/+/, '')
  const serviceWorkerPath = `${trimmed}OneSignalSDKWorker.js`
  return { serviceWorkerPath, scope }
}

export function initOneSignalPush(cfg: PushConfig, myCode: string): void {
  const appId = cfg.oneSignalAppId.trim()
  if (!appId || !myCode) return
  if (typeof window === 'undefined') return

  window.OneSignalDeferred = window.OneSignalDeferred || []
  window.OneSignalDeferred.push(async (OneSignal: any) => {
    try {
      if (initializedAppId !== appId) {
        const { serviceWorkerPath, scope } = getServiceWorkerOptions()
        await OneSignal.init({
          appId,
          serviceWorkerPath,
          serviceWorkerParam: { scope },
          allowLocalhostAsSecureOrigin: true,
        })
        initializedAppId = appId
      }
      await OneSignal.login(myCode.toUpperCase())
    } catch {
      // ignore init errors if user hasn't finished dashboard setup
    }
  })
}

export async function enablePhoneNotifications(
  myCode: string,
  cfg: PushConfig = activePushConfig
): Promise<{ ok: boolean; permission: NotificationPermission | 'unsupported'; message: string }> {
  if (isIosBrowserNotInstalled()) {
    return {
      ok: false,
      permission: 'default',
      message:
        'Trên iPhone: bạn hãy bấm nút Chia sẻ ⬆️ → "Thêm vào MH chính" rồi mở app từ màn hình chính để bật thông báo đẩy nhé!',
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      ok: false,
      permission: 'unsupported',
      message: 'Trình duyệt này chưa hỗ trợ thông báo đẩy.',
    }
  }

  // Request browser notification permission first
  let perm: NotificationPermission = Notification.permission
  if (perm !== 'granted') {
    try {
      perm = await Notification.requestPermission()
    } catch {
      perm = Notification.permission
    }
  }

  if (perm !== 'granted') {
    return {
      ok: false,
      permission: perm,
      message:
        perm === 'denied'
          ? 'Bạn đã chặn thông báo trong cài đặt trình duyệt. Hãy bật lại quyền Thông báo cho trang web này nhé!'
          : 'Bạn chưa đồng ý cấp quyền thông báo.',
    }
  }

  // If OneSignal App ID is set, ensure OneSignal is logged in & opted-in
  if (cfg.oneSignalAppId.trim()) {
    await new Promise<void>((resolve) => {
      window.OneSignalDeferred = window.OneSignalDeferred || []
      window.OneSignalDeferred.push(async (OneSignal: any) => {
        try {
          if (initializedAppId !== cfg.oneSignalAppId.trim()) {
            const { serviceWorkerPath, scope } = getServiceWorkerOptions()
            await OneSignal.init({
              appId: cfg.oneSignalAppId.trim(),
              serviceWorkerPath,
              serviceWorkerParam: { scope },
              allowLocalhostAsSecureOrigin: true,
            })
            initializedAppId = cfg.oneSignalAppId.trim()
          }
          await OneSignal.login(myCode.toUpperCase())
          if (OneSignal.User?.PushSubscription?.optIn) {
            await OneSignal.User.PushSubscription.optIn()
          }
        } catch {
          // fallback still works locally
        } finally {
          resolve()
        }
      })
      setTimeout(resolve, 3500)
    })

    return {
      ok: true,
      permission: 'granted',
      message: cfg.pushWorkerUrl
        ? '🔔 Đã bật Thông báo đẩy (kể cả khi tắt app)! Máy bạn đã sẵn sàng nhận tin từ người yêu~'
        : '🔔 Đã bật thông báo! Dán thêm link Cloudflare Worker trong Cài đặt để nhận Push kể cả khi tắt app nhé.',
    }
  }

  return {
    ok: true,
    permission: 'granted',
    message:
      '🔔 Đã bật thông báo điện thoại khi app đang mở! Để nhận Push kể cả lúc tắt hẳn app, dán OneSignal App ID + Worker URL trong mục ☰ Cài đặt nhé.',
  }
}

export async function showLocalPhoneNotification(opts: {
  title: string
  body: string
  tag?: string
}): Promise<void> {
  if (typeof window === 'undefined') return

  try {
    if ('vibrate' in navigator) {
      navigator.vibrate([120, 60, 120])
    }
  } catch {
    // ignore
  }

  if (!('Notification' in window) || Notification.permission !== 'granted') return

  const base = import.meta.env.BASE_URL || '/'
  const icon = `${base}icons/icon-192.png`
  const notifOptions: NotificationOptions = {
    body: opts.body,
    icon,
    badge: icon,
    tag: opts.tag || 'chon-mon-chat',
    data: { url: `${window.location.origin}${base}` },
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(opts.title, notifOptions)
        return
      }
    }
  } catch {
    // fallback below
  }

  try {
    new Notification(opts.title, notifOptions)
  } catch {
    // ignore
  }
}

export async function sendRemotePushToFriend(opts: {
  toCode: string
  title: string
  body: string
}): Promise<{ ok: boolean; error?: string }> {
  const workerUrl = activePushConfig.pushWorkerUrl.trim()
  if (!workerUrl || !opts.toCode) {
    return { ok: false, error: 'Chưa cấu hình Push Worker URL' }
  }

  const base = import.meta.env.BASE_URL || '/'
  const targetUrl = `${window.location.origin}${base}`

  try {
    const res = await fetch(workerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toCode: opts.toCode.toUpperCase(),
        title: opts.title,
        body: opts.body,
        url: targetUrl,
      }),
    })
    if (!res.ok) {
      const txt = await res.text().catch(() => '')
      return { ok: false, error: txt || `HTTP ${res.status}` }
    }
    return { ok: true }
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Lỗi mạng khi gọi Push Worker' }
  }
}
