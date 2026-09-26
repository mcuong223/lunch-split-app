import { useEffect, useState } from 'react'
import { clearSetting, getSetting, setSetting } from '../lib/supabase'
import { INITIAL_SEASON, isSeasonSetting, resolveSeason, type SeasonPreset } from '../lib/season'

const KEY = 'season_theme'

/**
 * Season đang dùng. Khởi tạo đồng bộ từ VITE_SEASON_THEME (không chờ network,
 * nên không nháy), sau đó đọc app_settings trên Supabase và ghi đè nếu có row.
 * .env chỉ là initial value / fallback khi chưa có row hoặc fetch lỗi.
 *
 * ĐỔI LÚC CHẠY: mở URL app kèm ?season=<auto|none|midautumn|christmas|tet>.
 * Dùng ?season=reset để xoá row, trả quyền điều khiển về cho .env — không có nó thì
 * một khi đã set, row luôn thắng và .env thành vô dụng vĩnh viễn.
 * Giá trị được ghi xuống DB (dùng chung cả team), param bị xoá khỏi thanh địa
 * chỉ ngay sau đó để F5 không ghi lại. Máy khác thấy ở lần load kế tiếp.
 *
 * Lưu ý: ghi bằng anon key và không qua master key gate — giống mọi bảng khác
 * trong app (RLS đều là allow_all_anon), nên không mở rộng thêm bề mặt tấn công.
 */
export function useSeason(): SeasonPreset {
  const [season, setSeason] = useState<SeasonPreset>(INITIAL_SEASON)

  useEffect(() => {
    let cancelled = false

    async function sync() {
      const param = new URLSearchParams(window.location.search).get('season')

      if (param !== null) {
        // Xoá param dù hợp lệ hay không, để reload không ghi lại lần nữa.
        const url = new URL(window.location.href)
        url.searchParams.delete('season')
        window.history.replaceState({}, '', url)

        const value = param.trim().toLowerCase()
        if (value === 'reset') {
          try {
            await clearSetting(KEY)
            if (!cancelled) setSeason(INITIAL_SEASON)
            return
          } catch (e) {
            console.warn('[season] Không xoá được app_settings:', e)
          }
        } else if (isSeasonSetting(value)) {
          try {
            await setSetting(KEY, value)
            if (!cancelled) setSeason(resolveSeason(value, new Date()))
            return
          } catch (e) {
            console.warn('[season] Không ghi được app_settings:', e)
          }
        } else {
          console.warn(`[season] ?season="${param}" không hợp lệ — bỏ qua.`)
        }
      }

      try {
        const stored = await getSetting(KEY)
        if (stored !== null && !cancelled) setSeason(resolveSeason(stored, new Date()))
      } catch (e) {
        console.warn('[season] Không đọc được app_settings, dùng giá trị .env:', e)
      }
    }

    sync()
    return () => { cancelled = true }
  }, [])

  return season
}
