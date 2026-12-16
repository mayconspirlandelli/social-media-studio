/* Definição dos templates. Cada template declara:
   - fields: campos editáveis (o painel é gerado a partir deles)
   - render(data, fmt): devolve o HTML do artboard (1080 px de largura, altura = fmt.h)
   Para criar um template novo, basta adicionar um objeto em TEMPLATES. */

const FORMATS = {
  feed45: { id: 'feed45', group: 'Feed', label: 'Feed · 4:5 (1080 × 1350)', w: 1080, h: 1350 },
  feed11: { id: 'feed11', group: 'Feed', label: 'Feed · 1:1 (1080 × 1080)', w: 1080, h: 1080 },
  story:  { id: 'story',  group: 'Stories', label: 'Stories · 9:16 (1080 × 1920)', w: 1080, h: 1920 }
};

const TAGS = ['NOTÍCIA INF', 'EVENTO INF', 'CURSO INF', 'OPORTUNIDADE INF', 'COMUNICADO INF', 'PROCESSO SELETIVO', 'RESULTADO INF'];

const C = { footer: '#1d467d', dark: '#032a62', blue: '#2096f3', tag: '#0093ec', line: '#1a8fe8' };

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const withBreaks = s => esc(s).replace(/\n/g, '<br>');
const highlight = s => withBreaks(s).replace(/\*(.+?)\*/g, '<span class="hl">$1</span>');

/* ---------- Decoração em hexágonos (SVG gerado) ---------- */
function hexPoints(cx, cy, r, pointy) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i + (pointy ? -90 : 0));
    pts.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1));
  }
  return pts;
}
function hexShape(cx, cy, r, { stroke = C.line, sw = 3, op = 1, nodes = false, pointy = false } = {}) {
  const pts = hexPoints(cx, cy, r, pointy);
  let s = `<polygon points="${pts.join(' ')}" fill="none" stroke="${stroke}" stroke-width="${sw}" opacity="${op}"/>`;
  if (nodes) s += pts.filter((_, i) => nodes.includes(i)).map(p => { const [x, y] = p.split(','); return `<circle cx="${x}" cy="${y}" r="${sw * 3.2}" fill="${stroke}" opacity="${op}"/>`; }).join('');
  return s;
}
function svgUrl(w, h, inner) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`);
}
// Aglomerado de hexágonos no canto inferior esquerdo
function clusterLeft(h, scale = 1) {
  const y = h - 190 * scale;
  return [
    hexShape(70 * scale, y, 82 * scale, { sw: 3, nodes: [0, 2, 4] }),
    hexShape(40 * scale, y + 105 * scale, 46 * scale, { sw: 2, op: .55, nodes: [1] }),
    hexShape(0, y + 170 * scale, 60 * scale, { sw: 3, nodes: [0] }),
    hexShape(95 * scale, y + 120 * scale, 44 * scale, { sw: 2, op: .4 })
  ].join('');
}
function footerDeco(w, h) {
  const faint = { op: .22, sw: 3, nodes: [0, 3] };
  const inner = clusterLeft(h) +
    hexShape(830, 30, 110, faint) + hexShape(690, 150, 84, faint) + hexShape(960, 215, 100, faint) + hexShape(1075, 70, 90, faint);
  return svgUrl(w, h, inner);
}
function cursoDeco(w, h) {
  const faint = { op: .26, sw: 3, nodes: [0, 3] };
  const inner =
    hexShape(790, 40, 100, faint) + hexShape(960, 95, 80, faint) + hexShape(1075, 10, 70, faint) + hexShape(700, 120, 60, { ...faint, op: .18 }) +
    hexShape(1010, h - 480, 110, faint) + hexShape(930, h - 330, 95, faint) + hexShape(1075, h - 250, 85, faint) +
    hexShape(790, h - 150, 80, { ...faint, op: .18 }) +
    clusterLeft(h - 20, 1.05);
  return svgUrl(w, h, inner);
}

/* ---------- Ícones (traço azul) ---------- */
const ICONS = {
  person: '<circle cx="50" cy="32" r="22"/><path d="M12 92c0-22 16-34 38-34s38 12 38 34z"/>',
  class: '<rect x="8" y="10" width="84" height="46" rx="3"/><path d="M20 24h42M20 34h34M20 44h24"/><circle cx="26" cy="68" r="7"/><circle cx="50" cy="68" r="7"/><circle cx="74" cy="68" r="7"/><path d="M14 90c0-8 6-12 12-12s12 4 12 12zM38 90c0-8 6-12 12-12s12 4 12 12zM62 90c0-8 6-12 12-12s12 4 12 12z"/>',
  clock: '<circle cx="50" cy="50" r="42"/><path d="M50 24v28l18 12"/>',
  calendar: '<rect x="8" y="16" width="84" height="76" rx="8"/><path d="M8 38h84M28 6v20M72 6v20M24 54h8M46 54h8M68 54h8M24 72h8M46 72h8M68 72h8"/>',
  pin: '<path d="M50 94C30 66 20 52 20 36a30 30 0 0 1 60 0c0 16-10 30-30 58z"/><circle cx="50" cy="36" r="11"/>'
};
const icon = (name, size) => `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" stroke="${C.blue}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;

/* ---------- Template: Notícia INF ---------- */
function photoRows(n, tall) {
  const feed = { 1: [1], 2: [2], 3: [1, 2], 4: [2, 2], 5: [1, 2, 2], 6: [3, 3], 7: [2, 2, 3], 8: [3, 3, 2] };
  const story = { 1: [1], 2: [1, 1], 3: [1, 2], 4: [2, 2], 5: [1, 2, 2], 6: [2, 2, 2], 7: [1, 2, 2, 2], 8: [2, 2, 2, 2] };
  return (tall ? story : feed)[Math.min(Math.max(n, 1), 8)];
}
function photoGridHtml(photos, tall) {
  if (!photos.length) return '<div class="empty-state"><b>ÁREA DE FOTOGRAFIAS</b><span>Adicione imagens no painel</span></div>';
  const rows = photoRows(photos.length, tall);
  let i = 0;
  // o enquadramento (tamanho/posição do fundo) é aplicado por app.js (layoutPhotos)
  return rows.map(count => `<div class="prow">${Array.from({ length: count }, () => { const n = i++; return `<div class="pcell" data-field="photos" data-i="${n}" style="background-image:url('${photos[n].url}')"></div>`; }).join('')}</div>`).join('');
}

const noticia = {
  id: 'noticia',
  name: 'Notícia INF',
  description: 'Grade de fotos + título + rodapé institucional',
  fields: [
    { key: 'tag', label: 'Etiqueta', type: 'tag', default: 'NOTÍCIA INF' },
    { key: 'title', label: 'Título', type: 'textarea', rows: 4, max: 150, default: 'Demo Day dos produtos tecnológicos da Residência Técnica em Sistemas de Informação' },
    { key: 'photos', label: 'Fotografias', type: 'images', max: 8, help: 'De 1 a 8 imagens. A composição se adapta à quantidade.' }
  ],
  render(d, f) {
    const story = f.id === 'story';
    const art = 317;                              // altura da arte do rodapé (assets/base/rodape-noticia.png)
    const footerH = story ? 260 + art + 230 : art; // Stories: título acima da arte + margem de segurança abaixo
    const photoH = f.h - footerH;
    const titleBox = story ? 'left:120px;width:840px;top:0;height:260px' : 'left:195px;width:425px;top:0;height:100%';
    return `
    <div class="t-noticia" style="background:${C.footer}">
      <div class="photos" style="height:${photoH}px">${photoGridHtml(d.photos || [], story)}</div>
      <div class="tag" style="top:${story ? 200 : 32}px">${esc(d.tag)}</div>
      <div class="footer" style="height:${footerH}px">
        <img class="art" src="${ASSETS.footerNoticia}" style="bottom:${story ? 230 : 0}px" alt="">
        ${story ? '<div class="tab-ext" style="height:231px"></div>' : ''}
        <img class="logo-orig" src="${ASSETS.logoWhite}" style="bottom:${(story ? 230 : 0) + 16}px" alt="INF UFG">
        <div class="title-box" style="${titleBox}">
          <h2 class="title" data-fit="${story ? 240 : 215}" style="font-size:${story ? 50 : 29}px">${withBreaks(d.title || 'TÍTULO DA PUBLICAÇÃO')}</h2>
        </div>
      </div>
    </div>`;
  }
};

/* ---------- Template: Curso / Evento INF ---------- */
const curso = {
  id: 'curso',
  name: 'Curso / Evento INF',
  description: 'Fundo azul, título com destaque, foto em hexágono, QR code, data, horário e local',
  fields: [
    { key: 'tag', label: 'Etiqueta', type: 'tag', default: 'CURSO INF' },
    { key: 'title', label: 'Título', type: 'textarea', rows: 4, max: 140, default: 'Ciclo de cursos sobre *Estatística* e o *Aprendizado de Máquina* na pesquisa em Computação', help: 'Envolva palavras com *asteriscos* para destacá-las em azul.' },
    { key: 'photo', label: 'Foto (palestrante)', type: 'image', hex: true },
    { key: 'roleLabel', label: 'Papel', type: 'text', default: 'Professora' },
    { key: 'person', label: 'Nome', type: 'text', default: 'Dra. Zuly Mary Briceño' },
    { key: 'audience', label: 'Público-alvo', type: 'textarea', rows: 4, default: 'estudantes de graduação e pós-graduação, docentes, pesquisadores, profissionais e demais interessados em Estatística, Aprendizado de Máquina e suas aplicações na pesquisa em Computação.' },
    { key: 'prereq', label: 'Pré-requisito', type: 'text', default: 'conhecimento básico em Estatística' },
    { key: 'qr', label: 'QR code de inscrição', type: 'image', help: 'Envie a imagem do QR code (PNG/JPG).' },
    { key: 'qrLabel', label: 'Texto do botão', type: 'text', default: 'Inscrições:' },
    { key: 'time', label: 'Horário', type: 'text', default: '14hs às 16hs' },
    { key: 'date', label: 'Data', type: 'text', default: '21, 28/10 e 04/11/26' },
    { key: 'place', label: 'Local', type: 'textarea', rows: 3, default: 'Centro de Aulas C\nSala 106 - UFG\nCampus Samambaia' }
  ],
  render(d, f) {
    const story = f.id === 'story', sq = f.id === 'feed11';
    const k = sq ? 0.8 : 1;
    const s = n => Math.round(n * k);
    const gap = story ? 30 : s(24);
    const hexSize = s(560);
    const hexCx = 870, hexCy = story ? 560 : s(460);
    const hexRight = 1080 - hexCx - Math.round(hexSize / 2), hexTop = hexCy - Math.round(hexSize / 2);
    const contentTop = story ? 330 : (sq ? 130 : 135);
    const contentBottom = story ? 480 : (sq ? 60 : 40);
    const label = txt => `<span class="lbl" style="font-size:${s(23)}px">${esc(txt)}</span>`;
    const bar = `border-left:${Math.max(3, s(4))}px solid ${C.blue};padding-left:${s(22)}px`;
    const rowIcon = (name, size) => `<div class="icobox" style="width:${s(150)}px">${icon(name, size)}</div>`;

    const blocks = [];
    if (d.person) blocks.push(`<div class="blk">${rowIcon('person', s(86))}<div style="${bar}">${label(d.roleLabel || 'Professor(a)')}<div class="val" style="font-size:${s(23)}px">${esc(d.person)}</div></div></div>`);
    if (d.audience || d.prereq) blocks.push(`<div class="blk">${rowIcon('class', s(100))}<div style="${bar}">
        ${d.audience ? `${label('Público-alvo')}<div class="txt" style="font-size:${s(20)}px">${withBreaks(d.audience)}</div>` : ''}
        ${d.prereq ? `<div style="margin-top:${s(20)}px">${label('Pré-requisito')}<div class="txt" style="font-size:${s(20)}px">${esc(d.prereq)}</div></div>` : ''}</div></div>`);
    const qrSize = s(180);
    if (d.qrLabel || d.qr) blocks.push(`<div class="blk" style="padding-left:${s(150)}px;align-items:flex-start;gap:${s(40)}px">
        ${d.qrLabel ? `<div class="pill" style="font-size:${s(23)}px;padding:${s(13)}px ${s(16)}px">${esc(d.qrLabel).toUpperCase()}</div>` : ''}
        <div class="qr" style="width:${qrSize}px;height:${qrSize}px;${d.qr ? `background-image:url('${d.qr}')` : ''}">${d.qr ? '' : 'QR CODE'}</div></div>`);
    const line = (ic, lab, val, multi) => val ? `<div class="blk info" style="padding-left:${s(150)}px;gap:${s(14)}px;align-items:${multi ? 'flex-start' : 'center'}">
        ${icon(ic, s(44))}<div class="inline" style="font-size:${s(22)}px">${label(lab + ':')}<span class="v">${withBreaks(val)}</span></div></div>` : '';
    const infos = [line('clock', 'Horário', d.time), line('calendar', 'Data', d.date), line('pin', 'Local', d.place, true)].join('');
    if (infos.trim()) blocks.push(`<div class="infos" style="gap:${s(18)}px">${infos}</div>`);

    return `
    <div class="t-curso" style="background:${C.dark}">
      <img class="deco" src="${cursoDeco(1080, f.h)}" alt="">
      <div class="tag" style="top:${story ? 200 : 32}px">${esc(d.tag)}</div>
      <img class="hex" style="width:${hexSize}px;height:${hexSize}px;right:${hexRight}px;top:${hexTop}px" src="${d.photoHex || ''}" alt="">
      <div class="content" style="left:${s(58)}px;top:${contentTop}px;bottom:${contentBottom}px;width:650px;gap:${gap}px">
        <div class="title-wrap"><h2 class="title" data-fit="${story ? 330 : s(270)}" style="font-size:${story ? 40 : s(38)}px">${highlight(d.title || 'TÍTULO')}</h2><div class="rule" style="width:${s(495)}px"></div></div>
        ${blocks.join('')}
      </div>
      <div class="panel" style="right:30px;bottom:${story ? 230 : 0}px;width:390px;height:172px;border-radius:40px 40px 0 0"><img src="${ASSETS.logoWhite}" style="width:372px" alt="INF UFG"></div>
      ${story ? '<div class="tab-ext" style="height:231px"></div>' : ''}
    </div>`;
  }
};

const TEMPLATES = [noticia, curso];
