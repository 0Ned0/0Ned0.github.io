/* Variante A+B : le portrait d'Eden en nuage de points, derrière des portes de baie.
   Intro (≈ 2,35 s, une fois par visite) :
     0,0 s  le scellé jaune apparaît sur la jointure des portes
     0,4 s  les portes s'ouvrent ; derrière, les points dispersés se rassemblent
     1,45 s une ligne jaune balaie le portrait ; chaque étiquette s'allume à son passage
   Ensuite : la souris repousse les points (ressort) et décale les étiquettes (profondeur) ;
   au défilement, le nuage se disperse et les étiquettes montent plus vite que la page. */
(() => {
  const html = document.documentElement;
  const hero = document.querySelector('.hero-a');
  const canvas = hero && hero.querySelector('.nuage');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sourisFine = matchMedia('(pointer: fine)').matches;
  const CLE = hero.dataset.cle || 'intro-vue';
  const jouerIntro = html.classList.contains('intro');

  const BLANC = 'rgb(227,230,226)';
  const SIGNAL = '#f2b705';
  const ALPHAS = [0.3, 0.45, 0.6, 0.78, 0.96];
  const DEBUT_VOL = 0.45, DUREE_VOL = 0.9, DEBUT_SCAN = 1.45, DUREE_SCAN = 0.5, FIN_SCAN = 0.86;

  let W = 0, H = 0, DPR = 1, n = 0, cols = 0, rows = 0;
  let U, V, L, Z, S, HX, HY, X, Y, VX, VY, RX, RY, DX, DY, DEL, ordre;
  let debuts = [0, 0, 0, 0, 0, 0];
  const boite = { x: 0, y: 0, w: 0, h: 0 };
  const souris = { x: -1e4, y: -1e4, nx: 0, ny: 0, px: 0, py: 0, t: 0 };
  let dispersion = 0, raf = 0, enVue = true, t0 = 0, scanY = -1;
  let phase = jouerIntro ? 'attente' : 'repos';
  let tl = null;
  const scene = hero.querySelector('.hero-a__scene');
  const etiquettes = scene ? [...scene.querySelectorAll('li')] : [];
  const portes = document.querySelector('.portes');

  const img = new Image();
  img.src = canvas.dataset.src;
  img.decode().then(echantillonner).catch(secours);

  function secours() {
    hero.classList.add('hero-a--secours');
    terminer();
  }

  /* ---------- Échantillonnage de la photo détourée ---------- */
  function echantillonner() {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    cols = innerWidth < 768 ? 125 : 230;
    rows = Math.round((cols * ih) / iw);
    const off = document.createElement('canvas');
    off.width = cols; off.height = rows;
    const o = off.getContext('2d', { willReadFrequently: true });
    o.drawImage(img, 0, 0, cols, rows);
    const d = o.getImageData(0, 0, cols, rows).data;
    const lum = new Float32Array(cols * rows), alp = new Float32Array(cols * rows);
    for (let i = 0; i < cols * rows; i++) {
      lum[i] = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
      alp[i] = d[i * 4 + 3] / 255;
    }
    const pts = [];
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i, a = alp[k];
        if (a < 0.5) continue;
        const l = lum[k];
        const kr = i + 1 < cols ? k + 1 : k, kd = j + 1 < rows ? k + cols : k;
        const grad = Math.abs(l - lum[kr]) + Math.abs(l - lum[kd]);
        const bord = Math.abs(a - alp[kr]) + Math.abs(a - alp[kd]);
        const u = i / cols, v = j / rows;
        let p = 0.09 + 0.85 * Math.pow(l, 1.25) + 2 * grad + 1.2 * bord;
        if (v > 0.68) p *= Math.max(0, 1 - (v - 0.68) / 0.32); // fondu en bas
        if (u > 0.9) p *= Math.max(0, 1 - (u - 0.9) / 0.1);    // la photo est coupée à droite
        if (Math.random() < Math.min(0.95, p)) {
          pts.push([u + (Math.random() - 0.5) / cols, v + (Math.random() - 0.5) / rows, Math.min(1, l + grad)]);
        }
      }
    }
    // mélange puis plafond (performances)
    for (let i = pts.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [pts[i], pts[j]] = [pts[j], pts[i]]; }
    const max = innerWidth < 768 ? 3800 : 10500;
    if (pts.length > max) pts.length = max;
    pts.sort((a, b) => a[2] - b[2]);

    n = pts.length;
    const F = () => new Float32Array(n);
    U = F(); V = F(); L = F(); Z = F(); S = F(); HX = F(); HY = F(); X = F(); Y = F();
    VX = F(); VY = F(); RX = F(); RY = F(); DX = F(); DY = F(); DEL = F();
    debuts = [0, 0, 0, 0, 0, n];
    for (let i = 0; i < n; i++) {
      const [u, v, l] = pts[i];
      U[i] = u; V[i] = v; L[i] = l;
      const dist = Math.hypot(u - 0.62, (v - 0.36) * 0.9);   // centre du visage
      Z[i] = Math.max(0.1, 1 - dist * 1.9) * 0.75 + l * 0.25;
      RX[i] = Math.random(); RY[i] = Math.random();
      DX[i] = (Math.random() - 0.5) * 1.1; DY[i] = -0.15 - Math.random() * 0.85;
      DEL[i] = v * 0.2 + Math.random() * 0.12;
    }
    for (let b = 1; b < 5; b++) {
      const seuil = b / 5;
      let q = debuts[b - 1];
      while (q < n && L[q] < seuil) q++;
      debuts[b] = q;
    }
    disposer();
    hero.classList.add('hero-a--pret');
    if (jouerIntro && !reduit) lancerIntro();
    else { phase = 'repos'; reveiller(); }
  }

  /* ---------- Mise en place selon la taille de l'écran ---------- */
  function disposer() {
    const r = hero.getBoundingClientRect();
    W = r.width; H = r.height;
    DPR = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    const ratio = img.naturalWidth / img.naturalHeight;
    if (W < 768) {
      boite.h = Math.min(H * 0.56, (W * 1.1) / ratio);
      boite.w = boite.h * ratio;
      boite.x = (W - boite.w) / 2 + W * 0.06;
      boite.y = 56;
    } else {
      boite.h = H * 0.92;
      boite.w = boite.h * ratio;
      boite.x = Math.min(W * 0.71 - boite.w / 2, W - boite.w * 0.97);
      boite.y = H - boite.h;
    }
    if (scene) {
      scene.style.left = boite.x + 'px'; scene.style.top = boite.y + 'px';
      scene.style.width = boite.w + 'px'; scene.style.height = boite.h + 'px';
    }
    const cellule = boite.w / cols;
    for (let i = 0; i < n; i++) {
      HX[i] = boite.x + U[i] * boite.w;
      HY[i] = boite.y + V[i] * boite.h;
      S[i] = cellule * (0.32 + 0.4 * L[i]);
      if (phase === 'repos') { X[i] = HX[i]; Y[i] = HY[i]; }
    }
    placerEtiquettes();
    reveiller();
  }

  /* ---------- Les étiquettes ne masquent jamais le texte ----------
     Sur les fenêtres moyennes, le portrait déborde sur la colonne de texte : une
     étiquette qui tomberait sur le texte ou hors de l'écran est décalée à droite du
     texte ; s'il n'y a pas la place, elle est masquée (et retirée du parcours clavier).
     La marge tient compte du décalage de profondeur au mouvement de la souris. */
  function placerEtiquettes() {
    const col = hero.querySelector('.hero-a__colonne');
    if (!scene || !col) return;
    const zones = [];
    const tw = document.createTreeWalker(col, NodeFilter.SHOW_TEXT);
    while (tw.nextNode()) {
      const noeud = tw.currentNode;
      if (!noeud.textContent.trim()) continue;
      // pendant l'intro, le nom est décalé vers le bas dans sa ligne : on prend la ligne
      const ligne = noeud.parentElement.closest('.ligne');
      const lr = ligne && ligne.getBoundingClientRect();
      const rg = document.createRange();
      rg.selectNodeContents(noeud);
      for (const r of rg.getClientRects()) {
        zones.push(lr ? { left: r.left, right: r.right, top: lr.top, bottom: lr.bottom } : r);
      }
    }
    col.querySelectorAll('.btn').forEach((b) => zones.push(b.getBoundingClientRect()));
    const bord = 8;
    etiquettes.forEach((li) => {
      li.style.marginLeft = '';
      li.style.visibility = '';
      if (li.offsetParent === null) return; // masquée par la feuille de style (mobile)
      const k = parseFloat(li.dataset.profondeur || '1');
      const mx = 10 + (sourisFine ? 20 * k : 0), my = 6 + (sourisFine ? 12 * k : 0);
      const gene = (r) => zones.filter((z) => r.left < z.right + mx && z.left - mx < r.right && r.top < z.bottom + my && z.top - my < r.bottom);
      const r = li.querySelector('.etiquette').getBoundingClientRect();
      let dx = 0;
      const g = gene(r);
      if (g.length) dx = Math.max(...g.map((z) => z.right)) + mx - r.left;
      if (r.left + dx < bord) dx = bord - r.left;
      if (r.right + dx > W - bord) dx = W - bord - r.right;
      const r2 = { left: r.left + dx, right: r.right + dx, top: r.top, bottom: r.bottom };
      if (r2.left < 0 || gene(r2).length) { li.style.visibility = 'hidden'; return; }
      if (Math.abs(dx) > 0.5) li.style.marginLeft = dx + 'px';
    });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (n) placerEtiquettes(); });

  /* ---------- Boucle de rendu ---------- */
  function rendu(ts) {
    raf = 0;
    const t = (ts - t0) / 1000;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    let energie = 0;
    if (phase === 'intro') {
      for (let i = 0; i < n; i++) {
        const l = Math.min(1, Math.max(0, (t - DEBUT_VOL - DEL[i]) / DUREE_VOL));
        const e = 1 - Math.pow(1 - l, 4);
        const sx = RX[i] * W, sy = RY[i] * H;
        X[i] = sx + (HX[i] - sx) * e;
        Y[i] = sy + (HY[i] - sy) * e;
      }
      scanY = t >= DEBUT_SCAN ? boite.y + Math.min(1, (t - DEBUT_SCAN) / DUREE_SCAN) * boite.h * FIN_SCAN : -1;
      if (t >= DEBUT_SCAN + DUREE_SCAN) { phase = 'repos'; scanY = -1; }
      energie = 1e9;
    } else if (phase === 'repos') {
      const cx = souris.nx * 16, cy = souris.ny * 10;
      souris.px += (cx - souris.px) * 0.07;
      souris.py += (cy - souris.py) * 0.07;
      energie += (Math.abs(cx - souris.px) + Math.abs(cy - souris.py)) * n;
      const R = 80, R2 = R * R, dsp = dispersion;
      const mx = souris.x, my = souris.y;
      for (let i = 0; i < n; i++) {
        const tx = HX[i] + souris.px * Z[i] + DX[i] * dsp * W * 0.55;
        const ty = HY[i] + souris.py * Z[i] + DY[i] * dsp * H * 0.9;
        let vx = VX[i] + (tx - X[i]) * 0.05;
        let vy = VY[i] + (ty - Y[i]) * 0.05;
        const dx = X[i] - mx, dy = Y[i] - my, d2 = dx * dx + dy * dy;
        if (d2 < R2) {
          const dd = Math.sqrt(d2) || 1, f = (1 - dd / R) * 2.2;
          vx += (dx / dd) * f; vy += (dy / dd) * f;
        }
        vx *= 0.86; vy *= 0.86;
        X[i] += vx; Y[i] += vy; VX[i] = vx; VY[i] = vy;
        energie += Math.abs(vx) + Math.abs(vy);
      }
    }

    const apparition = phase === 'intro' ? Math.min(1, Math.max(0, (t - DEBUT_VOL) / 0.3)) : 1;
    const fondu = 1 - dispersion * 0.85;
    ctx.fillStyle = BLANC;
    for (let b = 0; b < 5; b++) {
      ctx.globalAlpha = ALPHAS[b] * apparition * fondu;
      for (let i = debuts[b]; i < debuts[b + 1]; i++) {
        const s = S[i];
        ctx.fillRect(X[i] - s / 2, Y[i] - s / 2, s, s);
      }
    }
    if (scanY > 0) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = SIGNAL;
      for (let i = 0; i < n; i++) {
        if (Math.abs(Y[i] - scanY) < 9) { const s = S[i] * 1.3; ctx.fillRect(X[i] - s / 2, Y[i] - s / 2, s, s); }
      }
      const g = ctx.createLinearGradient(0, scanY - 70, 0, scanY);
      g.addColorStop(0, 'rgba(242,183,5,0)');
      g.addColorStop(1, 'rgba(242,183,5,0.14)');
      ctx.fillStyle = g;
      ctx.fillRect(boite.x - 24, scanY - 70, boite.w + 48, 70);
      ctx.fillStyle = SIGNAL;
      ctx.fillRect(boite.x - 24, scanY, boite.w + 48, 1.5);
    }
    ctx.globalAlpha = 1;

    const actif = phase === 'intro' || energie / Math.max(1, n) > 0.003 || performance.now() - souris.t < 500;
    if (enVue && actif && !reduit) raf = requestAnimationFrame(rendu);
  }

  function reveiller() {
    if (!raf && n && enVue) raf = requestAnimationFrame(rendu);
  }

  /* ---------- Intro ---------- */
  function lancerIntro() {
    phase = 'intro';
    t0 = performance.now();
    reveiller();
    if (!window.gsap) { setTimeout(terminer, (DEBUT_SCAN + DUREE_SCAN) * 1000); return; }
    tl = gsap.timeline({ onComplete: terminer });
    tl.fromTo('.sceau', { scale: 1.35, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(2.4)' }, 0.02)
      .to('.porte--g', { xPercent: -101, duration: 0.8, ease: 'power4.inOut' }, 0.4)
      .to('.porte--d', { xPercent: 101, duration: 0.8, ease: 'power4.inOut' }, 0.4)
      .fromTo('.hero-a__nom .ligne__in', { yPercent: 112, y: 0 }, { yPercent: 0, y: 0, duration: 0.85, ease: 'expo.out', stagger: 0.09 }, 1.05)
      .fromTo('.entete', { opacity: 0, y: -12 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out', clearProps: 'transform' }, 1.25)
      .fromTo('.hero-a .apparait', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.07 }, 1.35);
    // Chaque étiquette s'allume quand la ligne de scan atteint sa hauteur
    const course = boite.h * FIN_SCAN;
    etiquettes.forEach((li) => {
      if (li.offsetParent === null) return; // masquée (mobile)
      const y = li.offsetTop + li.offsetHeight / 2;
      const quand = DEBUT_SCAN + Math.min(1, Math.max(0, y / course)) * DUREE_SCAN;
      tl.fromTo(li.querySelector('.etiquette'),
        { opacity: 0, y: -22, scale: 0.8 },
        { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: 'back.out(2.2)', clearProps: 'transform' }, quand);
    });
  }

  function terminer() {
    try { sessionStorage.setItem(CLE, '1'); } catch (e) { /* navigation privée */ }
    html.classList.remove('intro');
    if (portes) portes.hidden = true;
  }

  function passer() {
    if (!html.classList.contains('intro')) return;
    if (tl) tl.progress(1);
    if (phase !== 'repos') {
      phase = 'repos'; scanY = -1;
      for (let i = 0; i < n; i++) { X[i] = HX[i]; Y[i] = HY[i]; VX[i] = 0; VY[i] = 0; }
    }
    terminer();
    reveiller();
  }
  if (!jouerIntro && portes) portes.hidden = true;
  document.querySelector('.passer')?.addEventListener('click', passer);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') passer(); });

  if (reduit) return; // pas d'interaction ni de dispersion

  /* ---------- Souris, visibilité, défilement, redimensionnement ---------- */
  const couches = window.gsap ? etiquettes.map((li) => ({
    k: parseFloat(li.dataset.profondeur || '1'),
    x: gsap.quickTo(li, 'x', { duration: 1, ease: 'power3.out' }),
    y: gsap.quickTo(li, 'y', { duration: 1, ease: 'power3.out' }),
  })) : [];
  if (sourisFine) {
    hero.addEventListener('pointermove', (e) => {
      const nx = e.clientX / innerWidth - 0.5, ny = e.clientY / innerHeight - 0.5;
      couches.forEach((c) => { c.x(nx * 40 * c.k); c.y(ny * 24 * c.k); });
      const r = canvas.getBoundingClientRect();
      souris.x = e.clientX - r.left; souris.y = e.clientY - r.top;
      souris.nx = (souris.x / W - 0.5) * 2; souris.ny = (souris.y / H - 0.5) * 2;
      souris.t = performance.now();
      reveiller();
    });
    hero.addEventListener('pointerleave', () => {
      couches.forEach((c) => { c.x(0); c.y(0); });
      souris.x = souris.y = -1e4; souris.nx = souris.ny = 0; souris.t = performance.now();
      reveiller();
    });
  }

  new IntersectionObserver(([e]) => { enVue = e.isIntersecting; reveiller(); }).observe(hero);

  if (window.ScrollTrigger) {
    ScrollTrigger.create({
      trigger: hero, start: 'top top', end: 'bottom top',
      onUpdate: (self) => { dispersion = self.progress; reveiller(); },
    });
    if (scene) {
      gsap.to(scene.querySelector('.hero-a__etiquettes'), {
        y: () => -innerHeight * 0.35, ease: 'none',
        scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
      });
    }
  }

  let minuteur;
  addEventListener('resize', () => {
    clearTimeout(minuteur);
    minuteur = setTimeout(() => { if (n) disposer(); }, 150);
  });
})();
