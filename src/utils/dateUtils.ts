/** 値が有効な `Date` インスタンスであるかを判定する。 */
export const isValidDate = (value: unknown): value is Date => {
  return value instanceof Date && !Number.isNaN(value.getTime());
};

/** セルの値を `Date` 型へ変換する。空または日時として解釈できない場合は `undefined` を返す。 */
export const parseCellDate = (value: unknown): Date | undefined => {
  if (isValidDate(value)) {
    return value;
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') {
      return undefined;
    }

    const parsed = new Date(trimmed);
    return isValidDate(parsed) ? parsed : undefined;
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    const parsed = new Date(value);
    return isValidDate(parsed) ? parsed : undefined;
  }

  return undefined;
};
