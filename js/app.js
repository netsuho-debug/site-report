(() => {
  const $ = (id) => document.getElementById(id);
  const FIELDS = ['title', 'note', 'address', 'workload', 'cost', 'name', 'phone', 'content'];
  const DEFAULT_VIEW = { lat: 35.8036, lng: 126.8809, zoom: 17 }; // 김제시청 부근
  const MAX_PHOTOS = 2;
  const MAP_NOT_READY = '지도를 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 보세요.';

  let report = blankReport();
  let map = null;
  let lineLength = 0;
  let saveTimer = null;

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function blankReport(view) {
    return {
      id: uid(),
      title: '', note: '', address: '', workload: '', cost: '', name: '', phone: '', content: '',
      photos: [],
      map: { view: view || { ...DEFAULT_VIEW }, type: 'satellite', path: [], showLabel: true },
      updatedAt: 0,
    };
  }

  /* ---------------- 출력 렌더링 ---------------- */
  function render() {
    $('o_title').textContent = report.title || '사업명';
    $('o_note').textContent = report.note;
    $('o_address').textContent = report.address;
    $('o_workload').textContent = report.workload + (report.cost ? ` (${report.cost})` : '');
    $('o_person').textContent = report.name + (report.phone ? `(${report.phone})` : '');
    $('o_content').textContent = report.content;
    renderPhotos();
  }

  function renderPhotos() {
    const out = $('o_photos');
    out.innerHTML = '';
    if (!report.photos.length) {
      out.innerHTML = '<div class="photo-empty no-print">사진을 추가하세요</div>';
    }
    report.photos.forEach((src) => {
      const img = new Image();
      img.src = src;
      out.appendChild(img);
    });

    const list = $('photoList');
    list.innerHTML = '';
    report.photos.forEach((src, i) => {
      const item = document.createElement('div');
      item.className = 'photo-item';
      item.innerHTML = `<img src="${src}" alt=""><button type="button" title="삭제">×</button>`;
      item.querySelector('button').onclick = () => { report.photos.splice(i, 1); render(); scheduleSave(); };
      list.appendChild(item);
    });
  }

  function fillForm() {
    FIELDS.forEach((f) => { $('f_' + f).value = report[f] || ''; });
    $('mapType').value = report.map.type;
    $('showLabel').checked = report.map.showLabel !== false;
  }

  /* ---------------- 저장 ---------------- */
  function scheduleSave() {
    clearTimeout(saveTimer);
    // 제목이 있거나 이미 한 번 저장된 보고서만 자동 저장
    if (!report.title && !report.updatedAt) return;
    saveTimer = setTimeout(save, 800);
  }

  async function save() {
    clearTimeout(saveTimer);
    if (map) report.map.view = fromMapView(map.getView());
    report.updatedAt = Date.now();
    await Store.put(report);
    Settings.set('lastId', report.id);
    refreshList();
  }

  async function refreshList() {
    const list = await Store.list();
    const ul = $('savedList');
    ul.innerHTML = '';
    if (!list.length) { ul.innerHTML = '<li class="empty">저장된 보고서가 없습니다</li>'; return; }
    list.forEach((r) => {
      const li = document.createElement('li');
      if (r.id === report.id) li.className = 'current';
      const d = new Date(r.updatedAt);
      li.innerHTML = `<span class="t"></span><span class="d">${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}</span><button type="button" class="small">삭제</button>`;
      li.querySelector('.t').textContent = r.title || '(제목 없음)';
      li.querySelector('.t').onclick = () => openReport(r.id);
      li.querySelector('button').onclick = async () => {
        if (!confirm(`'${r.title || '(제목 없음)'}' 보고서를 삭제할까요?`)) return;
        await Store.remove(r.id);
        if (r.id === report.id) {
          // 지금 열린 보고서를 지웠으면 빈 보고서로 전환 (자동 저장으로 되살아나지 않게)
          clearTimeout(saveTimer);
          loadReport(blankReport(map ? fromMapView(map.getView()) : undefined));
        } else {
          refreshList();
        }
      };
      ul.appendChild(li);
    });
  }

  async function openReport(id) {
    if (report.updatedAt) await save();
    const r = await Store.get(id);
    if (!r) return;
    loadReport(r);
  }

  function loadReport(r) {
    report = Object.assign(blankReport(), r);
    report.map = Object.assign(blankReport().map, r.map || {});
    fillForm();
    render();
    applyMapState();
    Settings.set('lastId', report.id);
    refreshList();
  }

  /* ---------------- 지도 ---------------- */
  function setStatus(msg) { $('mapStatus').textContent = msg || ''; }

  async function initMap() {
    const provider = Settings.get('provider', 'kakao');
    const key = Settings.get(provider === 'naver' ? 'naverKey' : 'kakaoKey') || DEFAULT_KEYS[provider] || '';
    try {
      map = await MapAdapter.create(provider, key, $('map'), {
        view: toMapView(report.map.view),
        onLineChange: ({ path, length }) => {
          report.map.path = path;
          lineLength = length;
          $('lineLength').textContent = path.length > 1 ? `${Math.round(length)} m (${(length / 1000).toFixed(2)} km)` : '-';
          scheduleSave();
        },
        onViewChange: (view) => { report.map.view = fromMapView(view); scheduleSave(); },
        onDrawEnd: () => setDrawing(false),
        onError: (e) => setStatus(e.message),
      });
      setStatus(`${provider === 'naver' ? '네이버' : '카카오'} 지도 연결됨`);
      applyMapState();
    } catch (e) {
      map = null;
      setStatus(e.message);
      $('map').innerHTML = `<div class="map-placeholder">${e.message}</div>`;
    }
  }

  function applyMapState() {
    if (!map) return;
    map.setView(toMapView(report.map.view));
    map.setType(report.map.type);
    map.drawer.setLabelVisible(report.map.showLabel !== false);
    map.drawer.setPath(report.map.path);
    setDrawing(false);
  }

  function setDrawing(on) {
    if (!map) return;
    on ? map.drawer.start() : map.drawer.stop();
    document.querySelectorAll('.js-draw').forEach((b) => {
      b.classList.toggle('active', on);
      b.textContent = on ? '그리기 완료' : '구간 그리기';
    });
    document.body.classList.toggle('map-drawing', on);
  }

  /* ---------------- 현재 위치 (GPS) ---------------- */
  function locate() {
    if (!map) { alert(MAP_NOT_READY); return; }
    if (!navigator.geolocation) { alert('이 기기에서는 위치 기능을 사용할 수 없습니다.'); return; }
    if (!window.isSecureContext) { alert('위치 기능은 https 주소에서만 사용할 수 있습니다.'); return; }
    const btn = $('btnLocate');
    const orig = btn.textContent;
    btn.textContent = '위치 확인 중…';
    navigator.geolocation.getCurrentPosition(async (pos) => {
      btn.textContent = orig;
      const pt = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      map.setView(toMapView({ ...pt, zoom: 18 }));
      const addr = await map.reverse(pt);
      if (addr) {
        // "전북특별자치도 김제시 …" → "김제시 …" (도 단위 생략)
        const short = addr.replace(/^\S+도\s+/, '');
        if (!report.address || confirm(`위치를 '${short}'(으)로 입력할까요?`)) {
          report.address = short;
          $('f_address').value = short;
          render();
          scheduleSave();
        }
      }
    }, (err) => {
      btn.textContent = orig;
      alert(err.code === 1 ? '위치 권한이 거부되었습니다. 브라우저 설정에서 위치 권한을 허용하세요.' : '현재 위치를 가져오지 못했습니다.');
    }, { enableHighAccuracy: true, timeout: 15000 });
  }

  /* ---------------- 모바일 화면 전환 ---------------- */
  // 화면이 좁은 기기는 '입력' / '미리보기' 두 화면으로 나눕니다.
  //  - 입력: 지도를 입력 화면 안(폰 폭)으로 옮겨서 조작
  //  - 미리보기: 지도를 A4 안으로 되돌리고 페이지 전체를 화면 폭에 맞게 축소해서 표시(조작 불가, 인쇄 결과와 동일)
  // 저장되는 zoom 은 항상 'A4 지도 기준'. 폰 지도는 폭이 좁으므로 그 비율만큼 확대해서 같은 범위가 보이게 합니다.
  const isMobile = Math.min(screen.width, window.innerWidth) < 1000;
  let zoomOffset = 0;

  function toMapView(v) { return { ...v, zoom: v.zoom + zoomOffset }; }
  function fromMapView(v) { return { ...v, zoom: v.zoom - zoomOffset }; }

  function placeMap(where) {
    const wrap = $('mapWrap');
    const canonical = map ? fromMapView(map.getView()) : report.map.view;
    if (where === 'editor') {
      $('mapSlot').appendChild(wrap);
      const PRINT_MAP_WIDTH = (210 - 34) * 96 / 25.4; // A4 폭 - 좌우 여백(mm → px)
      const ratio = PRINT_MAP_WIDTH / Math.max(1, $('mapSlot').clientWidth);
      zoomOffset = Math.max(0, Math.round(Math.log2(ratio)));
    } else {
      $('mapHome').appendChild(wrap);
      zoomOffset = 0;
    }
    if (map) { map.relayout(); map.setView(toMapView(canonical)); }
  }

  function fitPreview() {
    const page = $('page');
    const wrap = $('previewWrap');
    const avail = window.innerWidth - 16;
    const s = Math.min(1, avail / page.offsetWidth);
    page.style.transform = `scale(${s})`;
    wrap.style.height = `${page.offsetHeight * s + 120}px`;
  }

  function setViewMode(mode) {
    if (!isMobile) return;
    setDrawing(false);
    document.body.classList.toggle('view-form', mode === 'form');
    document.body.classList.toggle('view-preview', mode === 'preview');
    document.querySelectorAll('#mobileBar .tab').forEach((b) => b.classList.toggle('on', b.dataset.view === mode));
    placeMap(mode === 'form' ? 'editor' : 'page');
    if (mode === 'preview') fitPreview();
    window.scrollTo(0, 0);
  }

  /* ---------------- 인쇄 / PDF ---------------- */
  // 카카오톡·네이버 앱 등의 내장 브라우저는 인쇄(window.print)를 지원하지 않음
  const UA = navigator.userAgent;
  const inKakao = /KAKAOTALK/i.test(UA);
  const inAppBrowser = inKakao || /NAVER\(inapp|Instagram|FBAN|FBAV|Line\/|DaumApps|everytimeApp|; wv\)/i.test(UA);

  function printReport() {
    setDrawing(false);
    if (inAppBrowser || typeof window.print !== 'function') {
      if (inKakao) {
        if (confirm('카카오톡 안에서는 PDF 저장(인쇄)이 되지 않습니다.\n기본 브라우저(크롬/사파리)로 열까요?')) {
          location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href);
        }
      } else {
        alert('앱 안에서 열린 화면에서는 PDF 저장(인쇄)이 되지 않습니다.\n메뉴(⋮ 또는 공유)에서 「다른 브라우저로 열기」를 선택한 뒤 다시 시도하세요.');
      }
      return;
    }
    if (isMobile && !document.body.classList.contains('view-preview')) {
      // 폰 브라우저는 버튼을 누른 그 순간에만 인쇄 창을 열 수 있어, 미리보기로 먼저 전환 후 한 번 더 누르게 함
      setViewMode('preview');
      toast('지도를 불러온 뒤 PDF 버튼을 한 번 더 눌러주세요');
      return;
    }
    if (map) map.relayout();
    window.print();
  }

  /* ---------------- 한글(HWPX) 저장 ---------------- */
  const A4_MAP_CSS_WIDTH = (210 - 34) * 96 / 25.4; // 인쇄용 지도 폭(px)

  async function exportHwp(btn) {
    if (inAppBrowser) {
      if (inKakao) {
        if (confirm('카카오톡 안에서는 파일 저장이 되지 않을 수 있습니다.\n기본 브라우저(크롬/사파리)로 열까요?')) {
          location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href);
          return;
        }
      } else {
        alert('앱 안에서 열린 화면에서는 파일 저장이 되지 않을 수 있습니다. 문제가 있으면 「다른 브라우저로 열기」 후 다시 시도하세요.');
      }
    }
    if (btn.disabled) return;
    btn.disabled = true;
    const label = btn.textContent;
    btn.textContent = '만드는 중…';
    try {
      setDrawing(false);
      const view = map ? fromMapView(map.getView()) : report.map.view;
      // 인쇄용 지도(A4) 기준 1px 당 미터 → 출력 그림 해상도로 환산
      const mppA4 = map ? map.metersPerPixel() * 2 ** zoomOffset
        : 156543.03392 * Math.cos(view.lat * Math.PI / 180) / 2 ** view.zoom;
      const mpp = mppA4 * A4_MAP_CSS_WIDTH / Hwpx.MAP_PX.w;
      const { blob, mapTiles } = await Hwpx.build({
        title: report.title,
        note: report.note,
        address: report.address,
        workload: report.workload + (report.cost ? ` (${report.cost})` : ''),
        person: report.name + (report.phone ? `(${report.phone})` : ''),
        content: report.content,
        photos: report.photos,
      }, { center: { lat: view.lat, lng: view.lng }, mpp, path: report.map.path, showLabel: report.map.showLabel, type: report.map.type });
      downloadBlob(blob, `${safeFileName(report.title || '현장보고서')}.hwpx`);
      if (mapTiles.loaded < mapTiles.total) toast('일부 지도 그림을 불러오지 못했습니다. 인터넷 연결을 확인하세요.');
    } catch (e) {
      alert('한글 파일을 만들지 못했습니다: ' + (e && e.message || e));
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
  }

  const safeFileName = (s) => s.replace(/[\\/:*?"<>|]/g, '_').trim().slice(0, 80);

  function downloadBlob(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  let toastTimer;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3500);
  }

  async function searchAddress() {
    const q = $('f_address').value.trim();
    if (!q) return;
    if (!map) { alert(MAP_NOT_READY); return; }
    try {
      const pt = await map.search(q);
      map.setView(toMapView({ ...pt, zoom: 17 }));
    } catch (e) {
      alert(e.message);
    }
  }

  /* ---------------- 사진 ---------------- */
  function resizeImage(file, maxSize = 1600) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('이미지를 읽을 수 없습니다: ' + file.name)); };
      img.src = url;
    });
  }

  async function addPhotos(files) {
    for (const f of files) {
      if (report.photos.length >= MAX_PHOTOS) { alert(`사진은 최대 ${MAX_PHOTOS}장까지 넣을 수 있습니다.`); break; }
      try { report.photos.push(await resizeImage(f)); } catch (e) { alert(e.message); }
    }
    render();
    scheduleSave();
  }

  /* ---------------- 파일 내보내기/불러오기 ---------------- */
  function exportJson() {
    if (map) report.map.view = fromMapView(map.getView());
    const blob = new Blob([JSON.stringify(report)], { type: 'application/json' });
    downloadBlob(blob, `${safeFileName(report.title || '현장보고서')}.json`);
  }

  async function importJson(file) {
    try {
      const r = JSON.parse(await file.text());
      if (!r || typeof r !== 'object' || !('title' in r)) throw new Error();
      r.id = r.id || uid();
      loadReport(r);
      await save();
    } catch {
      alert('올바른 보고서 파일이 아닙니다.');
    }
  }

  /* ---------------- 사업량 L= 반영 ---------------- */
  function applyLength() {
    if (report.map.path.length < 2) { alert('먼저 지도에 구간을 그리세요.'); return; }
    const lstr = `L=${Math.round(lineLength)}m`;
    const re = /L\s*=\s*[\d.,]+\s*m/i;
    report.workload = re.test(report.workload) ? report.workload.replace(re, lstr)
      : (report.workload ? `${lstr} , ${report.workload}` : lstr);
    $('f_workload').value = report.workload;
    render();
    scheduleSave();
  }

  /* ---------------- 이벤트 ---------------- */
  function bind() {
    FIELDS.forEach((f) => {
      $('f_' + f).addEventListener('input', (e) => { report[f] = e.target.value; render(); scheduleSave(); });
    });
    $('f_address').addEventListener('keydown', (e) => { if (e.key === 'Enter') searchAddress(); });
    $('btnSearch').onclick = searchAddress;

    $('mapType').onchange = (e) => { report.map.type = e.target.value; map && map.setType(report.map.type); scheduleSave(); };
    $('btnDraw').onclick = () => map && setDrawing(!map.drawer.isDrawing());
    $('btnUndo').onclick = () => map && map.drawer.undo();
    $('btnClearLine').onclick = () => map && map.drawer.clear();
    $('btnApplyLength').onclick = applyLength;
    $('showLabel').onchange = (e) => { report.map.showLabel = e.target.checked; map && map.drawer.setLabelVisible(e.target.checked); scheduleSave(); };
    $('zoomIn').onclick = () => map && map.zoomBy(1);
    $('zoomOut').onclick = () => map && map.zoomBy(-1);

    $('f_photos').onchange = (e) => { addPhotos([...e.target.files]); e.target.value = ''; };

    $('btnNew').onclick = async () => {
      if (report.updatedAt) await save();
      const view = map ? fromMapView(map.getView()) : undefined;
      loadReport(blankReport(view));
    };
    $('btnSave').onclick = () => saveWithFeedback($('btnSave'));
    $('btnPrint').onclick = printReport;
    $('mPrint').onclick = printReport;
    $('btnHwp').onclick = () => exportHwp($('btnHwp'));
    $('mHwp').onclick = () => exportHwp($('mHwp'));
    $('btnLocate').onclick = locate;
    document.querySelectorAll('#mobileBar .tab').forEach((b) => { b.onclick = () => setViewMode(b.dataset.view); });
    window.addEventListener('resize', () => { if (document.body.classList.contains('view-preview')) fitPreview(); });
    $('mSave').onclick = () => saveWithFeedback($('mSave'));
    $('btnExport').onclick = exportJson;
    $('importFile').onchange = (e) => { if (e.target.files[0]) importJson(e.target.files[0]); e.target.value = ''; };

    $('mapProvider').value = Settings.get('provider', 'kakao');
    $('kakaoKey').value = Settings.get('kakaoKey');
    if (DEFAULT_KEYS.kakao) $('kakaoKey').placeholder = '비워두면 기본 키 사용';
    if (DEFAULT_KEYS.naver) $('naverKey').placeholder = '비워두면 기본 키 사용';
    $('naverKey').value = Settings.get('naverKey');
    $('btnApplyKeys').onclick = async () => {
      Settings.set('provider', $('mapProvider').value);
      Settings.set('kakaoKey', $('kakaoKey').value.trim());
      Settings.set('naverKey', $('naverKey').value.trim());
      if (report.title || report.updatedAt) await save();
      location.reload();
    };

    const saveIfNeeded = () => { if (report.updatedAt || report.title) save(); };
    window.addEventListener('beforeunload', saveIfNeeded);
    // 모바일은 앱 전환 시 beforeunload 가 오지 않으므로 화면이 가려질 때 저장
    document.addEventListener('visibilitychange', () => { if (document.hidden) saveIfNeeded(); });
  }

  function flash(btn, text) {
    if (!btn.dataset.label) btn.dataset.label = btn.textContent;
    btn.textContent = text;
    clearTimeout(btn._flashTimer);
    btn._flashTimer = setTimeout(() => { btn.textContent = btn.dataset.label; }, 1200);
  }

  async function saveWithFeedback(btn) {
    try { await save(); flash(btn, '저장됨 ✓'); } catch (e) { alert('저장하지 못했습니다: ' + (e && e.message || e)); }
  }

  /* ---------------- 시작 ---------------- */
  async function start() {
    if (isMobile) { document.body.classList.add('mobile'); setViewMode('form'); }
    bind();
    let last = null;
    try {
      const lastId = Settings.get('lastId');
      last = lastId ? await Store.get(lastId) : null;
    } catch (e) {
      console.warn('저장소를 열 수 없습니다', e);
    }
    if (last) loadReport(last); else { fillForm(); render(); refreshList().catch(() => {}); }
    await initMap();
  }

  start();
})();
