# Typing World — WORLD OPENING / Render対応版

元の16bit RPG型タイピングゲームを、Pillowfortやプレビュー用アカウントに依存せず実行するためのソース一式です。フロントエンドとAPIを同じWeb Serviceで配信します。GitHub PagesではなくRenderのWeb Serviceを使用してください。

## GitHub & Render + Neon で公開（無料枠で試す）

1. ZIPを展開し、中身（`package.json`, `render.yaml`, `index.html`, `client/`, `server/`, `shared/`, `assets/`, `.github/` など）をGitHubリポジトリのルートにアップロードします。旧版がある場合はバックアップしてから不要になった `pillowfort/`、旧 `dist/`、旧 `database/`、旧 `server/package.json` を取り除いてください。`.env`や実データをコミットしないでください。
2. https://dashboard.render.com/ → New → Blueprint → GitHubリポジトリを選択します。
3. `OWNER_PASSWORD` に自分だけが知る18〜128文字の強いパスワードを設定します。`AUTH_SECRET` はBlueprintが自動生成し、`DATABASE_URL` にはNeon PostgreSQLの接続文字列を設定します。
4. 無料Web Serviceを選択し、Neonの無料プロジェクトを使用します。初回起動で保存テーブルとOWNERアカウントを作成します。手動マイグレーションやデータ投入は不要です。
5. Web Serviceの公開URLへアクセスし「アカウントでログイン」を選択します。IDは `TW-OWNER-01`、パスワードは手順3で設定したものです。
6. 生徒はクラスID不要で表示名を登録し、自動発行された18文字のパスワードとアカウントIDでログインできます。クラス管理は管理者向け機能として残ります。

既存OWNERがいる場合、環境変数の変更だけで既存パスワードは上書きされません。OWNERのパスワードは安全な場所に保管してください。

### 手動Web Service設定（外部PostgreSQLを使う場合にも対応）

|項目|設定|
|---|---|
|Runtime|Node|
|Root Directory|空欄（リポジトリルート）|
|Build Command|`npm install --include=dev && npm run build`|
|Start Command|`npm start`|
|Health Check Path|`/api/health`|
|Instance Type|Free（試用）|

環境変数：`NODE_ENV=production`, `AUTH_SECRET`（32文字以上のランダムな秘密鍵）, `OWNER_PASSWORD`（18〜128文字）, `DATABASE_URL`（PostgreSQL接続文字列）。Renderの`PORT`は自動で利用します。外部DBを使う場合はWeb Serviceを手動作成し、そのDBの接続文字列を設定してください。

**注意:** Render無料Web Serviceは15分間の無通信で休止します。Neonの無料枠には使用量上限があるため、利用状況を確認してください。長期保存には継続利用可能なPostgreSQLとバックアップを利用してください。無料Web Serviceのローカルファイルに本番データは保存しません。https://render.com/docs/free

## ローカル開発

Node.js 22を使用。`.env.example` を `.env` にコピーし、`AUTH_SECRET` と `OWNER_PASSWORD` を設定します。PowerShellなら `Copy-Item .env.example .env`。

```sh
npm install --include=dev
npm run build
npm start
```

http://localhost:3001 を開きます。開発モードかつDATABASE_URL未設定の場合のみ、`.local-data/world.json` に保存します。本番モードはDB未設定だと起動しません。`npm test` でローカルファイル方式のAPI統合テストを実行できます（先にビルド）。

## 変更点・制限

- デモログイン・固定クラス・架空アカウント／ランキング／ルーム／大会成績を削除。パスワードはサーバーでscryptハッシュ化。認証と権限確認はサーバー側。
- 問題集、道場、ゲームセンター、アドベンチャー、生活、収集、イベント、クラス管理を既存UIから利用。進行データはサーバーに保存。保存形式はPostgreSQLの `typing_world_state` テーブル（単一インスタンス用JSONB）に刷新。旧Prismaスキーマへの移行は未実装。
- ルーム作成・参加、最大8人のタイピングレースはHTTPポーリングで同期（約0.9秒間隔）。共同ボス・爆弾リレーはCPU練習のみ。対戦中ルームは再起動で消えます。複数インスタンスへのスケールアウトは未対応。
- 得点の範囲検証はあるものの、入力履歴の完全なサーバー検証や不正対戦防止は未実装です。学校で実際の成績評価に利用する前に、負荷・セキュリティ・プライバシーの確認を行ってください。表示名には本名などの個人情報を使用しない運用を推奨します。
- ログインセッションはブラウザのメモリに保持し、再読み込み後は再ログインが必要です。
- GitHub ActionsにビルドとAPIテストを追加。Renderは既存サービスを使用し、GitHub mainへの変更で自動デプロイします。


## v1.0.2 の操作方法

- ロビー → 設定 → 表示名を変更（2〜16文字）。アカウントID、パスワード、成績は変更されません。
- 管理者アカウントでログイン → /admin → 運営・メンテ → メンテナンスを開始。全員のプレイ停止、ルーム閉鎖、スコア・報酬・ゲームAPIの拒否が有効になります。管理者は解除可能です。
- 同じ管理画面の「全員を強制再読み込み」は接続中のv1.0.2以降の端末に通知します。通常約2秒以内に再読み込みされます。バックグラウンド・通信切断中の端末には復帰後に反映されます。未保存のゲーム進行は中断します。旧版を開いたままの端末は最初に手動更新が必要です。
- すべてのタイピングモードでは半角英字の直接入力のみ受け付けます。OS側のIMEのオン・オフ自体はブラウザーから取得できないため、変換・合成入力イベントを拒否します。
- BGM・効果音は再生しません。以前のアカウント、DB、Render環境変数をそのまま利用できます。

## v1.1.0 GAME REVOLUTION PART 1

ロビーの「TYPING BOMB」「CHAOS RACE」からルーム作成・コード参加へ。ホストはBOT追加/削除/自動補充を設定できます。新ゲームは2人以上、最大8人。旧版のブラウザは再読み込みしてください。
冒険では技を選び、敵HPを削り切って勝利します。Tabで技切替。v1.2.0で街の探索タブを廃止し、ロビーから直接冒険を開始できます。
長音符は半角ハイフンでも入力できます（柔軟入力では母音表記も可）。例：とんこつラーメン → tonnkotura-menn。
既存のRender設定・DATABASE_URL・AUTH_SECRET・OWNER_PASSWORDを維持してデプロイしてください。既存DBを消す必要はありません。
詳しい機能と未実装項目は CHANGELOG-v1.1.0.md を参照。

## v1.2.0 TREASURE HUNTERS

冒険の戦闘・ダンジョンと装備の保存はサーバー側で処理します。既存データベースと環境変数はそのまま利用します。詳しくは CHANGELOG-v1.2.0.md を参照。
