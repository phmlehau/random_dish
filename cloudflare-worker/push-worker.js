/**
 * Cloudflare Worker miễn phí (100.000 lượt/ngày, không cần thẻ Visa)
 * Nhiệm vụ: Nhận yêu cầu từ app "Chọn món ăn nào" và bắn Push qua OneSignal REST API
 * mà KHÔNG lộ REST API Key ra ngoài trình duyệt.
 *
 * CÁCH CÀI TRONG 2 PHÚT (dash.cloudflare.com -> Workers & Pages -> Create Worker):
 * 1. Dán toàn bộ đoạn code này vào Worker -> bấm Deploy.
 * 2. Vào Settings -> Variables and Secrets -> thêm 2 biến:
 *    - ONESIGNAL_APP_ID      = (App ID lấy trong OneSignal -> Settings -> Keys & IDs)
 *    - ONESIGNAL_REST_API_KEY = (REST API Key lấy trong OneSignal -> Settings -> Keys & IDs, bật Encrypt/Secret)
 * 3. Copy đường link Worker (dạng https://ten-worker.ten-ban.workers.dev) dán vào mục ☰ Cài đặt -> Thông báo đẩy trong app!
 */

const ALLOWED_ORIGINS = [
  'https://phmlehau.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]

function getCorsHeaders(request) {
  const origin = request.headers.get('Origin') || ''
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : 'https://phmlehau.github.io'
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  }
}

export default {
  async fetch(request, env) {
    const cors = getCorsHeaders(request)

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors })
    }

    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ ok: true, service: 'chon-mon-push-worker' }), {
        status: 200,
        headers: { ...cors, 'Content-Type': 'application/json' },
      })
    }

    try {
      const { toCode, title, body, url } = await request.json()
      if (!toCode || !body) {
        return new Response(JSON.stringify({ error: 'Missing toCode or body' }), {
          status: 400,
          headers: { ...cors, 'Content-Type': 'application/json' },
        })
      }

      if (!env.ONESIGNAL_APP_ID || !env.ONESIGNAL_REST_API_KEY) {
        return new Response(
          JSON.stringify({ error: 'Missing ONESIGNAL_APP_ID or ONESIGNAL_REST_API_KEY secret' }),
          { status: 500, headers: { ...cors, 'Content-Type': 'application/json' } }
        )
      }

      const payload = {
        app_id: env.ONESIGNAL_APP_ID,
        target_channel: 'push',
        include_aliases: {
          external_id: [String(toCode).trim().toUpperCase()],
        },
        headings: { en: title || '🐾 Chọn món ăn nào' },
        contents: { en: String(body).slice(0, 220) },
        url: url || 'https://phmlehau.github.io/random_dish/',
      }

      const osRes = await fetch('https://api.onesignal.com/notifications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          Authorization: `Key ${env.ONESIGNAL_REST_API_KEY}`,
        },
        body: JSON.stringify(payload),
      })

      const data = await osRes.text()
      return new Response(data, {
        status: osRes.status,
        headers: { ...cors, 'Content-Type': 'application/json' },
      })
    } catch (err) {
      return new Response(JSON.stringify({ error: String(err) }), {
        status: 500,
        headers: { ...cors, 'Content-Type': 'application/json' },
      })
    }
  },
}
