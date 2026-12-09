# リヴリー交換提案ログ (`livly-offer-log`)

リヴリーのアイテム交換において、成立した取引だけでなく、提案したすべての記録を漏れなく残すための Google スプレッドシート連携プロジェクトです。

過去のやり取りをひと目で振り返ることで、提案時の迷いや不安を減らし、安心して交換を楽しめる環境を目指しています。

## 主な特徴

- **提案日時の自動記録**: 提案中のシートへユーザー ID を入力するだけで、入力時点の日時を自動記録します。
- **過去の履歴をすぐ参照**: 同じ相手へのこれまでの提案回数や、直近のやり取り結果を自動で表示します。
- **ワンクリックで履歴アーカイブ**: 提案結果を選ぶだけでアーカイブ用シートへ転記され、作業中のリストも自動で整理されます。
- **実績の自動集計と分析**: 蓄積された履歴から、交換率やリピート率などのサマリー指標、交換ユーザーランキングや結果の内訳を自動で集計します。
- **うっかり操作を防ぐ安全設計**: 必須項目が未入力のまま結果を選んだ場合は、入力を元に戻して画面右下に案内を表示します。
- **特別な権限承認が不要**: Google Apps Script のシンプルトリガー（`onEdit`）のみで動作するため、安心・安全に運用できます。

## シート構成

スプレッドシートは以下の 6 つのシートで構成します。

### 1. `inProgress`（提案中リスト）

現在進行中で、お相手からの返答を待っている提案を管理する作業用シートです。

| 列      | 項目名       | 入力方法・仕様                                                                                                                                   |
| :------ | :----------- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| **A列** | ユーザーID   | 手動で入力します。                                                                                                                               |
| **B列** | 提案日時     | A列の初回入力時に GAS が自動で記録します（`yyyy-mm-dd hh:mm:ss`）。A列を修正しても初回日時は保持され、A列を空にすると連動して消去されます。      |
| **C列** | 提案結果     | `settings!$A$2:$A` を参照するプルダウンから選択します。選択すると `closed` シートへ転記し、該当行を削除した上で最下部に空白行を 1 行補充します。 |
| **D列** | 過去提案数   | 1行目の配列数式により、`closed` シートから自動集計します。                                                                                       |
| **E列** | 直近提案日時 | 1行目の配列数式により、`closed` シートから自動取得します。                                                                                       |
| **F列** | 直近提案結果 | 1行目の配列数式により、`closed` シートから自動取得します。                                                                                       |

行削除によって数式が消えるのを防ぐため、2行目以降を純粋なデータ行とし、数式は 1行目（`D1`）に配置して D〜F列を一括出力しています。

<details>
<summary>inProgress シートの数式</summary>

- **D1（過去提案数・直近提案日時・直近提案結果）**

```excel
=let(
  ids, $A$2:$A,
  closed_ids, closed!$A$2:$A,
  counts, map(ids, lambda(id, if(id = "", "", countif(closed_ids, id)))),
  last_dates, map(ids, lambda(id, if(id = "", "", xlookup(id, closed_ids, closed!$B$2:$B, "", 0, -1)))),
  last_results, map(ids, lambda(id, if(id = "", "", xlookup(id, closed_ids, closed!$C$2:$C, "", 0, -1)))),
  vstack(
    hstack("過去提案数", "直近提案日時", "直近提案結果"),
    hstack(counts, last_dates, last_results)
  )
)
```

</details>

### 2. `closed`（履歴アーカイブ）

結果に関わらず、これまで提案したすべての記録を蓄積するアーカイブシートです。GAS によって末尾へ追記されるため、原則として手動で編集する必要はありません。

| 列      | 項目名       | 仕様                                             |
| :------ | :----------- | :----------------------------------------------- |
| **A列** | ユーザーID   | `inProgress` から転記されたユーザーID。          |
| **B列** | 提案日時     | `inProgress` から転記された提案日時（Date 型）。 |
| **C列** | 提案結果     | `inProgress` で選択された提案結果。              |
| **D列** | 結果確認日時 | 提案結果を選択した時点の日時（Date 型）。        |

### 3. `dashboard`（サマリーダッシュボード）

`closed` シートの記録をもとに、これまでの交換実績に関する主要指標を自動で集計・表示する閲覧専用シートです。

| セル   | 指標名             | 仕様                                                                       |
| :----- | :----------------- | :------------------------------------------------------------------------- |
| **B2** | 累計交換提案数     | これまでに行った交換提案の総件数を表示します。                             |
| **D2** | 累計交換提案人数   | これまでに提案を行ったユニークユーザー数を表示します。                     |
| **F2** | 累計交換数         | 提案結果が「成立」となった総件数を表示します。                             |
| **H2** | 累計交換人数       | 1 回以上交換が「成立」したユニークユーザー数を表示します。                 |
| **B5** | 交換率             | 累計交換提案数のうち「成立」に至った割合（`0.00%`）を表示します。          |
| **D5** | リピートユーザー数 | 2 回以上交換が「成立」したお相手の人数を表示します。                       |
| **F5** | リピート率         | 累計交換人数のうち、2 回以上交換が成立したお相手の割合を表示します。       |
| **H5** | 交換時間(中央値)   | 提案日時から結果確認日時までの経過時間の中央値（`hh:mm:ss`）を表示します。 |

<details>
<summary>dashboard シートの数式一覧</summary>

- **B2（累計交換提案数）**

```excel
=vstack("累計交換提案数", countif(closed!$A$2:$A, "<>"))
```

- **D2（累計交換提案人数）**

```excel
=vstack("累計交換提案人数", countuniqueifs(closed!$A$2:$A, closed!$A$2:$A, "<>"))
```

- **F2（累計交換数）**

```excel
=vstack("累計交換数", countifs(closed!$A$2:$A, "<>", closed!$C$2:$C, "成立"))
```

- **H2（累計交換人数）**

```excel
=vstack("累計交換人数", countuniqueifs(closed!$A$2:$A, closed!$A$2:$A, "<>", closed!$C$2:$C, "成立"))
```

- **B5（交換率）**

```excel
=let(
  total_count, countif(closed!$A$2:$A, "<>"),
  success_count, countifs(closed!$A$2:$A, "<>", closed!$C$2:$C, "成立"),
  rate, iferror(success_count / total_count, 0),
  vstack("交換率", text(rate, "0.00%"))
)
```

- **D5（リピートユーザー数）**

```excel
=vstack("リピートユーザー数", iferror(sumproduct(n(query(closed!$A$2:$C, "select count(A) where A is not null and C = '成立' group by A label count(A) ''") > 1)), 0))
```

- **F5（リピート率）**

```excel
=let(
  counts, query(closed!$A$2:$C, "select count(A) where A is not null and C = '成立' group by A label count(A) ''"),
  rate, iferror(sumproduct(n(counts > 1)) / count(counts), 0),
  vstack("リピート率", text(rate, "0.00%"))
)
```

- **H5（交換時間(中央値)）**

```excel
=vstack("交換時間(中央値)", iferror(text(median(filter(closed!$D$2:$D - closed!$B$2:$B, closed!$C$2:$C = "成立", isnumber(closed!$B$2:$B), isnumber(closed!$D$2:$D), closed!$D$2:$D >= closed!$B$2:$B)), "hh:mm:ss"), ""))
```

</details>

### 4. `analytics`（詳細分析）

`closed` シートおよび `settings` シートを参照し、交換ユーザーランキングや提案結果の内訳を自動で集計・表示する閲覧専用シートです。

| セル   | 表タイトル             | 仕様                                                                                             |
| :----- | :--------------------- | :----------------------------------------------------------------------------------------------- |
| **B2** | 交換ユーザーランキング | 「成立」件数が 2 件以上のお相手を件数の降順・ユーザーID の昇順で一覧表示します（B〜C列）。       |
| **E2** | 提案結果の内訳         | `settings` に登録された提案結果ごとに、件数と全体に占める割合（`0.00%`）を表示します（E〜G列）。 |

<details>
<summary>analytics シートの数式一覧</summary>

- **B2（交換ユーザーランキング）**

```excel
=let(
  ranking, ifna(query(
    query(closed!$A$2:$C, "select A, count(A) where A is not null and C = '成立' group by A label count(A) ''", 0),
    "select Col1, Col2 where Col2 > 1 order by Col2 desc, Col1 asc",
    0
  ), hstack("該当なし", "")),
  vstack(hstack("交換ユーザーランキング", ""), hstack("ユーザーID", "交換件数"), ranking)
)
```

- **E2（提案結果の内訳）**

```excel
=let(
  items, filter(settings!$A$2:$A, settings!$A$2:$A <> ""),
  counts, arrayformula(countifs(closed!$A$2:$A, "<>", closed!$C$2:$C, items)),
  rates, arrayformula(text(iferror(counts / sum(counts), 0), "0.00%")),
  vstack(
    hstack("提案結果の内訳", "", ""),
    hstack("提案結果", "件数", "割合"),
    hstack(items, counts, rates)
  )
)
```

</details>

### 5. `usage`（使い方）

操作方法、各シートの役割、提案結果の選び方、および注意事項をまとめたガイド用シートです（内容の原文は `docs/usage.txt` で管理しています）。

### 6. `settings`（設定・マスタ）

`inProgress` シートの C列プルダウンで選べる選択肢を管理するシートです。

| 選択肢           | 意味・用途                                                            |
| :--------------- | :-------------------------------------------------------------------- |
| **成立**         | 交換が成立したときに選びます。                                        |
| **見送り**       | 提案が断られてしまったときに選びます。                                |
| **♡のみ**        | 提案文へお相手から♡がついたものの、その後の返信がない場合に選びます。 |
| **コメント削除** | 返答がないまま、提案コメントが削除されていた場合に選びます。          |
| **返答なし**     | 反応が得られず、やり取りを諦めざるを得ない場合に選びます。            |
| **ブロック**     | 返答がないまま、お相手にブロックされていた場合に選びます。            |

## セットアップ手順

### 1. 前提環境の準備

あらかじめ以下のツールが利用できる状態にしてください。

- **Bun**
- **Node.js**（v22.0.0 以上）
- **clasp ログイン**: 未認証の場合は `bunx clasp login`（またはグローバルの `clasp login`）で Google アカウントへログインします。

### 2. 依存パッケージのインストール

```nu
bun install
```

### 3. `.clasp.json` の作成

`.clasp.json.example` をコピーして `.clasp.json` を作成し、紐づけたい GAS プロジェクトの `scriptId` を設定してください。

```nu
cp .clasp.json.example .clasp.json
```

```json .clasp.json
{
  "scriptId": "あなたのGASスクリプトID",
  "rootDir": "./dist"
}
```

> **注意**: `.clasp.json` と `.clasprc.json` には認証情報やスクリプト ID が含まれるため、`.gitignore` により Git 管理から除外しています。誤ってリポジトリへコミットしないようご注意ください。

## 開発・デプロイコマンド

日常の開発やスプレッドシートへの反映には、以下のコマンドを使用します。

| コマンド            | 内容                                                                            |
| :------------------ | :------------------------------------------------------------------------------ |
| `bun run typecheck` | TypeScript の型チェック（`tsc --noEmit`）を実行します。                         |
| `bun run lint`      | ESLint によるコード規約チェックを実行します。                                   |
| `bun run lint:fix`  | ESLint の自動修正を実行します。                                                 |
| `bun run prettier`  | Prettier でコードを整形します。                                                 |
| `bun run build`     | Rolldown で `src/` をバンドルし、`dist/` へ出力します。                         |
| `bun run push`      | ビルドを実行したあと、`clasp push` で GAS プロジェクトへ反映します。            |
| `bun run gen-tree`  | `scripts/generate-directory-tree.nu` を実行し、ディレクトリツリーを確認します。 |

プッシュ前には、型チェックとリントを通して安全性を確認するのがおすすめです。

```nu
bun run typecheck and bun run lint and bun run push
```
