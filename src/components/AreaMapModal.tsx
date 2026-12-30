import React, { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  Bookmark,
  Crosshair,
  ExternalLink,
  HeartHandshake,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { FoodPlace, SavedLocationSlot, SelectedArea } from '../types'
import { PRESET_AREAS } from '../data/curatedPlaces'
import {
  AreaSearchResult,
  buildGoogleMapsSearchUrl,
  formatDistance,
  getHighAccuracyGpsPosition,
  reverseGeocodeNominatim,
  searchAreaNominatim,
} from '../services/mapService'

interface AreaMapModalProps {
  isOpen: boolean
  onClose: () => void
  selectedArea: SelectedArea
  places: FoodPlace[]
  isLoadingPlaces: boolean
  mapStatusText: string
  savedLocations: Record<string, SavedLocationSlot>
  onSaveLocationSlot: (key: 'my_home' | 'partner_home' | 'work', area: SelectedArea) => void
  onSelectArea: (area: SelectedArea) => void
  onDeletePlace: (place: FoodPlace) => void
}

const RADIUS_OPTIONS = [1000, 2000, 3000, 5000]

export const AreaMapModal: React.FC<AreaMapModalProps> = ({
  isOpen,
  onClose,
  selectedArea,
  places,
  isLoadingPlaces,
  mapStatusText,
  savedLocations,
  onSaveLocationSlot,
  onSelectArea,
  onDeletePlace,
}) => {
  const [searchQuery, setSearchQuery] = useState('')
  const [placeFilterQuery, setPlaceFilterQuery] = useState('')
  const [searchResults, setSearchResults] = useState<AreaSearchResult[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [isLocating, setIsLocating] = useState(false)
  const [gpsStatusText, setGpsStatusText] = useState<string | null>(null)
  const [gpsAccuracyMeters, setGpsAccuracyMeters] = useState<number | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [draftArea, setDraftArea] = useState<SelectedArea>(selectedArea)

  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const centerMarkerRef = useRef<L.Marker | null>(null)
  const radiusCircleRef = useRef<L.Circle | null>(null)
  const gpsAccuracyCircleRef = useRef<L.Circle | null>(null)
  const placeMarkersRef = useRef<L.LayerGroup | null>(null)

  useEffect(() => {
    setDraftArea(selectedArea)
  }, [selectedArea, isOpen])

  // Fast debounced auto-suggest as user types (350ms)
  useEffect(() => {
    if (!isOpen) return
    const q = searchQuery.trim()
    if (q.length < 3) {
      setSearchResults([])
      return
    }
    let cancelled = false
    const timer = window.setTimeout(async () => {
      setIsSearching(true)
      try {
        const results = await searchAreaNominatim(q)
        if (!cancelled) setSearchResults(results)
      } catch {
        // ignore background autocomplete errors
      } finally {
        if (!cancelled) setIsSearching(false)
      }
    }, 350)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [searchQuery, isOpen])

  useEffect(() => {
    if (!isOpen || !mapContainerRef.current) return

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove()
      mapInstanceRef.current = null
    }

    const map = L.map(mapContainerRef.current, {
      center: [draftArea.lat, draftArea.lng],
      zoom: draftArea.radiusMeters <= 1500 ? 15 : draftArea.radiusMeters <= 3000 ? 14 : 13,
      zoomControl: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map)

    placeMarkersRef.current = L.layerGroup().addTo(map)

    map.on('click', async (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng
      setDraftArea((prev) => ({
        ...prev,
        lat,
        lng,
        shortName: 'Đang lấy địa chỉ...',
        name: 'Đang xác định địa chỉ chính xác...',
      }))
      const geo = await reverseGeocodeNominatim(lat, lng)
      const next: SelectedArea = {
        lat,
        lng,
        radiusMeters: draftArea.radiusMeters,
        name: geo.name,
        shortName: geo.shortName,
      }
      setDraftArea(next)
    })

    mapInstanceRef.current = map

    setTimeout(() => {
      map.invalidateSize()
    }, 150)

    return () => {
      map.remove()
      mapInstanceRef.current = null
    }
  }, [isOpen])

  useEffect(() => {
    const map = mapInstanceRef.current
    if (!map) return

    if (centerMarkerRef.current) centerMarkerRef.current.remove()
    if (radiusCircleRef.current) radiusCircleRef.current.remove()
    if (gpsAccuracyCircleRef.current) {
      gpsAccuracyCircleRef.current.remove()
      gpsAccuracyCircleRef.current = null
    }

    radiusCircleRef.current = L.circle([draftArea.lat, draftArea.lng], {
      radius: draftArea.radiusMeters,
      color: '#F43F5E',
      fillColor: '#A855F7',
      fillOpacity: 0.14,
      weight: 2,
      dashArray: '6 4',
    }).addTo(map)

    if (gpsAccuracyMeters && gpsAccuracyMeters > 10 && gpsAccuracyMeters <= 3000) {
      gpsAccuracyCircleRef.current = L.circle([draftArea.lat, draftArea.lng], {
        radius: gpsAccuracyMeters,
        color: '#38BDF8',
        fillColor: '#38BDF8',
        fillOpacity: 0.12,
        weight: 1.5,
      }).addTo(map)
    }

    const homeIcon = L.divIcon({
      className: 'custom-home-pin',
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:linear-gradient(135deg,#F43F5E,#9333EA);border:2.5px solid #FDE68A;box-shadow:0 0 16px rgba(244,63,94,0.75);display:flex;align-items:center;justify-content:center;font-size:13px;">📍</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    })

    const marker = L.marker([draftArea.lat, draftArea.lng], {
      icon: homeIcon,
      draggable: true,
    })
      .bindPopup(`<b>📍 Vị trí của bạn</b><br/>${draftArea.name}<br/><small>(Kéo ghim để chỉnh chính xác từng mét)</small>`)
      .addTo(map)

    marker.on('dragend', async () => {
      const pos = marker.getLatLng()
      setDraftArea((prev) => ({
        ...prev,
        lat: pos.lat,
        lng: pos.lng,
        name: 'Đang xác định địa chỉ chính xác...',
        shortName: 'Đang lấy địa chỉ...',
      }))
      const geo = await reverseGeocodeNominatim(pos.lat, pos.lng)
      setDraftArea((prev) => ({
        ...prev,
        lat: pos.lat,
        lng: pos.lng,
        name: geo.name,
        shortName: geo.shortName,
      }))
    })

    centerMarkerRef.current = marker

    const zoom = draftArea.radiusMeters <= 1000 ? 15 : draftArea.radiusMeters <= 2500 ? 14 : 13
    map.setView([draftArea.lat, draftArea.lng], zoom, { animate: true })
  }, [draftArea.lat, draftArea.lng, draftArea.radiusMeters, gpsAccuracyMeters])

  useEffect(() => {
    const group = placeMarkersRef.current
    if (!group) return
    group.clearLayers()

    places.forEach((place) => {
      if (typeof place.lat !== 'number' || typeof place.lng !== 'number') return
      const icon = L.divIcon({
        className: 'custom-food-pin',
        html: `<div style="background:#1A102B;border:2px solid #F43F5E;border-radius:9999px;width:30px;height:30px;display:flex;align-items:center;justify-content:center;font-size:15px;box-shadow:0 3px 10px rgba(0,0,0,0.45);">${place.emoji}</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      })
      const gmapUrl = buildGoogleMapsSearchUrl(place)
      L.marker([place.lat, place.lng], { icon })
        .bindPopup(
          `<div style="min-width:170px;font-family:'Be Vietnam Pro',sans-serif;">
            <div style="font-weight:700;font-size:13px;color:#FAF5FF;">${place.emoji} ${place.name}</div>
            <div style="font-size:11px;color:#FDA4AF;font-weight:600;margin-top:2px;">${place.dishType}</div>
            <div style="font-size:11px;color:#D8C5EC;margin-top:4px;">📍 ${place.address}</div>
            <a href="${gmapUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:6px;font-size:11px;font-weight:700;color:#7DD3FC;text-decoration:none;">Mở Google Maps ↗</a>
          </div>`
        )
        .addTo(group)
    })
  }, [places, isOpen])

  if (!isOpen) return null

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!searchQuery.trim()) return
    setIsSearching(true)
    setErrorMsg(null)
    try {
      const results = await searchAreaNominatim(searchQuery)
      setSearchResults(results)
      if (results.length === 0) {
        setErrorMsg('Không tìm thấy địa chỉ này. Thử gõ số nhà, tên đường hoặc tên quận nhé!')
      }
    } catch {
      setErrorMsg('Lỗi mạng khi tìm địa chỉ. Bạn có thể chấm trực tiếp lên bản đồ!')
    } finally {
      setIsSearching(false)
    }
  }

  const handleUseGps = async () => {
    if (!navigator.geolocation) {
      setErrorMsg('Trình duyệt không hỗ trợ GPS.')
      return
    }
    setIsLocating(true)
    setErrorMsg(null)
    setGpsStatusText('📡 Đang khóa vệ tinh GPS chuẩn từng mét (~3 giây)...')
    try {
      const fix = await getHighAccuracyGpsPosition((acc) => {
        setGpsStatusText(`📡 Đang tinh chỉnh GPS (sai số ±${acc} m)...`)
      })
      setGpsAccuracyMeters(fix.accuracyMeters)
      const geo = await reverseGeocodeNominatim(fix.lat, fix.lng)
      const next: SelectedArea = {
        lat: fix.lat,
        lng: fix.lng,
        radiusMeters: draftArea.radiusMeters,
        name: geo.name,
        shortName: geo.shortName,
      }
      setDraftArea(next)

      if (fix.isCoarse) {
        setGpsStatusText(
          `⚠️ Sai số GPS ~${fix.accuracyMeters >= 1000 ? `${(fix.accuracyMeters / 1000).toFixed(1)} km` : `${fix.accuracyMeters} m`} (định vị qua Wi-Fi/máy tính). Hãy kéo ghim 📍 trên bản đồ về đúng nhà bạn rồi bấm Xác nhận!`
        )
      } else {
        setGpsStatusText(`🎯 Đã khóa GPS chuẩn (±${fix.accuracyMeters} m): ${geo.name}`)
        onSelectArea(next)
      }
    } catch (err: any) {
      setGpsStatusText(null)
      setErrorMsg(
        err?.message ||
          'Không lấy được vị trí GPS (hãy cấp quyền vị trí hoặc gõ địa chỉ nhà bạn nhé).'
      )
    } finally {
      setIsLocating(false)
    }
  }

  const handleApplyArea = () => {
    onSelectArea(draftArea)
    onClose()
  }

  const handleMidpointBetweenCouple = async () => {
    const a = savedLocations.my_home?.area
    const b = savedLocations.partner_home?.area
    if (!a || !b) return
    const midLat = (a.lat + b.lat) / 2
    const midLng = (a.lng + b.lng) / 2
    const geo = await reverseGeocodeNominatim(midLat, midLng)
    const midArea: SelectedArea = {
      lat: midLat,
      lng: midLng,
      radiusMeters: draftArea.radiusMeters,
      name: `💞 Điểm giữa 2 đứa · ${geo.name}`,
      shortName: `Giữa 2 đứa (${geo.shortName})`,
    }
    setDraftArea(midArea)
    onSelectArea(midArea)
    onClose()
  }

  const hasBothHomes = Boolean(savedLocations.my_home && savedLocations.partner_home)

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-[520px] max-h-[92vh] glass-panel rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden animate-pop-in">
        {/* Header */}
        <div className="px-5 pt-4 pb-3 bg-black/30 border-b border-purple-300/15 flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-[#FAF5FF] flex items-center gap-2">
              <MapPin className="w-4 h-4 text-rose-400" />
              Xác định vị trí & Địa chỉ chính xác của bạn
            </h2>
            <p className="text-xs text-[#B8A8C9] mt-0.5">
              Bấm GPS, nhập số nhà/tên đường hoặc kéo ghim đỏ đến đúng chỗ bạn ở
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 text-[#E9D5FF] hover:bg-white/20 flex items-center justify-center transition cursor-pointer"
            aria-label="Đóng bản đồ"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-4 py-3 space-y-3">
          {/* Search bar + GPS */}
          <div className="flex gap-2">
            <form onSubmit={handleSearch} className="flex-1 relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nhập địa chỉ nhà bạn (VD: 123 Lê Lợi, Q1; 45 Xuân Thủy)..."
                className="w-full pl-9 pr-16 py-2.5 text-sm bg-black/40 border border-purple-300/20 rounded-xl focus:outline-none focus:border-rose-400 text-[#FAF5FF] placeholder:text-[#8E7CA8]"
              />
              <Search className="w-4 h-4 text-[#9B8AB5] absolute left-3 top-1/2 -translate-y-1/2" />
              <button
                type="submit"
                disabled={isSearching}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1 text-xs font-bold bg-gradient-to-r from-rose-500 to-purple-600 text-white rounded-lg transition cursor-pointer disabled:opacity-60"
              >
                {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Tìm'}
              </button>
            </form>
            <button
              type="button"
              onClick={handleUseGps}
              disabled={isLocating}
              title="Lấy vị trí GPS hiện tại"
              className="px-3 py-2.5 bg-rose-500/20 border border-rose-400/40 rounded-xl text-rose-200 hover:bg-rose-500/30 transition flex items-center gap-1.5 text-xs font-bold shrink-0 cursor-pointer"
            >
              {isLocating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Crosshair className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">GPS</span>
            </button>
          </div>

          {errorMsg && (
            <div className="text-xs text-rose-200 bg-rose-500/20 border border-rose-400/35 rounded-xl px-3 py-2">
              {errorMsg}
            </div>
          )}

          {gpsStatusText && (
            <div
              className={`text-xs rounded-xl px-3 py-2 font-semibold border ${
                gpsStatusText.startsWith('⚠️')
                  ? 'bg-amber-500/20 border-amber-400/40 text-amber-100'
                  : gpsStatusText.startsWith('🎯')
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-100'
                    : 'bg-sky-500/20 border-sky-400/35 text-sky-100 animate-pulse'
              }`}
            >
              {gpsStatusText}
            </div>
          )}

          {searchResults.length > 0 && (
            <div className="bg-[#1A102B] border border-purple-300/20 rounded-xl divide-y divide-purple-300/10 overflow-hidden shadow-lg">
              {searchResults.map((res, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    const next: SelectedArea = {
                      lat: res.lat,
                      lng: res.lng,
                      radiusMeters: draftArea.radiusMeters,
                      name: res.displayName,
                      shortName: res.shortName,
                    }
                    setDraftArea(next)
                    setSearchResults([])
                    setSearchQuery('')
                    onSelectArea(next)
                    onClose()
                  }}
                  className="w-full text-left px-3 py-2.5 hover:bg-rose-500/15 transition flex items-start gap-2 cursor-pointer"
                >
                  <MapPin className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-[#FAF5FF]">{res.shortName}</div>
                    <div className="text-[11px] text-[#B8A8C9] line-clamp-1">{res.displayName}</div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Saved Couple Spots & Midpoint Finder */}
          <div className="bg-black/30 rounded-2xl border border-purple-300/20 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-[#FAF5FF] flex items-center gap-1.5">
                <Bookmark className="w-3.5 h-3.5 text-rose-400" />
                Địa điểm quen & Tìm quán ở giữa 2 đứa
              </span>
              {hasBothHomes && (
                <button
                  type="button"
                  onClick={handleMidpointBetweenCouple}
                  className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-rose-500 to-purple-600 text-white text-[10px] font-extrabold flex items-center gap-1 shadow-sm cursor-pointer"
                >
                  <HeartHandshake className="w-3 h-3" />
                  Ở giữa 2 đứa
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['my_home', 'Nhà Anh', '🏠'],
                  ['partner_home', 'Nhà Em', '🏡'],
                  ['work', 'Công ty', '🏢'],
                ] as ['my_home' | 'partner_home' | 'work', string, string][]
              ).map(([key, label, emoji]) => {
                const slot = savedLocations[key]
                return (
                  <div
                    key={key}
                    className="rounded-xl bg-white/6 border border-purple-300/15 p-1.5 flex flex-col gap-1"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (slot) {
                          setDraftArea(slot.area)
                          onSelectArea(slot.area)
                          onClose()
                        } else {
                          onSaveLocationSlot(key, draftArea)
                        }
                      }}
                      className="text-left cursor-pointer"
                    >
                      <div className="text-[11px] font-extrabold text-white truncate">
                        {emoji} {label}
                      </div>
                      <div className="text-[9px] text-[#DFCEF0] truncate">
                        {slot ? slot.area.shortName : 'Chạm để lưu vị trí này'}
                      </div>
                    </button>
                    {slot && (
                      <button
                        type="button"
                        onClick={() => onSaveLocationSlot(key, draftArea)}
                        className="text-[9px] font-bold text-rose-300 hover:underline text-left cursor-pointer"
                      >
                        Cập nhật vị trí hiện tại
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
            {!hasBothHomes && (
              <div className="text-[10px] text-[#BBA8D1]">
                💡 Lưu cả <b>Nhà Anh</b> & <b>Nhà Em</b> để mở nút <b>💞 Ở giữa 2 đứa</b> (tự tìm quán ngay trung điểm cho cả 2 đỡ đi xa!).
              </div>
            )}
          </div>

          {/* Quick area presets */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {PRESET_AREAS.map((preset) => {
              const active = draftArea.shortName === preset.shortName
              return (
                <button
                  key={preset.shortName}
                  onClick={() => {
                    const next = { ...preset, radiusMeters: draftArea.radiusMeters }
                    setDraftArea(next)
                    onSelectArea(next)
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer border ${
                    active
                      ? 'bg-gradient-to-r from-rose-500 to-purple-600 text-white border-rose-300/50'
                      : 'bg-black/30 text-[#C4B4D6] border-purple-300/15 hover:border-rose-400/40'
                  }`}
                >
                  {preset.shortName}
                </button>
              )
            })}
          </div>

          {/* Interactive Map */}
          <div className="relative rounded-2xl overflow-hidden border border-purple-300/25 shadow-lg">
            <div ref={mapContainerRef} className="w-full h-[250px] sm:h-[270px]" />
            <div className="absolute bottom-2 left-2 right-2 z-[400] pointer-events-none flex justify-between items-center gap-2">
              <div className="pointer-events-auto bg-[#120A1E]/92 backdrop-blur-md px-3 py-1.5 rounded-xl border border-purple-300/25 shadow-md text-[11px] font-semibold text-[#FAF5FF] truncate max-w-[72%]">
                📍 {draftArea.name}
              </div>
              <a
                href={`https://www.google.com/maps/search/qu%C3%A1n+%C4%83n/@${draftArea.lat},${draftArea.lng},15z`}
                target="_blank"
                rel="noopener noreferrer"
                className="pointer-events-auto bg-gradient-to-r from-rose-500 to-purple-600 text-white px-2.5 py-1.5 rounded-xl shadow-md text-[11px] font-bold flex items-center gap-1 shrink-0"
              >
                Google Maps
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* Radius selector */}
          <div className="flex items-center justify-between bg-black/30 px-3.5 py-2.5 rounded-xl border border-purple-300/15">
            <span className="text-xs font-bold text-[#E9D5FF] flex items-center gap-1.5">
              <Navigation className="w-3.5 h-3.5 text-rose-400" />
              Bán kính quét quán:
            </span>
            <div className="flex gap-1.5">
              {RADIUS_OPTIONS.map((r) => (
                <button
                  key={r}
                  onClick={() => setDraftArea((prev) => ({ ...prev, radiusMeters: r }))}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    draftArea.radiusMeters === r
                      ? 'bg-rose-500 text-white'
                      : 'bg-white/8 text-[#C4B4D6] hover:bg-white/15'
                  }`}
                >
                  {r / 1000} km
                </button>
              ))}
            </div>
          </div>

          {/* Found places list */}
          <div className="bg-black/30 rounded-2xl border border-purple-300/15 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#FAF5FF]">
                {isLoadingPlaces ? 'Đang quét quán quanh vị trí bạn...' : mapStatusText}
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-200 shrink-0">
                {places.length} quán
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={placeFilterQuery}
                onChange={(e) => setPlaceFilterQuery(e.target.value)}
                placeholder="Lọc nhanh tên quán / món (VD: ốc, phở, bánh mì)..."
                className="flex-1 px-2.5 py-1.5 text-xs bg-black/40 border border-purple-300/20 rounded-lg text-[#FAF5FF] placeholder:text-[#8E7CA8] focus:outline-none focus:border-rose-400"
              />
              <a
                href={`https://www.google.com/maps/search/qu%C3%A1n+%C4%83n+v%E1%BB%89a+h%C3%A8/@${draftArea.lat},${draftArea.lng},15z`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/35 text-amber-200 text-[11px] font-bold whitespace-nowrap hover:bg-amber-500/30 flex items-center gap-1"
              >
                🛵 Vỉa hè GG Maps
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
              {places
                .filter((p) => {
                  const q = placeFilterQuery.trim().toLowerCase()
                  if (!q) return true
                  return (
                    p.name.toLowerCase().includes(q) ||
                    p.dishType.toLowerCase().includes(q) ||
                    p.address.toLowerCase().includes(q)
                  )
                })
                .map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 text-xs py-1.5 px-2 rounded-xl bg-white/5 border border-purple-300/10"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#FAF5FF] truncate flex items-center gap-1.5">
                        <span className="truncate">
                          {p.emoji} {p.name}
                        </span>
                        {p.isStreetFood && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 text-[9px] font-extrabold shrink-0">
                            🛵 Vỉa hè
                          </span>
                        )}
                      </div>
                      <a
                        href={buildGoogleMapsSearchUrl(p)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-[#D8C5EC] hover:text-sky-300 hover:underline block truncate"
                      >
                        📍 {p.address}
                      </a>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {typeof p.distanceKm === 'number' && (
                        <span className="text-[10px] font-bold text-[#D8C5EC] bg-white/8 px-1.5 py-0.5 rounded-md">
                          {formatDistance(p.distanceKm)}
                        </span>
                      )}
                      <a
                        href={buildGoogleMapsSearchUrl(p)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sky-300 hover:text-sky-200 p-1"
                        title="Xem trên Google Maps"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        onClick={() => onDeletePlace(p)}
                        className="text-[#9F8DB8] hover:text-rose-400 p-1 cursor-pointer"
                        title="Xóa quán này khỏi danh sách"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="p-4 bg-black/35 border-t border-purple-300/15 flex gap-2.5">
          <button
            onClick={handleApplyArea}
            className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-rose-500 to-purple-600 hover:from-rose-400 hover:to-purple-500 text-white font-extrabold text-sm shadow-lg shadow-rose-500/25 flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Xác nhận vị trí & Quét quán
          </button>
          <button
            onClick={onClose}
            className="px-5 py-3 rounded-xl bg-white/12 hover:bg-white/20 text-white font-bold text-sm transition cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  )
}
