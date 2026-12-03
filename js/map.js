/*
 * 지도 어댑터: 카카오/네이버를 같은 인터페이스로 감쌉니다.
 *  - view 는 {lat, lng, zoom} (zoom 은 웹메르카토르 기준, 네이버 zoom 과 동일. 카카오 level = 20 - zoom)
 *  - path 는 [{lat, lng}, ...]
 */
const MapAdapter = (() => {
  const LINE_STYLE = { color: '#ff0000', weight: 4, opacity: 1 };

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error('지도 스크립트를 불러오지 못했습니다. 키와 등록 도메인을 확인하세요.'));
      document.head.appendChild(s);
    });
  }

  const fmtLen = (m) => `${(m / 1000).toFixed(2)} km`;

  function labelEl() {
    const el = document.createElement('div');
    el.className = 'len-label';
    return el;
  }

  /* 공통 그리기 로직: provider 별 primitive 만 주입 */
  function makeDrawer(p, onChange) {
    let path = [];
    let drawing = false;
    let labelVisible = true;

    function refresh() {
      p.setLinePath(path);
      const len = path.length > 1 ? p.lineLength() : 0;
      if (path.length > 1 && labelVisible) p.setLabel(path[path.length - 1], fmtLen(len));
      else p.hideLabel();
      onChange && onChange({ path: path.slice(), length: len });
    }

    function addPoint(pt) {
      const last = path[path.length - 1];
      // 더블클릭 시 같은 지점이 중복으로 들어오는 것 방지
      if (last && Math.abs(last.lat - pt.lat) < 1e-6 && Math.abs(last.lng - pt.lng) < 1e-6) return;
      path.push(pt);
      refresh();
    }

    return {
      onClick(pt) { if (drawing) addPoint(pt); },
      onDblClick() { if (drawing) drawing = false; return !drawing; },
      start() { drawing = true; },
      stop() { drawing = false; },
      isDrawing: () => drawing,
      undo() { path.pop(); refresh(); },
      clear() { path = []; refresh(); },
      setPath(pts) { path = (pts || []).slice(); refresh(); },
      getPath: () => path.slice(),
      setLabelVisible(v) { labelVisible = v; refresh(); },
    };
  }

  /* ---------------- 카카오 ---------------- */
  async function createKakao(key, container, opts) {
    if (!window.kakao || !window.kakao.maps || !window.kakao.maps.services) {
      await loadScript(`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&libraries=services&autoload=false`);
      await new Promise((r) => kakao.maps.load(r));
    }
    const K = kakao.maps;
    const v = opts.view;
    container.innerHTML = '';
    const map = new K.Map(container, {
      center: new K.LatLng(v.lat, v.lng),
      level: clamp(20 - v.zoom, 1, 14),
      disableDoubleClickZoom: true,
    });
    const geocoder = new K.services.Geocoder();
    const places = new K.services.Places();
    const line = new K.Polyline({ map, path: [], strokeColor: LINE_STYLE.color, strokeWeight: LINE_STYLE.weight, strokeOpacity: LINE_STYLE.opacity });
    const lbl = labelEl();
    lbl.style.marginLeft = '6px';
    const label = new K.CustomOverlay({ content: lbl, xAnchor: 0, yAnchor: 0.5, zIndex: 3 });
    let overlays = [];

    const drawer = makeDrawer({
      setLinePath: (pts) => line.setPath(pts.map((p) => new K.LatLng(p.lat, p.lng))),
      lineLength: () => line.getLength(),
      setLabel: (pt, text) => { lbl.textContent = text; label.setPosition(new K.LatLng(pt.lat, pt.lng)); label.setMap(map); },
      hideLabel: () => label.setMap(null),
    }, opts.onLineChange);

    K.event.addListener(map, 'click', (e) => drawer.onClick({ lat: e.latLng.getLat(), lng: e.latLng.getLng() }));
    K.event.addListener(map, 'dblclick', () => { drawer.onDblClick(); opts.onDrawEnd && opts.onDrawEnd(); });
    K.event.addListener(map, 'idle', () => opts.onViewChange && opts.onViewChange(getView()));

    function getView() {
      const c = map.getCenter();
      return { lat: c.getLat(), lng: c.getLng(), zoom: 20 - map.getLevel() };
    }

    return {
      provider: 'kakao',
      drawer,
      getView,
      setView(view) { map.setLevel(clamp(20 - view.zoom, 1, 14)); map.setCenter(new K.LatLng(view.lat, view.lng)); },
      zoomBy(d) { map.setLevel(clamp(map.getLevel() - d, 1, 14)); },
      metersPerPixel() {
        const proj = map.getProjection();
        const cx = container.clientWidth / 2, cy = container.clientHeight / 2;
        const a = proj.coordsFromContainerPoint(new K.Point(cx - 50, cy));
        const b = proj.coordsFromContainerPoint(new K.Point(cx + 50, cy));
        return distance({ lat: a.getLat(), lng: a.getLng() }, { lat: b.getLat(), lng: b.getLng() }) / 100;
      },
      relayout() { const c = map.getCenter(); map.relayout(); map.setCenter(c); },
      setType(type) {
        overlays.forEach((o) => map.removeOverlayMapTypeId(o));
        overlays = [];
        const base = type.startsWith('roadmap') ? K.MapTypeId.ROADMAP
          : type === 'satellite' ? K.MapTypeId.SKYVIEW : K.MapTypeId.HYBRID; // 위성만 = 지명 없는 SKYVIEW
        map.setMapTypeId(base);
        if (type === 'hybrid' || type === 'roadmap_cadastral') {
          map.addOverlayMapTypeId(K.MapTypeId.USE_DISTRICT);
          overlays.push(K.MapTypeId.USE_DISTRICT);
        }
      },
      search(query) {
        return new Promise((resolve, reject) => {
          geocoder.addressSearch(query, (res, status) => {
            if (status === K.services.Status.OK && res.length) return resolve({ lat: +res[0].y, lng: +res[0].x });
            if (status !== K.services.Status.ZERO_RESULT) {
              return reject(new Error(`카카오 지도 인증 오류입니다. 카카오 개발자센터의 JavaScript SDK 도메인에 '${location.origin}' 을 등록했는지 확인하세요.`));
            }
            places.keywordSearch(query, (res2, status2) => {
              if (status2 === K.services.Status.OK && res2.length) return resolve({ lat: +res2[0].y, lng: +res2[0].x });
              reject(new Error('주소를 찾지 못했습니다.'));
            });
          });
        });
      },
      reverse(pt) {
        return new Promise((resolve) => {
          geocoder.coord2Address(pt.lng, pt.lat, (res, status) => {
            const a = status === K.services.Status.OK && res[0] && res[0].address;
            resolve(a ? a.address_name : '');
          });
        });
      },
    };
  }

  /* ---------------- 네이버 ---------------- */
  async function createNaver(key, container, opts) {
    if (!window.naver || !window.naver.maps || !window.naver.maps.Service) {
      let authFailed = false;
      window.navermap_authFailure = () => {
        authFailed = true;
        opts.onError && opts.onError(new Error('네이버 지도 인증 실패: Client ID 와 서비스 URL 등록을 확인하세요.'));
      };
      await loadScript(`https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${encodeURIComponent(key)}&submodules=geocoder`);
      if (!naver.maps.Service) await new Promise((r) => { naver.maps.onJSContentLoaded = r; });
      if (authFailed) throw new Error('네이버 지도 인증 실패');
    }
    const N = naver.maps;
    const v = opts.view;
    container.innerHTML = '';
    const map = new N.Map(container, {
      center: new N.LatLng(v.lat, v.lng),
      zoom: v.zoom,
      disableDoubleClickZoom: true,
      scaleControl: false,
      mapDataControl: false,
    });
    const cadastral = new N.CadastralLayer();
    const line = new N.Polyline({ map, path: [], strokeColor: LINE_STYLE.color, strokeWeight: LINE_STYLE.weight, strokeOpacity: LINE_STYLE.opacity, clickable: false });
    const label = new N.Marker({ position: map.getCenter(), clickable: false, icon: { content: '', anchor: new N.Point(-6, 9) } });

    const drawer = makeDrawer({
      setLinePath: (pts) => line.setPath(pts.map((p) => new N.LatLng(p.lat, p.lng))),
      lineLength: () => line.getDistance(),
      setLabel: (pt, text) => {
        const el = labelEl(); el.textContent = text;
        label.setIcon({ content: el, anchor: new N.Point(-6, 9) });
        label.setPosition(new N.LatLng(pt.lat, pt.lng));
        label.setMap(map);
      },
      hideLabel: () => label.setMap(null),
    }, opts.onLineChange);

    N.Event.addListener(map, 'click', (e) => drawer.onClick({ lat: e.coord.lat(), lng: e.coord.lng() }));
    N.Event.addListener(map, 'dblclick', () => { drawer.onDblClick(); opts.onDrawEnd && opts.onDrawEnd(); });
    N.Event.addListener(map, 'idle', () => opts.onViewChange && opts.onViewChange(getView()));

    function getView() {
      const c = map.getCenter();
      return { lat: c.lat(), lng: c.lng(), zoom: map.getZoom() };
    }

    return {
      provider: 'naver',
      drawer,
      getView,
      setView(view) { map.setCenter(new N.LatLng(view.lat, view.lng)); map.setZoom(view.zoom); },
      zoomBy(d) { map.setZoom(map.getZoom() + d); },
      metersPerPixel() {
        const proj = map.getProjection();
        const cx = container.clientWidth / 2, cy = container.clientHeight / 2;
        const a = proj.fromOffsetToCoord(new N.Point(cx - 50, cy));
        const b = proj.fromOffsetToCoord(new N.Point(cx + 50, cy));
        return distance({ lat: a.lat(), lng: a.lng() }, { lat: b.lat(), lng: b.lng() }) / 100;
      },
      relayout() { const c = map.getCenter(); map.setSize(new N.Size(container.clientWidth, container.clientHeight)); map.setCenter(c); },
      setType(type) {
        map.setMapTypeId(type.startsWith('roadmap') ? N.MapTypeId.NORMAL
          : type === 'satellite' ? N.MapTypeId.SATELLITE : N.MapTypeId.HYBRID);
        cadastral.setMap(type === 'hybrid' || type === 'roadmap_cadastral' ? map : null);
      },
      search(query) {
        return new Promise((resolve, reject) => {
          N.Service.geocode({ query }, (status, res) => {
            const a = status === N.Service.Status.OK && res.v2 && res.v2.addresses && res.v2.addresses[0];
            if (a) resolve({ lat: +a.y, lng: +a.x });
            else reject(new Error('주소를 찾지 못했습니다.'));
          });
        });
      },
      reverse(pt) {
        return new Promise((resolve) => {
          N.Service.reverseGeocode({ coords: new N.LatLng(pt.lat, pt.lng), orders: 'addr' }, (status, res) => {
            const a = status === N.Service.Status.OK && res.v2 && res.v2.address;
            resolve(a ? a.jibunAddress : '');
          });
        });
      },
    };
  }

  function clamp(n, a, b) { return Math.max(a, Math.min(b, Math.round(n))); }

  function distance(a, b) {
    const R = 6371008.8, r = Math.PI / 180;
    const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  return {
    create(provider, key, container, opts) {
      if (!key) return Promise.reject(new Error('지도 설정에서 API 키를 입력하세요.'));
      return provider === 'naver' ? createNaver(key, container, opts) : createKakao(key, container, opts);
    },
  };
})();
