import { handleOnEdit } from '@/handlers/onEditHandler';

/**
 * スプレッドシートのセル編集時に自動実行される GAS シンプルトリガー。
 */
export function onEdit(e: GoogleAppsScript.Events.SheetsOnEdit): void {
  handleOnEdit(e);
}
