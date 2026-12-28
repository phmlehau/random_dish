import React, { useRef } from 'react'
import { ImagePlus, Palette, RotateCcw, Sparkles, Type, X } from 'lucide-react'

export interface WallpaperConfig {
  imageUrl: string | null
  opacity: number // 0.25 to 1.0 (wallpaper visibility)
  blur: number // 0 to 8 px (wallpaper blur)
  cardOpacity: number // 0.05 to 0.82 (cards & panels opacity)
  cardBlur: number // 0 to 14 px (0 = razor-sharp photo behind cards!)
  textColor: string // hex color for text across the app
  textBoldness: number // 1 (nhẹ) to 4 (siêu đậm & viền nổi)
}

interface WallpaperModalProps {
  isOpen: boolean
  config: WallpaperConfig
  onClose: () => void
  onChange: (next: WallpaperConfig) => void
}

const TEXT_COLOR_PRESETS = [
  { label: 'Trắng ngọc', hex: '#FAF5FF', ring: 'border-purple-200' },
  { label: 'Hồng phấn', hex: '#FFD1E6', ring: 'border-pink-300' },
  { label: 'Vàng kem', hex: '#FEF08A', ring: 'border-amber-300' },
  { label: 'Xanh băng', hex: '#BAE6FD', ring: 'border-sky-300' },
  { label: 'Đen huyền', hex: '#140B1C', ring: 'border-neutral-400' },
  { label: 'Đỏ rượu', hex: '#4C0519', ring: 'border-rose-400' },
]

const BOLDNESS_LABELS: Record<number, string> = {
  1: 'Mảnh nhẹ',
  2: 'Chuẩn rõ',
  3: 'Đậm nét',
  4: 'Siêu đậm + Viền nổi',
}

export function isLightHexColor(hex: string): boolean {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return true
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.45
}

export const WallpaperModal: React.FC<WallpaperModalProps> = ({
  isOpen,
  config,
  onClose,
  onChange,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  if (!isOpen) return null

  const cardOpacity = typeof config.cardOpacity === 'number' ? config.cardOpacity : 0.34
  const cardBlur = typeof config.cardBlur === 'number' ? config.cardBlur : 0
  const textColor = config.textColor || '#FAF5FF'
  const textBoldness = typeof config.textBoldness === 'number' ? config.textBoldness : 2
  const cardTransparencyPct = Math.round((1 - cardOpacity) * 100)
  const lightText = isLightHexColor(textColor)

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
      <div className="w-full max-w-[440px] max-h-[90vh] bg-[#140B22]/92 backdrop-blur-md border border-purple-300/25 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-pop-in">
        {/* Header */}
        <div className="px-5 pt-4 pb-3 border-b border-purple-300/15 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base font-extrabold text-[#FAF5FF] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-rose-400" />
              Ảnh Nền, Độ Trong & Màu Chữ
            </h2>
            <p className="text-xs text-[#DFCEF0] mt-0.5">
              Tùy chỉnh màu chữ, độ đậm và độ trong thẻ cho khớp với ảnh của bạn
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-[#E9D5FF] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Live Preview */}
          <div className="relative h-32 rounded-2xl overflow-hidden border border-purple-300/25 bg-[#120A1E] flex items-center justify-center">
            {config.imageUrl ? (
              <img
                src={config.imageUrl}
                alt="Ảnh nền"
                className="w-full h-full object-cover"
                style={{
                  opacity: config.opacity,
                  filter: `blur(${config.blur}px)`,
                }}
              />
            ) : (
              <div className="text-xs font-bold text-[#BBA8D1]">🌙 Nền Đêm Ma Mị mặc định</div>
            )}
            <div
              className="absolute inset-x-3 bottom-2.5 px-3 py-2 rounded-xl border border-purple-200/30 flex items-center justify-between gap-2"
              style={{
                backgroundColor: `rgba(15, 9, 25, ${cardOpacity})`,
                backdropFilter: cardBlur > 0 ? `blur(${cardBlur}px)` : 'none',
                color: textColor,
                fontWeight: textBoldness === 1 ? 500 : textBoldness === 2 ? 600 : textBoldness === 3 ? 700 : 800,
                textShadow: lightText
                  ? `0 1px ${4 + textBoldness * 3}px rgba(0,0,0,0.95)`
                  : `0 1px ${4 + textBoldness * 3}px rgba(255,255,255,0.95)`,
              }}
            >
              <span className="text-xs truncate">🐾 Phở Bò · 228 Xuân Diệu</span>
              <span className="text-[11px] shrink-0">Trong {cardTransparencyPct}%</span>
            </div>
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

          {/* TEXT COLOR & BOLDNESS CONTROLS */}
          <div className="space-y-3 bg-black/30 p-3.5 rounded-2xl border border-purple-300/20">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#FAF5FF] flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-pink-300" />
                Màu chữ cho hợp với ảnh nền
              </span>
              <label className="text-[11px] font-bold text-pink-300 flex items-center gap-1.5 cursor-pointer">
                <span>Tự chọn:</span>
                <input
                  type="color"
                  value={textColor}
                  onChange={(e) => onChange({ ...config, textColor: e.target.value })}
                  className="w-6 h-6 rounded-md border border-white/30 bg-transparent cursor-pointer"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {TEXT_COLOR_PRESETS.map((swatch) => {
                const active = textColor.toLowerCase() === swatch.hex.toLowerCase()
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() => onChange({ ...config, textColor: swatch.hex })}
                    className={`py-1.5 px-2 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
                      active
                        ? 'bg-pink-500/25 border-pink-300 text-white shadow-xs'
                        : 'bg-white/6 border-white/15 text-[#D8C5EC] hover:bg-white/12'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full border ${swatch.ring} shrink-0`}
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <span className="truncate">{swatch.label}</span>
                  </button>
                )
              })}
            </div>

            {/* Text Boldness & Contrast Slider */}
            <div className="space-y-1 pt-1">
              <div className="flex justify-between text-xs font-extrabold text-[#FAF5FF]">
                <span className="flex items-center gap-1.5">
                  <Type className="w-3.5 h-3.5 text-amber-300" />
                  Độ đậm & độ nổi của chữ
                </span>
                <span className="text-amber-300">{BOLDNESS_LABELS[textBoldness] || 'Chuẩn rõ'}</span>
              </div>
              <input
                type="range"
                min={1}
                max={4}
                step={1}
                value={textBoldness}
                onChange={(e) => onChange({ ...config, textBoldness: Number(e.target.value) })}
                className="w-full accent-amber-400 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-[#C4B4D6]">
                <span>Mảnh nhẹ</span>
                <span>Chuẩn</span>
                <span>Đậm</span>
                <span>Siêu nổi</span>
              </div>
            </div>
          </div>

          {/* CARD TRANSPARENCY & BLUR CONTROLS */}
          <div className="space-y-3 bg-black/30 p-3.5 rounded-2xl border border-purple-300/20">
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-extrabold text-[#FAF5FF]">
                <span>💎 Độ trong suốt các thẻ & khung</span>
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
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {[
                  { label: '✨ Siêu trong nét', val: 0.14, cBlur: 0 },
                  { label: '🌙 Cân bằng nét', val: 0.34, cBlur: 0 },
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

            <div className="space-y-1">
              <div className="flex justify-between text-xs font-bold text-[#E9D5FF]">
                <span>🫧 Độ mờ kính khung thẻ (0px = nét căng)</span>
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
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-purple-300/15 bg-black/30 flex gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              onChange({
                ...config,
                textColor: '#FAF5FF',
                textBoldness: 2,
                cardOpacity: 0.34,
                cardBlur: 0,
                blur: 0,
                opacity: 0.82,
              })
            }
            className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-[#D8C5EC] text-xs font-bold cursor-pointer"
          >
            Mặc định
          </button>
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-purple-600 text-white font-extrabold text-xs cursor-pointer"
          >
            Áp dụng & Đóng
          </button>
        </div>
      </div>
    </div>
  )
}
