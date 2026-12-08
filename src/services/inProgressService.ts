import { TOAST_DURATION_SECONDS, TOAST_MESSAGES, TOAST_TITLES } from '@/constants/messages'
import {
  DATE_TIME_FORMAT,
  IN_PROGRESS_COLUMNS,
  LOCK_TIMEOUT_MS,
  SETTINGS_VALIDATION_RANGE_A1,
  SHEET_LAYOUT,
  SHEET_NAMES,
} from '@/constants/sheetConfig'
import { appendClosedRows } from '@/services/closedService'
import type {
  CellUpdateChunk,
  ClosedRowTuple,
  CompletedRowEvaluation,
  EditRangeBounds,
} from '@/types/tradeLog'
import {
  buildUserIdEditPlan,
  evaluateCompletedRow,
  groupContiguousCellUpdates,
  includesTargetColumn,
  sortRowNumbersDescending,
} from '@/utils/inProgressUtils'

type InvalidReason = Extract<CompletedRowEvaluation, { status: 'invalid' }>['reason']

const INVALID_REASON_MESSAGES = {
  missing_required: TOAST_MESSAGES.missingProposalInfo,
  invalid_user_id: TOAST_MESSAGES.invalidUserId,
  invalid_date: TOAST_MESSAGES.invalidProposalDate,
} as const satisfies Record<InvalidReason, string>

/** 補充した空白行の C列へ設定するデータ入力規則を取得または生成する。 */
const resolveResultDataValidation = (
  spreadsheet: GoogleAppsScript.Spreadsheet.Spreadsheet,
  inProgressSheet: GoogleAppsScript.Spreadsheet.Sheet,
): GoogleAppsScript.Spreadsheet.DataValidation => {
  const existingRule
    = inProgressSheet
      .getRange(SHEET_LAYOUT.dataStartRow, IN_PROGRESS_COLUMNS.result)
      .getDataValidation() ?? undefined

  if (existingRule !== undefined) {
    return existingRule
  }

  const settingsSheet = spreadsheet.getSheetByName(SHEET_NAMES.settings)
  if (settingsSheet === null) {
    throw new Error(`シート "${SHEET_NAMES.settings}" が見つからない。`)
  }

  const sourceRange = settingsSheet.getRange(SETTINGS_VALIDATION_RANGE_A1)
  return SpreadsheetApp.newDataValidation()
    .requireValueInRange(sourceRange, true)
    .setAllowInvalid(false)
    .build()
}

/** `inProgress` シートの行削除後、総行数を維持するため最下部へ空白行を補充し書式・入力規則を継承する。 */
const replenishBottomBlankRows = (
  inProgressSheet: GoogleAppsScript.Spreadsheet.Sheet,
  rowCount: number,
  resultValidationRule: GoogleAppsScript.Spreadsheet.DataValidation,
): void => {
  if (rowCount <= 0) {
    return
  }

  const currentMaxRows = inProgressSheet.getMaxRows()
  inProgressSheet.insertRowsAfter(currentMaxRows, rowCount)

  const appendedStartRow = currentMaxRows + 1
  inProgressSheet
    .getRange(appendedStartRow, IN_PROGRESS_COLUMNS.proposalDate, rowCount, 1)
    .setNumberFormat(DATE_TIME_FORMAT)
  inProgressSheet
    .getRange(appendedStartRow, IN_PROGRESS_COLUMNS.result, rowCount, 1)
    .setDataValidation(resultValidationRule)
}

/** 指定列のバッチ更新チャンクをシートへ書き込み、必要に応じてメモリ上の行配列も最新化する。 */
const applyColumnChunks = <T>(
  sheet: GoogleAppsScript.Spreadsheet.Sheet,
  startRow: number,
  column: number,
  chunks: ReadonlyArray<CellUpdateChunk<T>>,
  rows: unknown[][],
  shouldSyncMemoryRows: boolean,
): void => {
  const columnIndex = column - 1

  for (const chunk of chunks) {
    sheet.getRange(chunk.startRow, column, chunk.values.length, 1).setValues(chunk.values)

    if (!shouldSyncMemoryRows) {
      continue
    }

    // 同一イベント内で C列確定処理が続く場合に備え、メモリ上の値も最新化する
    for (let i = 0; i < chunk.values.length; i++) {
      const targetRow = rows[chunk.startRow - startRow + i]
      const updatedCell = chunk.values[i]?.[0]
      if (targetRow !== undefined && updatedCell !== undefined) {
        targetRow[columnIndex] = updatedCell
      }
    }
  }
}

/** A列の編集に伴うユーザーIDの正規化・検証、およびB列（提案日時）の自動記録・連動削除を実行する。 */
const syncUserIdsAndProposalDates = (
  spreadsheet: GoogleAppsScript.Spreadsheet.Spreadsheet,
  inProgressSheet: GoogleAppsScript.Spreadsheet.Sheet,
  startRow: number,
  rows: unknown[][],
  now: Date,
  shouldSyncMemoryRows: boolean,
): boolean => {
  const plan = buildUserIdEditPlan(startRow, rows, now)

  applyColumnChunks(
    inProgressSheet,
    startRow,
    IN_PROGRESS_COLUMNS.userId,
    plan.userIdChunks,
    rows,
    shouldSyncMemoryRows,
  )
  applyColumnChunks(
    inProgressSheet,
    startRow,
    IN_PROGRESS_COLUMNS.proposalDate,
    plan.proposalDateChunks,
    rows,
    shouldSyncMemoryRows,
  )

  if (plan.hasInvalidUserId) {
    spreadsheet.toast(TOAST_MESSAGES.invalidUserId, TOAST_TITLES.warning, TOAST_DURATION_SECONDS)
  }

  return plan.hasInvalidUserId
}

/** C列（提案結果）の選択に伴うバリデーション、アーカイブ転記、行整理を実行する。 */
const processCompletedProposals = (
  spreadsheet: GoogleAppsScript.Spreadsheet.Spreadsheet,
  inProgressSheet: GoogleAppsScript.Spreadsheet.Sheet,
  startRow: number,
  rows: ReadonlyArray<ReadonlyArray<unknown>>,
  now: Date,
  suppressMissingRequiredToast: boolean,
): void => {
  const clearFlags: Array<'' | undefined> = []
  const validClosedRows: ClosedRowTuple[] = []
  const rowNumbersToDelete: number[] = []
  let invalidReason: InvalidReason | undefined = undefined

  for (let i = 0; i < rows.length; i++) {
    const rowValues = rows[i]
    if (rowValues === undefined) {
      clearFlags.push(undefined)
      continue
    }

    const evaluation = evaluateCompletedRow(rowValues, now)
    if (evaluation.status === 'skip') {
      clearFlags.push(undefined)
      continue
    }

    if (evaluation.status === 'invalid') {
      clearFlags.push('')
      invalidReason = invalidReason ?? evaluation.reason
      continue
    }

    clearFlags.push(undefined)
    validClosedRows.push(evaluation.closedRow)
    rowNumbersToDelete.push(startRow + i)
  }

  // 不正入力があった行は C列を空に戻し、理由をトースト通知で案内する
  const clearChunks = groupContiguousCellUpdates(startRow, clearFlags)
  for (const chunk of clearChunks) {
    inProgressSheet
      .getRange(chunk.startRow, IN_PROGRESS_COLUMNS.result, chunk.values.length, 1)
      .setValues(chunk.values)
  }

  if (invalidReason !== undefined) {
    const shouldSuppressToast
      = suppressMissingRequiredToast && invalidReason === 'missing_required'
    if (!shouldSuppressToast) {
      spreadsheet.toast(
        INVALID_REASON_MESSAGES[invalidReason],
        TOAST_TITLES.warning,
        TOAST_DURATION_SECONDS,
      )
    }
  }

  if (validClosedRows.length === 0) {
    return
  }

  // 行削除前にテンプレートとなる入力規則を確保し、確定行を閉じてから降順で削除する
  const validationRule = resolveResultDataValidation(spreadsheet, inProgressSheet)
  appendClosedRows(spreadsheet, validClosedRows)

  const descendingRowNumbers = sortRowNumbersDescending(rowNumbersToDelete)
  for (const rowNumber of descendingRowNumbers) {
    inProgressSheet.deleteRow(rowNumber)
  }

  replenishBottomBlankRows(inProgressSheet, descendingRowNumbers.length, validationRule)
}

/**
 * `inProgress` シートの編集イベントを処理する。
 * 行削除を伴う C列の編集を含む場合のみドキュメントロックを取得し、A列のみの編集時はレスポンスを優先する。
 */
export const processInProgressEdit = (
  spreadsheet: GoogleAppsScript.Spreadsheet.Spreadsheet,
  range: GoogleAppsScript.Spreadsheet.Range,
  bounds: EditRangeBounds,
  now: Date,
): void => {
  const includesUserIdColumn = includesTargetColumn(bounds, IN_PROGRESS_COLUMNS.userId)
  const includesResultColumn = includesTargetColumn(bounds, IN_PROGRESS_COLUMNS.result)

  if (!includesUserIdColumn && !includesResultColumn) {
    return
  }

  const executeEdit = (): void => {
    const inProgressSheet = range.getSheet()
    const startRow = Math.max(bounds.startRow, SHEET_LAYOUT.dataStartRow)
    const numRows = bounds.endRow - startRow + 1

    if (numRows <= 0) {
      return
    }

    const columnsToRead = includesResultColumn
      ? SHEET_LAYOUT.inProgressEditColumnsCount
      : SHEET_LAYOUT.inProgressProposalColumnsCount
    const rows = inProgressSheet.getRange(startRow, 1, numRows, columnsToRead).getValues()

    let hasInvalidUserId = false
    if (includesUserIdColumn) {
      hasInvalidUserId = syncUserIdsAndProposalDates(
        spreadsheet,
        inProgressSheet,
        startRow,
        rows,
        now,
        includesResultColumn,
      )
    }

    if (includesResultColumn) {
      processCompletedProposals(
        spreadsheet,
        inProgressSheet,
        startRow,
        rows,
        now,
        hasInvalidUserId,
      )
    }
  }

  if (!includesResultColumn) {
    executeEdit()
    return
  }

  const lock = LockService.getDocumentLock() ?? undefined
  let hasLock = false

  try {
    if (lock === undefined || !lock.tryLock(LOCK_TIMEOUT_MS)) {
      console.warn('ドキュメントロックの取得がタイムアウトしたため処理を中断した。')
      spreadsheet.toast(TOAST_MESSAGES.lockTimeout, TOAST_TITLES.warning, TOAST_DURATION_SECONDS)
      return
    }
    hasLock = true
    executeEdit()
  } finally {
    if (hasLock && lock !== undefined) {
      lock.releaseLock()
    }
  }
}
