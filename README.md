# 桑都 八王子めぐり

八王子のご当地グルメ・お店と、近くの名所・モデルコース・季節の催しを紹介するWebサイト。
React ＋ TypeScript ＋ Vite で作っている。

## はじめて動かすとき

1. **Node.js をインストール**（1回だけ）
   - https://nodejs.org/ja から **LTS 版**（20.19 以上）を入れる
   - PowerShell を開き直して `node -v` と打ち、バージョンが出れば成功
2. **このフォルダで PowerShell を開く**
   - エクスプローラーでこのフォルダを開き、アドレス欄に `powershell` と入力して Enter
3. **部品をダウンロード**（1回だけ）
   ```
   npm install
   ```
4. **起動**
   ```
   npm run dev
   ```
   表示された `http://localhost:5173/` をブラウザで開く。
   ファイルを保存するとブラウザの画面がすぐ更新される。止めるときは `Ctrl + C`。

※ `index.html` をダブルクリックしても動かない。見るだけなら、共有用の1ファイル版HTML（`共有用/桑都八王子めぐり.html`、zip内では `hachioji-meguri.html`）を開く。

## ファイル一覧

| ファイル | 役割 |
|---|---|
| `index.html` | 最初に読まれるページ。タブのタイトルとフォントの読み込み |
| `src/main.tsx` | 入口。React を起動して `App` を表示する |
| `src/App.tsx` | 画面の本体。検索・絞り込み・カード・コース・季節の催しなど |
| `src/MeguriMap.tsx` | 八王子めぐりマップ（お店のピン・近くの名所・コースの順路） |
| `src/meguriData.ts` | お店・名所・季節の催し・モデルコースのデータ |
| `src/meguri.css` | デザイン（色・フォント・写真の帯など） |
| `src/map/gsiStyle.ts` | 地図の見た目の調整（地図記号や建物を消して見やすくする） |
| `src/map/gsi-std.json` | 国土地理院の地図スタイルの元データ（直接は編集しない） |
| `public/images/` | 背景写真（ぱくたそ）。出典は `README.txt` |
| `package.json` | 使っているライブラリと `npm run dev` などのコマンド |
| `vite.config.ts` / `tsconfig.json` | Vite・TypeScript の設定（ふだんは触らない） |

`index.html`・`main.tsx`・`App.tsx`・`package.json` などは、ツールや React の決まった名前なので変えない。

## どこを編集するか

| 変えたいもの | ファイル |
|---|---|
| お店・名所・季節の催し・コースの追加や修正 | `src/meguriData.ts` |
| 画面の構成・ボタンの動き | `src/App.tsx` |
| 地図の表示 | `src/MeguriMap.tsx` |
| 色・デザイン | `src/meguri.css`（先頭の `--shu` `--ai` などが色） |
| タブのタイトル | `index.html` |

## 公開用ファイルを作る

```
npm run build
```

`dist` フォルダができる。中身をそのまま GitHub Pages などに置けば公開できる。
（`dist/index.html` はダブルクリックでは開けない。確認は `npm run preview` で。）

## 出典

- 写真：フリー素材ぱくたそ（https://www.pakutaso.com/）
- 地図：国土地理院 最適化ベクトルタイル
