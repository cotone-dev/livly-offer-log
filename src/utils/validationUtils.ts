import { USER_ID_PATTERN } from '@/constants/sheetConfig'

/** セルの値が空（未定義・空白文字のみ）であるかを判定する。 */
export const isEmptyCellValue = (value: unknown): boolean => {
  if (value === undefined || value === null) {
    return true
  }

  if (typeof value === 'string') {
    return value.trim() === ''
  }

  return false
}

/** セルの値を前後の空白を除いた文字列へ正規化する。空または不正な値の場合は `undefined` を返す。 */
export const normalizeCellText = (value: unknown): string | undefined => {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed === '' ? undefined : trimmed
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value)
  }

  return undefined
}

/** 正規化済みのユーザーID文字列が半角小文字英数字の8桁であるかを判定する。 */
export const isValidUserId = (userId: string): boolean => {
  return USER_ID_PATTERN.test(userId)
}
