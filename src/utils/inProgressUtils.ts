import { IN_PROGRESS_COLUMNS, SHEET_LAYOUT, SHEET_NAMES } from '@/constants/sheetConfig'
import type {
  CellUpdateChunk,
  CompletedRowEvaluation,
  EditRangeBounds,
  UserIdEditPlan,
} from '@/types/tradeLog'
import { parseCellDate } from '@/utils/dateUtils'
import { isEmptyCellValue, isValidUserId, normalizeCellText } from '@/utils/validationUtils'

/** 編集された範囲に指定列が含まれるかを判定する。 */
export const includesTargetColumn = (bounds: EditRangeBounds, targetColumn: number): boolean => {
  return bounds.startColumn <= targetColumn && targetColumn <= bounds.endColumn
}

/** `onEdit` イベントが `inProgress` シートの対象範囲に対する編集であるかを判定する。 */
export const shouldHandleInProgressEdit = (sheetName: string, bounds: EditRangeBounds): boolean => {
  if (sheetName !== SHEET_NAMES.inProgress) {
    return false
  }

  if (bounds.endRow < SHEET_LAYOUT.dataStartRow) {
    return false
  }

  return (
    includesTargetColumn(bounds, IN_PROGRESS_COLUMNS.userId)
    || includesTargetColumn(bounds, IN_PROGRESS_COLUMNS.result)
  )
}

/** 単一値配列のフラグ配列をもとに、連続する行範囲のバッチ更新チャンクを生成する。 */
export const groupContiguousCellUpdates = <T>(
  startRow: number,
  updates: ReadonlyArray<T | undefined>,
): CellUpdateChunk<T>[] => {
  const chunks: CellUpdateChunk<T>[] = []
  let currentChunk: CellUpdateChunk<T> | undefined = undefined

  for (let i = 0; i < updates.length; i++) {
    const nextValue = updates[i]
    if (nextValue === undefined) {
      if (currentChunk !== undefined) {
        chunks.push(currentChunk)
        currentChunk = undefined
      }
      continue
    }

    if (currentChunk === undefined) {
      currentChunk = {
        startRow: startRow + i,
        values: [[nextValue]],
      }
    } else {
      currentChunk.values.push([nextValue])
    }
  }

  if (currentChunk !== undefined) {
    chunks.push(currentChunk)
  }

  return chunks
}

/**
 * A列（ユーザーID）の編集内容と現在のB列（提案日時）をもとに、A列・B列の更新計画を算出する。
 *
 * - A列が空の場合はB列も連動して空文字へ更新する（空白文字のみの場合はA列も空文字へ正規化する）。
 * - A列が半角小文字英数字8桁でない場合は、A列を空文字へ戻しB列も連動して消去する。
 * - A列が有効で前後に空白を含む場合は、空白除去後の文字列でA列を更新する。
 * - A列が有効でB列が空の場合は `now` を設定し、B列が入力済みの場合は初回日時を保持する。
 */
export const buildUserIdEditPlan = (
  startRow: number,
  rows: ReadonlyArray<ReadonlyArray<unknown>>,
  now: Date,
): UserIdEditPlan => {
  const userIdIndex = IN_PROGRESS_COLUMNS.userId - 1
  const proposalDateIndex = IN_PROGRESS_COLUMNS.proposalDate - 1

  const userIdUpdates: Array<string | undefined> = []
  const proposalDateUpdates: Array<Date | '' | undefined> = []
  let hasInvalidUserId = false

  for (const row of rows) {
    const rawUserId = row[userIdIndex]
    const rawProposalDate = row[proposalDateIndex]

    if (isEmptyCellValue(rawUserId)) {
      // 空白文字のみが入力された場合も、ヘッダー数式の ISBLANK 判定を保つため空文字へ正規化する
      const shouldClearWhitespaceOnly = typeof rawUserId === 'string' && rawUserId !== ''
      userIdUpdates.push(shouldClearWhitespaceOnly ? '' : undefined)
      proposalDateUpdates.push(isEmptyCellValue(rawProposalDate) ? undefined : '')
      continue
    }

    const normalizedUserId = normalizeCellText(rawUserId)
    if (normalizedUserId === undefined || !isValidUserId(normalizedUserId)) {
      hasInvalidUserId = true
      userIdUpdates.push('')
      proposalDateUpdates.push(isEmptyCellValue(rawProposalDate) ? undefined : '')
      continue
    }

    const shouldTrimCell = typeof rawUserId === 'string' && rawUserId !== normalizedUserId
    userIdUpdates.push(shouldTrimCell ? normalizedUserId : undefined)
    proposalDateUpdates.push(isEmptyCellValue(rawProposalDate) ? now : undefined)
  }

  return {
    userIdChunks: groupContiguousCellUpdates(startRow, userIdUpdates),
    proposalDateChunks: groupContiguousCellUpdates(startRow, proposalDateUpdates),
    hasInvalidUserId,
  }
}

/**
 * `inProgress` シートの 1 行分の値から、C列（提案結果）選択時の確定処理可否を評価する。
 */
export const evaluateCompletedRow = (
  rowValues: ReadonlyArray<unknown>,
  now: Date,
): CompletedRowEvaluation => {
  const userIdIndex = IN_PROGRESS_COLUMNS.userId - 1
  const proposalDateIndex = IN_PROGRESS_COLUMNS.proposalDate - 1
  const resultIndex = IN_PROGRESS_COLUMNS.result - 1

  const resultText = normalizeCellText(rowValues[resultIndex])
  if (resultText === undefined) {
    return { status: 'skip' }
  }

  const userIdText = normalizeCellText(rowValues[userIdIndex])
  const proposalDateRaw = rowValues[proposalDateIndex]

  if (userIdText === undefined || isEmptyCellValue(proposalDateRaw)) {
    return { status: 'invalid', reason: 'missing_required' }
  }

  if (!isValidUserId(userIdText)) {
    return { status: 'invalid', reason: 'invalid_user_id' }
  }

  const proposalDate = parseCellDate(proposalDateRaw)
  if (proposalDate === undefined) {
    return { status: 'invalid', reason: 'invalid_date' }
  }

  return {
    status: 'valid',
    closedRow: [userIdText, proposalDate, resultText, now],
  }
}

/** 複数行の安全な削除処理のため、行番号を降順（大きい番号から小さい番号）へ並び替える。 */
export const sortRowNumbersDescending = (rowNumbers: ReadonlyArray<number>): number[] => {
  return [...rowNumbers].sort((a, b) => b - a)
}
