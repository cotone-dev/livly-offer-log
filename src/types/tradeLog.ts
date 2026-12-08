/** `inProgress` シート上で編集されたセル範囲を表す型。 */
export type EditRangeBounds = {
  startRow: number
  endRow: number
  startColumn: number
  endColumn: number
}

/** `closed` シートへ追記する 1 行分のタプル型（A:ユーザーID, B:提案日時, C:提案結果, D:結果確認日時）。 */
export type ClosedRowTuple = readonly [string, Date, string, Date]

/** 連続する行範囲に対するバッチ更新チャンクを表す型。 */
export type CellUpdateChunk<T> = {
  startRow: number
  values: T[][]
}

/** A列（ユーザーID）編集時に実行する A列・B列の更新計画を表す型。 */
export type UserIdEditPlan = {
  userIdChunks: CellUpdateChunk<string>[]
  proposalDateChunks: CellUpdateChunk<Date | ''>[]
  hasInvalidUserId: boolean
}

/** `inProgress` シートの C列確定処理における行単位の評価結果を表す判別共用体型。 */
export type CompletedRowEvaluation =
  | { status: 'skip' }
  | { status: 'invalid', reason: 'missing_required' | 'invalid_user_id' | 'invalid_date' }
  | { status: 'valid', closedRow: ClosedRowTuple }
