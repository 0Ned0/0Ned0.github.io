/* Comportements communs à toutes les pages :
   défilement doux (Lenis), apparitions au scroll (GSAP + ScrollTrigger),
   bouton « retour en haut » avec anneau de progression, menu mobile,
   fondu au changement de langue (même endroit de la page). */
(() => {
  const html = document.documentElement;
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const petit = matchMedia('(max-width: 767px)').matches;
  const gsapOk = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';

  const Site = (window.Site = { reduit, petit, lenis: null, gsapOk });

  if (gsapOk) {
    gsap.registerPlugin(ScrollTrigger);
    if (window.SplitText) gsap.registerPlugin(SplitText);
  }

  /* ---------- Défilement doux ---------- */
  if (!reduit && gsapOk && typeof window.Lenis !== 'undefined') {
    const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.95, touchMultiplier: 1.1 });
    Site.lenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  const allerA = (cible, offset = 0) => {
    if (Site.lenis) Site.lenis.scrollTo(cible, { offset, duration: 1.4 });
    else {
      const y = typeof cible === 'number' ? cible : cible.getBoundingClientRect().top + scrollY + offset;
      scrollTo({ top: y, behavior: reduit ? 'auto' : 'smooth' });
    }
  };

  // Ancres internes : défilement doux + focus déplacé pour le clavier
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const cible = document.querySelector(id);
    if (!cible) return;
    e.preventDefault();
    allerA(cible, id === '#contenu' ? 0 : -72);
    history.pushState(null, '', id);
    if (!cible.hasAttribute('tabindex')) cible.setAttribute('tabindex', '-1');
    cible.focus({ preventScroll: true });
  });

  /* ---------- Menu mobile ---------- */
  const btnMenu = document.querySelector('.entete__menu-btn');
  if (btnMenu) {
    const basculer = (ouvrir) => {
      btnMenu.setAttribute('aria-expanded', String(ouvrir));
      btnMenu.textContent = ouvrir ? (btnMenu.dataset.fermer || 'Fermer') : (btnMenu.dataset.ouvrir || 'Menu');
      html.classList.toggle('menu-ouvert', ouvrir);
      if (Site.lenis) ouvrir ? Site.lenis.stop() : Site.lenis.start();
    };
    btnMenu.addEventListener('click', () => basculer(btnMenu.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && html.classList.contains('menu-ouvert')) { basculer(false); btnMenu.focus(); }
    });
    document.getElementById('nav-principale')?.addEventListener('click', (e) => {
      if (e.target.closest('a') && html.classList.contains('menu-ouvert')) basculer(false);
    });
  }

  /* ---------- En-tête : fond au défilement, couleur selon la section ---------- */
  const entete = document.querySelector('.entete');
  const majEntete = () => entete && entete.classList.toggle('entete--fond', scrollY > 8);
  if (entete && gsapOk) {
    document.querySelectorAll('[data-theme="sombre"]').forEach((sec) => {
      ScrollTrigger.create({
        trigger: sec, start: 'top 32px', end: 'bottom 32px',
        toggleClass: { targets: entete, className: 'entete--sombre' },
      });
    });
  }

  /* ---------- Bouton retour en haut ---------- */
  const haut = document.querySelector('.retour-haut');
  const anneau = haut?.querySelector('.retour-haut__progres');
  const C = 2 * Math.PI * 26;
  if (anneau) { anneau.style.strokeDasharray = C; anneau.style.strokeDashoffset = C; }
  const majHaut = () => {
    majEntete();
    if (!haut) return;
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? Math.min(1, scrollY / max) : 0;
    anneau.style.strokeDashoffset = C * (1 - p);
    haut.classList.toggle('visible', scrollY > innerHeight * 0.9);
  };
  if (Site.lenis) Site.lenis.on('scroll', majHaut);
  else addEventListener('scroll', majHaut, { passive: true });
  majHaut();
  haut?.addEventListener('click', () => {
    allerA(0);
    const cible = document.getElementById('contenu');
    if (cible) cible.focus({ preventScroll: true });
  });

  /* ---------- Changement de langue : fondu, et même endroit de la page ----------
     Au clic sur FR / EN, on note où l'on est : le rang de la section (les id diffèrent
     d'une langue à l'autre, pas l'ordre des sections), la position dans cette section
     et, plus finement, le rang du paragraphe (ou de l'élément de liste, de la ligne de
     tableau…) sous l'en-tête. La page s'estompe, l'autre version s'ouvre masquée (script
     dans <head>), se place au même endroit sans animation, puis apparaît en fondu.
     Sans animation demandée par le système : pas de fondu, mais même position. */
  const CLE_LANGUE = 'langue-position';
  const REPERES = 'h2, h3, h4, p, li, figure, tr, pre, dt, dd, blockquote';
  const sections = () => [...document.querySelectorAll('main > *, body > footer')];
  const ligneRef = () => (entete ? entete.offsetHeight : 0) + 8;
  const hautMax = () => document.documentElement.scrollHeight - innerHeight;

  const noterPosition = () => {
    if (scrollY <= 2) return { haut: true };
    if (scrollY >= hautMax() - 2) return { bas: true };
    const ref = ligneRef();
    const secs = sections();
    const i = secs.findIndex((s) => s.getBoundingClientRect().bottom > ref);
    if (i < 0) return { bas: true };
    const r = secs[i].getBoundingClientRect();
    const pos = { i, f: Math.min(1, Math.max(0, (ref - r.top) / (r.height || 1))) };
    const reperes = [...secs[i].querySelectorAll(REPERES)];
    let j = -1;
    reperes.forEach((el, k) => {
      const q = el.getBoundingClientRect();
      if (q.height > 0 && q.top <= ref && q.bottom > ref) j = k; // le plus profond l'emporte
    });
    if (j >= 0) {
      const q = reperes[j].getBoundingClientRect();
      Object.assign(pos, { n: reperes.length, j, fj: (ref - q.top) / q.height });
    }
    return pos;
  };

  const sauterA = (y) => {
    if (Site.lenis) {
      if (Site.lenis.resize) Site.lenis.resize();
      Site.lenis.scrollTo(y, { immediate: true, force: true });
    }
    if (Math.abs(scrollY - y) > 1) {
      const avant = html.style.scrollBehavior;
      html.style.scrollBehavior = 'auto';
      scrollTo(0, y);
      html.style.scrollBehavior = avant;
    }
  };

  const placer = (pos) => {
    if (!pos || pos.haut) return;
    let y = hautMax();
    if (!pos.bas) {
      const s = sections()[pos.i];
      if (!s) return;
      const ref = ligneRef();
      const reperes = pos.n ? [...s.querySelectorAll(REPERES)] : [];
      const e = reperes.length === pos.n ? reperes[pos.j] : null; // même structure : précision au paragraphe
      const q = e && e.getBoundingClientRect();
      if (q && q.height > 0) y = scrollY + q.top + pos.fj * q.height - ref;
      else {
        const r = s.getBoundingClientRect();
        y = scrollY + r.top + pos.f * r.height - ref;
      }
    }
    sauterA(Math.max(0, Math.min(hautMax(), Math.round(y))));
  };

  const montrer = () => {
    if (!html.classList.contains('langue-arrivee')) return;
    if (reduit) { html.classList.remove('langue-arrivee'); return; }
    html.classList.add('langue-entree');
    void document.body.offsetWidth; // la transition doit être en place avant le changement d'opacité
    html.classList.remove('langue-arrivee');
    setTimeout(() => html.classList.remove('langue-entree'), 400);
  };

  // Arrivée : attendre les polices (elles changent la hauteur des textes), 700 ms au plus
  if (window.langueArrivee) {
    const pos = window.langueArrivee;
    window.langueArrivee = null;
    const polices = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    Promise.race([polices, new Promise((ok) => setTimeout(ok, 700))]).then(() => {
      try { placer(pos); } catch (err) { /* la page s'affiche en haut, sans plus */ }
      montrer();
    });
  }

  // Départ
  const lienLangue = document.querySelector('.nav__langue');
  if (lienLangue) {
    lienLangue.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const cible = lienLangue.href;
      try {
        sessionStorage.setItem(CLE_LANGUE, JSON.stringify({ cible, t: Date.now(), pos: noterPosition() }));
        sessionStorage.setItem('intro-vue', '1'); // l'intro de l'accueil ne se rejoue pas
      } catch (err) { return; } // stockage indisponible : navigation ordinaire
      e.preventDefault();
      if (reduit) { location.href = cible; return; }
      html.classList.add('langue-depart');
      setTimeout(() => { location.href = cible; }, 250);
      // Si la navigation n'a pas lieu (annulée, hors ligne), la page réapparaît
      setTimeout(() => html.classList.remove('langue-depart'), 4000);
    });
  }
  // Retour arrière (page restaurée depuis le cache) : la page doit être visible
  addEventListener('pageshow', (e) => {
    if (e.persisted) html.classList.remove('langue-depart', 'langue-arrivee', 'langue-entree');
  });

  /* ---------- Apparitions au scroll ---------- */
  if (!gsapOk || reduit) return;

  const lancerRevelations = () => {
    // Titres et énoncés : lignes qui glissent hors d'un masque
    document.querySelectorAll('[data-reveal="lignes"]').forEach((el) => {
      if (!window.SplitText) return;
      SplitText.create(el, {
        type: 'lines', mask: 'lines', autoSplit: true, linesClass: 'ligne-split',
        onSplit: (self) => gsap.from(self.lines, {
          yPercent: 112, duration: 1.15, ease: 'expo.out', stagger: 0.075,
          scrollTrigger: { trigger: el, start: 'top 86%', once: true },
        }),
      });
    });

    // Blocs simples : léger glissement
    gsap.utils.toArray('[data-reveal="bloc"]').forEach((el) => {
      gsap.from(el, {
        y: 36, opacity: 0, duration: 1, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true },
      });
    });

    // Cartes : chute avec un ressort (« gravité »)
    const cartes = gsap.utils.toArray('[data-reveal="gravite"]');
    if (cartes.length) gsap.set(cartes, { opacity: 0, y: 110, rotation: (i) => (i % 2 ? 2.2 : -2.2) });
    if (cartes.length) ScrollTrigger.batch(cartes, {
      start: 'top 90%', once: true,
      onEnter: (lot) => {
        gsap.to(lot, { opacity: 1, duration: 0.5, ease: 'power1.out', stagger: 0.12 });
        gsap.to(lot, { y: 0, rotation: 0, duration: 1.5, ease: 'elastic.out(1, 0.7)', stagger: 0.12 });
      },
    });

    // Inertie : les cartes traînent légèrement derrière la vitesse de défilement
    if (Site.lenis && !petit) {
      const ressorts = gsap.utils.toArray('.carte__ressort').map((el, i) => ({
        set: gsap.quickTo(el, 'y', { duration: 0.9, ease: 'power3.out' }),
        k: [0.55, 1, 0.8, 0.45][i % 4],
      }));
      Site.lenis.on('scroll', ({ velocity }) => {
        const v = gsap.utils.clamp(-26, 26, velocity * 1.2);
        ressorts.forEach((r) => r.set(-v * r.k));
      });
    }
  };

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(lancerRevelations);
  else lancerRevelations();
})();
