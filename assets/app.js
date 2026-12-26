import { preview, dueAt, recall, MIN, DAY } from './fsrs.js';

/* ---------- données et mémoire ---------- */
const KEY = 'residanat.v1';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const main = $('#main');
const DEF = { cards: {}, qcm: {}, days: {}, exams: [], page: {}, settings: { ret: 0.9, fresh: 20, exam: '', theme: 'auto' } };
let S = load(), D, C = [], byId = {}, card = {}, quest = {}, leave = null;

function load() {
  let x = {};
  try { x = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* stockage illisible : on repart de zéro */ }
  return { ...structuredClone(DEF), ...x, settings: { ...DEF.settings, ...x.settings } };
}
let warned = false;
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { if (!warned) toast('Le navigateur refuse d’enregistrer ta progression (navigation privée ?).'); warned = true; }
}
addEventListener('storage', e => { if (e.key === KEY) { S = load(); badge(); } });

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const md = s => esc(s).replace(/ ([?!:;»%])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\d) (µm|mm|cm|mg|g|°C|j|h)\b/g, '$1\u00a0$2').replace(/\*\*\*(.+?)\*\*\*/g, '<b><em>$1</em></b>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/\n/g, '<br>');
const pl = (n, s, p = s + 's') => `${n} ${n > 1 ? p : s}`;
const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
const LET = 'ABCDE';
const dayKey = (t = Date.now()) => { const d = new Date(t - 4 * 36e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const today = () => S.days[dayKey()] ||= { rev: 0, fresh: 0, ok: 0, qcm: 0, qok: 0 };
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 3200); }

const isDue = (k, now = Date.now()) => S.cards[k.id] && S.cards[k.id].due <= now;
const dueCards = (list = Object.values(card)) => list.filter(k => isDue(k)).sort((a, b) => S.cards[a.id].due - S.cards[b.id].due);
const newLeft = () => Math.max(0, S.settings.fresh - (S.days[dayKey()]?.fresh || 0));
const newCards = (list = Object.values(card)) => list.filter(k => !S.cards[k.id]);
const mistakes = (list = Object.values(quest)) => list.filter(q => S.qcm[q.id] && !S.qcm[q.id].ok);
const queueSize = () => dueCards().length + Math.min(newLeft(), newCards().length);
function badge() { const n = dueCards().length, e = $('#due'); e.textContent = n; e.hidden = !n; }

const pic = (k, alt = '') => k ? `<button class="qimg" data-zoom="${k}" aria-label="Agrandir l’image"><img src="${D.img[k].src}" alt="${esc(alt)}"></button>` : '';

/* ---------- accueil ---------- */
function home() {
  const due = dueCards().length, n = queueSize(), hour = new Date().getHours();
  const started = C.find(c => c.qcm.some(q => !S.qcm[q.id]) || c.cards.some(k => !S.cards[k.id])) || C[0];
  const left = S.settings.exam ? Math.ceil((new Date(S.settings.exam + 'T00:00') - Date.now()) / DAY) : null;
  const first = !Object.keys(S.cards).length && !Object.keys(S.qcm).length;
  const day = Math.floor(Date.now() / DAY), pool = C.filter(c => D.img[c.thumb]), f = [0, 5, 10].map(k => pool[(day + k) % pool.length]);
  const lens = (c, k) => `<a class="lens l${k} ${c.fam}" href="#/cours/${c.id}" aria-label="${esc(c.title)}"><img src="${D.img[c.thumb].src}" alt=""><span>${esc(c.title)}</span></a>`;
  const seenC = Object.keys(S.cards).filter(k => card[k]).length, okQ = Object.values(quest).filter(q => S.qcm[q.id]?.ok).length;
  main.innerHTML = `
  <section class="hero"><div class="say">
    <h1>${hour >= 18 || hour < 4 ? 'Bonsoir' : 'Bonjour'} Rayane</h1>
    <p class="lead">${first ? 'Commence par le premier cours, fais ses QCM, puis laisse les flashcards te le rappeler au bon moment.'
      : n ? `<b>${pl(n, 'carte')}</b> pour aujourd’hui${due && n > due ? ` : ${pl(due, 'révision')} et ${pl(n - due, 'nouvelle')}` : due ? ' à réviser' : ', toutes nouvelles'}.` : 'Révisions du jour terminées. Avance dans le parcours ou fais un examen blanc.'}
      ${left > 0 ? ` Concours dans <b>${pl(left, 'jour')}</b>.` : left === 0 ? ' C’est le jour du concours. Bon courage !' : ''}</p>
    <div class="row">${first ? '' : n ? `<a class="btn go" href="#/revision">Réviser ${pl(n, 'carte')}</a>` : ''}
      <a class="btn ${first || !n ? 'go' : ''}" href="#/cours/${started.id}">${first ? 'Commencer' : 'Continuer'} : ${esc(started.title)}</a></div>
    ${first ? '' : `<div class="sum">${ring(seenC, Object.keys(card).length, 'cartes apprises')}${ring(okQ, Object.keys(quest).length, 'QCM réussis', 'e')}</div>`}
  </div><div class="lenses">${f.map(lens).join('')}</div></section>
  ${D.parts.map(p => `<section class="part"><h2>${esc(p.name)}</h2>${p.groups.map(g => `<div class="group ${g.courses[0].fam}"><h3>${esc(g.name)}</h3><ol class="tiles">${g.courses.map(row).join('')}</ol></div>`).join('')}</section>`).join('')}
  <p class="mut" style="margin-top:40px"><a href="#/credits">Sources et crédits des images</a></p>`;
}
const ring = (v, t, l, e = '') => `<div class="ring ${e}"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18"/><circle cx="22" cy="22" r="18" pathLength="100" stroke-dasharray="${t ? 100 * v / t : 0} 100"/></svg><p><b class="num">${v}<small>/${t}</small></b>${l}</p></div>`;
function row(c) {
  const q = c.qcm.filter(q => S.qcm[q.id]?.ok).length, k = c.cards.filter(k => S.cards[k.id]).length, d = dueCards(c.cards).length;
  const m = (l, v, t) => `<span class="meter"><span>${l}</span><span class="bar"><i style="width:${pct(v, t)}%"></i></span><span class="num">${v}/${t}</span></span>`;
  return `<li><a class="tile" href="#/cours/${c.id}"><span class="shot">${D.img[c.thumb] ? `<img src="${D.img[c.thumb].src}" alt="" loading="lazy">` : ''}${d ? `<em>${d} à réviser</em>` : ''}</span><span class="txt"><b>${c.n}. ${esc(c.title)}</b><small>${esc(c.sub)}</small><span class="meters">${m('QCM', q, c.qcm.length)}${m('Cartes', k, c.cards.length)}</span></span></a></li>`;
}

/* ---------- cours ---------- */
function course(id, tab = 'pdf', arg) {
  const c = byId[id]; if (!c) return go('#/');
  const t = (k, l) => `<a href="#/cours/${id}/${k}"${k === tab ? ' aria-current="page"' : ''}>${l}</a>`;
  const prev = C[c.n - 2], next = C[c.n];
  document.body.dataset.fam = c.fam;
  main.innerHTML = `<div class="chead">${D.img[c.thumb] ? `<img src="${D.img[c.thumb].src}" alt="">` : ''}<div><p>${esc(c.part)}, ${esc(c.group.toLowerCase())}</p><h1>${esc(c.title)}</h1><p>${esc(c.sub)}</p></div></div>
  <nav class="tabs" aria-label="Sections du cours">${t('pdf', c.fiche ? 'Fiche' : 'Cours')}${t('qcm', `QCM (${c.qcm.length})`)}${t('cartes', `Flashcards (${c.cards.length})`)}</nav>
  <div id="tab"></div>
  <div class="foot">${prev ? `<a class="btn sm" href="#/cours/${prev.id}">← ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a class="btn sm" href="#/cours/${next.id}">${esc(next.title)} →</a>` : ''}</div>`;
  document.title = c.title + ' · Résidanat Pharmacie';
  const box = $('#tab');
  if (tab === 'qcm') qcmMenu(c, box); else if (tab === 'cartes') cardMenu(c, box); else pdf(c, box, +arg || 0);
}

/* ---------- lecteur PDF ---------- */
let lib;
const pdfjs = () => lib ||= import('../vendor/pdfjs/pdf.min.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href; return m; });
async function pdf(c, box, want) {
  const url = `cours/${c.id}.pdf`;
  box.innerHTML = `${c.fiche ? '<p class="note">Le fichier du cours reçu était vide. Cette fiche de synthèse le remplace en attendant le vrai cours.</p>' : ''}
  <div class="pbar"><label>Page <input type="number" id="pn" min="1" value="1" inputmode="numeric"> <span id="pt" class="mut num"></span></label>
  <button class="btn sm" id="zo" aria-label="Réduire">−</button><button class="btn sm" id="zi" aria-label="Agrandir">+</button>
  <a class="btn sm op" href="${url}" target="_blank" rel="noopener">Ouvrir</a><a class="btn sm" href="${url}" download="${esc(c.title)}.pdf">Télécharger</a></div>
  <div class="pages"><p class="loading">Ouverture du cours…</p></div>`;
  const wrap = $('.pages', box), pn = $('#pn', box); let doc, dead = false, io, rs; const cleanup = [];
  leave = () => { dead = true; io?.disconnect(); cleanup.forEach(f => f()); rs?.destroy?.(); };
  try {
    const L = await pdfjs(), base = new URL('../vendor/pdfjs/', import.meta.url).href;
    if (dead) return;
    rs = L.getDocument({ url, standardFontDataUrl: base + 'standard_fonts/', wasmUrl: base + 'wasm/' });
    doc = await rs.promise;
  } catch (e) {
    if (!dead) { console.error(e); wrap.innerHTML = `<p class="loading">Le lecteur n’a pas pu ouvrir ce cours. <a href="${url}">Ouvre le PDF directement</a>.</p>`; }
    return;
  }
  if (dead) return;
  $('#pt', box).textContent = '/ ' + doc.numPages; pn.max = doc.numPages;
  let zoom = 1, cur = 1; const P = [];
  wrap.innerHTML = '';
  const p1 = await doc.getPage(1), v1 = p1.getViewport({ scale: 1 });
  if (dead) return;
  for (let i = 1; i <= doc.numPages; i++) { const e = document.createElement('div'); e.className = 'pg'; e.dataset.n = i; e.ratio = v1.height / v1.width; wrap.append(e); P.push(e); }
  const width = () => Math.min(wrap.clientWidth - 28, 980) * zoom;
  const size = () => { const w = width(); wrap.style.justifyItems = zoom > 1 ? 'start' : 'center'; P.forEach(e => { e.style.width = w + 'px'; e.style.height = w * e.ratio + 'px'; }); };
  const draw = async e => {
    if (e.busy || dead) return; const w = Math.round(width()); if (e.done === w) return; e.busy = true;
    try {
      const p = await doc.getPage(+e.dataset.n), v = p.getViewport({ scale: 1 }); e.ratio = v.height / v.width; e.style.height = w * e.ratio + 'px';
      const cv = document.createElement('canvas'), k = Math.min(w * Math.min(devicePixelRatio || 1, 2), 2600) / v.width, vp = p.getViewport({ scale: k });
      cv.width = vp.width; cv.height = vp.height; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `Page ${e.dataset.n}`);
      await p.render({ canvas: cv, canvasContext: cv.getContext('2d'), viewport: vp }).promise;
      if (!dead) { e.replaceChildren(cv); e.done = w; }
    } catch (x) { if (!dead) console.error(x); }
    e.busy = false; if (!dead && e.near && e.done !== Math.round(width())) draw(e);
  };
  size();
  io = new IntersectionObserver(es => es.forEach(x => { x.target.near = x.isIntersecting; if (x.isIntersecting) draw(x.target); else if (x.target.done) { x.target.replaceChildren(); x.target.done = 0; } }), { rootMargin: '900px 0px' });
  P.forEach(e => io.observe(e));
  const jump = n => { const e = P[Math.min(Math.max(n | 0, 1), P.length) - 1]; scrollTo({ top: e.getBoundingClientRect().top + scrollY - 135 }); };
  const onS = () => { const y = innerHeight * .35; const e = P.findLast(e => e.getBoundingClientRect().top < y) || P[0]; if (+e.dataset.n !== cur) { cur = +e.dataset.n; if (document.activeElement !== pn) pn.value = cur; S.page[c.id] = cur; save(); } };
  let rt; const onR = () => { clearTimeout(rt); rt = setTimeout(() => { if (P[0].offsetWidth !== Math.round(width())) { size(); P.filter(e => e.near).forEach(draw); } }, 150); };
  addEventListener('scroll', onS, { passive: true }); addEventListener('resize', onR);
  cleanup.push(() => removeEventListener('scroll', onS), () => removeEventListener('resize', onR));
  pn.onchange = () => { jump(+pn.value); pn.blur(); };
  const setZ = z => { const k = cur; zoom = Math.min(3, Math.max(.5, z)); size(); jump(k); P.filter(e => e.near).forEach(draw); };
  $('#zi', box).onclick = () => setZ(zoom * 1.25); $('#zo', box).onclick = () => setZ(zoom / 1.25);
  const start = want || S.page[c.id]; if (start > 1) jump(start);
}

/* ---------- QCM ---------- */
function qcmMenu(c, box) {
  const done = c.qcm.filter(q => S.qcm[q.id]), bad = mistakes(c.qcm), rest = c.qcm.filter(q => !S.qcm[q.id]);
  const run = (l) => quiz(l, box, () => qcmMenu(c, box));
  if (!done.length) return run(c.qcm);
  box.innerHTML = `<div class="quiz"><div class="figs"><div><b class="num">${pts(total(done.map(last)))}/${done.length}</b>${done.length > 1 ? 'points' : 'point'} à la dernière tentative</div><div><b class="num">${done.length - bad.length}</b>QCM entièrement ${done.length - bad.length > 1 ? 'justes' : 'juste'}</div></div><p class="mut" style="margin-top:14px">${RULE}</p>
  <div class="row" style="margin-top:22px">${rest.length ? `<button class="btn go" data-r="rest">Continuer (${pl(rest.length, 'QCM', 'QCM')})</button>` : ''}
  ${bad.length ? `<button class="btn ${rest.length ? '' : 'go'}" data-r="bad">Revoir mes erreurs (${bad.length})</button>` : ''}
  <button class="btn" data-r="all">Refaire les ${c.qcm.length} QCM</button></div></div>`;
  $$('[data-r]', box).forEach(b => b.onclick = () => run({ rest, bad, all: c.qcm }[b.dataset.r]));
}
/* barème : 1 point par QCM, partagé entre les propositions justes ; une seule fausse cochée donne 0 */
const score = (q, a) => q.p.some((p, i) => !p[1] && a.has(i)) ? 0 : a.size / q.p.filter(p => p[1]).length;
const pts = x => (Math.round(x * 100) / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
const total = l => l.reduce((a, b) => a + b, 0);
const cls = x => x === 1 ? 'ok' : x ? 'half' : 'ko';
const RULE = 'Chaque QCM vaut 1 point, partagé entre ses propositions justes : 1 trouvée sur 3 donne 0,33. Une seule proposition fausse cochée donne 0.';
function record(q, s) { const x = S.qcm[q.id] || { n: 0 }; S.qcm[q.id] = { ok: +(s === 1), s, n: x.n + 1, t: Date.now() }; const d = today(); d.qcm++; d.qok += s; }
const last = q => S.qcm[q.id].s ?? S.qcm[q.id].ok;   // les anciennes réponses n’ont que ok
const optsDone = (q, a) => `<div class="opts">${q.p.map((p, i) => {
  const s = a.has(i), k = p[1] ? 't' : s ? 'bad' : '';
  const tag = p[1] ? (s ? 'Juste, bien vu' : 'Juste, tu l’as oubliée') : s ? 'Fausse, tu l’as cochée' : '';
  return `<div class="opt ${k}"><i>${LET[i]}</i><span>${md(p[0])}${p[2] ? `<small>${md(p[2])}</small>` : ''}${tag ? `<em class="tag">${tag}</em>` : ''}</span></div>`;
}).join('')}</div>`;
const why = (q, a, s) => { const n = q.p.filter(p => p[1]).length; return s === 1 ? 'Tout est juste.' : s ? `${a.size} ${a.size > 1 ? 'justes' : 'juste'} sur ${n}, aucune fausse.` : a.size ? 'Une proposition fausse cochée annule le point.' : 'Sans réponse.'; };
const expl = q => `<div class="expl"><p>${md(q.e)}</p>${q.pg ? `<p style="margin-top:6px"><a href="#/cours/${q.c}/pdf/${q.pg}" target="_blank" rel="noopener">Voir la page ${q.pg} du cours</a></p>` : ''}</div>`;

function quiz(list, box, back) {
  const R = list.map(() => ({ a: new Set(), ok: null })); let i = 0;
  const draw = (focus) => {
    const q = list[i], r = R[i], done = r.ok !== null, last = R.every(x => x.ok !== null);
    box.innerHTML = `<div class="quiz"><div class="dots">${R.map((x, j) => `<button data-j="${j}" class="${x.ok === null ? '' : cls(x.ok)}"${j === i ? ' aria-current="step"' : ''} aria-label="Question ${j + 1}${x.ok === null ? '' : `, ${pts(x.ok)} point`}">${j + 1}</button>`).join('')}</div>
    <article class="q">${list.some(x => x.c !== q.c) ? `<p class="mut">${esc(byId[q.c].title)}</p>` : ''}<h2 tabindex="-1">${md(q.q)}</h2>${done ? '' : '<p class="mut">Une ou plusieurs réponses justes.</p>'}${pic(q.img, 'Image de la question')}
    ${done ? optsDone(q, r.a) : `<div class="opts">${q.p.map((p, k) => `<button class="opt" data-k="${k}" aria-pressed="${r.a.has(k)}"><i>${LET[k]}</i><span>${md(p[0])}</span></button>`).join('')}</div>`}
    ${done ? `<p class="verdict ${cls(r.ok)}" role="status"><b class="num">${pts(r.ok)}/1</b> : ${why(q, r.a, r.ok)} Réponse : ${q.p.map((p, k) => p[1] ? LET[k] : '').join('')}</p>${expl(q)}` : ''}</article>
    <div class="end"><button class="btn" id="pv"${i ? '' : ' disabled'}>Précédent</button>
    ${done ? `<button class="btn go" id="nx">${last ? 'Voir le résultat' : 'Suivant'}</button>` : `<span class="row"><button class="btn" id="sk">Passer</button><button class="btn go" id="ck"${r.a.size ? '' : ' disabled'}>Valider</button></span>`}</div>
    <p class="keys"><kbd>A</kbd>–<kbd>E</kbd> pour cocher, <kbd>Entrée</kbd> pour valider</p></div>`;
    $$('.dots button', box).forEach(b => b.onclick = () => { i = +b.dataset.j; draw(1); });
    $$('button.opt', box).forEach(b => b.onclick = () => tick(+b.dataset.k));
    $('#pv', box).onclick = () => { i--; draw(1); };
    if ($('#nx', box)) $('#nx', box).onclick = nextQ; if ($('#sk', box)) $('#sk', box).onclick = () => nextQ(); if ($('#ck', box)) $('#ck', box).onclick = check;
    if (focus) { $('.q h2', box).focus({ preventScroll: true }); const y = box.getBoundingClientRect().top + scrollY - 90; if (scrollY > y) scrollTo({ top: y }); }
  };
  const tick = k => { const a = R[i].a; if (R[i].ok !== null || k >= list[i].p.length) return; a.has(k) ? a.delete(k) : a.add(k); $$('button.opt', box)[k].setAttribute('aria-pressed', a.has(k)); $('#ck', box).disabled = !a.size; };
  const check = () => { const r = R[i]; if (!r.a.size || r.ok !== null) return; r.ok = score(list[i], r.a); record(list[i], r.ok); save(); draw(); $('.verdict', box).scrollIntoView({ block: 'nearest' }); };
  const nextQ = () => {
    if (R.every(x => x.ok !== null)) return finish();
    for (let k = 1; k <= R.length; k++) { const j = (i + k) % R.length; if (R[j].ok === null) { i = j; break; } } draw(1);
  };
  const finish = () => {
    off(); const n = total(R.map(x => x.ok)), bad = list.filter((q, j) => R[j].ok < 1);
    box.innerHTML = `<div class="quiz"><p class="score num">${pts(n)}/${list.length}</p><p class="mut" style="margin:10px 0 22px">${bad.length ? `${pl(bad.length, 'QCM incomplet ou faux', 'QCM incomplets ou faux')}. Relis les explications, puis refais-les.` : 'Tout est juste.'}</p>
    <div class="row">${bad.length ? '<button class="btn go" id="rb">Refaire mes erreurs</button>' : ''}<button class="btn" id="bk">Terminer</button></div></div>`;
    if (bad.length) $('#rb', box).onclick = () => quiz(bad, box, back); $('#bk', box).onclick = back; scrollTo({ top: 0 });
  };
  const key = e => {
    if (skipKey(e)) return; const k = LET.indexOf(e.key.toUpperCase());
    if (k >= 0 && e.key.length === 1) tick(k); else if (/^[1-5]$/.test(e.key)) tick(+e.key - 1);
    else if (e.key === 'Enter' && !e.target.closest('button,a')) R[i].ok === null ? check() : nextQ();
  };
  const off = keys(key); draw();
}
const skipKey = e => e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input,select,textarea') || $('#zoom').open;
function keys(f) { leave?.(); document.addEventListener('keydown', f); const off = () => document.removeEventListener('keydown', f); leave = off; return off; }

/* ---------- flashcards ---------- */
const fmt = i => i < 0.9 ? (i * 1440 < 60 ? Math.max(1, Math.round(i * 1440)) + ' min' : Math.round(i * 24) + ' h') : i < 31 ? Math.round(i) + ' j' : i < 365 ? (i / 30.4).toFixed(1).replace('.0', '').replace('.', ',') + ' mois' : (i / 365).toFixed(1).replace('.0', '').replace('.', ',') + (i >= 730 ? ' ans' : ' an');
function cardMenu(c, box) {
  document.body.classList.remove('focus');
  const due = dueCards(c.cards), fresh = newCards(c.cards), n = due.length + fresh.length;
  const next = c.cards.map(k => S.cards[k.id]?.due).filter(Boolean).sort((a, b) => a - b)[0];
  box.innerHTML = `<div class="row">${n ? `<button class="btn go" id="st">Étudier ${pl(n, 'carte')}</button>` : `<p>Tout est à jour. Prochaine carte ${next ? when(next) : ''}.</p>`}
  <span class="mut">${pl(due.length, 'à réviser', 'à réviser')}, ${pl(fresh.length, 'nouvelle')}</span></div>
  <div class="galh"><h3>Toutes les cartes</h3><label class="row"><input type="checkbox" id="gi"> Avec image</label></div><div class="gal">${c.cards.map(k => { const x = S.cards[k.id]; return `<details${k.fi || k.bi ? '' : ' data-t'}><summary>${k.fi ? `<img src="${D.img[k.fi].src}" alt="" loading="lazy">` : ''}${md(k.f)}</summary><p>${md(k.b)}</p>${k.bi ? pic(k.bi) : ''}<small>${x ? `Rappel estimé ${Math.round(100 * recall(Math.max(0, Date.now() - x.last) / DAY, x))} %, prochaine ${when(x.due)}` : 'Pas encore étudiée'}</small></details>`; }).join('')}</div>`;
  $('#gi', box).onchange = e => $$('.gal [data-t]', box).forEach(x => x.hidden = e.target.checked);
  if (n) $('#st', box).onclick = () => session([...due, ...fresh], box, () => cardMenu(c, box));
}
function when(t) {
  const m = (t - Date.now()) / 6e4; if (m <= 1) return 'maintenant'; if (m < 60) return `dans ${Math.round(m)} min`;
  const d = Math.round((new Date(dayKey(t)) - new Date(dayKey())) / DAY); return d <= 0 ? 'plus tard aujourd’hui' : d === 1 ? 'demain' : `dans ${d} jours`;
}
function review() {
  const due = dueCards(), fresh = newCards().slice(0, newLeft());
  main.innerHTML = '<h1 class="skip">Réviser</h1><div id="tab"></div>';
  session([...due, ...fresh], $('#tab'), null);
}
function session(queue, box, back) {
  const total = queue.length; let learn = [], cur, open, shown = null, P, undo = null, done = 0, good = 0, timer;
  const pick = () => { const now = Date.now(); learn.sort((a, b) => a.due - b.due);
    if (learn[0]?.due <= now) return learn.shift().k; if (queue.length) return queue.shift();
    const j = learn.findIndex(x => x.again); return j < 0 ? null : learn.splice(j, 1)[0].k; };   // en fin de séance, seules les cartes ratées reviennent en avance
  const next = () => { cur = pick(); open = false; cur ? draw() : end(); };
  const draw = () => {
    const k = cur, c = byId[k.c]; P = preview(S.cards[k.id], Date.now(), S.settings.ret);
    const cnt = `<span class="cnt num"><span><b>${queue.length + (learn.some(x => x.k === k) ? 0 : 1)}</b> à voir</span>${learn.length ? `<span><b>${learn.length}</b> à consolider</span>` : ''}</span>`;
    const left = queue.length + learn.length + (learn.some(x => x.k === k) ? 0 : 1), enter = shown !== k; shown = k;
    box.innerHTML = `<div class="sess ${c.fam}"><div class="sbar" role="progressbar" aria-label="Avancement de la séance" aria-valuenow="${pct(done, done + left)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct(done, done + left)}%"></i></div><div class="shead">${cnt}<span class="row">${undo ? '<button class="btn sm" id="un">Annuler</button>' : ''}${back ? '<button class="btn sm" id="qt">Quitter</button>' : ''}</span></div>
    <div class="fc${k.fi ? ' pic' : ''}${enter ? ' enter' : ''}"><p class="src">${esc(c.title)}${S.cards[k.id] ? '' : ' · nouvelle'}</p>${pic(k.fi, 'Image à identifier')}<div class="tx"><p class="q">${md(k.f)}</p>${open ? `<div class="a" role="status"><p>${md(k.b)}</p>${k.bi !== k.fi ? pic(k.bi, 'Illustration de la réponse') : ''}</div>` : ''}</div></div>
    <div class="act">${open ? `<div class="grades">${['À revoir', 'Difficile', 'Correct', 'Facile'].map((l, i) => `<button class="g${i + 1}" data-g="${i + 1}">${l}<small class="num">${fmt(P[i].i)}</small></button>`).join('')}</div><p class="keys"><kbd>1</kbd> à <kbd>4</kbd> pour noter, <kbd>Z</kbd> pour annuler</p>`
      : '<button class="btn go show" id="sh">Voir la réponse</button><p class="keys"><kbd>Espace</kbd> pour retourner la carte</p>'}</div></div>`;
    if ($('#sh', box)) { $('#sh', box).onclick = flip; $('#sh', box).focus({ preventScroll: true }); }
    $$('[data-g]', box).forEach(b => b.onclick = () => grade(+b.dataset.g));
    if ($('#un', box)) $('#un', box).onclick = back1; if ($('#qt', box)) $('#qt', box).onclick = () => { off(); back(); };
  };
  const flip = () => { open = true; draw(); const a = $('.act', box).getBoundingClientRect(), f = $('.fc .a', box).getBoundingClientRect(); if (f.bottom > a.top) scrollBy({ top: Math.min(f.bottom - a.top + 14, f.top - 90) }); };
  const grade = g => {
    const now = Date.now(), old = S.cards[cur.id], dk = dayKey(); today();
    undo = { k: cur, old, day: { ...S.days[dk] }, dk, queue: [...queue], learn: [...learn], done, good };
    const { m, i } = preview(old, now, S.settings.ret)[g - 1], due = dueAt(now, i);
    S.cards[cur.id] = { ...m, last: now, due, n: (old?.n || 0) + 1, l: (old?.l || 0) + (g === 1 && old ? 1 : 0) };
    const d = today(); if (old) { d.rev++; if (g > 1) d.ok++; } else d.fresh++;
    done++; if (g > 1) good++; if (i < 20 * MIN) learn.push({ k: cur, due, again: g < 3 });
    save(); badge(); scrollTo({ top: 0 }); next();
  };
  const back1 = () => {
    if (!undo) return; clearInterval(timer); const u = undo; undo = null; u.old ? S.cards[u.k.id] = u.old : delete S.cards[u.k.id]; S.days[u.dk] = u.day;
    ({ queue, learn, done, good } = u); cur = u.k; open = false; save(); badge(); draw();
  };
  const end = () => {
    const more = newCards().length, dueNow = dueCards().length;
    box.innerHTML = `<div class="sess"><h2 style="font-size:2rem">${total ? 'Séance terminée' : 'Rien à réviser pour l’instant'}</h2>
    <p class="mut" style="margin:12px 0 22px">${total ? `${pl(done, 'réponse')}, dont ${pct(good, done)} % sues. ` : ''}${!total && !Object.keys(S.cards).length ? 'Augmente le nombre de nouvelles cartes par jour dans Progrès.' : dueNow ? '' : 'Les cartes reviendront juste avant que tu les oublies.'}</p>
    <div class="row">${back ? '<button class="btn go" id="bk">Retour au cours</button>' : `${more ? `<button class="btn" id="mo">Apprendre ${Math.min(10, more)} cartes de plus</button>` : ''}<a class="btn go" href="#/">Voir le parcours</a>`}${undo ? '<button class="btn" id="un">Annuler la dernière</button>' : ''}</div></div>`;
    if ($('#bk', box)) $('#bk', box).onclick = () => { off(); back(); };
    if ($('#mo', box)) $('#mo', box).onclick = () => session([...dueCards(), ...newCards().slice(0, 10)], box, null);
    if ($('#un', box)) $('#un', box).onclick = back1;
  };
  const key = e => {
    if (skipKey(e)) return;
    if (e.key.toLowerCase() === 'z') return back1(); if (!cur) return;
    if (!open && (e.key === ' ' || e.key === 'Enter') && !e.target.closest('a,button:not(#sh)')) { e.preventDefault(); if (!e.repeat) flip(); }
    else if (open && /^[1-4]$/.test(e.key)) grade(+e.key);
    else if (open && e.key === ' ' && !e.target.closest('a,button')) { e.preventDefault(); if (!e.repeat) grade(3); }
  };
  const off = keys(key); document.body.classList.add('focus'); next();
}

/* ---------- examen blanc ---------- */
function exam() {
  const bad = mistakes().length;
  main.innerHTML = `<h1>Examen blanc</h1><p class="mut" style="margin:12px 0 26px;max-width:40em">QCM tirés au hasard, sans correction pendant l’épreuve. ${RULE}</p>
  <form id="ef"><h3>Cours au programme</h3><div class="checks">${C.map(c => `<label><input type="checkbox" name="c" value="${c.id}" checked>${esc(c.title)}</label>`).join('')}</div>
  <div class="row" style="margin-bottom:24px"><label>Questions <select name="n"><option>20</option><option selected>40</option><option>60</option><option>100</option></select></label>
  <label>Temps par question <select name="t"><option value="60">1 min</option><option value="90" selected>1 min 30</option><option value="120">2 min</option><option value="0">sans limite</option></select></label></div>
  <div class="row"><button class="btn go">Commencer</button><button type="button" class="btn" id="al">Tout décocher</button></div></form>
  ${bad ? `<section class="sect"><h2>Mes erreurs</h2><p class="mut">${pl(bad, 'QCM incomplet ou faux', 'QCM incomplets ou faux')} à la dernière tentative, tous cours confondus.</p><p style="margin-top:14px"><button class="btn" id="er">Les refaire</button></p></section>` : ''}
  ${S.exams.length ? `<section class="sect"><h2>Résultats</h2><ul>${S.exams.slice(-8).reverse().map(e => `<li>${new Date(e.t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} : <b class="num">${pts(e.ok)}/${e.n}</b> (${pct(e.ok, e.n)} %) en ${Math.max(1, Math.round(e.s / 60))} min</li>`).join('')}</ul></section>` : ''}`;
  $('#al').onclick = e => { const b = $$('[name=c]'), on = !b.some(x => x.checked); b.forEach(x => x.checked = on); e.target.textContent = on ? 'Tout décocher' : 'Tout cocher'; };
  if (bad) $('#er').onclick = () => { main.innerHTML = '<div id="tab"></div>'; quiz(shuffle(mistakes()), $('#tab'), exam); };
  $('#ef').onsubmit = e => {
    e.preventDefault(); const f = new FormData(e.target), pool = f.getAll('c').flatMap(id => byId[id].qcm); if (!pool.length) return toast('Choisis au moins un cours.');
    const L = shuffle(pool).slice(0, +f.get('n')); sit(L, +f.get('t') * L.length);
  };
}
function sit(L, secs) {
  const A = L.map(() => new Set()), t0 = Date.now(); let i = 0, tick, sure = false;
  const draw = () => {
    const q = L[i], left = A.filter(a => !a.size).length;
    main.innerHTML = `<div class="quiz"><div class="shead"><span class="num">${left ? pl(left, 'question') + ' sans réponse' : 'Tout est rempli'}</span><span class="timer num" id="tm" role="timer"></span></div>
    <div class="dots">${A.map((a, j) => `<button data-j="${j}" class="${a.size ? 'sel' : ''}"${j === i ? ' aria-current="step"' : ''} aria-label="Question ${j + 1}${a.size ? ', répondue' : ''}">${j + 1}</button>`).join('')}</div>
    <article class="q"><h2 tabindex="-1">${md(q.q)}</h2><p class="mut">Une ou plusieurs réponses justes.</p>${pic(q.img, 'Image de la question')}<div class="opts">${q.p.map((p, k) => `<button class="opt" data-k="${k}" aria-pressed="${A[i].has(k)}"><i>${LET[k]}</i><span>${md(p[0])}</span></button>`).join('')}</div></article>
    <div class="end"><button class="btn" id="pv"${i ? '' : ' disabled'}>Précédent</button><span class="row"><button class="btn ${i === L.length - 1 ? 'go' : ''}" id="fin">${sure ? `Confirmer (${left} sans réponse)` : 'Terminer'}</button>${i < L.length - 1 ? '<button class="btn go" id="nx">Suivant</button>' : ''}</span></div></div>`;
    $$('.dots button').forEach(b => b.onclick = () => mv(+b.dataset.j)); $$('button.opt').forEach(b => b.onclick = () => tk(+b.dataset.k));
    $('#pv').onclick = () => mv(i - 1); if ($('#nx')) $('#nx').onclick = () => mv(i + 1);
    $('#fin').onclick = () => { if (left && !sure) { sure = true; draw(); } else finish(); }; clock();
  };
  const mv = j => { if (j < 0 || j >= L.length) return; i = j; sure = false; draw(); $('.q h2').focus({ preventScroll: true }); scrollTo({ top: 0 }); };
  const tk = k => { const a = A[i]; a.has(k) ? a.delete(k) : a.add(k); $$('button.opt')[k].setAttribute('aria-pressed', a.has(k)); $$('.dots button')[i].classList.toggle('sel', a.size > 0); const n = A.filter(a => !a.size).length; $('.shead span').textContent = n ? pl(n, 'question') + ' sans réponse' : 'Tout est rempli'; };
  const clock = () => { const s = secs ? Math.max(0, Math.round(secs - (Date.now() - t0) / 1000)) : Math.round((Date.now() - t0) / 1000), e = $('#tm'); if (e) { e.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; e.classList.toggle('low', !!secs && s < 60); } if (secs && !s) { toast('Temps écoulé.'); finish(); } };
  const finish = () => {
    leave?.(); leave = null; const ok = L.map((q, j) => score(q, A[j])), n = total(ok);
    L.forEach((q, j) => { if (A[j].size) record(q, ok[j]); }); S.exams.push({ t: Date.now(), n: L.length, ok: n, s: Math.min(secs || 1e9, Math.round((Date.now() - t0) / 1000)) }); save();
    const per = C.map(c => [c, L.map((q, j) => q.c === c.id ? ok[j] : null).filter(x => x !== null)]).filter(x => x[1].length).map(([c, r]) => [c, total(r), r.length]).sort((a, b) => a[1] / a[2] - b[1] / b[2]);
    main.innerHTML = `<div class="quiz"><p class="score num">${pts(n)}/${L.length}</p><p class="mut" style="margin:10px 0 20px">${pct(n, L.length)} % en ${Math.max(1, Math.round((Date.now() - t0) / 6e4))} min</p>
    <div class="row"><a class="btn go" href="#/examen" id="ag">Nouvel examen</a><label class="row" style="margin-left:6px"><input type="checkbox" id="ob"> Erreurs seulement</label></div>
    <section class="sect"><h2>Par cours</h2>${per.map(([c, a, b]) => `<div class="meter" style="grid-template-columns:minmax(120px,210px) 1fr 66px;margin:7px 0"><a href="#/cours/${c.id}">${esc(c.title)}</a><span class="bar"><i style="width:${pct(a, b)}%"></i></span><span class="num">${pts(a)}/${b}</span></div>`).join('')}</section>
    <section class="sect"><h2>Correction</h2>${L.map((q, j) => `<article class="q cor" data-ok="${+(ok[j] === 1)}" style="margin:26px 0"><p class="verdict ${cls(ok[j])}">${j + 1}. <b class="num">${pts(ok[j])}/1</b> : ${why(q, A[j], ok[j])}</p><h2>${md(q.q)}</h2>${pic(q.img, 'Image de la question')}${optsDone(q, A[j])}${expl(q)}</article>`).join('')}</section></div>`;
    $('#ag').onclick = e => { e.preventDefault(); exam(); scrollTo({ top: 0 }); }; $('#ob').onchange = e => $$('.cor').forEach(x => x.hidden = e.target.checked && x.dataset.ok === '1'); scrollTo({ top: 0 });
  };
  const off = keys(e => { if (skipKey(e)) return; const k = LET.indexOf(e.key.toUpperCase()); if (k >= 0 && e.key.length === 1) tk(k); else if (e.key === 'ArrowRight') mv(i + 1); else if (e.key === 'ArrowLeft') mv(i - 1); });
  const bu = e => e.preventDefault(); addEventListener('beforeunload', bu);
  tick = setInterval(clock, 500); leave = () => { off(); clearInterval(tick); removeEventListener('beforeunload', bu); }; draw();
}

/* ---------- progrès et réglages ---------- */
function progress() {
  const now = Date.now(), ds = Object.values(S.days), sum = k => ds.reduce((a, d) => a + (d[k] || 0), 0), seen = Object.keys(S.cards).filter(k => card[k]);
  const mem = seen.length ? seen.reduce((a, k) => a + recall(Math.max(0, now - S.cards[k].last) / DAY, S.cards[k]), 0) / seen.length : 0;
  let streak = 0; for (let t = now; ; t -= DAY) { const d = S.days[dayKey(t)]; if (d && d.rev + d.fresh + d.qcm) streak++; else if (t !== now) break; }
  const F = Array.from({ length: 8 }, (_, i) => { const k = dayKey(now + i * DAY); return [i ? new Date(now + i * DAY - 144e5).toLocaleDateString('fr-FR', { weekday: 'short' }) : 'auj.', seen.filter(x => { const q = dayKey(S.cards[x].due); return i ? q === k : q <= k; }).length]; });
  const wd = (new Date(now - 144e5).getDay() + 6) % 7, heat = Array.from({ length: 105 + wd + 1 }, (_, i) => { const t = now - (105 + wd - i) * DAY, d = S.days[dayKey(t)], n = d ? d.rev + d.fresh + d.qcm : 0; return `<i data-v="${n ? n < 15 ? 1 : n < 40 ? 2 : n < 80 ? 3 : 4 : 0}" title="${new Date(t - 144e5).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} : ${n}"></i>`; }).join('');
  const mx = Math.max(1, ...F.map(f => f[1])), s = S.settings;
  main.innerHTML = `<h1>Progrès</h1>
  <section class="sect"><div class="figs num"><div><b>${pl(streak, 'jour')}</b>d’affilée</div><div><b>${seen.length}/${Object.keys(card).length}</b>cartes apprises</div><div><b>${seen.length ? Math.round(mem * 100) + ' %' : '–'}</b>de rappel estimé</div><div><b>${sum('rev') ? pct(sum('ok'), sum('rev')) + ' %' : '–'}</b>de révisions réussies</div><div><b>${sum('qcm') ? pct(sum('qok'), sum('qcm')) + ' %' : '–'}</b>des points aux QCM</div></div></section>
  <section class="sect"><h2>Régularité</h2><div class="heat" role="img" aria-label="Activité des 16 dernières semaines">${heat}</div><p class="mut" style="margin-top:10px">16 dernières semaines, une case par jour. Plus elle est foncée, plus tu as travaillé.</p></section>
  <section class="sect"><h2>Révisions à venir</h2>${seen.length ? `<div class="chart">${F.map(([l, n]) => `<div><i style="height:${Math.round(82 * n / mx)}%"><span class="num">${n || ''}</span></i>${l}</div>`).join('')}</div>` : '<p class="mut">Le calendrier apparaîtra après tes premières flashcards.</p>'}</section>
  <section class="sect"><h2>Réglages</h2>
   <label class="field"><span>Date du concours<small>Pour afficher le compte à rebours</small></span><input type="date" data-s="exam" value="${esc(s.exam)}"></label>
   <label class="field"><span>Nouvelles cartes par jour<small>Dans « Réviser ». Les cours restent libres.</small></span><input type="number" min="0" max="200" data-s="fresh" value="${s.fresh}"></label>
   <label class="field"><span>Rappel visé<small>Plus il est haut, plus les cartes reviennent souvent.</small></span><select data-s="ret">${[.8, .85, .9, .92, .95].map(r => `<option value="${r}"${r === s.ret ? ' selected' : ''}>${Math.round(r * 100)} %</option>`).join('')}</select></label>
   <label class="field"><span>Apparence</span><select data-s="theme">${[['auto', 'Automatique'], ['light', 'Claire'], ['dark', 'Sombre']].map(([v, l]) => `<option value="${v}"${v === s.theme ? ' selected' : ''}>${l}</option>`).join('')}</select></label></section>
  <section class="sect"><h2>Sauvegarde</h2><p class="mut" style="max-width:40em;margin-bottom:14px">Ta progression reste dans ce navigateur. Exporte-la pour la garder ou la passer sur un autre appareil.</p>
   <div class="row"><button class="btn" id="ex">Exporter</button><button class="btn" id="im">Importer</button><input type="file" id="fi" accept=".json,application/json" hidden></div></section>
  <section class="sect"><h2>Comment les cartes sont planifiées</h2><p class="mut" style="max-width:42em">Le site utilise FSRS-7, la version la plus récente publiée de l’algorithme FSRS. Il suit ta mémoire de chaque carte à court et à long terme, et la ramène quand ta probabilité de t’en souvenir descend au rappel visé.</p></section>`;
  $$('[data-s]').forEach(e => e.onchange = () => { const k = e.dataset.s; let v = e.value; if (k === 'fresh') { v = Math.min(200, Math.max(0, Math.round(+v) || 0)); e.value = v; } if (k === 'ret') v = +v; S.settings[k] = v; save(); if (k === 'theme') theme(); toast('Réglage enregistré.'); });
  $('#ex').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = `residanat-${dayKey()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); };
  $('#im').onclick = () => $('#fi').click();
  $('#fi').onchange = async e => { const f = e.target.files[0]; if (!f) return; e.target.value = '';
    try { const x = JSON.parse(await f.text()); if (!x || typeof x.cards !== 'object' || typeof x.qcm !== 'object') throw 0;
      const n = Object.keys(x.cards).length; if (!confirm(`Remplacer la progression de cet appareil par celle du fichier (${pl(n, 'carte')}) ?`)) return;
      localStorage.setItem(KEY, JSON.stringify(x)); S = load(); theme(); badge(); progress(); toast('Progression importée.'); } catch { toast('Ce fichier n’est pas une sauvegarde du site.'); } };
}
function theme() { const t = S.settings.theme; t === 'auto' ? delete document.documentElement.dataset.theme : document.documentElement.dataset.theme = t; }

function credits() {
  const I = Object.values(D.img), w = I.filter(i => i.page);
  main.innerHTML = `<h1>Sources et crédits</h1><section class="sect"><h2>Cours</h2><p style="max-width:44em">Les cours appartiennent à leurs auteurs, les enseignants qui les ont rédigés, et sont réunis ici pour réviser. Les QCM et les flashcards ont été rédigés à partir de ces cours : en cas de doute, le cours fait foi. ${I.length - w.length} images viennent directement des cours.</p></section>
  <section class="sect"><h2>Images de Wikimedia Commons</h2><ul class="cred">${w.map(i => `<li><a href="${esc(i.page)}" target="_blank" rel="noopener">${esc(i.title)}</a>, ${esc(i.by || 'auteur non précisé')}, ${esc(i.lic)}</li>`).join('')}</ul><p class="mut" style="margin-top:12px">Images redimensionnées.</p></section>
  <section class="sect"><h2>Logiciels</h2><p>Planification FSRS-7 (open-spaced-repetition). Lecteur PDF.js (Mozilla, Apache 2.0). Polices Bricolage Grotesque et Atkinson Hyperlegible (OFL).</p></section>`;
}

/* ---------- navigation ---------- */
const go = h => { location.hash = h; };
function route(e) {
  const [v = '', a, b, d] = location.hash.replace(/^#\/?/, '').split('/');
  leave?.(); leave = null; delete document.body.dataset.fam; document.body.classList.remove('focus'); document.title = 'Résidanat Pharmacie · Rayane';
  ({ cours: () => course(a, b, d), revision: review, examen: exam, progres: progress, credits }[v] || home)();
  $$('[data-nav]').forEach(n => { const on = n.dataset.nav === (v === 'cours' || v === '' ? 'home' : v); on ? n.setAttribute('aria-current', 'page') : n.removeAttribute('aria-current'); });
  badge(); if (!d) scrollTo({ top: 0 }); if (e) main.focus({ preventScroll: true });
}
const Z = $('#zoom');
document.addEventListener('click', e => { const b = e.target.closest('[data-zoom]'); if (!b) return; const i = D.img[b.dataset.zoom]; $('img', Z).src = i.src; $('p', Z).innerHTML = i.page ? `<a href="${esc(i.page)}" target="_blank" rel="noopener">Wikimedia Commons</a>, ${esc(i.by || '')} ${esc(i.lic)}` : 'Image extraite du cours'; Z.showModal(); });
Z.onclick = e => { if (!e.target.closest('a')) Z.close(); };

try {
  D = await (await fetch('data.json?v=3')).json();
  let fam = 0;
  D.parts.forEach(p => p.groups.forEach(g => { const fm = 'f' + (g.fam ?? fam++ % 5); g.courses.forEach(c => { c.fam = fm; c.n = C.push(c); c.part = p.name; c.group = g.name; byId[c.id] = c; c.qcm.forEach(q => { q.c = c.id; quest[q.id] = q; }); c.cards.forEach(k => { k.c = c.id; card[k.id] = k; }); }); }));
  addEventListener('hashchange', route); route();
} catch (e) { console.error(e); main.innerHTML = '<p class="loading">Le contenu n’a pas pu se charger. Vérifie ta connexion, puis recharge la page.</p>'; }
