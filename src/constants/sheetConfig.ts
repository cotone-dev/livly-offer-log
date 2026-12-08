/** スプレッドシート内の対象シート名定数。 */
export const SHEET_NAMES = {
  inProgress: 'inProgress',
  closed: 'closed',
  settings: 'settings',
} as const

/** `inProgress` シートにおける GAS 操作対象の列番号（1始まり）。 */
export const IN_PROGRESS_COLUMNS = {
  userId: 1,
  proposalDate: 2,
  result: 3,
} as const

/** `closed` シートにおける列番号（1始まり）。 */
export const CLOSED_COLUMNS = {
  userId: 1,
  proposalDate: 2,
  result: 3,
  confirmedDate: 4,
} as const

/** シートの共通レイアウト定数。 */
export const SHEET_LAYOUT = {
  headerRowCount: 1,
  dataStartRow: 2,
  inProgressProposalColumnsCount: 2,
  inProgressEditColumnsCount: 3,
  closedColumnsCount: 4,
} as const

/** スプレッドシートの日時セルへ適用する表示形式。 */
export const DATE_TIME_FORMAT = 'yyyy-mm-dd hh:mm:ss'

/** ユーザーIDとして許可する文字列パターン（半角小文字英数字8桁）。 */
export const USER_ID_PATTERN = /^[a-z0-9]{8}$/

/** `settings` シートにおける提案結果オプションの参照範囲（A1表記）。 */
export const SETTINGS_VALIDATION_RANGE_A1 = 'A2:A'

/** ドキュメントロック取得時の最大待機時間（ミリ秒）。 */
export const LOCK_TIMEOUT_MS = 10000
