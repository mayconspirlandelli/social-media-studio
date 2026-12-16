const $ = id => document.getElementById(id);
const stage = $('stage'), scaler = $('scaler'), artboard = $('artboard'), fieldsEl = $('fields');

const state = { template: TEMPLATES[0].id, format: 'feed45', data: {}, sel: null, k: 1 };
const tpl = () => TEMPLATES.find(t => t.id === state.template);
const fmt = () => FORMATS[state.format];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const newFrame = (extra = {}) => ({ x: 50, y: 50, zoom: 1, ...extra });
const hexField = () => tpl().fields.find(f => f.hex);

/* ---------- Dados por template ---------- */
function defaultsFor(t) {
  const d = {};
  t.fields.forEach(f => {
    d[f.key] = f.type === 'images' ? [] : f.type === 'image' ? null : (f.default ?? '');
    if (f.hex) d[f.key + 'Frame'] = newFrame({ w: 0, h: 0 });
  });
  return d;
}
function data() {
  if (!state.data[state.template]) state.data[state.template] = defaultsFor(tpl());
  return state.data[state.template];
}

/* ---------- Imagens ---------- */
const imgCache = new Map();
const loadImg = url => {
  if (!imgCache.has(url)) imgCache.set(url, new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; }));
  return imgCache.get(url);
};

/* ---------- Foto em hexágono (canvas, pois html2canvas não suporta clip-path) ---------- */
const HEX = { S: 720, R: 215 };
async function buildHexPhoto(url, frame) {
  const { S, R } = HEX, c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  const poly = (cx, cy, r, pointy) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 180 * (60 * i + (pointy ? -90 : 0));
      const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
  };
  // hexágonos de contorno decorativos
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 7; ctx.fillStyle = '#fff';
  [[S * .40, S * .15, 108], [S * .47, S * .86, 96], [S * .99, S * .79, 92]].forEach(([x, y, r]) => { poly(x, y, r, false); ctx.stroke(); });
  [[S * .40 + 56, S * .14 - 97], [S * .47 - 96, S * .86]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill(); });
  // hexágono da foto
  const cx = S / 2, cy = S / 2;
  ctx.save(); poly(cx, cy, R, true); ctx.clip();
  if (url) {
    const img = await loadImg(url), fr = frame || newFrame();
    fr.w = img.width; fr.h = img.height;
    const box = R * 2, sc = Math.max(box / img.width, box / img.height) * fr.zoom;
    const w = img.width * sc, h = img.height * sc;
    ctx.drawImage(img, cx - R + (box - w) * fr.x / 100, cy - R + (box - h) * fr.y / 100, w, h);
  } else {
    ctx.fillStyle = '#0d4a8f'; ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = '#ffffff88'; ctx.font = "700 40px 'Canva Sans', Montserrat, Arial"; ctx.textAlign = 'center'; ctx.fillText('FOTO', cx, cy + 14);
  }
  ctx.restore();
  ctx.lineWidth = 14; ctx.strokeStyle = '#fff'; ctx.lineJoin = 'round'; poly(cx, cy, R, true); ctx.stroke();
  return c.toDataURL('image/png');
}
async function refreshHex(key) {
  const d = data();
  d[key + 'Hex'] = await buildHexPhoto(d[key], d[key + 'Frame']);
  render();
}
let hexToken = 0;   // durante o arraste: só troca o src da imagem, sem reconstruir a arte
async function scheduleHex(key) {
  const t = ++hexToken, d = data();
  const url = await buildHexPhoto(d[key], d[key + 'Frame']);
  if (t !== hexToken) return;
  d[key + 'Hex'] = url;
  const el = artboard.querySelector('.hex');
  if (el) el.src = url; else render();
}

/* ---------- Enquadramento (zoom + posição) ---------- */
let frameUI = null;
function drawFrameEditor(box, target, onChange) {
  box.innerHTML = ''; frameUI = null;
  if (!target) return;
  const ui = {};
  const title = document.createElement('div'); title.className = 'frame-title'; title.textContent = 'Enquadramento';
  box.appendChild(title);
  [['Zoom', 'zoom', 1, 4, .01], ['Horizontal', 'x', 0, 100, 1], ['Vertical', 'y', 0, 100, 1]].forEach(([lab, k, min, max, step]) => {
    const row = document.createElement('label'); row.className = 'range-row';
    const span = document.createElement('span'); span.textContent = lab;
    const input = document.createElement('input'); input.type = 'range'; input.min = min; input.max = max; input.step = step; input.value = target[k];
    input.oninput = () => { target[k] = +input.value; onChange(); };
    row.append(span, input); box.appendChild(row); ui[k] = input;
  });
  const reset = document.createElement('button'); reset.type = 'button'; reset.className = 'secondary small'; reset.textContent = 'Centralizar';
  reset.onclick = () => { Object.assign(target, { x: 50, y: 50, zoom: 1 }); syncFrameUI(target); onChange(); };
  const hint = document.createElement('small'); hint.textContent = 'Dica: arraste a foto na prévia para mover e use a roda do mouse para o zoom.';
  box.append(reset, hint);
  frameUI = { ui, target };
}
function syncFrameUI(target) {
  if (frameUI && frameUI.target === target) ['zoom', 'x', 'y'].forEach(k => { frameUI.ui[k].value = target[k]; });
}
function selectedPhoto() {
  const s = state.sel; if (!s) return null;
  return (data()[s.key] || [])[s.i] || null;
}
function refreshFrameBoxes() {
  tpl().fields.forEach(f => {
    const box = $('frame-' + f.key); if (!box) return;
    if (f.type === 'images') {
      const p = selectedPhoto();
      drawFrameEditor(box, p && state.sel.key === f.key ? p : null, layoutPhotos);
    } else if (f.hex) {
      const d = data();
      drawFrameEditor(box, d[f.key] ? d[f.key + 'Frame'] : null, () => scheduleHex(f.key));
    }
  });
}
function select(key, i) {
  state.sel = { key, i };
  const f = tpl().fields.find(x => x.key === key);
  if (f) renderThumbs(f);
  refreshFrameBoxes();
  layoutPhotos();
}
function placeCell(cell, p) {
  const cw = cell.clientWidth, ch = cell.clientHeight;
  if (!p.w || !cw) return;
  const sc = Math.max(cw / p.w, ch / p.h) * p.zoom;
  cell.style.backgroundSize = `${p.w * sc}px ${p.h * sc}px`;
  cell.style.backgroundPosition = `${p.x}% ${p.y}%`;
}
function layoutPhotos() {
  const d = data();
  artboard.querySelectorAll('.pcell').forEach(cell => {
    const key = cell.dataset.field, i = +cell.dataset.i, p = (d[key] || [])[i];
    if (!p) return;
    placeCell(cell, p);
    cell.classList.toggle('sel', !!state.sel && state.sel.key === key && state.sel.i === i);
  });
}

/* Arraste na prévia (mover) e roda do mouse (zoom) */
let drag = null;
artboard.addEventListener('pointerdown', e => {
  const cell = e.target.closest('.pcell'), hex = e.target.closest('.hex');
  const d = data();
  if (cell) {
    const key = cell.dataset.field, i = +cell.dataset.i, p = d[key][i];
    select(key, i);
    const live = artboard.querySelector(`.pcell[data-field="${key}"][data-i="${i}"]`);
    drag = { kind: 'cell', cell: live, p, x0: e.clientX, y0: e.clientY, sx: p.x, sy: p.y };
    e.preventDefault();
  } else if (hex && hexField() && d[hexField().key]) {
    const key = hexField().key, fr = d[key + 'Frame'];
    drag = { kind: 'hex', key, fr, el: hex, x0: e.clientX, y0: e.clientY, sx: fr.x, sy: fr.y };
    e.preventDefault();
  }
});
window.addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = (e.clientX - drag.x0) / state.k, dy = (e.clientY - drag.y0) / state.k;
  if (drag.kind === 'cell') {
    const { cell, p } = drag, cw = cell.clientWidth, ch = cell.clientHeight;
    const sc = Math.max(cw / p.w, ch / p.h) * p.zoom, ox = p.w * sc - cw, oy = p.h * sc - ch;
    if (ox > 1) p.x = clamp(drag.sx - dx / ox * 100, 0, 100);
    if (oy > 1) p.y = clamp(drag.sy - dy / oy * 100, 0, 100);
    placeCell(cell, p); syncFrameUI(p);
  } else {
    const { fr } = drag, box = HEX.R * 2, k = HEX.S / drag.el.offsetWidth;
    if (!fr.w) return;
    const sc = Math.max(box / fr.w, box / fr.h) * fr.zoom, ox = fr.w * sc - box, oy = fr.h * sc - box;
    if (ox > 1) fr.x = clamp(drag.sx - dx * k / ox * 100, 0, 100);
    if (oy > 1) fr.y = clamp(drag.sy - dy * k / oy * 100, 0, 100);
    syncFrameUI(fr); scheduleHex(drag.key);
  }
});
window.addEventListener('pointerup', () => { drag = null; });
window.addEventListener('pointercancel', () => { drag = null; });
artboard.addEventListener('wheel', e => {
  const cell = e.target.closest('.pcell'), hex = e.target.closest('.hex'), d = data();
  let target = null, apply = null;
  if (cell) {
    const key = cell.dataset.field, i = +cell.dataset.i; target = d[key][i];
    if (!state.sel || state.sel.key !== key || state.sel.i !== i) select(key, i);
    apply = () => placeCell(artboard.querySelector(`.pcell[data-field="${key}"][data-i="${i}"]`), target);
  } else if (hex && hexField() && d[hexField().key]) {
    const key = hexField().key; target = d[key + 'Frame']; apply = () => scheduleHex(key);
  }
  if (!target) return;
  e.preventDefault();
  target.zoom = clamp(+(target.zoom * (e.deltaY < 0 ? 1.06 : 1 / 1.06)).toFixed(3), 1, 4);
  syncFrameUI(target); apply();
}, { passive: false });

/* ---------- Painel de campos ---------- */
function ensureHex() {
  tpl().fields.filter(f => f.hex && !data()[f.key + 'Hex']).forEach(f => refreshHex(f.key));
}
function buildTemplatePicker() {
  const box = $('templates'); box.innerHTML = '';
  TEMPLATES.forEach(t => {
    const b = document.createElement('button');
    b.className = 'tpl' + (t.id === state.template ? ' active' : '');
    b.innerHTML = `<b>${t.name}</b><span>${t.description}</span>`;
    b.onclick = () => { state.template = t.id; state.sel = null; buildTemplatePicker(); buildFields(); render(); ensureHex(); };
    box.appendChild(b);
  });
}
function buildFormats() {
  const sel = $('format'); sel.innerHTML = '';
  const groups = {};
  Object.values(FORMATS).forEach(f => {
    if (!groups[f.group]) { groups[f.group] = document.createElement('optgroup'); groups[f.group].label = f.group; sel.appendChild(groups[f.group]); }
    groups[f.group].appendChild(new Option(f.label, f.id));
  });
  sel.value = state.format;
}
function buildFields() {
  fieldsEl.innerHTML = '';
  const d = data();
  tpl().fields.forEach(f => {
    const wrap = document.createElement('label');
    wrap.append(f.label);
    let ctrl, counter = null;
    if (f.type === 'text' || f.type === 'tag') {
      ctrl = document.createElement('input'); ctrl.type = 'text'; ctrl.value = d[f.key];
      if (f.type === 'tag') ctrl.setAttribute('list', 'tagList');
      ctrl.oninput = () => { d[f.key] = ctrl.value; render(); };
    } else if (f.type === 'textarea') {
      ctrl = document.createElement('textarea'); ctrl.rows = f.rows || 3; ctrl.value = d[f.key];
      if (f.max) ctrl.maxLength = f.max;
      ctrl.oninput = () => { d[f.key] = ctrl.value; if (counter) counter.textContent = `${ctrl.value.length}/${f.max} caracteres`; render(); };
    } else {
      ctrl = document.createElement('input'); ctrl.type = 'file'; ctrl.accept = 'image/*'; ctrl.multiple = f.type === 'images';
      ctrl.onchange = () => handleFiles(f, ctrl);
    }
    wrap.appendChild(ctrl);
    if (f.type === 'textarea' && f.max) { counter = document.createElement('small'); counter.textContent = `${d[f.key].length}/${f.max} caracteres`; wrap.appendChild(counter); }
    if (f.help) { const h = document.createElement('small'); h.textContent = f.help; wrap.appendChild(h); }
    fieldsEl.appendChild(wrap);
    // Controles fora do <label>, para que cliques neles não abram o seletor de arquivos
    if (f.type === 'images') {
      const t = document.createElement('div'); t.className = 'thumbs'; t.id = 'thumbs-' + f.key;
      const fr = document.createElement('div'); fr.className = 'frame'; fr.id = 'frame-' + f.key;
      fieldsEl.append(t, fr); renderThumbs(f);
    }
    if (f.type === 'image') {
      const c = document.createElement('button'); c.className = 'clear-link'; c.type = 'button'; c.textContent = 'Remover imagem';
      c.onclick = () => { d[f.key] = null; ctrl.value = ''; if (f.hex) { d[f.key + 'Frame'] = newFrame({ w: 0, h: 0 }); refreshHex(f.key); refreshFrameBoxes(); } else render(); };
      fieldsEl.appendChild(c);
      if (f.hex) { const fr = document.createElement('div'); fr.className = 'frame'; fr.id = 'frame-' + f.key; fieldsEl.appendChild(fr); }
    }
  });
  if (!$('tagList')) {
    const dl = document.createElement('datalist'); dl.id = 'tagList';
    TAGS.forEach(t => dl.appendChild(new Option(t))); document.body.appendChild(dl);
  }
  refreshFrameBoxes();
}
async function handleFiles(f, input) {
  const d = data(), files = Array.from(input.files || []);
  if (f.type === 'images') {
    const room = f.max - d[f.key].length;
    for (const file of files.slice(0, room)) {
      const url = URL.createObjectURL(file);
      let w = 0, h = 0;
      try { const im = await loadImg(url); w = im.width; h = im.height; } catch (e) { continue; }
      d[f.key].push({ url, name: file.name, w, h, ...newFrame() });
    }
    input.value = '';
    if (d[f.key].length && !(state.sel && state.sel.key === f.key)) state.sel = { key: f.key, i: 0 };
    renderThumbs(f); refreshFrameBoxes(); render();
  } else if (files[0]) {
    d[f.key] = URL.createObjectURL(files[0]);
    if (f.hex) { d[f.key + 'Frame'] = newFrame({ w: 0, h: 0 }); await refreshHex(f.key); refreshFrameBoxes(); } else render();
  }
}
function renderThumbs(f) {
  const box = $('thumbs-' + f.key), list = data()[f.key];
  box.innerHTML = '';
  list.forEach((p, i) => {
    const t = document.createElement('div');
    t.className = 'thumb' + (state.sel && state.sel.key === f.key && state.sel.i === i ? ' active' : '');
    t.style.backgroundImage = `url('${p.url}')`; t.title = 'Clique para ajustar o enquadramento';
    t.onclick = () => select(f.key, i);
    const mk = (cls, txt, fn, title) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = txt; b.title = title; b.onclick = e => { e.stopPropagation(); fn(); }; t.appendChild(b); };
    const fix = () => { state.sel = list.length ? { key: f.key, i: clamp(state.sel ? state.sel.i : 0, 0, list.length - 1) } : null; renderThumbs(f); refreshFrameBoxes(); render(); };
    mk('x', '×', () => { URL.revokeObjectURL(p.url); list.splice(i, 1); state.sel = list.length ? { key: f.key, i: Math.min(i, list.length - 1) } : null; fix(); }, 'Remover');
    if (i > 0) mk('l', '‹', () => { [list[i - 1], list[i]] = [list[i], list[i - 1]]; state.sel = { key: f.key, i: i - 1 }; fix(); }, 'Mover para trás');
    if (i < list.length - 1) mk('r', '›', () => { [list[i + 1], list[i]] = [list[i], list[i + 1]]; state.sel = { key: f.key, i: i + 1 }; fix(); }, 'Mover para frente');
    box.appendChild(t);
  });
}

/* ---------- Renderização ---------- */
function fitText() {
  artboard.querySelectorAll('[data-fit]').forEach(el => {
    const max = +el.dataset.fit; let size = parseFloat(el.style.fontSize);
    while (el.offsetHeight > max && size > 18) { size -= 1; el.style.fontSize = size + 'px'; }
  });
  // Curso: se o conteúdo (público-alvo, local etc.) passar do espaço disponível, reduz o bloco inteiro
  artboard.querySelectorAll('.t-curso .content').forEach(el => {
    el.style.transform = ''; el.style.transformOrigin = 'top left';
    const over = el.scrollHeight - el.clientHeight;
    if (over > 1) el.style.transform = `scale(${Math.max(.6, el.clientHeight / el.scrollHeight).toFixed(3)})`;
  });
}
function applyScale() {
  const f = fmt();
  const k = Math.max(.2, Math.min(1, (stage.clientWidth - 44) / f.w, (window.innerHeight - 180) / f.h));
  state.k = k;
  scaler.style.transform = `scale(${k})`;
  scaler.style.width = f.w + 'px'; scaler.style.height = f.h + 'px';
  scaler.style.marginRight = -(f.w * (1 - k)) + 'px'; scaler.style.marginBottom = -(f.h * (1 - k)) + 'px';
}
function render() {
  const f = fmt();
  artboard.style.height = f.h + 'px';
  artboard.innerHTML = tpl().render(data(), f);
  fitText();
  layoutPhotos();
  applyScale();
  document.body.classList.toggle('safe-guides', $('guides').checked && f.id === 'story');
}
const rerenderAfterFonts = () => document.fonts && document.fonts.ready.then(render);

/* ---------- Exportação ---------- */
const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
async function capture() {
  const f = fmt();
  await document.fonts.ready;
  const canvas = await html2canvas(artboard, {
    scale: 1, width: f.w, height: f.h, backgroundColor: null, useCORS: true,
    onclone: doc => {
      const s = doc.getElementById('scaler'); s.style.transform = 'none'; s.style.margin = '0';
      doc.body.classList.remove('safe-guides');
      doc.querySelectorAll('.sel').forEach(el => el.classList.remove('sel'));   // realce de seleção não vai para o PNG
    }
  });
  return canvas.toDataURL('image/png');
}
function save(url, name) { const a = document.createElement('a'); a.download = name; a.href = url; a.click(); }
async function exportOne(btn, formats) {
  if (typeof html2canvas === 'undefined') return alert('Não foi possível carregar o módulo de exportação. Verifique sua conexão com a internet.');
  const original = state.format, label = btn.textContent;
  btn.disabled = true; btn.textContent = 'Gerando…';
  try {
    for (const id of formats) {
      state.format = id; $('format').value = id; render();
      await new Promise(r => setTimeout(r, 120));
      save(await capture(), `${slug(tpl().name)}-${id}.png`);
      await new Promise(r => setTimeout(r, 250));
    }
  } catch (err) {
    alert('Falha ao exportar. Se o problema persistir, abra o projeto por um servidor local (ex.: npx serve).');
    console.error(err);
  } finally {
    state.format = original; $('format').value = original; render();
    btn.disabled = false; btn.textContent = label;
  }
}

/* ---------- Eventos ---------- */
$('format').onchange = e => { state.format = e.target.value; render(); };
$('guides').onchange = render;
$('download').onclick = e => exportOne(e.target, [state.format]);
$('downloadAll').onclick = e => exportOne(e.target, Object.keys(FORMATS));
$('reset').onclick = () => { delete state.data[state.template]; state.sel = null; buildFields(); render(); ensureHex(); };
window.addEventListener('resize', applyScale);

buildTemplatePicker(); buildFormats(); buildFields();
render(); ensureHex(); rerenderAfterFonts();
window.studio = { state, render, data, refreshHex, select, TEMPLATES, FORMATS };
