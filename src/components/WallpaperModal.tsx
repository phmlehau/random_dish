import React, { useRef } from 'react'
import { ImagePlus, RotateCcw, Sparkles, X } from 'lucide-react'

export interface WallpaperConfig {
  imageUrl: string | null
  opacity: number // 0.25 to 1.0 (wallpaper visibility)
  blur: number // 0 to 8 px (wallpaper blur)
  cardOpacity: number // 0.05 to 0.82 (cards & panels opacity)
  cardBlur: number // 0 to 14 px (0 = razor-sharp photo behind cards!)
}

interface WallpaperModalProps {
  isOpen: boolean
  config: WallpaperConfig
  onClose: () => void
  onChange: (next: WallpaperConfig) => void
}

export const WallpaperModal: React.FC<WallpaperModalProps> = ({
  isOpen,
  config,
  onClose,
  onChange,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  if (!isOpen) return null

  const cardOpacity = typeof config.cardOpacity === 'number' ? config.cardOpacity : 0.36
  const cardBlur = typeof config.cardBlur === 'number' ? config.cardBlur : 0
  const cardTransparencyPct = Math.round((1 - cardOpacity) * 100)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null
      if (result) {
        onChange({ ...config, imageUrl: result })
      }
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4">
      <div className="w-full max-w-[440px] glass-panel rounded-t-3xl sm:rounded-3xl p-5 space-y-4 animate-pop-in">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-[#FAF5FF] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-rose-400" />
              Ảnh Nền & Độ Trong Của Thẻ
            </h2>
            <p className="text-xs text-[#DFCEF0] mt-0.5">
              Kéo thanh chỉnh trực tiếp để xem ảnh nền phía sau rõ đúng ý bạn
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-[#E9D5FF] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Upload Preview */}
        <div className="relative h-36 rounded-2xl overflow-hidden border border-purple-300/25 bg-[#120A1E] flex items-center justify-center">
          {config.imageUrl ? (
            <>
              <img
                src={config.imageUrl}
                alt="Ảnh nền"
                className="w-full h-full object-cover"
                style={{
                  opacity: config.opacity,
                  filter: `blur(${config.blur}px)`,
                }}
              />
              {/* Mini live card preview over wallpaper */}
              <div
                className="absolute inset-x-4 bottom-3 px-3 py-2 rounded-xl border border-purple-200/30 text-white text-xs font-bold flex items-center justify-between"
                style={{
                  backgroundColor: `rgba(15, 9, 25, ${cardOpacity})`,
                  backdropFilter: cardBlur > 0 ? `blur(${cardBlur}px)` : 'none',
                }}
              >
                <span>🐾 Trong {cardTransparencyPct}% · Mờ {cardBlur}px</span>
                <span className="text-rose-300">{cardBlur === 0 ? 'Nét căng!' : 'Kính mờ'}</span>
              </div>
            </>
          ) : (
            <div className="text-center px-4 space-y-1.5">
              <div className="text-3xl">🌙</div>
              <div className="text-xs font-bold text-[#E9D5FF]">
                Chưa gắn ảnh nền — Đang dùng nền Đêm Ma Mị
              </div>
              <p className="text-[11px] text-[#BBA8D1]">
                Chọn ảnh người yêu bên dưới để phủ lãng mạn phía sau các thẻ kính!
              </p>
            </div>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex gap-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-rose-500 to-purple-600 hover:from-rose-400 hover:to-purple-500 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-rose-500/25 cursor-pointer"
          >
            <ImagePlus className="w-4 h-4" />
            Chọn ảnh từ máy
          </button>
          {config.imageUrl && (
            <button
              onClick={() => onChange({ ...config, imageUrl: null })}
              className="px-3.5 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-[#E9D5FF] text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Gỡ ảnh
            </button>
          )}
        </div>

        {/* Sliders */}
        <div className="space-y-3.5 pt-1">
          {/* NEW: Card Transparency Slider */}
          <div className="space-y-1.5 bg-black/25 p-3 rounded-2xl border border-purple-300/20">
            <div className="flex justify-between text-xs font-extrabold text-[#FAF5FF]">
              <span>💎 Độ trong suốt của các thẻ & khung</span>
              <span className="text-pink-300">{cardTransparencyPct}%</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={0.82}
              step={0.03}
              value={0.87 - cardOpacity}
              onChange={(e) => {
                const inverted = Math.round((0.87 - parseFloat(e.target.value)) * 100) / 100
                onChange({ ...config, cardOpacity: Math.min(0.82, Math.max(0.05, inverted)) })
              }}
              className="w-full accent-pink-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-[#C4B4D6]">
              <span>Đậm rõ chữ</span>
              <span>Trong veo thấy rõ ảnh</span>
            </div>
            {/* Quick presets */}
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {[
                { label: '✨ Siêu trong nét', val: 0.14, cBlur: 0 },
                { label: '🌙 Cân bằng nét', val: 0.36, cBlur: 0 },
                { label: '🌫️ Kính mờ nhẹ', val: 0.42, cBlur: 6 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    onChange({ ...config, cardOpacity: preset.val, cardBlur: preset.cBlur, blur: 0 })
                  }
                  className={`py-1.5 rounded-lg text-[10px] font-extrabold border transition cursor-pointer ${
                    Math.abs(cardOpacity - preset.val) < 0.06 && cardBlur === preset.cBlur
                      ? 'bg-pink-500/30 border-pink-300 text-white'
                      : 'bg-white/8 border-white/15 text-[#D8C5EC] hover:bg-white/15'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Dedicated Card Glass Blur Slider (0px = NO blur!) */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-bold text-[#E9D5FF]">
              <span>🫧 Độ mờ kính của khung thẻ (0px = không làm mờ ảnh)</span>
              <span className="text-sky-300">{cardBlur} px</span>
            </div>
            <input
              type="range"
              min={0}
              max={14}
              step={1}
              value={cardBlur}
              onChange={(e) => onChange({ ...config, cardBlur: parseFloat(e.target.value) })}
              className="w-full accent-sky-400 cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs font-bold text-[#E9D5FF]">
              <span>Độ sáng rõ ảnh nền</span>
              <span className="text-rose-300">{Math.round(config.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.25}
              max={1}
              step={0.05}
              value={config.opacity}
              onChange={(e) => onChange({ ...config, opacity: parseFloat(e.target.value) })}
              className="w-full accent-rose-500 cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs font-bold text-[#E9D5FF]">
              <span>Độ mờ sương ảnh nền (Blur)</span>
              <span className="text-purple-300">{config.blur} px</span>
            </div>
            <input
              type="range"
              min={0}
              max={8}
              step={0.5}
              value={config.blur}
              onChange={(e) => onChange({ ...config, blur: parseFloat(e.target.value) })}
              className="w-full accent-purple-500 cursor-pointer"
            />
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs cursor-pointer"
        >
          Xong
        </button>
      </div>
    </div>
  )
}
