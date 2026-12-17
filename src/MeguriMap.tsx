// ============================================================
// 八王子めぐり 独自マップ（和モダン：薄墨の地図＋朱のピン）
// ・厳選したお店と観光地だけを表示
// ・お店を選ぶ → 近い観光地を点線でつないで表示
// ・モデルコースを選ぶ → 立ち寄り順に番号を振り、順路を線で表示
// 背景地図：国土地理院「最適化ベクトルタイル」から、地図記号や細かい情報を消したもの
//   APIキー不要・無料（出典の表示が必要）。消す内容は src/map/gsiStyle.ts で変えられる
//   目印として、主な駅と高尾山だけを自前で表示（STATIONS）
// ============================================================
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import "@maplibre/maplibre-gl-leaflet";
import { Protocol } from "pmtiles";
import type { Item } from "./meguriData";
import { simpleGsiStyle } from "./map/gsiStyle";

// 国土地理院のベクトルタイル（PMTiles形式）を読めるようにする（1回だけ）
const pmtilesProtocol = new Protocol();
maplibregl.addProtocol("pmtiles", pmtilesProtocol.tile);

export type NearbySight = { item: Item; km: number };
export type CoursePoint = { name: string; lat: number; lng: number };

// 種類ごとの色（meguri.css の --shu / --sumi / --kincha / --ai と同じ）
export const COLORS = { red: "#c0392b", local: "#232a26", gold: "#a8742a", sight: "#2d4566" };
const colorOf = (item: Item) => (item.category === "観光スポット" ? COLORS.sight : item.tone === "red" ? COLORS.red : item.tone === "gold" ? COLORS.gold : COLORS.local);

const HACHIOJI_STATION: L.LatLngExpression = [35.6558, 139.3389];

// 地図に表示する目印（主な駅など）。増やしたいときはここに追加
// minZoom … この拡大率以上のときだけ表示（引いた状態で名前が重ならないように）
const STATIONS: { name: string; lat: number; lng: number; minZoom: number }[] = [
  { name: "八王子駅", lat: 35.6558, lng: 139.3389, minZoom: 0 },
  { name: "京王八王子駅", lat: 35.6575, lng: 139.3433, minZoom: 15 },
  { name: "西八王子駅", lat: 35.6566, lng: 139.3125, minZoom: 13 },
  { name: "高尾駅", lat: 35.6420, lng: 139.2826, minZoom: 13 },
  { name: "高尾山口駅", lat: 35.6324, lng: 139.2697, minZoom: 14 },
  { name: "高尾山（山頂）", lat: 35.6253, lng: 139.2437, minZoom: 0 },
  { name: "南大沢駅", lat: 35.6136, lng: 139.3800, minZoom: 0 },
];

type Props = {
  shops: Item[];
  sights: Item[];
  selected: Item | null;
  nearby: NearbySight[];
  course: CoursePoint[] | null; // 選択中のモデルコースの立ち寄り順
  onSelect: (name: string | null) => void;
};

export default function MeguriMap({ shops, sights, selected, nearby, course, onSelect }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  // 地図を1回だけ作る
  useEffect(() => {
    if (!boxRef.current || mapRef.current) return;
    const map = L.map(boxRef.current, { scrollWheelZoom: false }).setView(HACHIOJI_STATION, 12);
    L.maplibreGL({ style: simpleGsiStyle }).addTo(map); // 出典はスタイル側に書かれているので自動で出る

    // 目印（駅など）：小さな四角と名前だけ。拡大率に合わせて出し入れする
    const stationLayer = L.layerGroup().addTo(map);
    const drawStations = () => {
      stationLayer.clearLayers();
      STATIONS.filter((st) => map.getZoom() >= st.minZoom).forEach((st) => {
        L.marker([st.lat, st.lng], {
          interactive: false,
          keyboard: false,
          icon: L.divIcon({ className: "station-label", html: `<i></i><span>${st.name}</span>`, iconSize: [0, 0] }),
        }).addTo(stationLayer);
      });
    };
    drawStations();
    map.on("zoomend", drawStations);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // 表示する点や線を描き直す
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    const nearbyNames = new Set(nearby.map((n) => n.item.name));
    const courseNames = new Set(course?.map((c) => c.name) ?? []);
    const focusing = selected !== null || course !== null; // 何かを選んでいるときは、関係ない点を薄くする
    const points: L.LatLngExpression[] = [];

    const addMarker = (item: Item, isShop: boolean) => {
      if (item.lat == null || item.lng == null) return;
      if (courseNames.has(item.name)) return; // コースの点は番号付きで別に描く
      const isSelected = selected?.name === item.name;
      const dimmed = focusing && !isSelected && !nearbyNames.has(item.name);
      const marker = L.circleMarker([item.lat, item.lng], {
        radius: isSelected ? 11 : isShop ? 6 : 7,
        color: "#fafbf7",
        weight: 2,
        fillColor: colorOf(item),
        fillOpacity: dimmed ? 0.2 : 0.95,
        opacity: dimmed ? 0.3 : 1,
      }).addTo(layer);
      marker.bindTooltip(item.name, { direction: "top", offset: [0, -6], className: "wa-tooltip" });
      if (isShop) marker.on("click", () => onSelect(isSelected ? null : item.name));
      if (!focusing || !dimmed) points.push([item.lat, item.lng]);
    };

    sights.forEach((s) => addMarker(s, false));
    shops.forEach((s) => addMarker(s, true));

    // 選んだお店 → 近い観光地を点線でつなぐ
    if (selected?.lat != null && selected.lng != null) {
      const from: L.LatLngExpression = [selected.lat, selected.lng];
      nearby.forEach(({ item, km }) => {
        if (item.lat == null || item.lng == null) return;
        L.polyline([from, [item.lat, item.lng]], { color: COLORS.sight, weight: 2, dashArray: "4 6", opacity: 0.9 }).addTo(layer);
        // 距離ラベルは観光地の点の右に表示（線の真ん中だと重なりやすいため）
        L.tooltip({ permanent: true, direction: "right", offset: [8, 0], className: "km-label" })
          .setLatLng([item.lat, item.lng])
          .setContent(`約${km.toFixed(1)}km`)
          .addTo(layer);
      });
      L.circle(from, { radius: 1500, color: COLORS.red, weight: 1, dashArray: "2 4", fillOpacity: 0.04 }).addTo(layer);
    }

    // モデルコース → 順路を朱の線で結び、番号を振る
    if (course && course.length > 0) {
      const path = course.map((c) => [c.lat, c.lng] as L.LatLngTuple);
      L.polyline(path, { color: "#fafbf7", weight: 7, opacity: 0.9 }).addTo(layer); // 線のふち
      L.polyline(path, { color: COLORS.red, weight: 3, opacity: 0.95 }).addTo(layer);
      course.forEach((c, i) => {
        L.marker([c.lat, c.lng], {
          icon: L.divIcon({ className: "course-pin", html: `<span>${i + 1}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] }),
          zIndexOffset: 1000,
        })
          .bindTooltip(`${i + 1}. ${c.name}`, { direction: "top", offset: [0, -12], className: "wa-tooltip" })
          .addTo(layer);
      });
      points.length = 0;
      points.push(...path);
    }

    // 表示中の点がすべて入るように拡大・移動
    if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 15 });
    else if (points.length === 1) map.setView(points[0], 15);
  }, [shops, sights, selected, nearby, course, onSelect]);

  return (
    <div className="map-wrap">
      <div ref={boxRef} className="map-box" aria-label="八王子めぐりマップ" />
      <div className="map-legend">
        <span><i style={{ background: COLORS.red }} />ご当地グルメ</span>
        <span><i style={{ background: COLORS.local }} />地元店</span>
        <span><i style={{ background: COLORS.gold }} />チェーン店</span>
        <span><i style={{ background: COLORS.sight }} />観光</span>
        {course && <span><b className="legend-course">1</b>コースの順路</span>}
      </div>
    </div>
  );
}
