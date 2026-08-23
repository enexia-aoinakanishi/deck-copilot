# Deck Copilot

PowerPoint の作業ウィンドウでスライドを作る・直す・読むアドインです。

ChatGPT / Claude の PowerPoint アドインと同じく、**利用者は Docker も Node もローカルサーバーも起動しません。** 画面は静的ファイル、LLM は **Google Cloud 上の社内 LiteLLM**（`https://hinoki.enexia.co.jp/v1`）にこの画面から直接つなぎます。仮想キー・モデル・指示は **すべて PowerPoint の「設定」** に保存します。

## 使う（非エンジニア）

1. PowerPoint を開く
2. **挿入 → アドイン → マイアドイン → カスタムアドインのアップロード** で `manifest.xml` を選ぶ  
   （Mac なら一度アップロードすれば、ホームに **Deck Copilot** が出ます）
3. ホーム → **Deck Copilot**
4. **設定** を開く
   - LiteLLM の URL（既定で GCP の `https://hinoki.enexia.co.jp/v1` が入っています）
   - 仮想キー（社内 LiteLLM のもの）
   - モデル（Claude 系 / GPT 系 / 手入力）
   - 毎回付ける指示
5. **接続をテスト** → **設定を保存**

以降はチャットするだけです。`.env` も Docker もターミナルも不要です。

## できること

- メモや貼り付けた文書から、編集できるネイティブスライドを作成
- 選択中 / 指定したスライドの書き換え
- 「2枚目の後ろにリスクスライド」のような挿入
- 「このデッキのストーリーは？」— 開いているデッキだけを読んで回答

キーがまだなくても、ローカル生成で下書きスライドは作れます。キーを保存すると LiteLLM のモデルが使われます。

## 開発者向け（任意）

ソースをいじるときだけ Node が要ります。利用者の手順ではありません。

```sh
cd office_plugin
npm install
npm test
npm run build
```
