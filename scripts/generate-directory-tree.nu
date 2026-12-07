# 除外するファイルのパターン
let excludes: list<string> = [.DS_Store .git .output .vscode dist node_modules]

# `-I` オプションの文字列を生成する
let ignoreFlags: string = $excludes | each { |it| $'-I ($it)' } | str join ' '

# 実行するコマンド文字列を定義
let tree_command: string = $'tree -a ($ignoreFlags)'

# ヘッダーの生成
let header: string = $'# プロジェクトのディレクトリツリー

`($tree_command)` を実行した結果:

'

# tree コマンドの出力を取得
let treeOutput = nu -c $tree_command

$'($header)($treeOutput)' | save -f system-instructions/04.directory-tree.md
