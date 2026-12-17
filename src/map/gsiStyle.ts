// ============================================================
// 背景地図のデザイン（国土地理院 最適化ベクトルタイル「標準地図」をもとに、要らないものを消したもの）
//
// 元のデザイン：gsi-std.json（国土地理院が公開しているスタイル）
// ここで行っていること：
//   1. 地図記号（神社・学校・郵便局などのマーク）を消して、文字だけ残す
//   2. 細かすぎる情報（等高線・建物・送電線・道路番号・行政界など）を丸ごと消す
//   3. インターチェンジやサービスエリアの名前（○○ＩＣ など）を消す
// 消したくないものは、下の REMOVE_SOURCE_LAYERS / REMOVE_LAYER_IDS から外してもいい
// ============================================================
import type { StyleSpecification, LayerSpecification } from "maplibre-gl";
import gsiStd from "./gsi-std.json";

// データの種類（source-layer）ごと消すもの
const REMOVE_SOURCE_LAYERS = new Set([
  "BldA", // 建物
  "Cntr", // 等高線
  "Isbt", // 等深線
  "TpgphLine", // 地形の線（がけなど）
  "TpgphArea", // 地形の面
  "PwrTrnsmL", // 送電線
  "SpcfArea", // 特定地区の境界
  "StrctArea", // 構造物（面）
  "StrctLine", // 構造物（線）
  "WStrA", // 水部の構造物（面）
  "WStrL", // 水部の構造物（線）
  "RdCompt", // 道路の構成線（細かい道路の縁）
  "RdEdg", // 道路の縁
  "AdmBdry", // 都県・市町村の境界線（点線）
]);

// 標高の数字（○○.○ など）は表示しない（注記の種類コード）
const HIDE_CODES = [7201, 7221];

// この文字を含む地名は表示しない
const HIDE_WORDS = ["ＩＣ", "IC", "ＪＣＴ", "JCT", "ＳＡ", "ＰＡ", "スマート"];

// レイヤーの名前で消すもの
const REMOVE_LAYER_IDS = new Set([
  "注記シンボル付き重なり", // 滝・史跡などの記号だけのレイヤー
  "注記道路番号", // 国道番号の盾マーク
  "水部表記線point", // 川の流れの向きの矢印
]);

const keep = (layer: LayerSpecification) => {
  if (REMOVE_LAYER_IDS.has(layer.id)) return false;
  const sourceLayer = "source-layer" in layer ? layer["source-layer"] : undefined;
  return !(sourceLayer && REMOVE_SOURCE_LAYERS.has(sourceLayer));
};

// 地図記号（アイコン）を外して、文字だけにする
const removeIcons = (layer: LayerSpecification): LayerSpecification => {
  if (layer.type !== "symbol" || !layer.layout || !("icon-image" in layer.layout)) return layer;
  const { "icon-image": _icon, ...layout } = layer.layout;
  return { ...layer, layout };
};

// 地名（注記）から HIDE_WORDS を含むものを外す
const hideWords = (layer: LayerSpecification): LayerSpecification => {
  if (layer.type !== "symbol" || !("source-layer" in layer) || layer["source-layer"] !== "Anno") return layer;
  const text = ["to-string", ["coalesce", ["get", "vt_text"], ""]];
  const noHidden = ["all", ["!", ["in", ["get", "vt_code"], ["literal", HIDE_CODES]]], ...HIDE_WORDS.map((w) => ["!", ["in", w, text]])];
  const filter = layer.filter ? ["all", layer.filter, noHidden] : noHidden;
  return { ...layer, filter } as LayerSpecification;
};

// 地図記号の画像（sprite）は使わなくなったので読み込まない
const { sprite: _sprite, ...base } = gsiStd as unknown as StyleSpecification;

export const simpleGsiStyle: StyleSpecification = {
  ...base,
  layers: base.layers.filter(keep).map(removeIcons).map(hideWords),
};

export const GSI_ATTRIBUTION = '<a href="https://github.com/gsi-cyberjapan/optimal_bvmap" target="_blank" rel="noreferrer">国土地理院最適化ベクトルタイル</a>';
