import { IN_PROGRESS_COLUMNS, SHEET_LAYOUT, SHEET_NAMES } from '@/constants/sheetConfig';
import type { CellUpdateChunk, CompletedRowEvaluation, EditRangeBounds } from '@/types/tradeLog';
import { parseCellDate } from '@/utils/dateUtils';
import { isEmptyCellValue, normalizeCellText } from '@/utils/validationUtils';

/** 編集された範囲に指定列が含まれるかを判定する。 */
export const includesTargetColumn = (bounds: EditRangeBounds, targetColumn: number): boolean => {
  return bounds.startColumn <= targetColumn && targetColumn <= bounds.endColumn;
};

/** `onEdit` イベントが `inProgress` シートの対象範囲に対する編集であるかを判定する。 */
export const shouldHandleInProgressEdit = (sheetName: string, bounds: EditRangeBounds): boolean => {
  if (sheetName !== SHEET_NAMES.inProgress) {
    return false;
  }

  if (bounds.endRow < SHEET_LAYOUT.dataStartRow) {
    return false;
  }

  return (
    includesTargetColumn(bounds, IN_PROGRESS_COLUMNS.userId) ||
    includesTargetColumn(bounds, IN_PROGRESS_COLUMNS.result)
  );
};

/** 単一値配列のフラグ配列をもとに、連続する行範囲のバッチ更新チャンクを生成する。 */
export const groupContiguousCellUpdates = <T>(
  startRow: number,
  updates: ReadonlyArray<T | undefined>,
): CellUpdateChunk<T>[] => {
  const chunks: CellUpdateChunk<T>[] = [];
  let currentChunk: CellUpdateChunk<T> | undefined = undefined;

  for (let i = 0; i < updates.length; i++) {
    const nextValue = updates[i];
    if (nextValue === undefined) {
      if (currentChunk !== undefined) {
        chunks.push(currentChunk);
        currentChunk = undefined;
      }
      continue;
    }

    if (currentChunk === undefined) {
      currentChunk = {
        startRow: startRow + i,
        values: [[nextValue]],
      };
    } else {
      currentChunk.values.push([nextValue]);
    }
  }

  if (currentChunk !== undefined) {
    chunks.push(currentChunk);
  }

  return chunks;
};

/**
 * A列（ユーザーID）の編集内容と現在のB列（提案日時）をもとに、B列の更新チャンクを算出する。
 *
 * - A列が空の場合はB列も連動して空文字へ更新する（すでに空なら更新しない）。
 * - A列に入力がありB列が空の場合は `now` を設定する。
 * - A列・B列ともに入力済みの場合は初回日時を保持するため更新しない。
 */
export const buildProposalDateUpdateChunks = (
  startRow: number,
  rows: ReadonlyArray<ReadonlyArray<unknown>>,
  now: Date,
): CellUpdateChunk<Date | ''>[] => {
  const userIdIndex = IN_PROGRESS_COLUMNS.userId - 1;
  const proposalDateIndex = IN_PROGRESS_COLUMNS.proposalDate - 1;

  const updates: Array<Date | '' | undefined> = rows.map((row) => {
    const userIdValue = row[userIdIndex];
    const proposalDateValue = row[proposalDateIndex];

    if (isEmptyCellValue(userIdValue)) {
      return isEmptyCellValue(proposalDateValue) ? undefined : '';
    }

    return isEmptyCellValue(proposalDateValue) ? now : undefined;
  });

  return groupContiguousCellUpdates(startRow, updates);
};

/**
 * `inProgress` シートの 1 行分の値から、C列（提案結果）選択時の確定処理可否を評価する。
 */
export const evaluateCompletedRow = (
  rowValues: ReadonlyArray<unknown>,
  now: Date,
): CompletedRowEvaluation => {
  const userIdIndex = IN_PROGRESS_COLUMNS.userId - 1;
  const proposalDateIndex = IN_PROGRESS_COLUMNS.proposalDate - 1;
  const resultIndex = IN_PROGRESS_COLUMNS.result - 1;

  const resultText = normalizeCellText(rowValues[resultIndex]);
  if (resultText === undefined) {
    return { status: 'skip' };
  }

  const userIdText = normalizeCellText(rowValues[userIdIndex]);
  const proposalDateRaw = rowValues[proposalDateIndex];

  if (userIdText === undefined || isEmptyCellValue(proposalDateRaw)) {
    return { status: 'invalid', reason: 'missing_required' };
  }

  const proposalDate = parseCellDate(proposalDateRaw);
  if (proposalDate === undefined) {
    return { status: 'invalid', reason: 'invalid_date' };
  }

  return {
    status: 'valid',
    closedRow: [userIdText, proposalDate, resultText, now],
  };
};

/** 複数行の安全な削除処理のため、行番号を降順（大きい番号から小さい番号）へ並び替える。 */
export const sortRowNumbersDescending = (rowNumbers: ReadonlyArray<number>): number[] => {
  return [...rowNumbers].sort((a, b) => b - a);
};
