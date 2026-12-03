/*
 * 한글(HWPX) 문서 생성기
 *  - 스타일 정의(header.xml)는 한컴오피스가 만든 서식을 바탕으로 한 hwpx/header.xml 을 사용
 *  - 본문(section0.xml)과 패키지 파일은 여기서 생성
 *  - 지도: 카카오 타일은 외부 캡처가 막혀 있어(CORS) 국토교통부 브이월드 위성지도(실패 시 Esri)로 같은 위치·축척을 다시 그림
 */
const Hwpx = (() => {
  const MM = 283.465;               // 1mm = 283.465 HWPUNIT
  const W = Math.round(176 * MM);   // 본문 폭 176mm (A4 210 - 좌우 17mm)
  const MAP_H = Math.round(107 * MM);
  const MAP_PX = { w: 1330, h: 808 };    // 176x107mm @ 약 192dpi

  /*
   * 한 쪽에 들어가도록 글 길이에 따라 사진 칸 높이를 정함 (단위 mm)
   * 본문 높이 270mm = 제목 + 소제목 2개 + 지도 107 + 정보칸 + 표 아래 여백 + 사진칸
   */
  function textWidthEm(t) {
    let w = 0;
    for (const ch of String(t || '')) w += /[ᄀ-ᇿ　-鿿가-힯＀-￯]/.test(ch) ? 1 : 0.55;
    return w;
  }
  const lineCount = (t, ptSize) => Math.max(1, Math.ceil(textWidthEm(t) * ptSize * 0.3528 / 174));
  function layout(d) {
    const titleLines = lineCount(d.title, 26);
    const info = infoLines(d).map((t) => lineCount(t, 13));
    const infoMM = info.reduce((a, b) => a + b, 0) * 7.34 + 4.5;
    const used = titleLines * 11.1 + 2 * 6.8 + 107 + infoMM + 6;
    const photoMM = Math.max(45, Math.min(95, 270 - used - 6));
    return { infoH: Math.round(infoMM * MM), photoH: Math.round(photoMM * MM), photoPx: { w: 1330, h: Math.round(1330 * photoMM / 176) } };
  }
  const infoLines = (d) => [
    ['위　　치', d.address],
    ['사 업 량', d.workload],
    ['민 원 인', d.person],
    ['민원내용', d.content],
  ].map(([k, v]) => `☐ ${k} : ${v || ''}`);

  /* ---------------- XML ---------------- */
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    // XML 1.0 에서 허용되지 않는 제어문자 제거
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

  const NS = 'xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph" xmlns:hp10="http://www.hancom.co.kr/hwpml/2016/paragraph" xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core" xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head" xmlns:hhs="http://www.hancom.co.kr/hwpml/2011/history" xmlns:hm="http://www.hancom.co.kr/hwpml/2011/master-page" xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf/" xmlns:ooxmlchart="http://www.hancom.co.kr/hwpml/2016/ooxmlchart" xmlns:epub="http://www.idpf.org/2007/ops" xmlns:config="urn:oasis:names:tc:opendocument:xmlns:config:1.0"';
  const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>';

  // 용지 A4, 여백 좌우 17mm / 위 15mm / 아래 12mm, 머리말·꼬리말 0
  const SEC_PR = `<hp:secPr id="" textDirection="HORIZONTAL" spaceColumns="1134" tabStop="8000" outlineShapeIDRef="1" memoShapeIDRef="0" textVerticalWidthHead="0" masterPageCnt="0"><hp:grid lineGrid="0" charGrid="0" wonggojiFormat="0"/><hp:startNum pageStartsOn="BOTH" page="0" pic="0" tbl="0" equation="0"/><hp:visibility hideFirstHeader="0" hideFirstFooter="0" hideFirstMasterPage="0" border="SHOW_ALL" fill="SHOW_ALL" hideFirstPageNum="0" hideFirstEmptyLine="0" showLineNumber="0"/><hp:lineNumberShape restartType="0" countBy="0" distance="0" startNumber="0"/><hp:pagePr landscape="WIDELY" width="59528" height="84188" gutterType="LEFT_ONLY"><hp:margin header="0" footer="0" gutter="0" left="${Math.round(17 * MM)}" right="${Math.round(17 * MM)}" top="${Math.round(15 * MM)}" bottom="${Math.round(12 * MM)}"/></hp:pagePr><hp:footNotePr><hp:autoNumFormat type="DIGIT" userChar="" prefixChar="" suffixChar=")" supscript="0"/><hp:noteLine length="-1" type="SOLID" width="0.12 mm" color="#000000"/><hp:noteSpacing betweenNotes="283" belowLine="567" aboveLine="850"/><hp:numbering type="CONTINUOUS" newNum="1"/><hp:placement place="EACH_COLUMN" beneathText="0"/></hp:footNotePr><hp:endNotePr><hp:autoNumFormat type="DIGIT" userChar="" prefixChar="" suffixChar=")" supscript="0"/><hp:noteLine length="-4" type="SOLID" width="0.12 mm" color="#000000"/><hp:noteSpacing betweenNotes="0" belowLine="567" aboveLine="850"/><hp:numbering type="CONTINUOUS" newNum="1"/><hp:placement place="END_OF_DOCUMENT" beneathText="0"/></hp:endNotePr><hp:pageBorderFill type="BOTH" borderFillIDRef="1" textBorder="CONTENT" headerInside="1" footerInside="1" fillArea="PAPER"><hp:offset left="1417" right="1417" top="1417" bottom="1417"/></hp:pageBorderFill><hp:pageBorderFill type="EVEN" borderFillIDRef="1" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER"><hp:offset left="1417" right="1417" top="1417" bottom="1417"/></hp:pageBorderFill><hp:pageBorderFill type="ODD" borderFillIDRef="1" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER"><hp:offset left="1417" right="1417" top="1417" bottom="1417"/></hp:pageBorderFill></hp:secPr><hp:ctrl><hp:colPr id="" type="NEWSPAPER" layout="LEFT" colCount="1" sameSz="1" sameGap="0"/></hp:ctrl>`;

  // header.xml 의 정의: charPr 1=HY헤드라인M 16pt 파랑, 2=맑은고딕 13pt, 3=HY헤드라인M 26pt, 4=HY헤드라인M 16pt
  //                    paraPr 0=양쪽 100%, 1=양쪽 120%, 2=가운데 120%, 3=양쪽 160% / borderFill 3,4=실선 0.4mm
  const para = (pp, inner) => `<hp:p id="0" paraPrIDRef="${pp}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">${inner}</hp:p>`;
  const run = (cp, text) => `<hp:run charPrIDRef="${cp}"><hp:t>${esc(text)}</hp:t></hp:run>`;

  let idSeq = 1000;
  const nextId = () => String(1263784700 + (idSeq++));

  function pic(binId, w, h, z) {
    return `<hp:pic id="${nextId()}" zOrder="${z}" numberingType="PICTURE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" href="" groupLevel="0" instid="${190042881 + idSeq}" reverse="0"><hp:offset x="0" y="0"/><hp:orgSz width="${w}" height="${h}"/><hp:curSz width="0" height="0"/><hp:flip horizontal="0" vertical="0"/><hp:rotationInfo angle="0" centerX="${Math.round(w / 2)}" centerY="${Math.round(h / 2)}" rotateimage="1"/><hp:renderingInfo><hc:transMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/><hc:scaMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/><hc:rotMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/></hp:renderingInfo><hp:imgRect><hc:pt0 x="0" y="0"/><hc:pt1 x="${w}" y="0"/><hc:pt2 x="${w}" y="${h}"/><hc:pt3 x="0" y="${h}"/></hp:imgRect><hp:imgClip left="0" right="0" top="0" bottom="0"/><hp:inMargin left="0" right="0" top="0" bottom="0"/><hc:img binaryItemIDRef="${binId}" bright="0" contrast="0" effect="REAL_PIC" alpha="0"/><hp:effects/><hp:sz width="${w}" widthRelTo="ABSOLUTE" height="${h}" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin left="0" right="0" top="0" bottom="0"/><hp:shapeComment>그림입니다.</hp:shapeComment></hp:pic>`;
  }

  function cell(row, h, margin, inner) {
    const [l, r, t, b] = margin;
    return `<hp:tr><hp:tc name="" header="0" hasMargin="1" protect="0" editable="0" dirty="0" borderFillIDRef="4"><hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">${inner}</hp:subList><hp:cellAddr colAddr="0" rowAddr="${row}"/><hp:cellSpan colSpan="1" rowSpan="1"/><hp:cellSz width="${W}" height="${h}"/><hp:cellMargin left="${l}" right="${r}" top="${t}" bottom="${b}"/></hp:tc></hp:tr>`;
  }

  function table(rows, height, z) {
    const body = rows.join('');
    return `<hp:tbl id="${nextId()}" zOrder="${z}" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="1" rowCnt="${rows.length}" colCnt="1" cellSpacing="0" borderFillIDRef="3" noAdjust="0"><hp:sz width="${W}" widthRelTo="ABSOLUTE" height="${height}" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="0" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="PARA" vertAlign="TOP" horzAlign="CENTER" vertOffset="0" horzOffset="0"/><hp:outMargin left="0" right="0" top="0" bottom="${Math.round(3 * MM)}"/><hp:inMargin left="0" right="0" top="0" bottom="0"/>${body}</hp:tbl>`;
  }

  function sectionXml(d, L) {
    idSeq = 1000;
    const note = d.note ? `(${d.note})` : '';
    const infoXml = infoLines(d).map((t) => para(3, run(2, t))).join('');
    const INFO_H = L.infoH, PHOTO_H = L.photoH;

    const mapTable = table([
      cell(0, MAP_H, [0, 0, 0, 0], para(0, `<hp:run charPrIDRef="2">${pic('image1', W, MAP_H, 1)}<hp:t/></hp:run>`)),
      cell(1, INFO_H, [1133, 1133, 566, 566], infoXml),
    ], MAP_H + INFO_H, 0);

    const photoTable = table([
      cell(0, PHOTO_H, [0, 0, 0, 0], para(0, `<hp:run charPrIDRef="2">${pic('image2', W, PHOTO_H, 3)}<hp:t/></hp:run>`)),
    ], PHOTO_H, 2);

    return XML_HEAD + `<hs:sec ${NS}>`
      + para(2, `<hp:run charPrIDRef="3">${SEC_PR}</hp:run>${run(3, d.title || '')}`)
      + para(1, run(4, '❑ 위 치 도 ') + run(1, note))
      + para(1, `<hp:run charPrIDRef="2">${mapTable}<hp:t/></hp:run>`)
      + para(1, run(4, '❑ 현장사진'))
      + para(1, `<hp:run charPrIDRef="2">${photoTable}<hp:t/></hp:run>`)
      + '</hs:sec>';
  }

  function packageFiles(d) {
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const contentHpf = XML_HEAD + `<opf:package ${NS} version="" unique-identifier="" id=""><opf:metadata><opf:title>${esc(d.title)}</opf:title><opf:language>ko</opf:language><opf:meta name="creator" content="text">현장 보고서 작성기</opf:meta><opf:meta name="subject" content="text"/><opf:meta name="description" content="text"/><opf:meta name="CreatedDate" content="text">${now}</opf:meta><opf:meta name="ModifiedDate" content="text">${now}</opf:meta><opf:meta name="keyword" content="text"/></opf:metadata><opf:manifest><opf:item id="header" href="Contents/header.xml" media-type="application/xml"/><opf:item id="image1" href="BinData/image1.jpg" media-type="image/jpg" isEmbeded="1"/><opf:item id="image2" href="BinData/image2.jpg" media-type="image/jpg" isEmbeded="1"/><opf:item id="section0" href="Contents/section0.xml" media-type="application/xml"/><opf:item id="settings" href="settings.xml" media-type="application/xml"/></opf:manifest><opf:spine><opf:itemref idref="header" linear="yes"/><opf:itemref idref="section0"/></opf:spine></opf:package>`;
    return {
      version: XML_HEAD + '<hv:HCFVersion xmlns:hv="http://www.hancom.co.kr/hwpml/2011/version" tagetApplication="WORDPROCESSOR" major="5" minor="1" micro="0" buildNumber="1" os="1" xmlVersion="1.2" application="Hancom Office Hangul" appVersion="11, 0, 0, 2129 WIN32LEWindows_8"/>',
      settings: XML_HEAD + '<ha:HWPApplicationSetting xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" xmlns:config="urn:oasis:names:tc:opendocument:xmlns:config:1.0"><ha:CaretPosition listIDRef="0" paraIDRef="0" pos="0"/></ha:HWPApplicationSetting>',
      container: XML_HEAD + '<ocf:container xmlns:ocf="urn:oasis:names:tc:opendocument:xmlns:container" xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf"><ocf:rootfiles><ocf:rootfile full-path="Contents/content.hpf" media-type="application/hwpml-package+xml"/><ocf:rootfile full-path="Preview/PrvText.txt" media-type="text/plain"/><ocf:rootfile full-path="META-INF/container.rdf" media-type="application/rdf+xml"/></ocf:rootfiles></ocf:container>',
      manifest: XML_HEAD + '<odf:manifest xmlns:odf="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0"/>',
      rdf: XML_HEAD + '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about=""><ns0:hasPart xmlns:ns0="http://www.hancom.co.kr/hwpml/2016/meta/pkg#" rdf:resource="Contents/header.xml"/></rdf:Description><rdf:Description rdf:about="Contents/header.xml"><rdf:type rdf:resource="http://www.hancom.co.kr/hwpml/2016/meta/pkg#HeaderFile"/></rdf:Description><rdf:Description rdf:about=""><ns0:hasPart xmlns:ns0="http://www.hancom.co.kr/hwpml/2016/meta/pkg#" rdf:resource="Contents/section0.xml"/></rdf:Description><rdf:Description rdf:about="Contents/section0.xml"><rdf:type rdf:resource="http://www.hancom.co.kr/hwpml/2016/meta/pkg#SectionFile"/></rdf:Description><rdf:Description rdf:about=""><rdf:type rdf:resource="http://www.hancom.co.kr/hwpml/2016/meta/pkg#Document"/></rdf:Description></rdf:RDF>',
      contentHpf,
      prvText: [d.title, d.address, d.workload, d.person, d.content].filter(Boolean).join('\r\n'),
    };
  }

  /* ---------------- ZIP (무압축) ---------------- */
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(buf) { let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

  function zip(entries) {
    const enc = new TextEncoder();
    const chunks = []; const central = []; let offset = 0;
    for (const { name, data } of entries) {
      const nameBytes = enc.encode(name);
      const bytes = typeof data === 'string' ? enc.encode(data) : data;
      const crc = crc32(bytes);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true); // UTF-8 이름
      local.setUint16(8, 0, true); local.setUint16(10, 0, true); local.setUint16(12, 0x21, true);       // 저장(무압축), 1980-01-01
      local.setUint32(14, crc, true); local.setUint32(18, bytes.length, true); local.setUint32(22, bytes.length, true);
      local.setUint16(26, nameBytes.length, true); local.setUint16(28, 0, true);
      chunks.push(new Uint8Array(local.buffer), nameBytes, bytes);
      const cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true);
      cen.setUint16(10, 0, true); cen.setUint16(12, 0, true); cen.setUint16(14, 0x21, true);
      cen.setUint32(16, crc, true); cen.setUint32(20, bytes.length, true); cen.setUint32(24, bytes.length, true);
      cen.setUint16(28, nameBytes.length, true); cen.setUint32(42, offset, true);
      central.push(new Uint8Array(cen.buffer), nameBytes);
      offset += 30 + nameBytes.length + bytes.length;
    }
    const cenSize = central.reduce((s, c) => s + c.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
    end.setUint32(12, cenSize, true); end.setUint32(16, offset, true);
    return new Blob([...chunks, ...central, new Uint8Array(end.buffer)], { type: 'application/hwp+zip' });
  }

  /* ---------------- 지도 그림 ---------------- */
  const TILE_SOURCES = {
    satellite: [
      (z, x, y) => `https://xdworld.vworld.kr/2d/Satellite/service/${z}/${x}/${y}.jpeg`,
      (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
    ],
    labels: [(z, x, y) => `https://xdworld.vworld.kr/2d/Hybrid/service/${z}/${x}/${y}.png`],
    base: [
      (z, x, y) => `https://xdworld.vworld.kr/2d/Base/service/${z}/${x}/${y}.png`,
      (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${x}`,
    ],
  };

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('tile'));
      img.src = src;
    });
  }
  async function loadTile(sources, z, x, y) {
    for (const s of sources) { try { return await loadImage(s(z, x, y)); } catch { /* 다음 소스 */ } }
    return null;
  }

  const worldPx = (lat, lng, z) => {
    const size = 256 * 2 ** z;
    const s = Math.sin(lat * Math.PI / 180);
    return { x: (lng + 180) / 360 * size, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size };
  };

  // center: {lat,lng}, mpp: 출력 1px 당 미터
  async function renderMap({ center, mpp, path, showLabel, type }) {
    const { w: CW, h: CH } = MAP_PX;
    const canvas = document.createElement('canvas');
    canvas.width = CW; canvas.height = CH;
    const g = canvas.getContext('2d');
    g.fillStyle = '#dfe5ea'; g.fillRect(0, 0, CW, CH);

    const cos = Math.cos(center.lat * Math.PI / 180);
    const z = Math.max(1, Math.min(19, Math.ceil(Math.log2(156543.03392 * cos / mpp))));
    const s = (156543.03392 * cos / 2 ** z) / mpp; // 타일 1px → 출력 px
    const c = worldPx(center.lat, center.lng, z);
    const toCanvas = (p) => ({ x: (p.x - c.x) * s + CW / 2, y: (p.y - c.y) * s + CH / 2 });

    const x0 = Math.floor((c.x - CW / 2 / s) / 256), x1 = Math.floor((c.x + CW / 2 / s) / 256);
    const y0 = Math.floor((c.y - CH / 2 / s) / 256), y1 = Math.floor((c.y + CH / 2 / s) / 256);
    const layers = type && type.startsWith('roadmap') ? [TILE_SOURCES.base]
      : type === 'satellite_labels' ? [TILE_SOURCES.satellite, TILE_SOURCES.labels] : [TILE_SOURCES.satellite];

    let loaded = 0, total = 0;
    for (const sources of layers) {
      const jobs = [];
      for (let tx = x0; tx <= x1; tx++) for (let ty = y0; ty <= y1; ty++) {
        total++;
        jobs.push(loadTile(sources, z, tx, ty).then((img) => {
          if (!img) return;
          loaded++;
          const p = toCanvas({ x: tx * 256, y: ty * 256 });
          g.drawImage(img, p.x, p.y, 256 * s + 0.6, 256 * s + 0.6);
        }));
      }
      await Promise.all(jobs);
    }

    // 구간선 + 길이 라벨 (A4 지도의 4px 선 = 출력 2배)
    if (path && path.length > 1) {
      const pts = path.map((p) => toCanvas(worldPx(p.lat, p.lng, z)));
      g.strokeStyle = '#ff0000'; g.lineWidth = 8; g.lineJoin = 'round'; g.lineCap = 'round';
      g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();
      if (showLabel !== false) {
        let m = 0;
        for (let i = 1; i < path.length; i++) m += haversine(path[i - 1], path[i]);
        const text = `${(m / 1000).toFixed(2)} km`;
        const last = pts[pts.length - 1];
        g.font = 'bold 22px "Malgun Gothic", sans-serif';
        const tw = g.measureText(text).width;
        const bx = last.x + 12, by = last.y - 16;
        g.fillStyle = '#222'; g.fillRect(bx, by, tw + 14, 32);
        g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(bx, by, tw + 14, 32);
        g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(text, bx + 7, by + 17);
      }
    }
    g.font = '18px sans-serif'; g.fillStyle = 'rgba(255,255,255,.85)'; g.textBaseline = 'alphabetic';
    g.fillText('© 국토교통부 브이월드', 10, CH - 10);
    return { blob: await toJpeg(canvas), loaded, total };
  }

  function haversine(a, b) {
    const R = 6371008.8, r = Math.PI / 180;
    const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  /* ---------------- 현장사진 그림 (1장 또는 2장 나란히, 칸에 꽉 차게 자름) ---------------- */
  async function renderPhotos(photos, size) {
    const { w: CW, h: CH } = size;
    const canvas = document.createElement('canvas');
    canvas.width = CW; canvas.height = CH;
    const g = canvas.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, CW, CH);
    const gap = 6;
    const n = photos.length;
    for (let i = 0; i < n; i++) {
      const img = await loadImage(photos[i]);
      const cw = (CW - gap * (n - 1)) / n, cx = i * (cw + gap);
      const scale = Math.max(cw / img.width, CH / img.height);
      const sw = cw / scale, sh = CH / scale;
      g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, cx, 0, cw, CH);
    }
    return toJpeg(canvas);
  }

  const toJpeg = (canvas) => new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.88));

  /* ---------------- 생성 ---------------- */
  let headerCache = null;
  async function build(d, mapOpts) {
    if (!headerCache) {
      const res = await fetch('hwpx/header.xml?v=1');
      if (!res.ok) throw new Error('서식 파일을 불러오지 못했습니다.');
      headerCache = await res.text();
    }
    const L = layout(d);
    const [mapImg, photoBlob] = await Promise.all([renderMap(mapOpts), renderPhotos(d.photos || [], L.photoPx)]);
    const f = packageFiles(d);
    const bytes = async (b) => new Uint8Array(await b.arrayBuffer());
    const blob = zip([
      { name: 'mimetype', data: 'application/hwp+zip' },
      { name: 'version.xml', data: f.version },
      { name: 'Contents/header.xml', data: headerCache },
      { name: 'BinData/image1.jpg', data: await bytes(mapImg.blob) },
      { name: 'BinData/image2.jpg', data: await bytes(photoBlob) },
      { name: 'Contents/section0.xml', data: sectionXml(d, L) },
      { name: 'Preview/PrvText.txt', data: f.prvText },
      { name: 'settings.xml', data: f.settings },
      { name: 'META-INF/container.rdf', data: f.rdf },
      { name: 'Contents/content.hpf', data: f.contentHpf },
      { name: 'META-INF/container.xml', data: f.container },
      { name: 'META-INF/manifest.xml', data: f.manifest },
    ]);
    return { blob, mapTiles: { loaded: mapImg.loaded, total: mapImg.total } };
  }

  return { build, MAP_PX };
})();
