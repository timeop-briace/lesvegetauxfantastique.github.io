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
      <a class="plant-modal-link" target="_blank" rel="noreferrer">Lire la source Wikipédia ↗</a>
    </div>`;
  document.body.append(modal);
  const box = modal.querySelector('.plant-modal-box');
  const text = modal.querySelector('.plant-modal-text');
  const source = modal.querySelector('.plant-modal-link');

  const style = document.createElement('style');
  style.textContent = `
    .card { cursor: pointer; }
    .card:focus-visible { outline: 3px solid #426b4c; outline-offset: 3px; }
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
    text.innerHTML = `<p>Chargement de la biographie…</p>`;
    source.hidden = true;
    const fallback = `<p>${arbre.lieu}</p><p><strong>Le saviez-vous ?</strong> ${arbre.fait}</p>`;
    try {
      const url = `https://fr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(arbre.latin.replaceAll(' ', '_'))}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error('Article absent');
      const data = await response.json();
      if (!data.extract) throw new Error('Biographie absente');
      text.innerHTML = `<p>${data.extract}</p>${fallback}`;
      source.href = data.content_urls?.desktop?.page || `https://fr.wikipedia.org/wiki/${encodeURIComponent(arbre.latin.replaceAll(' ', '_'))}`;
      source.hidden = false;
    } catch (error) {
      text.innerHTML = `<p>La biographie en ligne n’est pas disponible actuellement.</p>${fallback}`;
      source.href = `https://fr.wikipedia.org/wiki/${encodeURIComponent(arbre.latin.replaceAll(' ', '_'))}`;
      source.hidden = false;
    }
  }

  function afficherArbre(arbre) {
    const card = document.createElement('article');
    card.className = 'card';
    card.tabIndex = 0;
    card.dataset.letter = normaliser(arbre.nom)[0];
    card.dataset.search = normaliser(`${arbre.nom} ${arbre.latin} ${arbre.famille} ${arbre.lieu} ${arbre.fait}`);
    card.setAttribute('aria-label', `Voir la biographie de ${arbre.nom}`);
    card.innerHTML = `<div class="photo"><img alt="${arbre.nom} (${arbre.latin})"><span class="tag">${arbre.famille}</span><span class="photo-status">Cliquez pour la biographie</span></div><div class="card-body"><h3>${arbre.nom}</h3><p class="latin">${arbre.latin}</p><p>${arbre.lieu}</p><p class="fact">${arbre.fait}</p></div>`;
    card.addEventListener('click', () => ouvrirBiographie(arbre));
    card.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); ouvrirBiographie(arbre); } });
    catalogue.append(card);
    return card;
  }

  const cards = arbres.map(arbre => ({ arbre, card: afficherArbre(arbre) }));
  const lettres = [...new Set(arbres.map(a => normaliser(a.nom)[0].toUpperCase()))].sort((a, b) => a.localeCompare(b, 'fr'));
  lettres.forEach(lettre => {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = lettre;
    button.addEventListener('click', () => { lettreActive = lettreActive === lettre ? '' : lettre; filtrer(); });
    li.append(button); alphabet.append(li);
  });

  function filtrer() {
    const query = normaliser(search.value.trim());
    let visibles = 0;
    cards.forEach(({ arbre, card }) => {
      const visible = (!lettreActive || card.dataset.letter === normaliser(lettreActive)) && card.dataset.search.includes(query);
      card.hidden = !visible; if (visible) visibles++;
    });
    count.textContent = `${visibles} arbre${visibles > 1 ? 's' : ''} affiché${visibles > 1 ? 's' : ''} · ${arbres.length} espèces au catalogue`;
  }
  search.addEventListener('input', filtrer);
  filtrer();
})();
