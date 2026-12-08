import { TOAST_DURATION_SECONDS, TOAST_MESSAGES, TOAST_TITLES } from '@/constants/messages';
import { processInProgressEdit } from '@/services/inProgressService';
import type { EditRangeBounds } from '@/types/tradeLog';
import { shouldHandleInProgressEdit } from '@/utils/inProgressUtils';

type AssertIsError = (error: unknown) => asserts error is Error;

/** 捕捉した例外が `Error` インスタンスであることをアサートする。 */
const assertIsError: AssertIsError = (error: unknown): asserts error is Error => {
  if (!(error instanceof Error)) {
    throw new Error('捕捉した例外が Error インスタンスではない。');
  }
};

/**
 * スプレッドシートの `onEdit` シンプルトリガーを受け取り、ガード判定後に業務ロジックを実行する。
 */
export const handleOnEdit = (e: GoogleAppsScript.Events.SheetsOnEdit | undefined): void => {
  if (e === undefined || e.range === undefined) {
    return;
  }

  const range = e.range;
  const sheet = range.getSheet();
  const bounds: EditRangeBounds = {
    startRow: range.getRow(),
    endRow: range.getLastRow(),
    startColumn: range.getColumn(),
    endColumn: range.getLastColumn(),
  };

  if (!shouldHandleInProgressEdit(sheet.getName(), bounds)) {
    return;
  }

  const spreadsheet = e.source ?? sheet.getParent();

  try {
    processInProgressEdit(spreadsheet, range, bounds, new Date());
  } catch (error: unknown) {
    assertIsError(error);
    console.error(`onEdit 処理中にエラーが発生した: ${error.message}`);
    spreadsheet.toast(TOAST_MESSAGES.unexpectedError, TOAST_TITLES.error, TOAST_DURATION_SECONDS);
  }
};
