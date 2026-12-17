import { useMemo, useState } from "react";
import { type Item, type Course, specialties, localShops, chainShops, sights, events, courses, AREAS, GENRES, SEASONS } from "./meguriData";
import MeguriMap, { type NearbySight, type CoursePoint } from "./MeguriMap";

// 経路案内（道案内だけGoogleマップに任せる）
const routeUrl = (item: Item) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(item.lat != null && item.lng != null ? `${item.lat},${item.lng}` : `東京都八王子市 ${item.name}`)}`;

// 2点間の直線距離（km）
const distanceKm = (a: Item, b: Item) => {
  if (a.lat == null || a.lng == null || b.lat == null || b.lng == null) return Infinity;
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
};

// 歩く時間の目安（直線距離×1.3を、分速80mで歩く想定）
const walkLabel = (km: number) => (km <= 3 ? `徒歩 約${Math.max(1, Math.round((km * 1300) / 80))}分` : "バス・車がおすすめ");

function Card({ item, favorite, onFavorite, onShowOnMap }: { item: Item; favorite: boolean; onFavorite: () => void; onShowOnMap?: () => void }) {
  return (
    <article className="card">
      <span className={`badge ${item.tone ?? ""}`}>{item.area} ・ {item.category}</span>
      <h3>{item.name}</h3>
      <p className="subtitle">{item.subtitle}</p>
      <p className="meta">{item.meta}</p>
      <div className="actions">
        {onShowOnMap && <button className="map-button" onClick={onShowOnMap}>地図で近くの観光地を見る</button>}
        <a className="route-button" href={routeUrl(item)} target="_blank" rel="noreferrer">ここへ行く（経路案内）</a>
        <button className={`favorite-button ${favorite ? "saved" : ""}`} onClick={onFavorite}>{favorite ? "★ お気に入り済" : "☆ お気に入り"}</button>
      </div>
    </article>
  );
}

function App() {
  const modes = ["すべて表示（グルメ優先）", "ご当地グルメのみ", "地元・個人店のみ", "チェーン店のみ"];

  const [query, setQuery] = useState("");
  const [mode, setMode] = useState(modes[0]);
  const [genre, setGenre] = useState(GENRES[0]);
  const [area, setArea] = useState(AREAS[0]);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [season, setSeason] = useState(SEASONS[0]);
  const [month, setMonth] = useState<number | null>(null); // null = 月で絞り込まない
  const [copied, setCopied] = useState(false);
  const [selectedName, setSelectedName] = useState<string | null>(null); // 地図で選んだお店
  const [courseTitle, setCourseTitle] = useState<string | null>(null); // 地図に表示中のモデルコース

  const toggleFavorite = (name: string) => {
    setFavorites((current) => {
      const next = new Set(current);
      next.has(name) ? next.delete(name) : next.add(name);
      return next;
    });
  };

  // お店の絞り込み：キーワード・ジャンル・エリアをすべて満たすものだけ残す
  const visibleGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filterItems = (items: Item[]) =>
      items.filter((item) =>
        (!q || `${item.name}${item.subtitle}`.toLowerCase().includes(q)) &&
        (genre === GENRES[0] || item.genre === genre) &&
        (area === AREAS[0] || item.zone === area),
      );
    return {
      specialties: mode.includes("地元") || mode.includes("チェーン") ? [] : filterItems(specialties),
      local: mode.includes("ご当地") || mode.includes("チェーン") ? [] : filterItems(localShops),
      chain: mode.includes("ご当地") || mode.includes("地元") ? [] : filterItems(chainShops),
    };
  }, [query, mode, genre, area]);
  const shopCount = visibleGroups.specialties.length + visibleGroups.local.length + visibleGroups.chain.length;
  const visibleShops = useMemo(() => [...visibleGroups.specialties, ...visibleGroups.local, ...visibleGroups.chain], [visibleGroups]);

  // 地図で選んだお店と、そこから近い観光地（近い順に4件）
  const selected = useMemo(() => [...specialties, ...localShops, ...chainShops].find((s) => s.name === selectedName) ?? null, [selectedName]);
  const nearbyOfSelected: NearbySight[] = useMemo(
    () => (selected ? sights.map((item) => ({ item, km: distanceKm(selected, item) })).sort((a, b) => a.km - b.km).slice(0, 4) : []),
    [selected],
  );

  // 右パネルの観光地：エリアを選んでいればそのエリア、なければ全部
  const nearbySights = area === AREAS[0] ? sights : sights.filter((s) => s.zone === area);

  const scrollToMap = () => document.getElementById("food-map")?.scrollIntoView({ behavior: "smooth", block: "start" });

  // お店を選ぶ（コース表示は解除）
  const selectShop = (name: string | null) => {
    setSelectedName(name);
    if (name) setCourseTitle(null);
  };
  const showOnMap = (name: string) => {
    selectShop(name);
    scrollToMap();
  };

  // モデルコース：立ち寄り先の名前から地図の位置を取り出す
  const allPlaces = [...specialties, ...localShops, ...chainShops, ...sights];
  const course: Course | null = courses.find((c) => c.title === courseTitle) ?? null;
  const coursePoints: CoursePoint[] | null = useMemo(() => {
    if (!course) return null;
    return course.stops.flatMap((stop) => {
      const place = allPlaces.find((p) => p.name === stop.name);
      const lat = stop.lat ?? place?.lat;
      const lng = stop.lng ?? place?.lng;
      return lat != null && lng != null ? [{ name: stop.name, lat, lng }] : [];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course]);
  const showCourse = (title: string) => {
    setCourseTitle(title);
    setSelectedName(null);
    scrollToMap();
  };

  // イベントの絞り込み：月を選んでいれば月で、なければ季節で
  const visibleEvents = events.filter((item) =>
    month !== null ? item.months?.includes(month) : season === SEASONS[0] || item.area.startsWith(season[0]),
  );

  const resetConditions = () => {
    setQuery("");
    setMode(modes[0]);
    setGenre(GENRES[0]);
    setArea(AREAS[0]);
  };

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
    } catch {
      alert("コピーできませんでした。アドレスバーのURLを直接コピーしてください。");
    }
  };

  return (
    <div>
      <header className="hero">
        <div className="page-width hero-inner">
          <div className="hero-text">
            <p className="hero-kicker">八王子市内限定　食と名所の案内帖</p>
            <h1><span className="hero-sub">桑都</span>八王子めぐり</h1>
            <p className="hero-lead">ご当地の味と、その足で寄れる名所を。<br />地元の店から季節の催しまで、八王子らしさだけを選んで載せています。</p>
          </div>
          <div className="hero-seal" aria-hidden="true">桑都<br />めぐり</div>
        </div>
      </header>
      <nav>
        <div className="page-width nav-inner">
          <div className="nav-links">
            <a href="#food">お店をさがす</a><a href="#courses">モデルコース</a><a href="#sights">名所</a><a href="#events">季節の催し</a>
          </div>
          <strong className="fav-count">お気に入り {favorites.size}</strong>
        </div>
      </nav>
      <main className="page-width">
        <section id="food">
          <div className="photo-band band-food"><span>八王子駅北口のまち（写真：ぱくたそ）</span></div>
          <h2>お店をさがす</h2>
          <p className="section-description">ご当地グルメを先頭に、地元の店、チェーン店の順に並べています。お店を選ぶと、地図で近くの名所を案内します。</p>
          <div className="controls">
            <div className="search-row">
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="キーワード検索（例：八王子ラーメン、居酒屋、鳥貴族、サイゼリヤ、スタバ）" />
              <button className="chip" onClick={resetConditions}>条件リセット</button>
            </div>
            <div className="chip-row">{modes.map((item) => <button key={item} onClick={() => setMode(item)} className={`chip ${mode === item ? "active" : ""}`}>{item}</button>)}</div>
            <div className="chip-row">{GENRES.map((item) => <button key={item} onClick={() => setGenre(item)} className={`chip ${genre === item ? "active" : ""}`}>{item}</button>)}</div>
            <div className="chip-row">{AREAS.map((item) => <button key={item} onClick={() => setArea(item)} className={`chip ${area === item ? "active" : ""}`}>{item}</button>)}</div>
          </div>
          <div className="split-layout">
            <div className="results">
              {visibleGroups.specialties.length > 0 && <ResultGroup title={`1. 八王子グルメ（ご当地名物 ${visibleGroups.specialties.length}件）`} tone="red" items={visibleGroups.specialties} favorites={favorites} toggle={toggleFavorite} onShowOnMap={showOnMap} />}
              {visibleGroups.local.length > 0 && <ResultGroup title={`2. 八王子の地元・個人店（${visibleGroups.local.length}件）`} items={visibleGroups.local} favorites={favorites} toggle={toggleFavorite} onShowOnMap={showOnMap} />}
              {visibleGroups.chain.length > 0 && <ResultGroup title={`3. 八王子市内のチェーン店（${visibleGroups.chain.length}件）`} tone="gold" items={visibleGroups.chain} favorites={favorites} toggle={toggleFavorite} onShowOnMap={showOnMap} />}
              {shopCount === 0 && (
                <div className="empty card">
                  <h3>条件に合うお店が見つかりませんでした</h3>
                  <p className="meta">キーワードを変えるか、条件をリセットしてください。</p>
                  <div className="actions">
                    <button className="chip active" onClick={resetConditions}>条件リセット</button>
                  </div>
                </div>
              )}
            </div>
            <aside id="food-map">
              <h3>八王子めぐりマップ</h3>
              <p className="meta">{course ? "朱の線が立ち寄る順番です（直線でつないだ目安）。" : selected ? "点線でつながっているのが、このお店から近い観光スポットです。" : "地図のお店（●）か、カードの「地図で近くの観光地を見る」を押すと、近くの観光スポットを案内します。"}</p>
              <MeguriMap shops={course ? [] : visibleShops} sights={selected || course ? sights : nearbySights} selected={selected} nearby={nearbyOfSelected} course={coursePoints} onSelect={selectShop} />

              {course ? (
                <>
                  <div className="selected-shop">
                    <span className="badge red">表示中のコース</span>
                    <h4>{course.title}</h4>
                    <button className="chip" onClick={() => setCourseTitle(null)}>表示をやめる</button>
                  </div>
                  <ol className="course-steps">
                    {course.stops.map((stop) => (
                      <li key={stop.name}>
                        <h4>{stop.name}</h4>
                        <p className="meta">{stop.note}</p>
                      </li>
                    ))}
                  </ol>
                </>
              ) : selected ? (
                <>
                  <div className="selected-shop">
                    <span className={`badge ${selected.tone ?? ""}`}>選択中のお店</span>
                    <h4>{selected.name}</h4>
                    <button className="chip" onClick={() => selectShop(null)}>選択を解除</button>
                  </div>
                  <h3 className="nearby-title">このお店から近い観光スポット</h3>
                  {nearbyOfSelected.map(({ item, km }) => (
                    <div className="nearby-item" key={item.name}>
                      <span className="badge">直線 約{km.toFixed(1)}km ・ {walkLabel(km)}</span>
                      <h4>{item.name}</h4>
                      <p className="meta">{item.subtitle}</p>
                      <a className="route-button" href={routeUrl(item)} target="_blank" rel="noreferrer">ここへ行く（経路案内）</a>
                    </div>
                  ))}
                </>
              ) : (
                <>
                  <h3 className="nearby-title">{area === AREAS[0] ? "八王子の観光スポット" : `${area}周辺の観光スポット`}</h3>
                  <p className="meta">{nearbySights.length > 0 ? `食後の街歩きや観光におすすめ（${nearbySights.length}件）` : "このエリアの観光スポットはまだ登録されていません。"}</p>
                  {nearbySights.map((s) => (
                    <div className="nearby-item" key={s.name}>
                      <span className="badge">{s.area}</span>
                      <h4>{s.name}</h4>
                      <a className="route-button" href={routeUrl(s)} target="_blank" rel="noreferrer">ここへ行く（経路案内）</a>
                    </div>
                  ))}
                </>
              )}
            </aside>
          </div>
        </section>

        <section id="courses">
          <div className="photo-band band-course"><span>高尾山の山道（写真：ぱくたそ）</span></div>
          <h2>モデルコース</h2>
          <p className="section-description">食と名所を組み合わせた回り方の例です。「地図で順路を見る」で、立ち寄る順番を地図に表示します。</p>
          <div className="grid">
            {courses.map((c) => (
              <article className="card course-card" key={c.title}>
                <span className="badge red">{c.duration}</span>
                <h3>{c.title}</h3>
                <p className="subtitle">{c.summary}</p>
                <p className="meta course-line">{c.stops.map((s) => s.name).join(" → ")}</p>
                <div className="actions">
                  <button className="map-button" onClick={() => showCourse(c.title)}>地図で順路を見る</button>
                </div>
              </article>
            ))}
            <article className="card">
              <span className="badge gold">交通アクセス</span>
              <h3>JR中央線・京王線・横浜線</h3>
              <p className="meta">八王子駅・京王八王子駅が街なかの起点。高尾山へは京王線の高尾山口駅が便利です。</p>
            </article>
          </div>
        </section>

        <section id="sights">
          <h2>名所</h2>
          <p className="section-description">高尾山から日本100名城・八王子城跡、美術館、公園まで。八王子市内の見どころです。</p>
          <div className="grid">{sights.map((item) => <Card key={item.name} item={item} favorite={favorites.has(item.name)} onFavorite={() => toggleFavorite(item.name)} />)}</div>
        </section>

        <section id="events">
          <h2>季節の催し</h2>
          <p className="section-description">春の火渡り祭や梅まつり、夏の山車まつりと花火、秋の紅葉といちょう並木、冬の初日の出まで。季節や月から探せます。日程は年によって変わるので、おでかけ前に公式情報を確認してください。</p>
          <div className="chip-row seasons">{SEASONS.map((item) => <button className={`chip ${month === null && season === item ? "active" : ""}`} onClick={() => { setSeason(item); setMonth(null); }} key={item}>{item}</button>)}</div>
          <div className="chip-row months">{Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <button className={`chip ${month === m ? "active" : ""}`} onClick={() => setMonth(month === m ? null : m)} key={m}>{m}月</button>)}</div>
          <div className="grid">{visibleEvents.map((item) => <Card key={item.name} item={item} favorite={favorites.has(item.name)} onFavorite={() => toggleFavorite(item.name)} />)}</div>
          {visibleEvents.length === 0 && <p className="meta">{month}月に開催されるイベントはまだ登録されていません。</p>}
        </section>

        <section id="install" className="install card">
          <div className="app-mark"><span>八</span></div>
          <div className="install-copy">
            <h3>スマホのホーム画面に置く</h3>
            <p className="meta">iPhoneのSafariでこのページを開き、共有ボタン（□に↑）→「ホーム画面に追加」で、アプリのように使えます。</p>
          </div>
          <button className="chip" onClick={copyUrl}>{copied ? "コピーしました" : "URLをコピー"}</button>
        </section>
      </main>
      <footer>
        <p className="footer-title">桑都 八王子めぐり</p>
        <p>掲載情報は変わることがあります。おでかけ前に各公式情報をご確認ください。</p>
        <p>写真：<a href="https://www.pakutaso.com" target="_blank" rel="noreferrer">フリー素材ぱくたそ</a></p>
      </footer>
    </div>
  );
}

function ResultGroup({ title, tone, items, favorites, toggle, onShowOnMap }: { title: string; tone?: string; items: Item[]; favorites: Set<string>; toggle: (name: string) => void; onShowOnMap: (name: string) => void }) {
  return <div><h3 className={`group-title ${tone ?? ""}`}>{title}</h3><div className="grid">{items.map((item) => <Card key={item.name} item={item} favorite={favorites.has(item.name)} onFavorite={() => toggle(item.name)} onShowOnMap={() => onShowOnMap(item.name)} />)}</div></div>;
}

export default App;
