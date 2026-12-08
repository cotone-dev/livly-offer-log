/** トースト通知のタイトル定数。 */
export const TOAST_TITLES = {
  warning: '入力を確認してください',
  error: '処理できませんでした',
} as const

/** トースト通知の本文メッセージ定数。 */
export const TOAST_MESSAGES = {
  invalidUserId: 'ユーザーIDは半角小文字英数字の8桁で入力してください。',
  missingProposalInfo: 'ユーザーIDと提案日時が入力されている行のみ、提案結果を選択できます。',
  invalidProposalDate: '提案日時の形式が正しくないため、履歴へ記録できませんでした。',
  lockTimeout: 'ほかの編集を処理しています。少し時間をおいてから、もう一度お試しください。',
  unexpectedError: '予期せぬエラーが発生しました。時間を置いて再度お試しください。',
} as const

/** トースト通知の表示秒数。 */
export const TOAST_DURATION_SECONDS = 5
