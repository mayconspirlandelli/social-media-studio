const $ = id => document.getElementById(id);
const stage = $('stage'), scaler = $('scaler'), artboard = $('artboard'), fieldsEl = $('fields');

const state = { template: TEMPLATES[0].id, format: 'feed45', data: {} };
const tpl = () => TEMPLATES.find(t => t.id === state.template);
const fmt = () => FORMATS[state.format];

/* ---------- Dados por template ---------- */
function defaultsFor(t) {
  const d = {};
  t.fields.forEach(f => { d[f.key] = f.type === 'images' ? [] : f.type === 'image' ? null : (f.default ?? ''); });
  return d;
}
function data() {
  if (!state.data[state.template]) state.data[state.template] = defaultsFor(tpl());
  return state.data[state.template];
}

/* ---------- Foto em hexágono (canvas, pois html2canvas não suporta clip-path) ---------- */
const loadImg = url => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
async function buildHexPhoto(url) {
  const S = 720, c = document.createElement('canvas'); c.width = c.height = S;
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
  const R = 215, cx = S / 2, cy = S / 2;
  ctx.save(); poly(cx, cy, R, true); ctx.clip();
  if (url) {
    const img = await loadImg(url);
    const box = R * 2, sc = Math.max(box / img.width, box / img.height);
    ctx.drawImage(img, cx - img.width * sc / 2, cy - img.height * sc / 2, img.width * sc, img.height * sc);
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
  d[key + 'Hex'] = await buildHexPhoto(d[key]);
  render();
}

/* ---------- Painel de campos ---------- */
function buildTemplatePicker() {
  const box = $('templates'); box.innerHTML = '';
  TEMPLATES.forEach(t => {
    const b = document.createElement('button');
    b.className = 'tpl' + (t.id === state.template ? ' active' : '');
    b.innerHTML = `<b>${t.name}</b><span>${t.description}</span>`;
    b.onclick = () => { state.template = t.id; buildTemplatePicker(); buildFields(); render(); };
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
    let ctrl;
    if (f.type === 'text' || f.type === 'tag') {
      ctrl = document.createElement('input'); ctrl.type = 'text'; ctrl.value = d[f.key];
      if (f.type === 'tag') { ctrl.setAttribute('list', 'tagList'); }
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
    let counter = null;
    if (f.type === 'textarea' && f.max) { counter = document.createElement('small'); counter.textContent = `${d[f.key].length}/${f.max} caracteres`; wrap.appendChild(counter); }
    if (f.help) { const h = document.createElement('small'); h.textContent = f.help; wrap.appendChild(h); }
    if (f.type === 'images') { const t = document.createElement('div'); t.className = 'thumbs'; t.id = 'thumbs-' + f.key; wrap.appendChild(t); }
    if (f.type === 'image') {
      const c = document.createElement('button'); c.className = 'clear-link'; c.type = 'button'; c.textContent = 'Remover imagem';
      c.onclick = e => { e.preventDefault(); d[f.key] = null; ctrl.value = ''; if (f.hex) refreshHex(f.key); else render(); };
      wrap.appendChild(c);
    }
    fieldsEl.appendChild(wrap);
    if (f.type === 'images') renderThumbs(f);
  });
  if (!$('tagList')) {
    const dl = document.createElement('datalist'); dl.id = 'tagList';
    TAGS.forEach(t => dl.appendChild(new Option(t))); document.body.appendChild(dl);
  }
}
function handleFiles(f, input) {
  const d = data(), files = Array.from(input.files || []);
  if (f.type === 'images') {
    const room = f.max - d[f.key].length;
    files.slice(0, room).forEach(file => d[f.key].push({ url: URL.createObjectURL(file), name: file.name }));
    input.value = '';
    renderThumbs(f); render();
  } else if (files[0]) {
    d[f.key] = URL.createObjectURL(files[0]);
    if (f.hex) refreshHex(f.key); else render();
  }
}
function renderThumbs(f) {
  const box = $('thumbs-' + f.key), list = data()[f.key];
  box.innerHTML = '';
  list.forEach((p, i) => {
    const t = document.createElement('div'); t.className = 'thumb'; t.style.backgroundImage = `url('${p.url}')`;
    const mk = (cls, txt, fn, title) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = txt; b.title = title; b.onclick = e => { e.preventDefault(); fn(); }; t.appendChild(b); };
    mk('x', '×', () => { URL.revokeObjectURL(p.url); list.splice(i, 1); renderThumbs(f); render(); }, 'Remover');
    if (i > 0) mk('l', '‹', () => { [list[i - 1], list[i]] = [list[i], list[i - 1]]; renderThumbs(f); render(); }, 'Mover para trás');
    if (i < list.length - 1) mk('r', '›', () => { [list[i + 1], list[i]] = [list[i], list[i + 1]]; renderThumbs(f); render(); }, 'Mover para frente');
    box.appendChild(t);
  });
}

/* ---------- Renderização ---------- */
function fitText() {
  artboard.querySelectorAll('[data-fit]').forEach(el => {
    const max = +el.dataset.fit; let size = parseFloat(el.style.fontSize);
    while (el.offsetHeight > max && size > 18) { size -= 1; el.style.fontSize = size + 'px'; }
  });
}
function applyScale() {
  const f = fmt();
  const k = Math.max(.2, Math.min(1, (stage.clientWidth - 44) / f.w, (window.innerHeight - 180) / f.h));
  scaler.style.transform = `scale(${k})`;
  scaler.style.width = f.w + 'px'; scaler.style.height = f.h + 'px';
  scaler.style.marginRight = -(f.w * (1 - k)) + 'px'; scaler.style.marginBottom = -(f.h * (1 - k)) + 'px';
}
function render() {
  const f = fmt();
  artboard.style.height = f.h + 'px';
  artboard.innerHTML = tpl().render(data(), f);
  fitText();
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
    onclone: doc => { const s = doc.getElementById('scaler'); s.style.transform = 'none'; s.style.margin = '0'; doc.body.classList.remove('safe-guides'); }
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
$('reset').onclick = () => { delete state.data[state.template]; buildFields(); const t = tpl(); t.fields.filter(f => f.hex).forEach(f => refreshHex(f.key)); render(); };
window.addEventListener('resize', applyScale);

buildTemplatePicker(); buildFormats(); buildFields();
data(); tpl().fields.filter(f => f.hex).forEach(f => refreshHex(f.key));
render(); rerenderAfterFonts();
window.studio = { state, render, data, refreshHex, TEMPLATES, FORMATS };
