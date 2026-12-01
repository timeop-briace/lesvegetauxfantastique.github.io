(() => {
  const catalogue=document.querySelector('#catalogue');
  const alphabet=document.querySelector('#alphabet');
  const search=document.querySelector('#search');
  const normaliser=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const arbres=window.arbres.slice().sort((a,b)=>a.nom.localeCompare(b.nom,'fr',{sensitivity:'base'}));
  const lettres=[...new Set(arbres.map(a=>normaliser(a.nom)[0].toUpperCase()))];
  let lettreActive='';

  function afficherArbre(arbre){
    const card=document.createElement('article');
    card.className='card';
    card.dataset.letter=normaliser(arbre.nom)[0];
    card.dataset.search=normaliser(`${arbre.nom} ${arbre.latin} ${arbre.famille} ${arbre.lieu} ${arbre.fait}`);
    card.innerHTML=`<div class="photo"><img loading="lazy" alt="Photographie de ${arbre.nom} (${arbre.latin})"><span class="tag">${arbre.famille}</span><span class="photo-status">Recherche d’une photo…</span></div><div class="card-body"><h3>${arbre.nom}</h3><div class="latin">${arbre.latin}</div><p class="description">${arbre.lieu}</p><div class="fact"><strong>Le saviez-vous&nbsp;?</strong><span>${arbre.fait}</span></div></div>`;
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

  // Ne télécharge les photos qu’à l’approche des fiches visibles : chaque image
  // est cherchée avec le nom latin de son espèce, sans image générique partagée.
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(entry.isIntersecting){const item=cards.find(x=>x.card===entry.target);if(item&&!item.card.dataset.photoRequested){item.card.dataset.photoRequested='true';chargerPhoto(item.arbre,item.card)}observer.unobserve(entry.target)}
    }),{rootMargin:'300px'});
    cards.forEach(({card})=>observer.observe(card));
  }else cards.forEach(({arbre,card})=>chargerPhoto(arbre,card));
  search.addEventListener('input',filtrer);
  filtrer();
})();
