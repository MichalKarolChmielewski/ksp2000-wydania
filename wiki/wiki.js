// KSP 2000 Wiki: wyszukiwarka z podpowiedziami, wyniki, podświetlanie, spis treści, powiększanie zrzutów
(function () {
  const IDX = window.KSP_INDEX || [];
  const fold = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
  const escH = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  IDX.forEach((e) => { e.ft = fold(e.t); e.fx = fold(e.x); e.fk = fold(e.k); });
  // wynik: każde słowo musi wystąpić (początek wyrazu w tytule waży najwięcej)
  function find(q, max) {
    const words = fold(q).split(/[^a-z0-9]+/).filter((w) => w.length > 0);
    if (!words.length) return [];
    const res = [];
    for (const e of IDX) {
      let s = 0, ok = true;
      for (const w of words) {
        const re = new RegExp('(^|[^a-z0-9])' + w);
        if (re.test(e.ft)) s += e.ft.startsWith(w) ? 12 : 8;
        else if (e.ft.includes(w)) s += 5;
        else if (re.test(e.fx)) s += 2;
        else if (e.fx.includes(w) || e.fk.includes(w)) s += 1;
        else { ok = false; break; }
      }
      if (ok) res.push({ e, s: s + (e.k === 'Rozdział' ? 1 : 0) });
    }
    return res.sort((a, b) => b.s - a.s).slice(0, max).map((r) => r.e);
  }
  function mark(text, q) {
    const words = fold(q).split(/[^a-z0-9]+/).filter(Boolean);
    if (!words.length) return escH(text);
    const f = fold(text); let out = '', i = 0;
    const hits = [];
    words.forEach((w) => { let p = f.indexOf(w); while (p >= 0) { hits.push([p, p + w.length]); p = f.indexOf(w, p + w.length); } });
    hits.sort((a, b) => a[0] - b[0]);
    for (const [a, b] of hits) { if (a < i) continue; out += escH(text.slice(i, a)) + '<mark>' + escH(text.slice(a, b)) + '</mark>'; i = b; }
    return out + escH(text.slice(i));
  }
  function snippet(x, q) {
    const w = fold(q).split(/[^a-z0-9]+/).filter(Boolean)[0] || '', p = Math.max(0, fold(x).indexOf(w) - 60);
    const s = (p ? '…' : '') + x.slice(p, p + 200) + (x.length > p + 200 ? '…' : '');
    return mark(s, q);
  }
  const link = (e, q) => e.u.replace('#', '?hl=' + encodeURIComponent(q) + '#').replace(/^([^?#]+)$/, '$1?hl=' + encodeURIComponent(q));

  // podpowiedzi w ramce Szukaj
  const q = document.getElementById('q'), box = document.getElementById('podpowiedzi');
  let act = -1, cur = [];
  function show() {
    cur = find(q.value, 8); act = -1;
    if (!q.value.trim()) { box.hidden = true; return; }
    box.innerHTML = cur.length ? cur.map((e, i) => '<li role="option" data-i="' + i + '">' + mark(e.t, q.value) + '<small>' + escH(e.k) + '</small></li>').join('')
      + '<li data-i="all"><i>Wszystkie wyniki dla „' + escH(q.value) + '” »</i></li>' : '<li data-i="all"><i>Nic nie znaleziono – szukaj w treści »</i></li>';
    box.hidden = false;
  }
  function go(i) { if (i === 'all' || i < 0 || !cur[i]) location.href = 'szukaj.html?q=' + encodeURIComponent(q.value); else location.href = link(cur[i], q.value); }
  if (q) {
    q.addEventListener('input', show);
    q.addEventListener('keydown', (e) => {
      const li = box.querySelectorAll('li');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); act = Math.max(-1, Math.min(li.length - 1, act + (e.key === 'ArrowDown' ? 1 : -1))); li.forEach((x, i) => x.classList.toggle('akt', i === act)); }
      else if (e.key === 'Enter' && act >= 0) { e.preventDefault(); go(li[act].dataset.i === 'all' ? 'all' : +li[act].dataset.i); }
      else if (e.key === 'Escape') { box.hidden = true; q.blur(); }
    });
    box.addEventListener('mousedown', (e) => { const li = e.target.closest('li'); if (li) { e.preventDefault(); go(li.dataset.i === 'all' ? 'all' : +li.dataset.i); } });
    q.addEventListener('blur', () => setTimeout(() => { box.hidden = true; }, 150));
  }
  document.addEventListener('keydown', (e) => { if (e.key === '/' && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); q && q.focus(); } });

  const params = new URLSearchParams(location.search);
  // strona wyników
  if (document.body.dataset.strona === 'szukaj') {
    const qq = params.get('q') || '', out = document.getElementById('wyniki'), q2 = document.getElementById('q2');
    q2.value = qq; if (q) q.value = qq; document.title = (qq ? qq + ' – ' : '') + 'Szukaj – KSP 2000 Wiki';
    if (qq) {
      const r = find(qq, 200);
      out.innerHTML = '<p>Znaleziono <b>' + r.length + '</b> ' + (r.length === 1 ? 'wynik' : r.length % 10 >= 2 && r.length % 10 <= 4 && (r.length % 100 < 10 || r.length % 100 > 20) ? 'wyniki' : 'wyników') + ' dla „<b>' + escH(qq) + '</b>”.</p>'
        + r.map((e) => '<div class="wynik"><a href="' + link(e, qq) + '">' + mark(e.t, qq) + '</a> <span class="gdzie">— ' + escH(e.k) + '</span><p>' + snippet(e.x, qq) + '</p></div>').join('')
        + (r.length ? '' : '<p>Spróbuj innego słowa – np. nazwy klawisza z konsoli, „nagrywanie”, „tempo”, „eksport”.</p>');
    }
  }
  // podświetlenie szukanych słów po przejściu z wyszukiwarki
  const hl = params.get('hl');
  if (hl) {
    const words = fold(hl).split(/[^a-z0-9]+/).filter((w) => w.length > 1);
    const walk = document.createTreeWalker(document.getElementById('tresc'), NodeFilter.SHOW_TEXT);
    const nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
    nodes.forEach((n) => {
      if (n.parentElement.closest('footer,script,.pn')) return;
      const f = fold(n.data); if (!words.some((w) => f.includes(w))) return;
      const span = document.createElement('span'); span.innerHTML = mark(n.data, hl); n.replaceWith(span);
    });
    if (!location.hash) { const m = document.querySelector('#tresc mark'); if (m) m.scrollIntoView({ block: 'center' }); }
  }
  // spis treści [ukryj] / [pokaż]
  document.querySelectorAll('.tocprz').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); const t = a.closest('.toc'); t.classList.toggle('zwin'); a.textContent = t.classList.contains('zwin') ? 'pokaż' : 'ukryj'; }));
  // menu na telefonie
  const menu = document.getElementById('menu');
  if (menu) menu.addEventListener('click', () => { const k = document.getElementById('kolumna'); k.classList.toggle('otwarte'); menu.setAttribute('aria-expanded', k.classList.contains('otwarte')); });
  // losowa strona
  const los = document.getElementById('losowa');
  if (los) los.addEventListener('click', (e) => { e.preventDefault(); const p = [...new Set(IDX.map((x) => x.u.split('#')[0]))]; location.href = p[Math.floor(Math.random() * p.length)]; });
  // powiększanie zrzutów
  const lb = document.getElementById('lightbox');
  document.querySelectorAll('a.powieksz').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault(); lb.querySelector('img').src = a.getAttribute('href'); lb.querySelector('p').textContent = (a.closest('figure').querySelector('figcaption').textContent || '').replace('⊕', ''); lb.hidden = false;
  }));
  if (lb) { lb.addEventListener('click', () => { lb.hidden = true; }); document.addEventListener('keydown', (e) => { if (e.key === 'Escape') lb.hidden = true; }); }
})();
