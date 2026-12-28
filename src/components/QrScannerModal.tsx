import React, { useEffect, useId, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { Camera, ImagePlus, X } from 'lucide-react'

interface QrScannerModalProps {
  isOpen: boolean
  onClose: () => void
  onScanSuccess: (decodedText: string) => void
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  isOpen,
  onClose,
  onScanSuccess,
}) => {
  const regionId = useId().replace(/:/g, '')
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [isStarting, setIsStarting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    let cancelled = false
    setErrorMsg(null)
    setIsStarting(true)

    const startScanner = async () => {
      try {
        const scanner = new Html5Qrcode(regionId)
        scannerRef.current = scanner

        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            if (cancelled) return
            cancelled = true
            scanner
              .stop()
              .catch(() => undefined)
              .finally(() => {
                onScanSuccess(decodedText)
                onClose()
              })
          },
          () => {
            // ignore continuous frame misses
          }
        )
        if (!cancelled) setIsStarting(false)
      } catch {
        if (!cancelled) {
          setIsStarting(false)
          setErrorMsg(
            'Không mở được camera (hãy cấp quyền Camera hoặc dùng nút "Quét từ ảnh" bên dưới nhé!).'
          )
        }
      }
    }

    const timer = window.setTimeout(startScanner, 180)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      const sc = scannerRef.current
      scannerRef.current = null
      if (sc) {
        sc.stop()
          .catch(() => undefined)
          .finally(() => {
            try {
              sc.clear()
            } catch {
              // ignore
            }
          })
      }
    }
  }, [isOpen, regionId, onClose, onScanSuccess])

  if (!isOpen) return null

  const handleScanImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setErrorMsg(null)
    try {
      const sc = scannerRef.current || new Html5Qrcode(regionId)
      try {
        await sc.stop()
      } catch {
        // ignore if not running
      }
      const decoded = await sc.scanFile(file, false)
      onScanSuccess(decoded)
      onClose()
    } catch {
      setErrorMsg('Không đọc thấy mã QR trong ảnh này. Hãy chọn ảnh chụp rõ mã QR hơn nhé!')
    }
  }

  return (
    <div className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-[420px] bg-[#140B22] border border-purple-300/25 rounded-t-3xl sm:rounded-3xl p-5 space-y-4 animate-pop-in">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-[#FAF5FF] flex items-center gap-2">
              <Camera className="w-4 h-4 text-rose-400" />
              Quét Mã QR Kết Bạn
            </h3>
            <p className="text-xs text-[#DFCEF0] mt-0.5">
              Đưa camera vào mã QR trên điện thoại của người ấy
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative rounded-2xl overflow-hidden bg-black border-2 border-rose-400/40 min-h-[260px] flex items-center justify-center">
          <div id={regionId} className="w-full" />
          {isStarting && !errorMsg && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-xs font-bold text-[#E9D5FF]">
              Đang bật camera...
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="text-xs text-rose-200 bg-rose-500/20 border border-rose-400/35 rounded-xl px-3 py-2">
            {errorMsg}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleScanImageFile}
          className="hidden"
        />

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 py-2.5 px-3 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ImagePlus className="w-4 h-4" />
            Quét từ ảnh chụp QR
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-rose-500/25 border border-rose-400/40 text-rose-100 text-xs font-bold cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  )
}
