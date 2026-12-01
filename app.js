(() => {
  const catalogue = document.querySelector('#catalogue');
  const alphabet = document.querySelector('#alphabet');
  const search = document.querySelector('#search');
  const count = document.querySelector('#count');
  const normaliser = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const arbres = window.arbres.slice().sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }));
  let lettreActive = '';

  const modal = document.createElement('div');
  modal.className = 'plant-modal';
  modal.hidden = true;
  modal.innerHTML = `
    <div class="plant-modal-box" role="dialog" aria-modal="true" aria-labelledby="plant-modal-title">
      <button class="plant-modal-close" type="button" aria-label="Fermer">×</button>
      <p class="plant-modal-family"></p>
      <h2 id="plant-modal-title"></h2>
      <p class="plant-modal-latin"></p>
      <div class="plant-modal-text"></div>
      <a class="plant-modal-link" target="_blank" rel="noreferrer">Lire l’article complet sur Wikipédia ↗</a>
    </div>`;
  document.body.append(modal);
  const box = modal.querySelector('.plant-modal-box');
  const text = modal.querySelector('.plant-modal-text');
  const source = modal.querySelector('.plant-modal-link');

  const style = document.createElement('style');
  style.textContent = `
    .card { cursor: pointer; }
    .card:focus-visible { outline: 3px solid #426b4c; outline-offset: 3px; }
    .plant-name-button { padding: 0; border: 0; background: none; color: inherit; font: inherit; font-weight: inherit; text-align: left; cursor: pointer; }
    .plant-name-button:hover { color: #426b4c; text-decoration: underline; }
    .plant-name-button:focus-visible { outline: 2px solid #426b4c; outline-offset: 3px; }
    .photo-unavailable img { opacity: .35; }
    .plant-modal { position: fixed; inset: 0; z-index: 20; display: grid; place-items: center; padding: 18px; background: rgba(16,39,29,.82); }
    .plant-modal[hidden] { display: none; }
    .plant-modal-box { position: relative; width: min(760px, 100%); max-height: 90vh; overflow: auto; padding: 34px; border-radius: 8px; background: #f5f3eb; color: #203329; box-shadow: 0 20px 70px rgba(0,0,0,.35); }
    .plant-modal-box h2 { margin: 0 45px 2px 0; font: 2.2rem Georgia, serif; }
    .plant-modal-family { display: inline-block; margin: 0 0 15px; padding: 4px 10px; border-radius: 15px; background: #dfe9dc; color: #183c2b; }
    .plant-modal-latin { margin-top: 0; font-style: italic; color: #69766c; }
    .plant-modal-text { line-height: 1.75; white-space: pre-line; }
    .plant-modal-text p { margin: 0 0 1em; }
    .plant-modal-close { position: absolute; top: 14px; right: 16px; width: 38px; height: 38px; border: 0; border-radius: 50%; background: #e1e9dd; color: #183c2b; font-size: 1.6rem; cursor: pointer; }
    .plant-modal-link { color: #315b3d; }
  `;
  document.head.append(style);

  function closeModal() { modal.hidden = true; document.body.style.overflow = ''; }
  modal.querySelector('.plant-modal-close').addEventListener('click', closeModal);
  modal.addEventListener('click', event => { if (event.target === modal) closeModal(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !modal.hidden) closeModal(); });

  async function ouvrirBiographie(arbre) {
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    modal.querySelector('.plant-modal-family').textContent = arbre.famille;
    modal.querySelector('#plant-modal-title').textContent = arbre.nom;
    modal.querySelector('.plant-modal-latin').textContent = arbre.latin;
    text.innerHTML = '<p>Chargement de la biographie…</p>';
    source.hidden = true;

    const titre = arbre.latin.replaceAll(' ', '_');
    const urlArticle = `https://fr.wikipedia.org/wiki/${encodeURIComponent(titre)}`;
    try {
      const params = new URLSearchParams({
        action: 'query', prop: 'extracts', explaintext: '1', redirects: '1',
        format: 'json', formatversion: '2', origin: '*', titles: arbre.latin
      });
      const response = await fetch(`https://fr.wikipedia.org/w/api.php?${params}`);
      if (!response.ok) throw new Error('Article indisponible');
      const data = await response.json();
      const page = data.query?.pages?.[0];
      if (!page || page.missing || !page.extract) throw new Error('Biographie absente');
      text.innerHTML = page.extract.split(/\n+/).filter(Boolean).map(p => `<p>${p}</p>`).join('');
      source.href = page.fullurl || urlArticle;
      source.hidden = false;
    } catch (error) {
      text.innerHTML = `<p>${arbre.lieu}</p><p><strong>Le saviez-vous ?</strong> ${arbre.fait}</p>`;
      source.href = urlArticle;
      source.hidden = false;
    }
  }

  const cachePhotos = new Map();

  async function chargerPhoto(arbre, image) {
    if (cachePhotos.has(arbre.latin)) {
      appliquerPhoto(cachePhotos.get(arbre.latin), image);
      return;
    }

    const recherches = [
      `"${arbre.latin}"`,
      `"${arbre.nom}"`,
      `${arbre.latin} (arbre)`
    ];

    for (const recherche of recherches) {
      try {
        const params = new URLSearchParams({
          action: 'query', generator: 'search', gsrsearch: `${recherche} filetype:bitmap`,
          gsrnamespace: '6', gsrlimit: '20', prop: 'imageinfo', iiprop: 'url|mime',
          iiurlwidth: '900', format: 'json', origin: '*'
        });
        const response = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`);
        if (!response.ok) continue;
        const data = await response.json();
        const pages = Object.values(data.query?.pages || {});

        const score = page => {
          const titre = normaliser(page.title || '').replace(/^file:/, '');
          const latin = normaliser(arbre.latin);
          const nom = normaliser(arbre.nom);
          let valeur = 0;
          if (titre.includes(latin)) valeur += 100;
          if (titre.includes(nom)) valeur += 70;
          if (/\.svg$/i.test(titre)) valeur -= 100;
          if (/map|carte|range|distribution|icon|logo|drawing|dessin/i.test(titre)) valeur -= 40;
          if (/whole|tree|trunk|flowers|foliage|leaves|habit/i.test(titre)) valeur += 15;
          return valeur;
        };

        const candidats = pages
          .map(page => ({ page, score: score(page) }))
          .filter(({ page, score }) => score > 0 && page.imageinfo?.[0]?.mime?.startsWith('image/'))
          .sort((a, b) => b.score - a.score);

        const meilleur = candidats[0]?.page;
        if (meilleur) {
          const url = meilleur.imageinfo[0].thumburl || meilleur.imageinfo[0].url;
          if (url) {
            cachePhotos.set(arbre.latin, url);
            appliquerPhoto(url, image);
            return;
          }
        }
      } catch (error) {
        // Essayer la prochaine formulation.
      }
    }

    cachePhotos.set(arbre.latin, null);
    appliquerPhoto(null, image);
  }

  function appliquerPhoto(url, image) {
    if (url) {
      image.onload = () => image.closest('.photo')?.classList.remove('photo-unavailable');
      image.onerror = () => image.closest('.photo')?.classList.add('photo-unavailable');
      image.src = url;
    } else {
      image.closest('.photo')?.classList.add('photo-unavailable');
    }
  }

  function afficherArbre(arbre) {
    const card = document.createElement('article');
    card.className = 'card';
    card.tabIndex = 0;
    card.dataset.letter = normaliser(arbre.nom)[0];
    card.dataset.search = normaliser(`${arbre.nom} ${arbre.latin} ${arbre.famille} ${arbre.lieu} ${arbre.fait}`);
    card.setAttribute('aria-label', `Voir la biographie de ${arbre.nom}`);
    card.innerHTML = `<div class="photo"><img alt="${arbre.nom} (${arbre.latin})" loading="lazy"><span class="tag">${arbre.famille}</span><span class="photo-status">Cliquez pour la biographie</span></div><div class="card-body"><h3><button class="plant-name-button" type="button">${arbre.nom}</button></h3><p class="latin">${arbre.latin}</p><p>${arbre.lieu}</p><p class="fact">${arbre.fait}</p></div>`;
    chargerPhoto(arbre, card.querySelector('img'));
    card.addEventListener('click', () => ouvrirBiographie(arbre));
    card.addEventListener('keydown', event => {
      if (event.target === card && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        ouvrirBiographie(arbre);
      }
    });
    catalogue.append(card);
    return card;
  }

  const cards = arbres.map(arbre => ({ arbre, card: afficherArbre(arbre) }));
  const lettres = [...new Set(arbres.map(a => normaliser(a.nom)[0].toUpperCase()))].sort((a, b) => a.localeCompare(b, 'fr'));
  lettres.forEach(lettre => {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = lettre;
    button.addEventListener('click', () => { lettreActive = lettreActive === lettre ? '' : lettre; filtrer(); });
    li.append(button);
    alphabet.append(li);
  });

  function filtrer() {
    const query = normaliser(search.value.trim());
    let visibles = 0;
    cards.forEach(({ card }) => {
      const visible = (!lettreActive || card.dataset.letter === normaliser(lettreActive)) && card.dataset.search.includes(query);
      card.hidden = !visible;
      if (visible) visibles++;
    });
    count.textContent = `${visibles} arbre${visibles > 1 ? 's' : ''} affiché${visibles > 1 ? 's' : ''} · ${arbres.length} espèces au catalogue`;
  }

  search.addEventListener('input', filtrer);
  filtrer();
})();
