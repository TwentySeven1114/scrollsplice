'use strict';
const $ = (id) => document.getElementById(id);
const cleanHTML = '<!doctype html>\n' + document.documentElement.outerHTML;
let cn = location.hash === '#zh' || (location.hash !== '#en' && navigator.language.startsWith('zh'));
const t = (en, zh) => (cn ? zh : en);
const paths = {
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  star: 'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
  lock: 'M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  add: 'M12 4v16M4 12h16',
  close: 'M5 5l14 14M19 5 5 19',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
  play: 'M7 4l13 8-13 8Z',
  mask: 'M3 4h18v16H3zM7 10h10v4H7Z',
  split: 'M4 9V3h16v6M4 15v6h16v-6M2 12h3m4 0h5m4 0h4',
  join: 'M7 3h13v10H7ZM4 11v10h13v-5M11 8h5M8 17h4',
  reverse: 'M7 3v18m-4-4 4 4 4-4M17 21V3m-4 4 4-4 4 4',
  undo: 'M4 11h11a5 5 0 0 1 0 10h-4M10 5l-6 6 6 6',
  redo: 'M20 11H9a5 5 0 0 0 0 10h4m1-16 6 6-6 6',
  up: 'M12 20V4m-6 6 6-6 6 6',
  down: 'M12 4v16m-6-6 6 6 6-6',
};
function icon(name) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    paths[name] +
    '"/></svg>'
  );
}
for (const i of document.querySelectorAll('[data-icon]')) i.innerHTML = icon(i.dataset.icon);
function node(tag, cls = '', text = '') {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  return el;
}
function btn(caption, fn, cls = 'soft', glyph) {
  const el = node('button', cls, caption);
  el.onclick = fn;
  if (glyph) {
    el.setAttribute('aria-label', caption);
    el.title = caption;
    el.innerHTML = icon(glyph);
  }
  return el;
}
function canvas(w, h) {
  const cv = node('canvas');
  cv.width = w;
  cv.height = h;
  return cv;
}
function draw(cv) {
  const ctx = cv.getContext('2d', { alpha: false });
  if (!ctx)
    throw Error(
      t('Out of canvas memory. Try fewer or smaller images.', '画布空间不足，请减少图片或降低分辨率。'),
    );
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, cv.width, cv.height);
  return ctx;
}
const clamp = (x, l, h) => Math.max(l, Math.min(x, h));
const tick = () => new Promise((resolve) => setTimeout(resolve, 12));
let timer;
function say(message) {
  clearTimeout(timer);
  $('toast').textContent = message;
  $('toast').hidden = false;
  timer = setTimeout(() => ($('toast').hidden = true), 3700);
}
function save(blob, name) {
  const url = URL.createObjectURL(blob),
    a = node('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function modal(title, ...elements) {
  $('title').textContent = title;
  $('content').replaceChildren(...elements);
  $('dialog').showModal();
}
$('close').onclick = () => $('dialog').close();
$('offline').onclick = () =>
  save(new Blob([cleanHTML], { type: 'text/html;charset=utf-8' }), 'ScrollSplice.html');
$('help').onclick = () =>
  modal(
    t('A smooth scroll in three steps', '三步拼出一张长图'),
    node(
      'p',
      '',
      t(
        '1. Take screenshots top to bottom with about one third of the same content showing. Keep the zoom and window width fixed.',
        '1. 从上到下依次截图，保留约三分之一的重复内容。保持窗口宽度和缩放比例不变。',
      ),
    ),
    node(
      'p',
      '',
      t(
        '2. Select or paste them in order. Tap the numbered lines to review each join. If the overlap is unclear, both images are kept. Adjust the two edges or use Stack.',
        '2. 按顺序选择或粘贴图片。点击编号检查接缝。重叠不明确时会保留两张原图，可手动裁边或直接堆叠。',
      ),
    ),
    node(
      'p',
      '',
      t(
        '3. Crop first. Then use Cover to paint over private text. Check the exported file before sharing. Guides only appear in the editor.',
        '3. 先裁剪，再到“打码”涂黑隐私。分享前请检查导出文件，接缝线只在编辑器里显示。',
      ),
    ),
    node(
      'p',
      'fine',
      t(
        'Open a single tall screenshot to split it. All edits are in memory and disappear when this tab closes. Save offline downloads a clean copy of the tool.',
        '单张长图也可以直接切片。编辑内容仅保存在内存中，关闭页面即清空。下载离线版会保存一份不含个人图片的工具。',
      ),
    ),
  );
let shots = [],
  joins = [],
  covers = [],
  crop = [0, 0, 0, 0],
  before = [],
  after = [];
let tab = 'join',
  active = 0,
  zoom = 1,
  guides = true,
  paint = false,
  busy = false;
let slices = [],
  W = 0,
  H = 0,
  layout = [];
const MP = matchMedia('(max-width:780px)').matches ? 36000000 : 72000000;
function translate() {
  document.documentElement.lang = cn ? 'zh-CN' : 'en';
  for (const el of document.querySelectorAll('[data-zh]')) {
    if (!el.dataset.en) el.dataset.en = el.textContent;
    el.textContent = cn ? el.dataset.zh : el.dataset.en;
  }
  for (const id of ['offline', 'append', 'reverse', 'clear', 'export']) {
    $(id).setAttribute('aria-label', $(id).textContent.trim());
    $(id).title = $(id).textContent.trim();
  }
  if (shots.length) render();
  else decorate();
}
$('lang').onclick = () => {
  cn = !cn;
  translate();
};
if (/Mac|iPhone|iPad/.test(navigator.platform)) $('shortcut').textContent = '⌘ V';
function decorate() {
  const art = $('art'),
    pics = makeSample(cn),
    long = canvas(600, 1848),
    ctx = draw(long);
  art.replaceChildren();
  pics.forEach((p, i) => {
    p.className = 'piece p' + i;
    art.append(p);
    const start = [0, 183, 166][i],
      len = [669, 505, 674][i];
    ctx.drawImage(p, 0, start, 600, len, 0, [0, 669, 1174][i], 600, len);
  });
  long.className = 'full';
  art.append(long);
  const arrow = node('i', 'arrow');
  arrow.innerHTML = icon('arrow');
  art.append(arrow);
  [36, 64].forEach((a, i) => {
    const mark = node('span', 'stitch');
    mark.style.top = 7 + 0.836 * a + '%';
    mark.append(node('b', '', String(i + 1)));
    art.append(mark);
  });
}
function describe(cv) {
  // Downsample only along x. Canvas mipmaps can otherwise mix neighboring rows.
  const n = SpliceMatch.N,
    w = cv.width,
    ctx = cv.getContext('2d');
  const samples = new Uint8Array(cv.height * n * 4);
  const bounds = Array.from({ length: n + 1 }, (_, x) => Math.floor((w * x) / n));
  for (let top = 0; top < cv.height; top += 256) {
    const height = Math.min(256, cv.height - top),
      src = ctx.getImageData(0, top, w, height).data;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < n; x++) {
        const k = 4 * ((top + y) * n + x),
          a = bounds[x],
          b = Math.max(a + 1, bounds[x + 1]);
        let r = 0,
          g = 0,
          blue = 0;
        for (let j = a; j < b; j++) {
          const p = (y * w + j) * 4;
          r += src[p];
          g += src[p + 1];
          blue += src[p + 2];
        }
        samples[k] = r / (b - a);
        samples[k + 1] = g / (b - a);
        samples[k + 2] = blue / (b - a);
      }
  }
  return SpliceMatch.describe(samples, cv.height);
}
function makeShot(cv, name) {
  return { cv, name, info: describe(cv) };
}
function snapshot() {
  return JSON.stringify({ joins, crop, covers, active });
}
function remember(s = snapshot()) {
  if (before.at(-1) !== s) before.push(s);
  if (before.length > 60) before.shift();
  after = [];
  historyButtons();
}
function historyButtons() {
  $('undo').disabled = !before.length;
  $('redo').disabled = !after.length;
}
function restore(from, to) {
  if (!from.length || busy) return;
  to.push(snapshot());
  ({ joins, crop, covers, active } = JSON.parse(from.pop()));
  render();
}
$('undo').onclick = () => restore(before, after);
$('redo').onclick = () => restore(after, before);
async function perform(caption, fn) {
  if (busy) return;
  busy = true;
  $('busy').hidden = false;
  $('activity').textContent = caption;
  try {
    await tick();
    await fn();
  } catch (e) {
    say(e.message || String(e));
    console.error(e);
  } finally {
    busy = false;
    $('busy').hidden = true;
  }
}
function guard() {
  if (!shots.length) return true;
  if (covers.length) {
    say(t('Remove covers before changing the layout.', '调整布局前请先清除遮挡。'));
    return false;
  }
  return (
    (!crop.some(Boolean) && !joins.some((j) => j.state === 'manual')) ||
    confirm(
      t(
        'Changing the layout resets manual trims and crops. Continue?',
        '更改布局会重置手动接缝和裁剪，是否继续？',
      ),
    )
  );
}
async function setShots(next, stack = false) {
  const pairs = [];
  for (let i = 1; i < next.length; i++) {
    $('activity').textContent = t('Matching ', '正在匹配 ') + i + ' / ' + (next.length - 1);
    await tick();
    const prev = next[i - 1];
    const join = stack ? { top: 0, bottom: 0, state: 'stack' } : SpliceMatch.match(prev.info, next[i].info);
    if ((pairs.at(-1)?.top || 0) + join.bottom >= prev.cv.height - 4)
      pairs.push({ top: 0, bottom: 0, state: 'ambiguous' });
    else pairs.push(join);
  }
  for (const old of shots) if (!next.includes(old)) old.cv.width = 1;
  shots = next;
  joins = pairs;
  covers = [];
  crop = [0, 0, 0, 0];
  before = [];
  after = [];
  tab = shots.length > 1 ? 'join' : 'crop';
  active = 0;
  zoom = 1;
  guides = true;
  paint = false;
  $('home').hidden = true;
  $('studio').hidden = false;
  document.body.classList.add('edit');
  $('viewport').scrollTop = 0;
  $('viewport').scrollLeft = 0;
  render();
  if (joins.some(warn)) focusSeam(joins.findIndex(warn));
}
function rearrange(next, stack = false) {
  if (!busy && guard()) perform(t('Preparing…', '准备中…'), () => setShots(next, stack));
}
$('auto').onclick = () => rearrange(shots);
$('stack').onclick = () => rearrange(shots, true);
$('reverse').onclick = () => rearrange([...shots].reverse());
$('art').onclick = $('sample').onclick = () =>
  perform(t('Finding overlaps…', '正在查找重叠区域…'), () => {
    return setShots(makeSample(cn).map((cv, i) => makeShot(cv, 'Fuji-0' + (i + 1) + '.png')));
  });
function reset() {
  if (!shots.length || busy || !confirm(t('Clear these screenshots and edits?', '清空本次图片与编辑？')))
    return;
  for (const s of shots) s.cv.width = 1;
  shots = [];
  joins = [];
  covers = [];
  slices = [];
  layout = [];
  before = [];
  after = [];
  for (const id of ['list', 'slices', 'masks', 'seams', 'panel', 'content']) $(id).replaceChildren();
  $('studio').hidden = true;
  $('home').hidden = false;
  document.body.classList.remove('edit');
  decorate();
}
$('clear').onclick = $('brand').onclick = reset;
async function decode(file) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type))
    throw Error(t('Use PNG, JPEG or WebP.', '请选择 PNG、JPEG 或 WebP。'));
  if (file.size > 32000000) throw Error(t('Maximum file size is 32 MB.', '每张图片不能超过 32 MB。'));
  const img = new Image(),
    url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    return img;
  } catch {
    throw Error(t('Cannot decode this image.', '无法解码该图片。'));
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function importFiles(files) {
  if (!files.length || busy || !guard()) return;
  if (files.length + shots.length > 30) {
    say(t('Up to 30 images per project.', '一次最多 30 张图片。'));
    return;
  }
  await perform(t('Reading images…', '正在读取图片…'), async () => {
    const next = shots.slice();
    let pixels = next.reduce((n, s) => n + s.cv.width * s.cv.height, 0);
    for (const file of files) {
      const img = await decode(file);
      const w = next[0]?.cv.width || Math.min(2160, img.naturalWidth);
      const h = Math.round((img.naturalHeight * w) / img.naturalWidth);
      pixels += w * h;
      if (w < 32 || h < 32 || h > 16000 || pixels > MP || w * h > 16000000)
        throw Error(
          t(
            'Image too large or small. Use fewer images or scale them down.',
            '图片过大或过小，请减少数量或降低分辨率。',
          ),
        );
      const cv = canvas(w, h);
      draw(cv).drawImage(img, 0, 0, w, h);
      next.push(makeShot(cv, file.name));
      img.src = '';
      await tick();
    }
    await setShots(next);
  });
}
$('choose').onclick = $('append').onclick = () => $('files').click();
$('files').onchange = (e) => {
  const list = Array.from(e.target.files);
  e.target.value = '';
  importFiles(list);
};
document.addEventListener('paste', (e) => {
  if ($('dialog').open) return;
  const files = Array.from(e.clipboardData.files);
  if (files.length) {
    e.preventDefault();
    importFiles(files);
  }
});
document.addEventListener('dragover', (e) => {
  e.preventDefault();
  if (e.dataTransfer.types.includes('Files')) document.body.classList.add('dragging');
});
document.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) document.body.classList.remove('dragging');
});
document.addEventListener('drop', (e) => {
  e.preventDefault();
  document.body.classList.remove('dragging');
  if (!$('dialog').open) importFiles(Array.from(e.dataTransfer.files));
});
const warn = (j) => ['duplicate', 'ambiguous', 'unmatched', 'review'].includes(j.state);
function measure() {
  if (!shots.length) return;
  W = shots[0].cv.width - crop[2] - crop[3];
  H = 0;
  layout = shots.map((s, i) => {
    const start = (joins[i - 1]?.top || 0) + (i === 0 ? crop[0] : 0);
    const end = s.cv.height - (joins[i]?.bottom || 0) - (i === shots.length - 1 ? crop[1] : 0);
    const h = end - start,
      y = H;
    H += h;
    return { s, start, h, y };
  });
}
function renderList() {
  $('sourceHeading').textContent = t('Sources', '截图') + ' · ' + shots.length;
  $('list').replaceChildren();
  let dragging = null;
  shots.forEach((s, i) => {
    const row = node('div', 'item'),
      thumb = canvas(84, 122),
      meta = node('div'),
      tools = node('div', 'row');
    row.dataset.n = i;
    row.draggable = true;
    row.ondragstart = (e) => {
      dragging = i;
      e.dataTransfer.setData('text/plain', String(i));
    };
    row.ondrop = (e) => {
      if (dragging === null || e.dataTransfer.files.length) return;
      e.preventDefault();
      e.stopPropagation();
      move(dragging, i);
    };
    row.ondragend = () => (dragging = null);
    const h = Math.min(s.cv.height, (s.cv.width * 122) / 84);
    draw(thumb).drawImage(s.cv, 0, 0, s.cv.width, h, 0, 0, 84, (84 * h) / s.cv.width);
    thumb.onclick = () => {
      if (joins.length) focusSeam(Math.max(i - 1, 0));
    };
    const up = btn(t('Move earlier', '前移'), () => move(i, i - 1), '', 'up'),
      down = btn(t('Move later', '后移'), () => move(i, i + 1), '', 'down');
    up.disabled = !i;
    down.disabled = i === shots.length - 1;
    tools.append(
      up,
      down,
      btn(
        t('Remove', '删除'),
        () => (shots.length === 1 ? reset() : rearrange(shots.filter((x) => x !== s))),
        '',
        'close',
      ),
    );
    meta.append(
      node('span', 'name', i + 1 + ' · ' + s.name),
      node('small', '', s.cv.width + ' × ' + s.cv.height),
      tools,
    );
    row.append(thumb, meta);
    $('list').append(row);
  });
  for (const id of ['auto', 'stack', 'reverse']) $(id).disabled = shots.length < 2;
}
function move(from, to) {
  if (from === to) return;
  const next = shots.slice();
  next.splice(to, 0, next.splice(from, 1)[0]);
  rearrange(next);
}
function drawSlices() {
  const w = Math.min(W, 900);
  $('slices').replaceChildren();
  slices = [];
  for (const { s, y, start, h } of layout) {
    const cv = canvas(w, Math.max(1, Math.round((h * w) / W)));
    const ctx = draw(cv);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(s.cv, crop[2], start, W, h, 0, 0, cv.width, cv.height);
    cv.style.height = (100 * h) / H + '%';
    slices.push(cv);
    $('slices').append(cv);
  }
}
function resize() {
  if (!shots.length) return;
  const width = Math.round(Math.min(W, Math.max(160, $('viewport').clientWidth - 58), 560) * zoom);
  $('preview').style.width = width + 'px';
  $('slices').style.height = (width * H) / W + 'px';
}
function drawGuides() {
  $('seams').replaceChildren();
  $('seams').hidden = !guides || tab === 'mask';
  for (const [i, j] of joins.entries()) {
    const button = btn('', () => focusSeam(i), warn(j) ? 'alert' : '');
    button.style.top = (100 * layout[i + 1].y) / H + '%';
    button.append(node('span', '', (warn(j) ? '! ' : '') + (i + 1)));
    button.setAttribute('aria-label', t('Review seam ', '检查接缝 ') + (i + 1));
    $('seams').append(button);
  }
  $('guides').setAttribute('aria-pressed', String(guides && tab !== 'mask'));
}
function drawMasks() {
  const layer = $('masks');
  layer.replaceChildren();
  layer.classList.toggle('drawing', tab === 'mask' && paint);
  for (const r of covers) {
    const block = node('div');
    Object.assign(block.style, {
      left: (100 * r.x) / W + '%',
      top: (100 * r.y) / H + '%',
      width: (100 * r.w) / W + '%',
      height: (100 * r.h) / H + '%',
    });
    layer.append(block);
  }
}
function refresh() {
  measure();
  drawSlices();
  resize();
  drawGuides();
  drawMasks();
  $('summary').textContent =
    W +
    ' × ' +
    H +
    ' px' +
    (joins.length
      ? ' · ' + joins.reduce((n, j) => n + j.top + j.bottom, 0) + t(' px trimmed', ' px 已裁掉')
      : '');
}
function render() {
  renderList();
  refresh();
  panel();
  historyButtons();
}
function focusSeam(i) {
  active = i;
  tab = 'join';
  paint = false;
  guides = true;
  panel();
  drawGuides();
  drawMasks();
  const view = $('viewport');
  view.scrollTop = 25 + (layout[i + 1].y / H) * $('preview').offsetHeight - view.clientHeight / 2;
}
function zoomTo(z) {
  const view = $('viewport'),
    pos = (view.scrollTop + view.clientHeight / 2 - 25) / $('preview').offsetHeight;
  zoom = z;
  resize();
  view.scrollTop = pos * $('preview').offsetHeight + 25 - view.clientHeight / 2;
  view.scrollLeft = (view.scrollWidth - view.clientWidth) / 2;
}
$('plus').onclick = () => zoomTo(Math.min(4, zoom * 1.25));
$('minus').onclick = () => zoomTo(Math.max(0.3, zoom / 1.25));
$('fit').onclick = () => zoomTo(1);
$('guides').onclick = () => {
  guides = !guides;
  if (tab === 'mask') {
    tab = joins.length ? 'join' : 'crop';
    paint = false;
    panel();
    drawMasks();
  }
  drawGuides();
};
window.addEventListener('resize', resize);
for (const name of ['join', 'crop', 'mask'])
  $(name + 'Tab').onclick = () => {
    tab = name;
    paint = name === 'mask';
    panel();
    drawGuides();
    drawMasks();
  };
function control(label, value, max, change, anchor) {
  const section = node('label', 'control'),
    row = node('div', 'row');
  const range = node('input'),
    number = node('input');
  range.type = 'range';
  number.type = 'number';
  for (const el of [number, range]) {
    el.min = 0;
    el.max = max;
    el.step = 1;
    el.value = value;
    el.setAttribute('aria-label', label);
    el.disabled = !!covers.length;
  }
  let saved = false;
  function apply(v) {
    if (!saved) {
      remember();
      saved = true;
    }
    number.value = range.value = clamp(Math.round(Number(v) || 0), 0, max);
    const view = $('viewport'),
      prior = anchor();
    change(+number.value);
    refresh();
    view.scrollTop += anchor() - prior;
  }
  range.oninput = () => apply(range.value);
  range.onchange = () => panel();
  number.onchange = () => {
    apply(number.value);
    panel();
  };
  row.append(node('strong', '', label), number);
  section.append(row, range);
  return section;
}
const names = {
  matched: ['Matched', '已匹配'],
  review: ['Check alignment', '请检查'],
  duplicate: ['Possible duplicate', '疑似重复'],
  ambiguous: ['Multiple matches', '多个匹配'],
  unmatched: ['No clear overlap', '未找到可靠重叠'],
  manual: ['Manually adjusted', '手动调整'],
  stack: ['Stacked', '直接堆叠'],
};
function panel() {
  const p = $('panel');
  p.replaceChildren();
  for (const name of ['join', 'crop', 'mask'])
    $(name + 'Tab').setAttribute('aria-pressed', String(tab === name));
  for (const [i, row] of [...$('list').children].entries())
    row.classList.toggle('focus', tab === 'join' && (i === active || i === active + 1));
  if (covers.length && tab !== 'mask')
    p.append(node('p', 'warning', t('Remove covers to adjust layout.', '调整布局需先清除遮挡。')));
  if (tab === 'mask') {
    const toggle = btn(
      paint ? t('Pause drawing to scroll', '暂停绘制，滚动查看') : t('Draw a cover', '继续绘制'),
      () => {
        paint = !paint;
        panel();
        drawMasks();
      },
      'soft wide',
    );
    p.append(
      node('h3', '', t('Solid covers', '纯色遮挡') + ' · ' + covers.length),
      node(
        'p',
        'fine',
        t(
          'Drag over private information. Covers are flattened into the output. Check every page before sharing.',
          '拖动涂黑隐私区域。导出时遮挡将固定在像素上，分享前请逐页检查。',
        ),
      ),
      toggle,
    );
    if (covers.length) {
      const tools = node('div', 'pair');
      tools.append(
        btn(t('Remove last', '移除最后一个'), () => {
          remember();
          covers.pop();
          drawMasks();
          panel();
        }),
        btn(t('Clear covers', '清空遮挡'), () => {
          remember();
          covers = [];
          drawMasks();
          panel();
        }),
      );
      p.append(tools);
    }
    return;
  }
  if (tab === 'crop') {
    const labels = cn ? ['顶部', '底部', '左边', '右边'] : ['Top', 'Bottom', 'Left', 'Right'];
    const available = [layout[0].h - 4, layout.at(-1).h - 4, W - 24, W - 24];
    p.append(node('h3', '', t('Outer edges', '整体裁边')));
    labels.forEach((label, i) =>
      p.append(
        control(
          label + ' · px',
          crop[i],
          Math.max(0, crop[i] + available[i]),
          (v) => (crop[i] = v),
          () => (i === 0 ? 0 : $('preview').offsetHeight),
        ),
      ),
    );
    const resetCrop = btn(
      t('Reset crop', '恢复原始边缘'),
      () => {
        remember();
        crop = [0, 0, 0, 0];
        render();
      },
      'soft wide',
    );
    resetCrop.disabled = !!covers.length;
    p.append(resetCrop);
    return;
  }
  if (!joins.length) {
    p.append(
      node('h3', '', t('One image', '单张图片')),
      node(
        'p',
        'fine',
        t(
          'Add another shot to join them, or use Export to split this one.',
          '添加另一张图片进行拼接，或直接导出切片。',
        ),
      ),
    );
    return;
  }
  const j = joins[active],
    select = node('select');
  select.setAttribute('aria-label', t('Seam', '接缝'));
  joins.forEach((it, i) =>
    select.add(new Option(i + 1 + ' → ' + (i + 2) + '   ·   ' + t(...names[it.state]), i)),
  );
  select.value = active;
  select.onchange = () => focusSeam(+select.value);
  const issues = joins.filter(warn).length;
  p.append(
    node('h3', '', t('Review joins', '检查接缝') + ' · ' + joins.length),
    select,
    node('span', 'pill' + (warn(j) ? ' warn' : ''), t(...names[j.state])),
  );
  if (warn(j))
    p.append(
      node(
        'p',
        'warning',
        j.state === 'review'
          ? t(
              'A possible match was applied. Check for missing or repeated lines.',
              '已应用可能的匹配，请检查是否漏行或重复。',
            )
          : t(
              'Both edges were kept. Check the order or trim manually.',
              '保留了两张图的边缘。请检查顺序或手动裁剪。',
            ),
      ),
    );
  const anchor = () => (layout[active + 1].y / H) * $('preview').offsetHeight;
  for (const [key, index, label] of [
    ['bottom', active, t('Trim bottom', '裁掉底部')],
    ['top', active + 1, t('Trim top', '裁掉顶部')],
  ]) {
    p.append(
      control(
        '#' + (index + 1) + ' · ' + label,
        j[key],
        j[key] + layout[index].h - 4,
        (v) => {
          j[key] = v;
          j.state = 'manual';
        },
        anchor,
      ),
    );
  }
  const controls = node('div', 'pair');
  const keep = btn(t('Keep both', '保留两边'), () => {
    remember();
    j.bottom = j.top = 0;
    j.state = 'stack';
    render();
    focusSeam(active);
  });
  keep.disabled = !!covers.length;
  controls.append(keep);
  if (joins.length > 1)
    controls.append(btn(t('Next seam', '下一处'), () => focusSeam((active + 1) % joins.length)));
  p.append(
    controls,
    node(
      'p',
      'fine',
      t('Guides are hidden in exports. ', '导出时会隐藏接缝线。') +
        (issues
          ? t('Review flagged joins: ', '待确认的接缝数：') + issues
          : t('Check the preview before exporting.', '导出前请检查预览。')),
    ),
  );
}
const layer = $('masks');
let drag = null;
function point(e) {
  const r = layer.getBoundingClientRect();
  return {
    x: clamp(Math.round(((e.clientX - r.left) / r.width) * W), 0, W),
    y: clamp(Math.round(((e.clientY - r.top) / r.height) * H), 0, H),
  };
}
layer.onpointerdown = (e) => {
  if (!paint || drag || e.button !== 0) return;
  layer.setPointerCapture(e.pointerId);
  drag = { ...point(e), id: e.pointerId, prev: snapshot() };
  covers.push({ x: 0, y: 0, w: 0, h: 0 });
};
layer.onpointermove = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const { x, y } = point(e);
  covers[covers.length - 1] = {
    x: Math.min(x, drag.x),
    y: Math.min(y, drag.y),
    w: Math.abs(x - drag.x),
    h: Math.abs(y - drag.y),
  };
  drawMasks();
};
layer.onpointerup = layer.onpointercancel = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const last = covers.at(-1);
  if (e.type === 'pointercancel' || last.w < 2 || last.h < 2) covers.pop();
  else remember(drag.prev);
  drag = null;
  panel();
  drawMasks();
};
document.addEventListener('keydown', (e) => {
  if (drag || $('dialog').open || e.target.tagName === 'INPUT' || !shots.length) return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    (e.shiftKey ? $('redo') : $('undo')).click();
  }
});
function pagePlan(format, ratio) {
  if (format === 'png') return [0, H];
  const lines = new Float32Array(H);
  for (const { s, start, h, y } of layout) lines.set(s.info.detail.subarray(start, start + h), y);
  return SpliceMatch.breaks(lines, Math.max(1, Math.floor(W * (format === 'pdf' ? 842 / 595 : ratio))));
}
function renderPage(start, end, scale) {
  const w = Math.max(1, Math.round(W * scale)),
    h = Math.max(1, Math.round((end - start) * scale));
  const cv = canvas(w, h),
    ctx = draw(cv);
  const Y = (y) => Math.round(((y - start) * h) / (end - start));
  ctx.imageSmoothingQuality = 'high';
  for (const block of layout) {
    const a = Math.max(start, block.y),
      b = Math.min(end, block.y + block.h);
    if (b <= a || Y(b) <= Y(a)) continue;
    ctx.drawImage(block.s.cv, crop[2], block.start + a - block.y, W, b - a, 0, Y(a), w, Y(b) - Y(a));
  }
  ctx.fillStyle = '#10111a';
  for (const r of covers) {
    const x = Math.floor((r.x * w) / W),
      y = Math.floor(((r.y - start) * h) / (end - start));
    ctx.fillRect(
      x - 1,
      y - 1,
      Math.ceil(((r.x + r.w) * w) / W) - x + 2,
      Math.ceil(((r.y + r.h - start) * h) / (end - start)) - y + 2,
    );
  }
  return cv;
}
async function exportPages(format, plan, scale) {
  const pages = [];
  for (let i = 1; i < plan.length; i++) {
    $('activity').textContent = t('Rendering ', '正在导出 ') + i + ' / ' + (plan.length - 1);
    await tick();
    const cv = renderPage(plan[i - 1], plan[i], scale);
    const blob = await new Promise((resolve) =>
      cv.toBlob(resolve, format === 'pdf' ? 'image/jpeg' : 'image/png', 0.965),
    );
    if (!blob) throw Error(t('Export failed. Try smaller pages.', '导出失败，请改用较小的分页。'));
    if (format === 'png') {
      save(blob, 'ScrollSplice.png');
      cv.width = 1;
      return;
    }
    pages.push({ w: cv.width, h: cv.height, data: new Uint8Array(await blob.arrayBuffer()) });
    cv.width = 1;
  }
  save(format === 'pdf' ? Files.pdf(pages) : Files.zip(pages), 'ScrollSplice.' + format);
}
$('export').onclick = () => {
  const format = node('select'),
    ratio = node('select'),
    meta = node('p'),
    hint = node('p', 'fine'),
    status = node('p', 'warning');
  const pages = node('div', 'pages');
  pages.tabIndex = 0;
  pages.setAttribute('aria-label', t('Page previews', '分页预览'));
  format.id = 'format';
  ratio.id = 'ratio';
  format.setAttribute('aria-label', t('Format', '格式'));
  ratio.setAttribute('aria-label', t('Page ratio', '分页比例'));
  format.add(new Option(t('Long image · PNG', '完整长图 · PNG'), 'png'));
  format.add(new Option(t('Image set · ZIP of PNGs', '分段长图 · PNG 压缩包'), 'zip'));
  format.add(new Option(t('Document · A4 PDF', '分页文档 · A4 PDF'), 'pdf'));
  for (const [name, value] of [
    ['3 : 4', 4 / 3],
    ['9 : 16', 16 / 9],
    ['1 : 1', 1],
  ])
    ratio.add(new Option(t('Max page · ', '单页最大比例 · ') + name, value));
  let plan, scale;
  const download = btn(
    '',
    () => {
      const type = format.value;
      $('dialog').close();
      perform(t('Exporting…', '正在导出…'), () => exportPages(type, plan, scale));
    },
    'primary wide',
  );
  download.id = 'download';
  function update() {
    const type = format.value;
    ratio.hidden = type !== 'zip';
    plan = pagePlan(type, +ratio.value);
    const count = plan.length - 1;
    pages.replaceChildren();
    pages.hidden = type === 'png';
    if (type !== 'png' && count <= 300) {
      for (let i = 0; i < count; i++) {
        const frame = node('div', 'page');
        const h = plan[i + 1] - plan[i];
        const scale = Math.min(1, 220 / W);
        const thumb = renderPage(plan[i], plan[i + 1], scale);
        frame.append(thumb, node('small', '', String(i + 1) + ' · ' + h + ' px'));
        pages.append(frame);
      }
    }
    scale = type === 'png' ? Math.min(1, 15990 / H, Math.sqrt(15980000 / W / H)) : 1;
    meta.textContent =
      type === 'png'
        ? Math.round(W * scale) + ' × ' + Math.round(H * scale) + ' px'
        : count + t(' pages · ', ' 页 · ') + W + t(' px wide', ' px 宽');
    if (scale < 1)
      meta.textContent += t(
        ' · Reduced to fit the canvas. Use pages for full resolution.',
        ' · 已缩小以适应画布，可用分页保留原始拼接分辨率。',
      );
    const review = joins.filter(warn).length;
    status.hidden = !review;
    status.textContent =
      review +
      t(' uncertain joins. Check the seams before sharing.', ' 处接缝需要确认，请在分享前仔细查看。');
    hint.textContent =
      (type === 'png'
        ? ''
        : t('Breaks favor quiet rows but may cross text. ', '分页优先选择空白行，仍有可能截断文字。')) +
      t('Guides are omitted. Solid covers: ', '导出不包含接缝线。已应用遮挡数量：') +
      covers.length;
    download.textContent = t('Download ', '下载 ') + type.toUpperCase();
    download.disabled = count > 300;
    if (count > 300)
      hint.textContent = t(
        'More than 300 pages. Use a taller ratio or crop less.',
        '超过 300 页，请增大单页高度或减少裁剪。',
      );
  }
  format.onchange = ratio.onchange = update;
  update();
  modal(t('Export your scroll', '导出长图'), format, ratio, meta, pages, status, hint, download);
};
translate();
