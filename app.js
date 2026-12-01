(() => {
  const catalogue=document.querySelector('#catalogue');
  const alphabet=document.querySelector('#alphabet');
  const search=document.querySelector('#search');
  const normaliser=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const arbres=window.arbres.slice().sort((a,b)=>a.nom.localeCompare(b.nom,'fr',{sensitivity:'base'}));
  const lettres=[...new Set(arbres.map(a=>normaliser(a.nom)[0].toUpperCase()))];
  let lettreActive='';

  // Une fiche de lecture accessible, alimentée par l’article Wikipédia de l’espèce.
  const style=document.createElement('style');
  style.textContent=`
    .card{cursor:pointer}.card:focus-visible{outline:3px solid #426b4c;outline-offset:4px}
    .bio-dialog{width:min(760px,calc(100% - 32px));max-height:min(86vh,900px);padding:0;border:0;border-radius:8px;background:#f5f3eb;color:#203329;box-shadow:0 24px 80px #10271db3}
    .bio-dialog::backdrop{background:#10271dcc;backdrop-filter:blur(3px)}
    .bio-head{position:sticky;top:0;z-index:1;padding:26px 30px 20px;background:#183c2b;color:#f5f3eb}
    .bio-head h2{margin:0 48px 4px 0;font:clamp(1.7rem,5vw,2.4rem)/1.15 Georgia,'Times New Roman',serif}
    .bio-latin{margin:0;color:#d4dfd1;font-style:italic}
    .bio-close{position:absolute;top:18px;right:20px;width:40px;height:40px;border:1px solid #ffffff70;border-radius:50%;background:transparent;color:white;font-size:1.5rem;cursor:pointer}
    .bio-content{padding:24px 30px 32px}.bio-family{display:inline-block;margin:0 0 18px;padding:4px 10px;border-radius:20px;background:#e1e9dd;color:#183c2b;font-size:.85rem}
    .bio-text{white-space:pre-line;line-height:1.8}.bio-text p{margin:0 0 1em}.bio-fallback{margin-top:22px;padding-top:18px;border-top:1px solid #dce1d7}
    .bio-source{display:inline-block;margin-top:12px;color:#315b3d}.bio-status{color:#69766c}
    .bio-action{display:inline-block;margin:12px 0 0;padding:8px 13px;border:1px solid #426b4c;border-radius:3px;background:transparent;color:#183c2b;font:inherit;cursor:pointer}
    .bio-action:hover{background:#e8ede5}@media(max-width:600px){.bio-head{padding:22px 20px 16px}.bio-content{padding:20px}.bio-close{right:12px}}
  `;
  document.head.append(style);
  const dialog=document.createElement('dialog');
  dialog.className='bio-dialog';
  dialog.setAttribute('aria-labelledby','bio-title');
  dialog.innerHTML='<header class="bio-head"><button class="bio-close" type="button" aria-label="Fermer la biographie">×</button><h2 id="bio-title"></h2><p class="bio-latin"></p></header><div class="bio-content"><span class="bio-family"></span><div class="bio-text" aria-live="polite"></div><div class="bio-fallback"></div><a class="bio-source" target="_blank" rel="noreferrer" hidden>Lire l’article source sur Wikipédia ↗</a></div>';
  document.body.append(dialog);
  const bioTitle=dialog.querySelector('#bio-title');
  const bioLatin=dialog.querySelector('.bio-latin');
  const bioFamily=dialog.querySelector('.bio-family');
  const bioText=dialog.querySelector('.bio-text');
  const bioFallback=dialog.querySelector('.bio-fallback');
  const bioSource=dialog.querySelector('.bio-source');
  let biographyRequest=0;

  function ajouterParagraphe(parent,texte){
    const p=document.createElement('p');
    p.textContent=texte;
    parent.append(p);
  }

  async function chargerBiographie(arbre,requestId){
    bioText.replaceChildren();
    bioFallback.replaceChildren();
    bioSource.hidden=true;
    const status=document.createElement('p');
    status.className='bio-status';
    status.textContent='Recherche de la biographie…';
    bioText.append(status);
    // La recherche MediaWiki récupère l’article complet en texte, sans HTML externe.
    for(const terme of [arbre.latin,arbre.nom]){
      try{
        const params=new URLSearchParams({action:'query',generator:'search',gsrsearch:terme,gsrnamespace:'0',gsrlimit:'1',prop:'extracts|info',explaintext:'1',inprop:'url',format:'json',origin:'*'});
        const response=await fetch(`https://fr.wikipedia.org/w/api.php?${params}`);
        if(!response.ok)throw new Error('Wikipédia indisponible');
        const data=await response.json();
        const page=Object.values(data.query?.pages||{})[0];
        if(requestId!==biographyRequest)return;
        if(page?.extract?.trim()){
          bioText.replaceChildren();
          // Le texte de l’article est conservé dans son intégralité et affiché en paragraphes.
          page.extract.split(/\n{2,}/).map(part=>part.trim()).filter(Boolean).forEach(part=>ajouterParagraphe(bioText,part));
          bioSource.href=page.fullurl||`https://fr.wikipedia.org/wiki/${encodeURIComponent((page.title||terme).replaceAll(' ','_'))}`;
          bioSource.hidden=false;
          break;
        }
      }catch(error){
        if(requestId!==biographyRequest)return;
      }
    }
    if(requestId!==biographyRequest)return;
    if(!bioText.childElementCount||bioText.querySelector('.bio-status')){
      bioText.replaceChildren();
      const message=document.createElement('p');
      message.className='bio-status';
      message.textContent='La biographie détaillée est indisponible pour le moment. Voici les informations du catalogue :';
      bioText.append(message);
    }
    bioFallback.className='bio-fallback';
    ajouterParagraphe(bioFallback,arbre.lieu);
    ajouterParagraphe(bioFallback,arbre.fait);
  }

  function ouvrirBiographie(arbre){
    biographyRequest++;
    const requestId=biographyRequest;
    bioTitle.textContent=arbre.nom;
    bioLatin.textContent=arbre.latin;
    bioFamily.textContent=arbre.famille;
    dialog.showModal();
    chargerBiographie(arbre,requestId);
  }
  dialog.querySelector('.bio-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
  dialog.addEventListener('close',()=>{biographyRequest++;});

  function afficherArbre(arbre){
    const card=document.createElement('article');
    card.className='card';
    card.dataset.letter=normaliser(arbre.nom)[0];
    card.dataset.search=normaliser(`${arbre.nom} ${arbre.latin} ${arbre.famille} ${arbre.lieu} ${arbre.fait}`);
    card.tabIndex=0;
    card.setAttribute('aria-label',`${arbre.nom}, ${arbre.latin}. Ouvrir la biographie.`);
    card.innerHTML=`<div class="photo"><img loading="lazy" alt="Photographie de ${arbre.nom} (${arbre.latin})"><span class="tag">${arbre.famille}</span><span class="photo-status">Recherche d’une photographie…</span></div><div class="card-body"><h3>${arbre.nom}</h3><p class="latin">${arbre.latin}</p><p>${arbre.lieu}</p><p class="fact">${arbre.fait}</p><button class="bio-action" type="button">Lire la biographie</button></div>`;
    card.addEventListener('click',event=>{
      if(event.target.closest('a'))return;
      ouvrirBiographie(arbre);
    });
    card.addEventListener('keydown',event=>{
      if((event.key==='Enter'||event.key===' ')&&event.target===card){event.preventDefault();ouvrirBiographie(arbre);}
    });
    catalogue.append(card);
    return card;
  }

  async function chargerPhoto(arbre,card){
    const img=card.querySelector('img');
    const status=card.querySelector('.photo-status');
    const titres=[arbre.latin,arbre.nom];
    for(const titre of titres){
      try{
        const url=`https://fr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titre.replaceAll(' ','_'))}`;
        const response=await fetch(url);
        if(!response.ok)continue;
        const data=await response.json();
        if(data.thumbnail?.source){
          img.src=data.thumbnail.source;
          status.textContent='Photo Wikipédia';
          status.title=`Image associée à l’article « ${data.title||titre} »`;
          return;
        }
      }catch(error){/* Wikipédia indisponible : essayer Commons. */}
    }
    try{
      const params=new URLSearchParams({action:'query',generator:'search',gsrsearch:`"${arbre.latin}"`,gsrnamespace:'6',gsrlimit:'8',prop:'imageinfo',iiprop:'url',iiurlwidth:'1000',format:'json',origin:'*'});
      const response=await fetch(`https://commons.wikimedia.org/w/api.php?${params}`);
      if(!response.ok)throw new Error('Commons indisponible');
      const data=await response.json();
      const pages=Object.values(data.query?.pages||{});
      const page=pages.find(p=>p.imageinfo?.[0]?.thumburl)||pages.find(p=>p.imageinfo?.[0]?.url);
      if(page){
        const info=page.imageinfo[0];
        img.src=info.thumburl||info.url;
        const fileUrl=`https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title.replaceAll(' ','_'))}`;
        status.innerHTML=`<a href="${fileUrl}" target="_blank" rel="noreferrer">Photo : ${page.title.replace(/^File:/,'')}</a>`;
        return;
      }
    }catch(error){/* Aucun résultat trouvé */}
    img.removeAttribute('src');
    status.textContent='Photo indisponible pour le moment';
    img.alt=`Aucune photographie trouvée pour ${arbre.nom} (${arbre.latin})`;
  }

  const cards=arbres.map(arbre=>({arbre,card:afficherArbre(arbre)}));
  const empty=document.createElement('div');
  empty.className='empty';
  empty.textContent='Aucun arbre ne correspond à votre recherche. Essayez un autre nom.';
  catalogue.append(empty);

  function filtrer(){
    let visibles=0;
    cards.forEach(({card})=>{
      const okLettre=!lettreActive||card.dataset.letter===normaliser(lettreActive);
      const okTexte=card.dataset.search.includes(normaliser(search.value.trim()));
      card.hidden=!(okLettre&&okTexte);
      if(!card.hidden)visibles++;
    });
    empty.classList.toggle('show',visibles===0);
    document.querySelector('#count').textContent=`${visibles} arbre${visibles>1?'s':''} affiché${visibles>1?'s':''} · ${arbres.length} espèces au catalogue`;
  }

  lettres.sort((a,b)=>a.localeCompare(b,'fr')).forEach(lettre=>{
    const li=document.createElement('li');
    const button=document.createElement('button');
    button.type='button';button.textContent=lettre;
    button.setAttribute('aria-label',`Afficher les arbres en ${lettre}`);
    button.addEventListener('click',()=>{
      lettreActive=lettreActive===lettre?'':lettre;
      document.querySelectorAll('.alphabet button').forEach(b=>b.classList.toggle('active',b===button&&lettreActive===lettre));
      filtrer();
    });
    li.append(button);alphabet.append(li);
  });

  // Ne télécharge les photos qu’à l’approche des fiches visibles.
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(entry.isIntersecting){const item=cards.find(x=>x.card===entry.target);if(item&&!item.card.dataset.photoRequested){item.card.dataset.photoRequested='true';chargerPhoto(item.arbre,item.card);}}
    }),{rootMargin:'300px'});
    cards.forEach(({card})=>observer.observe(card));
  }else cards.forEach(({arbre,card})=>chargerPhoto(arbre,card));
  search.addEventListener('input',filtrer);
  filtrer();
})();
