(() => {
  const catalogue = document.querySelector('#catalogue');
  const alphabet = document.querySelector('#alphabet');
  const search = document.querySelector('#search');
  const count = document.querySelector('#count');
  const normaliser = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const arbres = window.arbres.slice().sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }));
  let lettreActive = '';
  let requeteBiographie = 0;

  const modal = document.createElement('div');
  modal.className = 'plant-modal';
  modal.hidden = true;
  modal.innerHTML = `
    <div class="plant-modal-box" role="dialog" aria-modal="true" aria-labelledby="plant-modal-title" tabindex="-1">
      <button class="plant-modal-close" type="button" aria-label="Fermer">×</button>
      <p class="plant-modal-family"></p>
      <h2 id="plant-modal-title"></h2>
      <p class="plant-modal-latin"></p>
      <div class="plant-modal-text" aria-live="polite"></div>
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
    @media (max-width: 600px) { .plant-modal-box { padding: 26px 20px; } .plant-modal-box h2 { font-size: 1.8rem; } }
  `;
  document.head.append(style);

  function fermerModal() {
    modal.hidden = true;
    document.body.style.overflow = '';
    requeteBiographie++;
  }
  modal.querySelector('.plant-modal-close').addEventListener('click', fermerModal);
  modal.addEventListener('click', event => { if (event.target === modal) fermerModal(); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !modal.hidden) fermerModal();
  });

  function afficherParagraphes(contenu) {
    text.replaceChildren();
    contenu.split(/\n{2,}/).map(paragraphe => paragraphe.trim()).filter(Boolean).forEach(paragraphe => {
      const p = document.createElement('p');
      p.textContent = paragraphe;
      text.append(p);
    });
  }

  async function ouvrirBiographie(arbre) {
    const numeroRequete = ++requeteBiographie;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    modal.querySelector('.plant-modal-family').textContent = arbre.famille;
    modal.querySelector('#plant-modal-title').textContent = arbre.nom;
    modal.querySelector('.plant-modal-latin').textContent = arbre.latin;
    text.replaceChildren();
    const chargement = document.createElement('p');
    chargement.textContent = 'Chargement de la biographie complète…';
    text.append(chargement);
    source.hidden = true;
    box.focus();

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
      if (numeroRequete !== requeteBiographie) return;
      afficherParagraphes(page.extract);
      source.href = page.fullurl || urlArticle;
      source.hidden = false;
    } catch (error) {
      if (numeroRequete !== requeteBiographie) return;
      afficherParagraphes(`${arbre.lieu}\n\nLe saviez-vous ? ${arbre.fait}\n\nLa biographie complète n’est pas disponible pour le moment. Consultez l’article Wikipédia pour en savoir plus.`);
      source.href = urlArticle;
      source.hidden = false;
    }
  }

  async function chargerPhoto(arbre, image) {
    const params = new URLSearchParams({
      action: 'query', generator: 'search', gsrsearch: `${arbre.latin} filetype:bitmap`,
      gsrnamespace: '6', gsrlimit: '1', prop: 'imageinfo', iiprop: 'url',
      iiurlwidth: '800', format: 'json', origin: '*'
    });
    try {
      const response = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`);
      if (!response.ok) throw new Error('Photo indisponible');
      const data = await response.json();
      const page = Object.values(data.query?.pages || {})[0];
      const imageUrl = page?.imageinfo?.[0]?.thumburl || page?.imageinfo?.[0]?.url;
      if (imageUrl) image.src = imageUrl;
      else image.closest('.photo')?.classList.add('photo-unavailable');
    } catch (error) {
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
    const image = card.querySelector('img');
    image.addEventListener('error', () => card.querySelector('.photo')?.classList.add('photo-unavailable'));
    chargerPhoto(arbre, image);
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
    button.addEventListener('click', () => {
      lettreActive = lettreActive === lettre ? '' : lettre;
      filtrer();
    });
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
