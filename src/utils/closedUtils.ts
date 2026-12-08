import { SHEET_LAYOUT } from '@/constants/sheetConfig';
import { isEmptyCellValue } from '@/utils/validationUtils';

/**
 * 2行目以降の行配列から、空でないセルを含む最後の行番号を返す。
 * すべての行が空の場合はヘッダー行番号（1）を返す。
 */
export const findLastNonEmptyRowNumber = (
  rows: ReadonlyArray<ReadonlyArray<unknown>>,
): number => {
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i];
    if (row !== undefined && row.some((cell) => !isEmptyCellValue(cell))) {
      return SHEET_LAYOUT.dataStartRow + i;
    }
  }

  return SHEET_LAYOUT.headerRowCount;
};
