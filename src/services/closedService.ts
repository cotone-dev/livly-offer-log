import {
  CLOSED_COLUMNS,
  DATE_TIME_FORMAT,
  SHEET_LAYOUT,
  SHEET_NAMES,
} from '@/constants/sheetConfig';
import type { ClosedRowTuple } from '@/types/tradeLog';
import { findLastNonEmptyRowNumber } from '@/utils/closedUtils';

/**
 * `closed` シート内でデータが入っている最後の行の次へ複数行を一括追記し、日時列へ表示形式を適用する。
 */
export const appendClosedRows = (
  spreadsheet: GoogleAppsScript.Spreadsheet.Spreadsheet,
  rowsToAppend: ReadonlyArray<ClosedRowTuple>,
): void => {
  if (rowsToAppend.length === 0) {
    return;
  }

  const closedSheet = spreadsheet.getSheetByName(SHEET_NAMES.closed);
  if (closedSheet === null) {
    throw new Error(`シート "${SHEET_NAMES.closed}" が見つからない。`);
  }

  const sheetLastRow = closedSheet.getLastRow();
  let lastDataRow: number = SHEET_LAYOUT.headerRowCount;

  if (sheetLastRow >= SHEET_LAYOUT.dataStartRow) {
    const existingRows = closedSheet
      .getRange(
        SHEET_LAYOUT.dataStartRow,
        1,
        sheetLastRow - SHEET_LAYOUT.headerRowCount,
        SHEET_LAYOUT.closedColumnsCount,
      )
      .getValues();
    lastDataRow = findLastNonEmptyRowNumber(existingRows);
  }

  const startRow = Math.max(lastDataRow + 1, SHEET_LAYOUT.dataStartRow);
  const requiredLastRow = startRow + rowsToAppend.length - 1;
  const currentMaxRows = closedSheet.getMaxRows();

  if (requiredLastRow > currentMaxRows) {
    closedSheet.insertRowsAfter(currentMaxRows, requiredLastRow - currentMaxRows);
  }

  const mutableRows = rowsToAppend.map((row) => [...row]);
  closedSheet
    .getRange(startRow, 1, mutableRows.length, SHEET_LAYOUT.closedColumnsCount)
    .setValues(mutableRows);

  // B列（提案日時）とD列（結果確認日時）の表示形式を統一する
  closedSheet
    .getRange(startRow, CLOSED_COLUMNS.proposalDate, mutableRows.length, 1)
    .setNumberFormat(DATE_TIME_FORMAT);
  closedSheet
    .getRange(startRow, CLOSED_COLUMNS.confirmedDate, mutableRows.length, 1)
    .setNumberFormat(DATE_TIME_FORMAT);
};
