/* =============================================================================
   Socle JavaScript commun – Séance « Migrations », Club DataTech (ISSEA)
   Charger dans <head> APRÈS theme.css (le thème s'applique avant l'affichage) :
     <script src="commun/socle.js"></script>
   Puis, en bas de page : lib/globe.gl.2.45.3.min.js, donnees/monde.js, donnees/pays.js, donnees/<theme>.js
   Exemple d'usage complet : dashboard/_modele.html.
   Ne pas modifier depuis une page : demander au chef d'orchestre (CONTRAT.md).
   ============================================================================= */
(function () {
  'use strict';
  const MIG = window.MIG = {};

  // ---- Pages du dashboard (menu commun) ---------------------------------------
  MIG.PAGES = [
    { id: 'accueil',  fichier: 'index.html',    num: '',  titre: 'Accueil' },
    { id: 'planete',  fichier: 'planete.html',  num: '1', titre: 'La planète en mouvement', court: 'Planète' },
    { id: 'etudier',  fichier: 'etudier.html',  num: '2', titre: 'Partir pour étudier', court: 'Étudier' },
    { id: 'fuir',     fichier: 'fuir.html',     num: '3', titre: 'Fuir la guerre', court: 'Fuir' },
    { id: 'cameroun', fichier: 'cameroun.html', num: '4', titre: 'Le Cameroun, accueil et départ', court: 'Cameroun' },
    { id: 'routes',   fichier: 'routes.html',   num: '5', titre: 'Morts et disparus sur les routes', court: 'Routes' },
    { id: 'cerveaux', fichier: 'cerveaux.html', num: '6', titre: 'La fuite des cerveaux médicaux', court: 'Cerveaux' }
  ];
  MIG.CEMAC = ['CMR', 'GAB', 'COG', 'CAF', 'TCD', 'GNQ'];

  // ---- Thème clair / sombre ----------------------------------------------------
  const CLE_THEME = 'mig-theme';
  try { MIG.theme = localStorage.getItem(CLE_THEME) === 'sombre' ? 'sombre' : 'clair'; } catch (e) { MIG.theme = 'clair'; }
  document.documentElement.dataset.theme = MIG.theme;
  const ecouteursTheme = [];
  MIG.surTheme = fn => { ecouteursTheme.push(fn); };
  MIG.basculerTheme = () => {
    MIG.theme = MIG.theme === 'clair' ? 'sombre' : 'clair';
    document.documentElement.dataset.theme = MIG.theme;
    try { localStorage.setItem(CLE_THEME, MIG.theme); } catch (e) {}
    const b = document.getElementById('b-theme');
    if (b) b.textContent = MIG.theme === 'clair' ? '◐ Thème sombre' : '◑ Thème clair';
    ecouteursTheme.forEach(f => f(MIG.theme));
  };
  /** Valeur d'un jeton CSS du thème courant, ex. MIG.css('--depart'). */
  MIG.css = nom => getComputedStyle(document.documentElement).getPropertyValue(nom).trim();
  /** '#rrggbb' + opacité → 'rgba(r,g,b,a)'. */
  MIG.rgba = (hex, a) => {
    const h = hex.replace('#', ''), n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };

  // ---- Formats (français) ------------------------------------------------------
  const nf = d => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
  const NF0 = nf(0), NF1 = nf(1);
  const vide = v => v == null || (typeof v === 'number' && !isFinite(v));
  MIG.fmt = {
    n0: v => vide(v) ? '—' : NF0.format(v),
    n1: v => vide(v) ? '—' : NF1.format(v),
    pct: (v, d = 1) => vide(v) ? '—' : nf(d).format(v) + ' %',
    /** 304 000 000 → « 304 M » ; 12 500 → « 12,5 k ». */
    compact: v => {
      if (vide(v)) return '—';
      const a = Math.abs(v);
      if (a >= 1e9) return NF1.format(v / 1e9) + ' Md';
      if (a >= 1e6) return NF1.format(v / 1e6) + ' M';
      if (a >= 1e4) return NF0.format(v / 1e3) + ' k';
      return NF0.format(v);
    },
    date: s => vide(s) ? '—' : new Date(s + (String(s).length === 10 ? 'T12:00:00' : ''))
      .toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
    rang: r => vide(r) ? '—' : (r === 1 ? '1<sup>er</sup>' : r + '<sup>e</sup>')
  };
  MIG.nom = iso => (window.NOMS && window.NOMS[iso]) || (window.PAYS_BASE && window.PAYS_BASE[iso] && window.PAYS_BASE[iso].nom) || iso;

  // ---- Échelle de couleurs ordonnée (rampe bleue, clair = faible) --------------
  const RAMPE = ['--b1', '--b2', '--b3', '--b4', '--b5', '--b6', '--b7'];
  /**
   * seuils : bornes croissantes ; n = seuils.length + 1 classes (7 au plus).
   * Exemple : MIG.echelle([1, 2, 5, 10, 20], { fmt: v => v + ' %' })
   */
  MIG.echelle = function (seuils, o = {}) {
    const n = seuils.length + 1;
    if (n > 7) throw new Error('7 classes au plus');
    const pas = Array.from({ length: n }, (_, i) => RAMPE[n === 1 ? 3 : Math.round(i * 6 / (n - 1))]);
    const f = o.fmt || MIG.fmt.n1;
    const etiquettes = o.etiquettes || Array.from({ length: n }, (_, k) =>
      k === 0 ? '< ' + f(seuils[0]) : '≥ ' + f(seuils[k - 1]));
    const classe = v => vide(v) ? -1 : seuils.filter(s => v >= s).length;
    return {
      n, seuils, etiquettes, classe,
      couleur: v => { const k = classe(v); return MIG.css(k < 0 ? '--sans-donnee' : pas[k]); },
      couleurClasse: k => MIG.css(k < 0 ? '--sans-donnee' : pas[k]),
      /** Même classe, rampe ocre (planisphère). */
      couleurOcre: v => { const k = classe(v); return MIG.css(k < 0 ? '--sans-donnee' : pas[k].replace('--b', '--o')); },
      /** Légende en cases ; notes = [{ html }] ou options prédéfinies : 'sans', 'cemac', 'departs', 'arrivees'.
       *  rampe = 'o' pour la rampe ocre du planisphère. */
      legende(el, titre, notes = ['sans', 'cemac'], rampe = 'b') {
        const cases = pas.map((p, k) => `<div class="case"><i style="background:var(${p.replace('--b', '--' + rampe)})"></i><small>${etiquettes[k]}</small></div>`).join('');
        el.classList.add('legende');
        el.innerHTML = `<div class="titre">${titre}</div><div class="cases">${cases}</div>` +
          (notes.length ? `<div class="note">${notes.map(noteLegende).join('')}</div>` : '');
      }
    };
  };
  function noteLegende(x) {
    if (typeof x !== 'string') return `<span>${x.html}</span>`;
    return {
      sans: '<span><span class="puce" style="background:var(--sans-donnee);border:1px solid var(--bord-fort)"></span>sans donnée</span>',
      cemac: '<span><span class="puce" style="border:2px solid var(--cemac)"></span>CEMAC (anneaux)</span>',
      departs: '<span><span class="trait-leg" style="background:var(--depart)"></span>départs (arcs)</span>',
      arrivees: '<span><span class="trait-leg" style="background:var(--arrivee)"></span>arrivées (arcs)</span>',
      relief: '<span>relief = valeur</span>'
    }[x] || '';
  }

  // ---- Structure commune de la page --------------------------------------------
  /**
   * MIG.page({ id: 'planete', fiche: true, outils: true, globe: true })
   * Crée la barre de menu, le pied de page source, le bouton thème, la fiche (vide).
   */
  MIG.page = function (o = {}) {
    MIG._page = o.id;
    const b = document.body;
    if (!document.querySelector('link[rel=icon]'))
      document.head.insertAdjacentHTML('beforeend', '<link rel="icon" href="commun/logo_club.jpeg">');
    if (o.globe !== false) b.classList.add('plein-ecran');
    const nav = MIG.PAGES.map(p => `<a href="${p.fichier}" class="${p.id === o.id ? 'actif' : ''}" title="${p.titre}">` +
      (p.num ? `<span class="num">${p.num}</span>` : '') + `<span class="txt">${p.court || p.titre}</span></a>`).join('');
    b.insertAdjacentHTML('afterbegin', `
      <header id="barre">
        <a class="marque" href="index.html"><img src="commun/logo_club.jpeg" alt=""><span>Migrations<small>Club DataTech · ISSEA</small></span></a>
        <nav>${nav}</nav>
        <button id="b-theme" class="bouton" title="Basculer entre thème clair et thème sombre">${MIG.theme === 'clair' ? '◐ Thème sombre' : '◑ Thème clair'}</button>
      </header>`);
    if (o.globe !== false) b.insertAdjacentHTML('afterbegin', '<canvas id="etoiles"></canvas>');
    b.insertAdjacentHTML('beforeend', '<div id="source"></div>');
    if (o.fiche) b.insertAdjacentHTML('beforeend',
      '<aside id="fiche" class="panneau defile" aria-live="polite"><button id="fermer" title="Fermer (Échap)">×</button><div id="fiche-contenu"></div></aside>');
    if (o.outils) b.insertAdjacentHTML('beforeend', `<div id="outils" class="panneau">
        <button id="b-rotation" class="bouton actif" title="Rotation automatique">⟳ Rotation</button>
        <button id="b-vue" class="bouton" title="Revenir à la vue d'ensemble">◎ Vue d'ensemble</button></div>`);
    document.getElementById('b-theme').onclick = MIG.basculerTheme;
    if (o.globe !== false) etoiles();
    if (o.fiche) {
      document.getElementById('fermer').onclick = () => MIG.fiche.fermer();
      addEventListener('keydown', e => { if (e.key === 'Escape') MIG.fiche.fermer(); });
    }
  };

  /** Pied de page : MIG.source([meta, meta2], 'texte libre facultatif'). meta = { source, edition, date_telechargement, licence }. */
  MIG.source = function (metas, extra) {
    const t = (Array.isArray(metas) ? metas : [metas]).filter(Boolean).map(m =>
      `<b>${m.source}</b>${m.edition ? ', ' + m.edition : ''}${m.date_telechargement ? ' · téléchargé le ' + MIG.fmt.date(m.date_telechargement) : ''}${m.licence ? ' · ' + m.licence : ''}`);
    if (extra) t.push(extra);
    const el = document.getElementById('source');
    el.innerHTML = 'Source : ' + t.join(' — ');
    el.title = el.textContent;
    // La hauteur réelle du pied de page (1 à 3 lignes) réserve la place sous le texte de l'écran Présentation.
    if (!el._mesure && window.ResizeObserver) {
      el._mesure = new ResizeObserver(() => document.documentElement.style.setProperty('--haut-source', el.offsetHeight + 'px'));
      el._mesure.observe(el);
    }
  };

  function etoiles() {
    const c = document.getElementById('etoiles'), x = c.getContext('2d');
    const dessiner = () => {
      c.width = innerWidth * devicePixelRatio; c.height = innerHeight * devicePixelRatio;
      for (let i = 0; i < 380; i++) {
        x.fillStyle = `rgba(255,255,255,${Math.random() * 0.55 + 0.1})`;
        x.beginPath(); x.arc(Math.random() * c.width, Math.random() * c.height, Math.random() * 1.1 * devicePixelRatio, 0, 7); x.fill();
      }
    };
    dessiner(); addEventListener('resize', dessiner);
  }

  // ---- Le globe (globe.gl) ------------------------------------------------------
  /**
   * const g = MIG.globe(document.getElementById('scene'), {
   *   valeur: iso => DONNEES.pays[iso]?.part,       // valeur qui colore le pays
   *   echelle: MIG.echelle([...]),
   *   cliquable: iso => !!DONNEES.pays[iso],        // défaut : pays avec une valeur
   *   bulle: iso => '<b>…</b>',                     // HTML de survol (défaut : nom + valeur)
   *   fmt: MIG.fmt.pct,                             // format de la valeur dans la bulle par défaut
   *   surClic: iso => { g.choisir(iso, { arcs: [...] }); MIG.fiche.ouvrir({...}); },
   *   vue: { lat: 8, lng: 15, altitude: 2.3 }, relief: true, anneauxCemac: true
   * });
   * g.regler({ echelle: autreEchelle, valeur: … })   // changer d'indicateur sans recharger
   * g.arcs([{ de: 'CMR', vers: 'FRA', valeur: 12000, sens: 'depart' | 'arrivee' | 'flux', bulle: '…' }])
   * g.monde → l'objet globe.gl, pour ajouter d'autres couches (hexBin, points, étiquettes…).
   */
  MIG.globe = function (conteneur, o) {
    const P = window.PAYS_BASE || {}, C = window.CENTRES || {};
    const feats = MIG.paysGeo();
    const iso = f => f.properties.iso_a3;
    const vue0 = o.vue || { lat: 8, lng: 15, altitude: 2.3 };
    const cliquable = o.cliquable || (i => !vide(o.valeur(i)));
    const fmtV = v => (o.fmt || MIG.fmt.n1)(v);
    let choisi = null, focus = new Set(), rotation = true;

    const altitude = f => {
      const i = iso(f); let a = 0.006;
      if (o.relief !== false) { const k = o.echelle.classe(o.valeur(i)); a = k < 0 ? 0.004 : 0.008 + k * 0.011; }
      if (choisi) { if (i === choisi) a += 0.05; else if (focus.has(i)) a += 0.018; }
      return a;
    };
    const couleur = f => {
      const i = iso(f), c = o.echelle.couleur(o.valeur(i));
      return (choisi && i !== choisi && !focus.has(i)) ? MIG.rgba(c, MIG.theme === 'clair' ? 0.4 : 0.33) : c;
    };
    const trait = f => {
      const i = iso(f);
      if (choisi) return i === choisi ? MIG.css('--globe-choisi') : (focus.has(i) ? MIG.css('--globe-trait-clic') : MIG.css('--globe-trait-efface'));
      if (MIG.CEMAC.includes(i)) return MIG.css('--cemac');
      return cliquable(i) ? MIG.css('--globe-trait-clic') : MIG.css('--globe-trait');
    };
    const bulle = f => {
      const i = iso(f);
      if (o.bulle) return `<div class="bulle">${o.bulle(i)}</div>`;
      const v = o.valeur(i);
      return `<div class="bulle"><b>${MIG.nom(i)}</b><br>` + (vide(v) ? '<span class="discret">sans donnée</span>' : `<span class="v">${fmtV(v)}</span>`) +
        (cliquable(i) ? '<br><span class="clic">Cliquer pour la fiche →</span>' : '') + '</div>';
    };

    const monde = Globe({ animateIn: true })(conteneur)
      .width(conteneur.clientWidth).height(conteneur.clientHeight)
      .backgroundColor('rgba(0,0,0,0)')
      .showAtmosphere(true).atmosphereAltitude(0.18).showGraticules(true)
      .polygonsData(feats).polygonGeoJsonGeometry(f => f.geometry)
      .polygonAltitude(altitude).polygonCapColor(couleur).polygonStrokeColor(trait)
      .polygonSideColor(() => 'rgba(0,0,0,0.25)').polygonLabel(bulle).polygonsTransitionDuration(700)
      .onPolygonHover(f => { conteneur.style.cursor = f && cliquable(iso(f)) ? 'pointer' : ''; })
      .onPolygonClick(f => { if (cliquable(iso(f)) && o.surClic) o.surClic(iso(f)); })
      .onGlobeClick(() => { if (choisi) MIG.fiche.fermer(); })
      // Arcs : toujours de l'origine vers la destination, plus vifs à l'arrivée.
      .arcStartLat(d => d.startLat).arcStartLng(d => d.startLng).arcEndLat(d => d.endLat).arcEndLng(d => d.endLng)
      .arcStroke(d => d.epaisseur).arcDashLength(0.42).arcDashGap(0.18).arcDashAnimateTime(1900)
      .arcAltitudeAutoScale(0.42).arcsTransitionDuration(0)
      .arcLabel(d => d.bulle ? `<div class="bulle">${d.bulle}</div>` : '');
    if (o.anneauxCemac !== false)
      monde.ringsData(MIG.CEMAC.filter(i => C[i]).map(i => ({ lat: C[i][1], lng: C[i][0] })))
        .ringMaxRadius(3).ringPropagationSpeed(1.5).ringRepeatPeriod(1500).ringAltitude(0.07);
    monde.globeMaterial().shininess = 8;
    monde.controls().autoRotate = true; monde.controls().autoRotateSpeed = 0.35;
    monde.pointOfView(vue0);

    function appliquerTheme() {
      monde.globeMaterial().color.set(MIG.css('--globe-ocean'));
      if (monde.globeMaterial().emissive) monde.globeMaterial().emissive.set(MIG.theme === 'clair' ? '#000000' : '#050a14');
      monde.atmosphereColor(MIG.css('--globe-atmo'));
      const cem = MIG.css('--cemac');
      monde.ringColor(() => t => MIG.rgba(cem, 1 - t));
      const dep = MIG.css('--depart'), arr = MIG.css('--arrivee');
      // sens 'flux' (vue d'ensemble) : rouge au départ, vert d'eau à l'arrivée.
      monde.arcColor(d => d.sens === 'flux' ? [MIG.rgba(dep, d.opacite || 0.9), MIG.rgba(arr, d.opacite || 0.9)]
        : [MIG.rgba(d.sens === 'arrivee' ? arr : dep, 0.35), MIG.rgba(d.sens === 'arrivee' ? arr : dep, 0.98)]);
      g.redessiner();
    }
    const g = {
      monde,
      get choisi() { return choisi; },
      redessiner() {
        monde.polygonAltitude(altitude).polygonCapColor(couleur).polygonStrokeColor(trait).polygonLabel(bulle);
      },
      /** Met un pays en avant et y amène la caméra. focus = autres pays à garder en couleur (ex. destinations). */
      choisir(i, opt = {}) {
        choisi = i; focus = new Set(opt.focus || []);
        if (opt.arcs) g.arcs(opt.arcs);
        g.redessiner();
        monde.controls().autoRotate = false;
        const c = C[i]; if (c) monde.pointOfView({ lat: c[1], lng: c[0], altitude: opt.altitude || 1.6 }, 1300);
      },
      liberer() {
        choisi = null; focus = new Set(); monde.arcsData([]); g.redessiner();
        monde.controls().autoRotate = rotation;
      },
      /** liste = [{ de, vers, valeur, sens: 'depart'|'arrivee', bulle }] ; épaisseur ∝ racine de la valeur. */
      arcs(liste) {
        const max = Math.max(1, ...liste.map(a => a.valeur || 0));
        monde.arcsData(liste.filter(a => C[a.de] && C[a.vers]).map(a => ({
          ...a, startLat: C[a.de][1], startLng: C[a.de][0], endLat: C[a.vers][1], endLng: C[a.vers][0],
          epaisseur: a.epaisseur || (0.25 + 1.35 * Math.sqrt((a.valeur || 0) / max))
        })));
      },
      /** Change l'indicateur affiché : g.regler({ valeur, echelle, fmt, bulle }). */
      regler(nouveau) { Object.assign(o, nouveau); g.redessiner(); },
      vueEnsemble() { MIG.fiche.fermer(); monde.pointOfView(vue0, 1200); },
      rotation(on) { rotation = on; if (!choisi) monde.controls().autoRotate = on; }
    };
    MIG.surTheme(appliquerTheme);
    appliquerTheme();
    MIG.fiche._surFermer.push(() => g.liberer());
    const br = document.getElementById('b-rotation'), bv = document.getElementById('b-vue');
    if (br) br.onclick = () => { rotation = !rotation; br.classList.toggle('actif', rotation); g.rotation(rotation); };
    if (bv) bv.onclick = () => g.vueEnsemble();
    addEventListener('resize', () => monde.width(conteneur.clientWidth).height(conteneur.clientHeight));
    return g;
  };

  // ---- Fond de carte partagé ----------------------------------------------------------
  /** Pays du fond de carte, anneaux remis dans le sens attendu par d3 et globe.gl (une seule fois par page). */
  MIG.paysGeo = function () {
    if (!window.MONDE._inverse) {
      // Fond exporté en GeoJSON standard (anneaux antihoraires) ; d3 et globe.gl attendent le sens horaire.
      window.MONDE.features.forEach(f => {
        const g = f.geometry; (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).forEach(p => p.forEach(r => r.reverse()));
      });
      window.MONDE._inverse = true;
    }
    return window.MONDE.features;
  };

  // ---- Écrans d'une page thématique --------------------------------------------------------
  /**
   * Dans le HTML : <section class="ecran" data-ecran="presentation">…</section>, une section par écran.
   * const e = MIG.ecrans([
   *   { id: 'presentation', titre: 'Présentation' },
   *   { id: 'planisphere', titre: 'Planisphère', init: () => { … } },   // init : appelé une seule fois, à la 1re ouverture
   *   { id: 'globe', titre: 'Globe', init: () => { … }, surOuvrir: () => { … } }
   * ]);
   * e.aller('globe'). Un bouton <button data-aller="planisphere"> mène à un écran.
   * Clavier : ← → (et Page préc. / Page suiv. d'une télécommande de présentation).
   */
  MIG.ecrans = function (liste, o = {}) {
    const b = document.body;
    b.classList.add('a-ecrans');
    const P = MIG.PAGES.find(p => p.id === MIG._page) || {};
    document.getElementById('barre').insertAdjacentHTML('afterend', `<div id="onglets" role="tablist">
      <div class="titre-page">${P.num ? `<span class="num">${P.num}</span>` : ''}${P.titre || ''}</div>
      ${liste.map((e, k) => `<button role="tab" data-ecran="${e.id}"><span class="n">${k + 1}</span>${e.titre}</button>`).join('')}
      <div class="aide"><kbd>←</kbd><kbd>→</kbd> changer d'écran</div></div>`);
    const faits = new Set();
    let actuel = null;
    function aller(id) {
      if (!liste.some(e => e.id === id)) id = liste[0].id;
      if (id === actuel) return;
      MIG.fiche.fermer();
      actuel = id;
      document.querySelectorAll('.ecran').forEach(s => s.classList.toggle('actif', s.dataset.ecran === id));
      document.querySelectorAll('#onglets button').forEach(x => {
        x.classList.toggle('actif', x.dataset.ecran === id); x.setAttribute('aria-selected', x.dataset.ecran === id);
      });
      liste.forEach(e => b.classList.toggle('sur-' + e.id, e.id === id));
      try { history.replaceState(null, '', '#' + id); } catch (err) {}
      const e = liste.find(x => x.id === id);
      if (e.init && !faits.has(id)) { faits.add(id); e.init(); }
      if (e.surOuvrir) e.surOuvrir();
      if (o.surChange) o.surChange(id);
    }
    document.querySelectorAll('#onglets button').forEach(x => x.onclick = () => aller(x.dataset.ecran));
    document.querySelectorAll('[data-aller]').forEach(x => x.addEventListener('click', () => aller(x.dataset.aller)));
    addEventListener('keydown', ev => {
      const t = ev.target;
      if (t && (/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) || t.isContentEditable)) return;
      const k = liste.findIndex(e => e.id === actuel);
      if ((ev.key === 'ArrowRight' || ev.key === 'PageDown') && k < liste.length - 1) { ev.preventDefault(); aller(liste[k + 1].id); }
      if ((ev.key === 'ArrowLeft' || ev.key === 'PageUp') && k > 0) { ev.preventDefault(); aller(liste[k - 1].id); }
    });
    aller(decodeURIComponent((location.hash || '').slice(1)));
    return { aller, get actuel() { return actuel; } };
  };

  // ---- Photo d'illustration de l'écran Présentation ------------------------------------------
  /**
   * <figure class="illustration" id="illustration"></figure> puis MIG.illustration(el, 'planete').
   * Lit window.ILLUSTRATIONS (donnees/illustrations.js, produit depuis illustrations/credits.csv) :
   * { planete: { fichier, legende, auteur, licence, page }, … }. Photo de secours si la principale manque.
   */
  MIG.illustration = function (el, id) {
    const I = (window.ILLUSTRATIONS || {})[id], S = (window.ILLUSTRATIONS || {})[id + '_secours'];
    const credit = x => x ? `Photo : ${x.auteur} · ${x.licence} · <a href="${x.page}" target="_blank" rel="noopener">Wikimédia Commons</a>` : '';
    const src = I ? 'illustrations/' + I.fichier : 'illustrations/' + id + '.jpg';
    el.innerHTML = `<img src="${src}" alt="${I ? I.legende : ''}"><figcaption>
      <span class="legende-photo">${I ? I.legende : ''}</span><span class="credit-photo">${credit(I)}</span></figcaption>`;
    const img = el.querySelector('img');
    img.onerror = () => {
      img.onerror = null;
      if (S) { img.src = 'illustrations/' + S.fichier; el.querySelector('.legende-photo').textContent = S.legende; el.querySelector('.credit-photo').innerHTML = credit(S); }
      else { img.remove(); el.querySelector('.legende-photo').textContent = '[photo à ajouter]'; }
    };
  };

  // ---- Le planisphère (d3-geo, projection Equal Earth) ---------------------------------------
  /**
   * Nécessite lib/d3.v7.9.0.min.js. Même esprit que MIG.globe :
   * const p = MIG.planisphere(document.getElementById('carte'), {
   *   valeur: iso => …, echelle: MIG.echelle([...]), titreValeur: 'Part des immigrés (%)', fmt: MIG.fmt.pct,
   *   cliquable: iso => …, bulle: iso => 'html', surClic: iso => { p.choisir(iso, { fleches: [...] }); MIG.fiche.ouvrir({...}); },
   *   unite: 'personnes', mode: 'les-deux' | 'departs' | 'arrivees', bascule: true, etiquettes: 6, largeurMax: 20
   * });
   * Flèches : [{ de: 'CMR', vers: 'FRA', valeur: 127995, sens: 'depart' | 'arrivee', bulle: 'html facultatif' }]
   *   épaisseur PROPORTIONNELLE à la valeur (la plus grande = largeurMax px, minimum 1,5 px pour rester visible).
   * p.choisir(iso, { fleches, focus }) ; p.fleches(liste) (sans pays choisi) ; p.liberer() ; p.regler({ valeur, echelle, … })
   * p.points([{ lat, lng, valeur, bulle }], { rayon: v => px, couleur: 'var(--b6)' }) pour un semis de points.
   */
  MIG.planisphere = function (conteneur, o) {
    const C = window.CENTRES || {}, feats = MIG.paysGeo();
    const iso = f => f.properties.iso_a3;
    const cliquable = i => (o.cliquable || (j => !vide(o.valeur(j))))(i);
    const unite = () => o.unite || 'personnes';
    let choisi = null, focus = new Set(), fleches = [], points = [], optPoints = {}, transfo = d3.zoomIdentity, vmax = 1;
    let mode = o.mode || 'les-deux';
    conteneur.classList.add('planisphere');
    const W = () => conteneur.clientWidth || innerWidth, H = () => conteneur.clientHeight || innerHeight;
    const svg = d3.select(conteneur).append('svg').attr('role', 'img').attr('aria-label', o.titreValeur || 'Planisphère');
    const proj = d3.geoEqualEarth(), chemin = d3.geoPath(proj);
    const gCarte = svg.append('g');
    gCarte.append('path').attr('class', 'sphere');
    gCarte.append('path').attr('class', 'graticule');
    const gPays = gCarte.append('g').attr('class', 'pays');
    const gPoints = svg.append('g'), gFleches = svg.append('g'), gEtiq = svg.append('g');

    // Bulle de survol
    const bulle = document.createElement('div');
    bulle.className = 'bulle bulle-flottante';
    document.body.appendChild(bulle);
    const montrer = (ev, html) => {
      bulle.innerHTML = html.replace(/Cliquer pour la fiche/g, "Cliquer pour les flèches"); bulle.classList.add("visible");
      bulle.style.left = Math.min(ev.clientX + 16, innerWidth - bulle.offsetWidth - 12) + 'px';
      bulle.style.top = Math.min(ev.clientY + 14, innerHeight - bulle.offsetHeight - 12) + 'px';
    };
    const cacher = () => bulle.classList.remove('visible');
    const bullePays = i => {
      if (o.bulle) return o.bulle(i);
      const v = o.valeur(i);
      return `<b>${MIG.nom(i)}</b><br>` + (vide(v) ? '<span class="discret">sans donnée</span>' : `<span class="v">${(o.fmt || MIG.fmt.n1)(v)}</span>`) +
        (cliquable(i) ? '<br><span class="clic">Cliquer pour les flèches →</span>' : '');
    };

    // Pays
    const chemins = gPays.selectAll('path').data(feats).join('path')
      .attr('fill', MIG.css('--sans-donnee'))   // couleur de départ : sinon le fondu part du noir
      .on('mousemove', (ev, f) => montrer(ev, bullePays(iso(f))))
      .on('mouseleave', cacher)
      .on('click', (ev, f) => { ev.stopPropagation(); if (cliquable(iso(f)) && o.surClic) o.surClic(iso(f)); });
    // Pas de fiche sur le planisphère (elle est réservée au globe) : un clic dans le vide efface la sélection.
    svg.on('click', () => { if (choisi) g.liberer(); });

    // Zoom à la molette et déplacement à la souris
    const zoom = d3.zoom().scaleExtent([1, 8]).on('zoom', ev => {
      transfo = ev.transform; gCarte.attr('transform', transfo); dessinerFleches(false); dessinerPoints(); cacher();
    });
    svg.call(zoom).on('dblclick.zoom', null);

    const xy = lnglat => transfo.apply(proj(lnglat));

    function colorer() {
      // Pays reliés au pays choisi par une flèche visible : contour rouge (destination) ou vert d'eau (origine).
      const L = choisi ? visibles() : [];
      const dest = new Set(L.filter(a => a.de === choisi).map(a => a.vers));
      const orig = new Set(L.filter(a => a.vers === choisi).map(a => a.de));
      const ocre = o.echelle.couleurOcre || o.echelle.couleur;
      chemins.attr('fill', f => ocre(o.valeur(iso(f))))
        .classed('cliquable', f => cliquable(iso(f)))
        .classed('cemac', f => MIG.CEMAC.includes(iso(f)) && iso(f) !== choisi)
        .classed('choisi', f => iso(f) === choisi)
        .classed('lie-depart', f => dest.has(iso(f)) && !orig.has(iso(f)))
        .classed('lie-arrivee', f => orig.has(iso(f)) && !dest.has(iso(f)))
        .classed('lie-deux', f => orig.has(iso(f)) && dest.has(iso(f)))
        .classed('efface', f => {
          if (!choisi) return false;
          const i = iso(f);
          return i !== choisi && !focus.has(i) && !dest.has(i) && !orig.has(i);
        });
      // Lie-les en tête : les contours des pays reliés passent au-dessus de leurs voisins.
      chemins.filter('.lie-depart, .lie-arrivee, .lie-deux, .choisi').raise();
      if (o.titreValeur && panneau) o.echelle.legende(panneau.querySelector('.leg-carte'), o.titreValeur, [], 'o');
    }
    function cadrer() {
      const w = W(), h = H();
      svg.attr('viewBox', `0 0 ${w} ${h}`);
      proj.fitExtent([[28, 20], [w - 28, h - 20]], { type: 'FeatureCollection', features: feats });
      zoom.translateExtent([[0, 0], [w, h]]).extent([[0, 0], [w, h]]);
      gCarte.select('.sphere').attr('d', chemin({ type: 'Sphere' }));
      gCarte.select('.graticule').attr('d', chemin(d3.geoGraticule10()));
      chemins.attr('d', chemin);
      dessinerFleches(false); dessinerPoints();
    }

    // Géométrie d'une flèche : courbe de Bézier + pointe triangulaire, en pixels écran.
    const LMAX = () => o.largeurMax || 20;
    const largeur = v => Math.max(1.5, LMAX() * (v || 0) / vmax);
    function geom(a) {
      const A = xy(C[a.de]), B = xy(C[a.vers]);
      const dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy) || 1;
      const w = largeur(a.valeur);
      const Lh = Math.min(Math.max(12, w * 1.5), d * 0.45), hw = Math.min(w / 2 + Math.max(5, w * 0.5), d * 0.35);
      // Courbure à gauche du sens de la flèche : un aller et un retour ne se superposent pas.
      // Les flèches courtes (pays voisins) sont plus courbées pour se séparer.
      const k = d < 90 ? 0.5 : (d < 200 ? 0.34 : 0.22);
      const Cx = (A[0] + B[0]) / 2 - dy * k, Cy = (A[1] + B[1]) / 2 + dx * k;
      let ux = B[0] - Cx, uy = B[1] - Cy; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
      const fx = B[0] - ux * Lh * 0.9, fy = B[1] - uy * Lh * 0.9, bx = B[0] - ux * Lh, by = B[1] - uy * Lh, nx = -uy, ny = ux;
      return {
        w, corps: `M${A[0]},${A[1]}Q${Cx},${Cy} ${fx},${fy}`,
        tete: `M${B[0]},${B[1]}L${bx + nx * hw},${by + ny * hw}L${bx - nx * hw},${by - ny * hw}Z`
      };
    }
    const visibles = () => fleches.filter(a => C[a.de] && C[a.vers] && a.valeur > 0 &&
      (mode === 'les-deux' || (mode === 'departs' ? a.sens !== 'arrivee' : a.sens === 'arrivee'))).sort((a, b) => b.valeur - a.valeur);

    function dessinerFleches(anime) {
      const L = visibles();
      const sel = gFleches.selectAll('g.fleche').data(L, a => a.de + '>' + a.vers + ':' + a.sens);
      sel.exit().remove();
      const n = sel.enter().append('g').attr('class', 'fleche');
      n.append('path').attr('class', 'corps');
      n.append('path').attr('class', 'tete');
      n.on('mousemove', (ev, a) => montrer(ev, a.bulle ||
          `<b>${MIG.nom(a.de)} → ${MIG.nom(a.vers)}</b><br><span class="v">${MIG.fmt.n0(a.valeur)}</span> ${unite()}`))
        .on('mouseleave', cacher).on('click', ev => ev.stopPropagation());
      const tout = n.merge(sel).order();
      tout.each(function (a, k) {
        const g = geom(a), col = a.sens === 'arrivee' ? 'var(--arrivee)' : 'var(--depart)';
        const c = d3.select(this).select('.corps').attr('d', g.corps).style('stroke', col).attr('stroke-width', g.w).style('opacity', 0.82);
        const t = d3.select(this).select('.tete').attr('d', g.tete).style('fill', col);
        if (anime) {
          const l = c.node().getTotalLength();
          c.attr('stroke-dasharray', `${l} ${l}`).attr('stroke-dashoffset', l)
            .transition().delay(k * 70).duration(850).ease(d3.easeCubicOut).attr('stroke-dashoffset', 0)
            .on('end', function () { d3.select(this).attr('stroke-dasharray', null); });
          t.style('opacity', 0).transition().delay(k * 70 + 700).duration(250).style('opacity', 0.95);
        } else t.interrupt().style('opacity', 0.95);
      });
      // Étiquettes des plus grandes flèches, côté « autre pays » (nom + effectif) : le second repère après la couleur.
      const vus = new Set(), E = [];
      L.slice(0, o.etiquettes == null ? 6 : o.etiquettes).forEach(a => {
        const autre = choisi ? (a.de === choisi ? a.vers : a.de) : a.vers;
        if (vus.has(autre)) return; vus.add(autre);
        const p = xy(C[autre]), s = choisi ? xy(C[choisi]) : xy(C[a.de]);
        E.push({ id: autre, p, droite: p[0] >= s[0], v: a.valeur });
      });
      const se = gEtiq.selectAll('text').data(E, e => e.id);
      se.exit().remove();
      se.enter().append('text').attr('class', 'etiquette-fleche').style('opacity', anime ? 0 : 1)
        .call(t => anime && t.transition().delay(900).duration(400).style('opacity', 1))
        .merge(se)
        .attr('x', e => e.p[0] + (e.droite ? 12 : -12)).attr('y', e => e.p[1] - 10)
        .attr('text-anchor', e => e.droite ? 'start' : 'end')
        .html(e => `${MIG.nom(e.id)} <tspan class="v">${MIG.fmt.compact(e.v)}</tspan>`);
      const pt = gEtiq.selectAll('circle.origine').data(choisi && C[choisi] ? [choisi] : []);
      pt.exit().remove();
      pt.enter().append('circle').attr('class', 'origine').attr('r', 6).merge(pt)
        .attr('cx', i => xy(C[i])[0]).attr('cy', i => xy(C[i])[1]);
      majEchelleFleches();
    }
    function dessinerPoints() {
      const r = optPoints.rayon || (() => 3);
      gPoints.selectAll('circle.point').data(points).join('circle').attr('class', 'point')
        .attr('cx', d => xy([d.lng, d.lat])[0]).attr('cy', d => xy([d.lng, d.lat])[1]).attr('r', d => r(d.valeur))
        .style('fill', optPoints.couleur || 'var(--b6)').style('fill-opacity', optPoints.opacite || 0.55)
        .on('mousemove', (ev, d) => d.bulle && montrer(ev, d.bulle)).on('mouseleave', cacher);
    }

    // Panneau : légende des couleurs, bascule départs / arrivées, échelle des épaisseurs
    let panneau = null;
    if (o.panneau !== false) {
      panneau = document.createElement('div');
      panneau.className = 'panneau p-fleches';
      panneau.innerHTML = `<div class="leg-carte"></div>
        ${o.bascule === false ? '' : `<div class="bascule" style="margin-top:12px">
          <button data-mode="departs"><span class="trait-leg" style="background:var(--depart);margin-right:6px"></span>Départs</button>
          <button data-mode="arrivees"><span class="trait-leg" style="background:var(--arrivee);margin-right:6px"></span>Arrivées</button>
          <button data-mode="les-deux">Les deux</button></div>`}
        <div class="echelle-fleches"></div>`;
      conteneur.appendChild(panneau);
      panneau.querySelectorAll('[data-mode]').forEach(x => x.onclick = () => { g.mode(x.dataset.mode); });
      const z = document.createElement('div');
      z.className = 'panneau p-zoom';
      z.innerHTML = '<button class="bouton" title="Zoomer">+</button><button class="bouton" title="Dézoomer">−</button><button class="bouton" title="Vue d\'ensemble">⟲</button>';
      const [zp, zm, zr] = z.querySelectorAll('button');
      zp.onclick = () => svg.transition().duration(400).call(zoom.scaleBy, 1.6);
      zm.onclick = () => svg.transition().duration(400).call(zoom.scaleBy, 1 / 1.6);
      zr.onclick = () => svg.transition().duration(600).call(zoom.transform, d3.zoomIdentity);
      conteneur.appendChild(z);
    }
    function majEchelleFleches() {
      if (!panneau) return;
      panneau.querySelectorAll('[data-mode]').forEach(x => x.classList.toggle('actif', x.dataset.mode === mode));
      const el = panneau.querySelector('.echelle-fleches');
      el.style.display = fleches.length ? '' : 'none';
      if (!fleches.length) { el.innerHTML = ''; return; }
      // Trois flèches de référence : la plus grande, la moitié, le dixième (valeurs arrondies).
      const rond = v => { const p = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
      el.innerHTML = `<div style="color:var(--encre)"><b>Épaisseur ∝ nombre de ${unite()}</b></div>` +
        [vmax, vmax / 2, vmax / 10].map(rond).map(v =>
          `<div><i style="width:32px;height:${largeur(v).toFixed(1)}px"></i>${MIG.fmt.n0(v)}</div>`).join('');
    }

    const g = {
      svg, projection: proj,
      get choisi() { return choisi; },
      redessiner() { colorer(); dessinerFleches(false); },
      regler(nouveau) { Object.assign(o, nouveau); colorer(); },
      /** Met un pays en avant et dessine ses flèches (animées). */
      choisir(i, opt = {}) {
        choisi = i; focus = new Set(opt.focus || []);
        g.fleches(opt.fleches || []);
      },
      /** Dessine une liste de flèches (pays choisi ou non). */
      fleches(liste) {
        fleches = liste.slice();
        vmax = Math.max(1, ...fleches.map(a => a.valeur || 0));
        colorer(); gFleches.selectAll('*').remove(); gEtiq.selectAll('*').remove(); dessinerFleches(true);
      },
      mode(m) { mode = m; colorer(); dessinerFleches(true); },
      points(liste, opt = {}) { points = liste; optPoints = opt; dessinerPoints(); },
      liberer() { choisi = null; focus = new Set(); fleches = []; colorer(); dessinerFleches(false); cacher(); }
    };
    MIG.surTheme(() => colorer());
    MIG.fiche._surFermer.push(() => g.liberer());
    addEventListener('resize', cadrer);
    cadrer(); colorer(); majEchelleFleches();
    return g;
  };

  // ---- Fiche pays (panneau de droite) -------------------------------------------
  /**
   * MIG.fiche.ouvrir({
   *   iso: 'CMR', titre (défaut : nom), lieu (défaut : sous-région · population),
   *   badges: ['Top 10'], kpis: [{ lib, val, unite, det, principal: true }], kpisDeux: false,
   *   comparaison: { titre, fmt, lignes: [{ lib, valeur, type: 'pays'|'cemac'|'monde' }] },
   *   rang: 'html libre, ex. « 12<sup>e</sup> sur 233 pays »',
   *   serie: { titre, x: [1990, …], y: [...], fmt },
   *   sections: [{ titre, couleur: 'var(--depart)', chips: [{ iso, v }] } | { titre, html }],
   *   note: 'html', surChip: iso => {}
   * })
   */
  MIG.fiche = {
    _surFermer: [],
    ouvrir(s) {
      // La fiche n'existe que sur le globe : sur le planisphère, le clic montre seulement les flèches.
      if (document.body.classList.contains('sur-planisphere')) return;
      const P =(window.PAYS_BASE || {})[s.iso] || {};
      const nom = s.titre || MIG.nom(s.iso);
      const badges = [...(P.cemac ? ['<span class="badge cemac">CEMAC</span>'] : []),
                      ...(s.badges || []).map(b => `<span class="badge">${b}</span>`)];
      const lieu = s.lieu || [P.sous_region, P.pop ? `${MIG.fmt.n1(P.pop / 1e6)} M d'habitants (${P.pop_annee})` : null].filter(Boolean).join(' · ');
      const photo = P.capitale ? `<img src="photos/${s.iso}.jpg" alt="${P.capitale}" onerror="this.remove()">` : '';
      const kpis = (s.kpis || []).map(k => `<div class="kpi${k.principal ? ' principal' : ''}"><div class="lib">${k.lib}</div>
          <div class="val chiffre">${k.val}${k.unite ? `<small>${k.unite}</small>` : ''}</div>${k.det ? `<div class="det">${k.det}</div>` : ''}</div>`).join('');
      const comp = s.comparaison ? comparaison(s.comparaison) : '';
      const serie = s.serie ? `<div class="section-fiche serie"><h4>${s.serie.titre || 'Évolution'}</h4>${MIG.miniSerie(s.serie.x, s.serie.y, s.serie.fmt)}</div>` : '';
      const sections = (s.sections || []).map(x => `<div class="section-fiche"><h4>${x.couleur ? `<span class="trait-leg" style="background:${x.couleur}"></span>` : ''}${x.titre}</h4>` +
        (x.chips ? (x.chips.length ? `<div class="chips">${x.chips.map(c => chip(c, s.surChip)).join('')}</div>` : '<span class="vide">Aucune donnée</span>') : (x.html || '')) + '</div>').join('');
      document.getElementById('fiche-contenu').innerHTML = `
        <div class="entete">${photo}<div class="titre-photo">${P.capitale ? `<small>Capitale</small><div>${P.capitale}</div>` : `<div>${nom}</div>`}</div></div>
        ${P.capitale && P.credit ? `<div class="credit">Photo : ${P.credit}</div>` : ''}
        <div class="corps"><h2>${nom}</h2><div class="lieu">${lieu}</div><div class="badges">${badges.join('')}</div>
          <div class="kpis${s.kpisDeux ? ' deux' : ''}">${kpis}</div>${s.rang ? `<div class="rang">${s.rang}</div>` : ''}
          ${comp}${serie}${sections}${s.note ? `<div class="notion" style="margin-top:14px">${s.note}</div>` : ''}</div>`;
      document.querySelectorAll('#fiche .chip.cliquable').forEach(c => c.onclick = () => s.surChip && s.surChip(c.dataset.iso));
      const f = document.getElementById('fiche'); f.classList.add('ouverte'); f.scrollTop = 0;
      document.body.classList.add('fiche-ouverte');
    },
    fermer() {
      const f = document.getElementById('fiche'); if (!f || !f.classList.contains('ouverte')) return;
      f.classList.remove('ouverte'); document.body.classList.remove('fiche-ouverte');
      MIG.fiche._surFermer.forEach(fn => fn());
    },
    surFermer(fn) { MIG.fiche._surFermer.push(fn); }
  };
  function chip(c, surChip) {
    const v = c.v != null ? `<span class="v">${c.v}</span>` : '';
    return `<span class="chip${surChip && c.cliquable !== false ? ' cliquable' : ''}" data-iso="${c.iso}">${c.nom || MIG.nom(c.iso)}${v}</span>`;
  }
  function comparaison(c) {
    const f = c.fmt || MIG.fmt.n1, max = Math.max(...c.lignes.map(l => l.valeur || 0)) || 1;
    return `<div class="section-fiche compare"><h4>${c.titre || 'Comparaison'}</h4>` + c.lignes.map(l =>
      `<div class="ligne ${l.type || ''}"><span>${l.lib}</span><div class="piste"><i style="width:${vide(l.valeur) ? 0 : Math.max(1.5, 100 * l.valeur / max)}%"></i></div><b>${f(l.valeur)}</b></div>`).join('') + '</div>';
  }

  /** Mini-série en SVG (aire + ligne + dernier point), valeurs de début et de fin écrites. */
  MIG.miniSerie = function (x, y, fmt = MIG.fmt.compact) {
    const pts = x.map((xi, k) => [xi, y[k]]).filter(p => !vide(p[1]));
    if (pts.length < 2) return '<span class="vide">Série indisponible</span>';
    const W = 380, H = 96, g = 6, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y1 = Math.max(...ys) * 1.08 || 1;
    const X = v => g + (v - x0) / (x1 - x0 || 1) * (W - 2 * g), Y = v => H - 22 - v / y1 * (H - 40);
    const d = pts.map((p, k) => (k ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join('');
    const aire = d + `L${X(x1).toFixed(1)},${H - 22}L${X(x0).toFixed(1)},${H - 22}Z`;
    const a = pts[0], b = pts[pts.length - 1];
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Évolution de ${a[0]} à ${b[0]}">
      <path class="aire" d="${aire}"/><path class="ligne-serie" d="${d}"/>
      <circle class="point" cx="${X(b[0])}" cy="${Y(b[1])}" r="5"/>
      <text x="${X(a[0])}" y="${H - 4}">${a[0]}</text><text x="${X(b[0])}" y="${H - 4}" text-anchor="end">${b[0]}</text>
      <text x="${X(a[0])}" y="${Y(a[1]) - 8}">${fmt(a[1])}</text>
      <text class="fort" x="${X(b[0]) - 9}" y="${Y(b[1]) - 9}" text-anchor="end">${fmt(b[1])}</text></svg>`;
  };

  // ---- Compteur animé (chiffre-choc) ------------------------------------------------
  /** MIG.compteur(el, 304000000, { duree: 2200, fmt: v => MIG.fmt.n0(v) }) */
  MIG.compteur = function (el, cible, o = {}) {
    const duree = o.duree || 2200, fmt = o.fmt || MIG.fmt.n0, t0 = performance.now();
    const pas = t => {
      const k = Math.min(1, (t - t0) / duree), e = 1 - Math.pow(1 - k, 3);
      el.innerHTML = fmt(k < 1 ? cible * e : cible);
      if (k < 1) requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  };

  // ---- Lecteur temporel ---------------------------------------------------------------
  /**
   * const l = MIG.lecteur(el, [1990, 1995, …, 2024], annee => { … }, { depart: 2024, intervalle: 1100 });
   * l.aller(2010) ; l.jouer() ; l.arreter()
   */
  MIG.lecteur = function (el, annees, surChange, o = {}) {
    let k = Math.max(0, annees.indexOf(o.depart != null ? o.depart : annees[annees.length - 1])), minuterie = null;
    el.classList.add('lecteur-bloc');
    el.innerHTML = `<div class="lecteur"><button class="jouer" title="Lecture">▶</button><div class="annee chiffre"></div>
      <input type="range" min="0" max="${annees.length - 1}" step="1" value="${k}" aria-label="Année"></div>
      <div class="bornes"><span>${annees[0]}</span><span>${annees[annees.length - 1]}</span></div>`;
    const b = el.querySelector('.jouer'), r = el.querySelector('input'), a = el.querySelector('.annee');
    const aller = i => { k = i; r.value = i; a.textContent = annees[i]; surChange(annees[i]); };
    const arreter = () => { clearInterval(minuterie); minuterie = null; b.textContent = '▶'; b.title = 'Lecture'; };
    const jouer = () => {
      if (k >= annees.length - 1) aller(0);
      b.textContent = '❚❚'; b.title = 'Pause';
      minuterie = setInterval(() => { if (k >= annees.length - 1) arreter(); else aller(k + 1); }, o.intervalle || 1100);
    };
    b.onclick = () => minuterie ? arreter() : jouer();
    r.oninput = () => { arreter(); aller(+r.value); };
    aller(k);
    return { aller: an => aller(annees.indexOf(an)), jouer, arreter, get annee() { return annees[k]; } };
  };
})();
