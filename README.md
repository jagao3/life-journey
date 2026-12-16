# MONSTER FORGE! — CHAOS EDITION Ver.2.0

PCブラウザ向けのオリジナルモンスター召喚・ターン制バトルゲーム。
Node.js の標準ライブラリだけで動作し、追加の npm パッケージは不要です。

## Ver.2 の変更点

- 通常・異常・禁忌の個体区分。ローカル生成では通常48%、異常36%、禁忌16%を目安に抽選。AI生成ではAIが個体区分も生成するため確率は固定されない。
- ランダム生成の単語に冷蔵庫、領収書、宇宙、ラーメン、時間などを追加し、種族と組み合わせる。
- 25種類の技効果、19種類の特性効果を実装。1個体につき技0〜6個、特性0〜3個（通常攻撃は共通で別枠）。
- 発動するたびに敵味方を区別せず攻撃する技、即死、HP/ATK/SPD交換、技コピー、反射、強奪、追加行動、自爆、ルーレット等。
- 12種類の世界異変。第2ラウンドから2ラウンドごとに発生し、直前と異なる異変をランダムに選択。効果は戦況に反映され、バトルログ・戦闘画面に表示される。
- ボスは生存したままHPが半分以下になると一度だけ第二形態に移行する。ATK増加、SPD+45、最大HP25%相当のバリア。
- 8種族それぞれに通常画像と異常画像を用意し、計16枚。カード枠は個体区分に応じて変化。
- 既存の初回無料10連、BOX50体、パーティー5体、ボスの勝利報酬3枚、オンライン対戦、CPU対戦は維持。

### 世界異変の一覧

| 異変 | 効果 |
|---|---|
| 逆転世界 | SPDの低い順に行動（2ラウンド） |
| 時間崩壊 | 完全ランダムな行動順（2ラウンド） |
| 赤い月 | ATK由来の攻撃ダメージ2倍（2ラウンド） |
| 狂乱の電子嵐 | ATK由来の攻撃が25〜300%に変動（2ラウンド） |
| 隕石の宴 | 全生存者に最大HP25%のダメージ（バリア無視） |
| 死者の祭典 | 両陣営の戦闘不能者をランダムに1体ずつHP30%で復活 |
| 命のバグ | 両陣営から1体ずつ選び、現在HPを交換 |
| 重力崩壊 | 全員のバリア・反射を消去 |
| 壊れた時計 | 全員の技クールダウンを解除 |
| 絶対暴走 | 生存者全員のATK+50とSPD+20 |
| 属性シャッフル | 生存者全員の属性・弱点をランダムに変更 |
| 謎の食事会 | 生存者全員が最大HP40%回復 |

### Ver.1から更新する場合

Ver.2のZIPを解凍し、同じGitHubリポジトリの既存ファイルを新しい内容で置き換える。追加画像・テストも含めてフォルダ構造を維持する。Renderの環境変数、特に SAVE_SECRET は変更しない。
同じモンスター名から算出するHP・ATKの計算はVer.1と同一。旧個体の保存形式にも対応しており、旧個体の技と特性は変化しない。新規召喚から新しい生成規則を適用する。
ただし、Render Freeの再デプロイ・再起動によるセーブ消失には注意（第5章）。対戦中の状態は引き継がれないため、試合が終わってから更新すること。

## 1. GitHub にアップロード

1. ZIPを解凍する。
2. GitHub で新規リポジトリを作る（Private 推奨。Public でも動作可能）。
3. リポジトリ内の「Add file」→「Upload files」を開く。
4. 解凍したフォルダの**中身**を全てアップロードする。フォルダ構造をそのまま維持すること。
   - リポジトリ直下に package.json、server.js、render.yaml を置く。
   - public、lib、test の各フォルダもアップロードする。
   - ドットから始まる .gitignore と .env.example も含める。
   - .env、data、APIキー、実際のセーブデータはアップロードしない。
5. 「Commit changes」を押す。

## 2. Render に公開

### 方法 A：Blueprint（おすすめ）
1. https://dashboard.render.com/ を開く。
2. New → Blueprint を選択して GitHub のリポジトリを接続する。
3. render.yaml を読み込み、Free プランのWeb Serviceを作成する。
4. デプロイ完了後、表示された onrender.com の URL を開く。
5. 生成AIを使う場合、対象サービスの Environment で OPENAI_API_KEY を追加する。

Blueprint は復元用の SAVE_SECRET を自動生成する設定になっています。

### 方法 B：Web Service の手動登録

| 項目 | 設定 |
| --- | --- |
| Name | monster-forge-arena（任意） |
| Language / Runtime | Node |
| Branch | main（使用しているブランチ） |
| Root Directory | 空欄（リポジトリ直下） |
| Build Command | npm ci |
| Start Command | npm start |
| Instance Type | Free（テスト用） |
| Health Check Path | /health |

Environment（環境変数）：

| Key | Value |
| --- | --- |
| NODE_VERSION | 24.24.0 |
| SAVE_SECRET | 32文字以上のランダムな秘密文字列 |
| OPENAI_API_KEY | OpenAI API キー（生成AIを使う場合だけ） |
| OPENAI_MODEL | gpt-4.1-mini |
| AI_DAILY_LIMIT | 100（1インスタンス当たりUTC日次のAPI呼び出し上限） |
| DATA_DIR | data（永続ディスクを使用する場合はマウント先に変更） |

SAVE_SECRET はローカルで以下のコマンドを実行して作ることができます。
生成された値はRenderのEnvironmentに入力し、公開したり変更したりしないでください。

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

PORT はRenderが自動設定するため基本的に手動設定不要です。
サーバーは 0.0.0.0 と process.env.PORT で起動します。

## 3. AI生成について

- APIキーが未設定の場合でも、プログラムによるランダム生成で全機能のテストが可能。
- OpenAI API のキーは https://platform.openai.com/api-keys で作成する。API利用には別途料金が発生する場合があり、ChatGPTの契約とは別管理。
- RenderのEnvironmentに設定し、ブラウザ側やGitHubには絶対に書かない。
- AIはモンスター名、生成単語、種族、属性、弱点、SPD、技、特性、説明を生成する。
- AIが作った同名モンスターの HP と ATK は、正規化した名前から決定するため全ユーザー共通で固定。SPDとその他の能力は個体ごとに異なってよい。SPDは1〜300（戦闘中の強化で範囲外にも変動）。
- 技と特性は定義済みの効果タイプの組み合わせで実際に動作する。AIが生成した任意のプログラムを実行することはしない。生成された数値は処理可能な範囲に制限される。
- ステータスや技の強弱について厳密なゲームバランス調整は行っていない。
- API失敗、応答内容の異常、日次上限到達時にはローカル生成に切り替わる。カードの詳細画面・召喚結果で生成方式を確認可能。
- 10連は1リクエスト。ボス/CPU生成にもAPIを使用する。
- 画像は同梱した8種族×2系統（通常/異常）のオリジナルAI生成イラストを使用し、個体ごとの画像生成APIは利用しない。
- AI_DAILY_LIMIT=0 にするとリモートAIを呼ばない。制限は保存データに依存するため、完全な費用管理にはAPI側の利用制限・予算も確認すること。

## 4. プレイ方法とルール

- プレイヤー名を入力して開始。初回無料10連で10体を召喚する。最初の5体は自動編成。
- BOX上限50体。上限に達した状態で生成した個体は、一時的な未確定枠として扱う。入手した個体を破棄するか、BOX内の1体を削除して入れ替える。10連で複数超過した場合は1体ずつ解決する。
- 個体を自由に削除可能。編成中の個体を削除した場合は編成からも除外。削除は取り消し不可。
- パーティーは1〜5体。同名の異なる個体も編成できる。
- 対戦は全員参加のターン制。各ラウンド開始時にSPDの高い順で行動順を決定。同値ならランダム。速度変化は次ラウンドの順序に反映。世界異変によって逆順・ランダム順にもなる。
- 自分のモンスターのターンに技を選び、単体技は対象を選択して「行動決定」。
- 通常攻撃は全モンスター共通（ATK 100%）。対象の弱点属性を持つ場合、ダメージ1.5倍。
- 毒、行動不能、バリア、回復、復活、ATK/SPD上昇、吸収、味方とのシナジーに加え、即死、コピー、反射、交換、追加行動などを実装。技ごとにクールダウンあり。最大HP・ATK・SPDの変化は戦闘中限定。追加行動は1ラウンドに1体1回まで、復活特性は1戦闘1体1回まで。同時全滅は引き分け。
- 味方全滅または降参で敗北。相手全滅で勝利。100ラウンドを超える場合は引き分け（膠着対策）。
- 行動制限時間35秒。時間切れはCPUが自動選択。オンラインの長時間切断は敗北。
- ランダムボス戦は持続的な挑戦が可能。勝利でチケット+3。敗北のペナルティなし。ボスには特別なHP/ATK補正、およびHP半分以下で発動する第二形態がある（致死ダメージで直接倒した場合は発動しない）。
- CPU対戦は練習用。報酬なし。
- オンラインはランダムマッチングと6桁英数字のルームコードを実装。勝利報酬は設けず、勝利回数を保存。
- ルームは10分、ランダムマッチングは2分で期限切れ。複数ブラウザの独立したプロフィールで対戦すること。

## 5. セーブデータ・無料Renderの注意

プレイヤーデータはサーバー内の DATA_DIR/arena.json に保存します。
接続キーはブラウザのlocalStorageに保存されるため、別のブラウザや端末では別プレイヤーになります。
Render Free はスリープ・再起動・再デプロイでローカルファイルが失われる場合があります。

- SAVE_SECRET を有効にすると、サーバーが署名した復元用データを同じブラウザ内にも保存し、サーバー側データがなくなった際に復元を試みる。
- 復元には同じブラウザ・同じURL・同じSAVE_SECRETが必要。ブラウザデータ削除やシークレットモード終了、SECRET変更では復元できない。
- 既存のサーバー上のデータを古いバックアップで上書きすることは禁止されているが、サーバー全消失時の古い正規バックアップの再利用を完全に禁止する仕組みではない。
- 対戦中の状態やマッチングはメモリ上にあり、サービス再起動で消える。ボス戦中の再起動には報酬なし。
- 公開運用や対戦戦績を確実に保護する場合は、Renderの有料永続ディスクを1インスタンスにマウントし DATA_DIR を指定する。Free のままでは本格運用向け永続性は保証されない。
- 本版はゲストプロフィール方式、単一サーバー・小規模向け。正式なログイン、複数インスタンス構成、強力な不正対策は将来の拡張項目。

## 6. ローカル起動

Node.js 24 系を用意して、解凍フォルダ内で次を実行する。

```bash
npm ci
npm start
```

http://localhost:3000 を開く。
AI生成とセーブ復元を使う場合は .env.example を .env にコピーし、自分のキー等を設定する。
オンライン対戦は通常ブラウザと別ブラウザプロファイル（またはシークレットウィンドウ）を使用し、別の召喚士で試す。

## 7. ファイル構成

```text
server.js             HTTPサーバー・API・対戦ルーム・報酬処理
lib/
  generator.js        AI/ローカルのモンスター生成と検証
  battle.js           戦闘エンジン・CPU判断・戦闘ビュー
  store.js            セーブ管理・署名付き復元
public/
  index.html          ページ本体
  style.css           タイピングゲームを参考にしたUI
  app.js              UI・イベント・通信
  art/0〜15.webp       通常8種／異常8種のオリジナル画像
test/                 単体テスト・API統合テスト・UIテンプレートテスト
render.yaml           Render Blueprint
package.json          起動・テスト設定
package-lock.json     npmのロックファイル
.env.example          環境変数のサンプル
.gitignore            秘密情報・セーブなどの除外
```

## 8. テスト

```bash
npm test
```

正常系・異常系を含む自動テスト16件：
初回10連、50体上限・入れ替え、2ユーザーのランダム対戦/ルーム対戦、行動権限、二重行動、ボス撃破報酬3枚、同名ステータス固定、SPD順、シナジー、弱点、CPU戦、署名付き復元、画面テンプレートを検証。Ver.2では全25種類の技、全12種類の世界異変、即死・復活・反射・自爆・HP/ステータス交換、追加行動制限、第二形態、Ver.1個体互換、および160試合のランダムCPUシミュレーションを追加。

AI APIの実際の呼び出しはAPIキー未設定のため未確認。実ブラウザによる最終描画とRender実環境でのデプロイはこの作業環境では未検証。公開前に2端末での試遊を推奨。

## 参考・公式ドキュメント

- Render: https://render.com/docs/web-services
- Render Free: https://render.com/docs/free
- Render Blueprint: https://render.com/docs/blueprint-spec
- OpenAI API: https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=chat

## 画像アセット

public/art/0.webp〜7.webp（Ver.1既存画像）。組み込み画像生成機能による1枚の8タイルアトラスから切り出した、オリジナルの種族別ファンタジーイラスト。
生成プロンプト：Create a single finished horizontal fantasy monster game portrait atlas, 4 columns by 2 rows, eight evenly sized square tiles in a perfectly aligned edge-to-edge grid, no borders, no text or letters. Each tile is a separate original stylized painted creature portrait, consistent premium collectible game illustration, dramatic but colorful, creature head and upper body clearly centered with breathing room. Exact tile order: row 1 fierce fire dragon in ember red, ice wolf in azure snow, electric feathered griffin in golden thunder, moss stone golem in jade forest; row 2 mysterious purple spectral raven, elegant enchanted flower fairy, mechanical bronze armored knight beast, deep sea serpent in indigo. No overlapping across tile boundaries; even tile dimensions, no empty margin. Bold clean silhouettes, saturated palettes, readable at very small card size, painterly fantasy concept art. This is a single sprite atlas for an original monster battle game.


public/art/8.webp〜15.webp（Ver.2追加画像）。組み込み画像生成機能で制作した1枚の8タイルアトラスを切り出し、各420×420 WebP画像として収録。
生成プロンプト：Use case: stylized-concept. Asset type: a single 4 columns × 2 rows sprite atlas for an original fantasy monster card game. Eight evenly sized square tiles precisely edge-to-edge, no grid borders or margins, no text. Original painterly collectible game art, luminous bold silhouettes, subject centered in each square. This update focuses on surreal absurdity. Exact tile order row 1: cosmic dragon with black-hole belly and floating clocks, refrigerator-wolf hybrid with ice and teeth, giant winged eyeball griffin in neon static, muscular walking vending-machine golem covered in flowers. Row 2: ghost made of floating receipts and purple fire, miniature mushroom fairy piloting a giant teapot, robotic armored beast composed of musical instruments and lightning, enormous cosmic noodle-serpent swimming in a bowl of stars. No overlapping across tile boundaries. Vibrant, charming, absurd but visually epic, saturated fantasy painted illustration. No words, letters, logos, watermarks or borders.
