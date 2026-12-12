(async()=>{
 try{
  const response=await fetch('/admin/config.json',{cache:'no-store'});if(!response.ok)throw new Error('Configurazione non disponibile');
  const config=await response.json();
  const previewResponse=await fetch('/admin/preview-settings.json',{cache:'no-store'});
  const presentation=previewResponse.ok?await previewResponse.json():{photos:{},business:{name:'Allevamento Cocker Montecorno'}};
  const CMS=window.CMS,h=window.h;
  CMS.registerPreviewStyle('/admin/preview.css');
  function asset(getAsset,path){if(!path)return '';try{return String(getAsset(path)||path);}catch{return path;}}
  function pair(value){return value&&typeof value==='object'?`${value.line1||''}\n${value.line2||''}`:value;}
  function pagePreview(key){return function Preview({entry,getAsset}){
   const data=entry.get('data').toJS();
   const title=pair(data[`${key==='home'?'hero':key}Title`])||data.name||data.seo?.title||'Anteprima';
   const image=data.image||(key==='puppies'?presentation.photos.puppies?.src:key==='story'?presentation.photos.portrait?.src:presentation.photos.hero?.src);
   const nodes=[h('div',{className:'preview-brand',key:'brand'},presentation.business.name),h('h1',{style:{whiteSpace:'pre-line'},key:'title'},title)];
   if(image)nodes.push(h('img',{src:asset(getAsset,image),alt:'',key:'image'}));
   if(key==='dog-records'){
    nodes.push(h('div',{className:'specs',key:'specs'},h('p',{},`Mantello: ${data.coat||'—'}`),h('p',{},`Sesso: ${data.sex==='male'?'Maschio':data.sex==='female'?'Femmina':'Non indicato'}`),h('p',{},`Anno di nascita: ${data.born||'—'}`),h('p',{},`Pedigree: ${data.pedigree?'✓':'—'} · Test: ${data.tests?'✓':'—'}`)));
    for(const field of ['descriptionIt','descriptionEn','awardsIt','awardsEn'])if(data[field])nodes.push(h('p',{key:field},data[field]));
    if(data.gallery&&data.gallery.length)nodes.push(h('div',{className:'preview-gallery',key:'gallery',style:{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:'8px'}},data.gallery.filter(Boolean).map((src,i)=>h('img',{src:asset(getAsset,src),alt:'',key:'g'+i,style:{aspectRatio:'3/4',objectFit:'cover',width:'100%'}}))));
    const categories=[data.champion?'Nella storia':'',data.retired?'Ritirato':'',data.availableForFoster?'Affido':''].filter(Boolean);if(categories.length)nodes.push(h('p',{className:'preview-muted',key:'categories'},categories.join(' · ')));
    if(data.illustrative)nodes.push(h('p',{className:'demo',key:'demo'},'Scheda dimostrativa'));
   }else if(key==='gallery-photos'){
    nodes.push(h('p',{key:'it'},data.captionIt),h('p',{key:'en'},data.captionEn));
   }else{
    const sections={home:['homeIntroTitle','homeIntro','worldTitle','worldNote','homePuppyTitle','homePuppyText'],puppies:['puppiesIntro','careTitle','careText','europeTitle','europeText'],story:['storyIntro','storyFirstTitle','storyFirst','storySecond','storyQuote','storyEnd'],gallery:['galleryIntro','galleryNote'],dogs:['dogsIntro','demoNote'],champions:['championsIntro'],foster:['fosterIntro','fosterWhyTitle','fosterWhyText','fosterConditionsTitle','fosterAreaTitle','fosterAreaText']}[key]||[];
    for(const field of sections){if(data[field])nodes.push(h(/Title$|^litter$/.test(field)?'h2':'p',{key:field},pair(data[field])));}
    if(Array.isArray(data.historyDogs))nodes.push(h('ol',{key:'history'},data.historyDogs.map((d,i)=>h('li',{key:'d'+i},`${d.before?d.before+' — ':''}${d.name||''}${d.note?' ('+d.note+')':''}`))));
    if(Array.isArray(data.historyGallery))data.historyGallery.forEach((p,i)=>{if(p&&p.image)nodes.push(h('img',{src:asset(getAsset,p.image),alt:'',key:'hg'+i}));});
    if(data.currentLitter){const v=data.currentLitter;nodes.push(h('h2',{key:'current'},`${v.bornLabel} ${v.bornPeriod}`),h('p',{key:'ready'},`${v.readyLabel} ${v.readyPeriod}`),h('p',{key:'litter-intro'},v.intro),h('p',{key:'males'},`${v.malesLabel}: ${v.males}`),h('p',{key:'females'},`${v.femalesLabel}: ${v.females}`));}if(data.nextLitter){const v=data.nextLitter;nodes.push(h('h2',{key:'next'},v.period),h('p',{key:'next-text'},v.intro),h('p',{key:'next-colours'},v.colours),h('p',{key:'mother'},`${v.motherLabel}: ${v.mother}`),h('p',{key:'father'},`${v.fatherLabel}: ${v.father}`));}if(data.fosterConditions)for(const [i,item] of data.fosterConditions.entries())nodes.push(h('h2',{key:'condition'+i},item.heading),h('p',{key:'condition-text'+i},item.text));
    if(data.checks)nodes.push(h('ul',{key:'checks'},...data.checks.map((v,i)=>h('li',{key:i},v))));
    if(data.faqs)for(const [i,item] of data.faqs.entries())nodes.push(h('h2',{key:'q'+i},item.question),h('p',{key:'a'+i},item.answer));
    if(key==='settings')for(const [name,photo] of Object.entries(data.photos||{}))nodes.push(h('h2',{key:name},({hero:'Copertina',puppies:'Cuccioli',portrait:'Storia'})[name]),h('img',{key:name+'img',src:asset(getAsset,photo.src),alt:photo.altIt||''}));
    if(key==='common'){for(const [field,text] of Object.entries(data.contactSection||{}))if(['contactTitle','contactText','phoneNotice','location'].includes(field))nodes.push(h(field==='contactTitle'?'h2':'p',{key:field},text));}
   }
   if(data.seo)nodes.push(h('div',{className:'seo',key:'seo'},h('h3',{},'Anteprima ricerca'),h('strong',{},data.seo.title),h('p',{},data.seo.description)));
   return h('article',{className:'preview'},...nodes);
  };}
  for(const collection of config.collections){CMS.registerPreviewTemplate(collection.name,pagePreview(collection.name));for(const file of collection.files||[])CMS.registerPreviewTemplate(file.name,pagePreview(collection.name));}
  CMS.registerEventListener({name:'preSave',handler:({entry})=>{
   const collection=config.collections.find(c=>c.name===entry.get('collection'));
   const definition=collection?.files?.find(file=>file.name===entry.get('slug'))||collection;
   const data=entry.get('data').toJS();
   const validatePhotos=(fields,values)=>{for(const field of fields||[]){const value=values[field.name];if(field.widget==='image'&&typeof value==='string'&&value&&(!/^\/images\/[^?#%\\\u0000-\u001f]+\.(jpe?g|png|webp|avif|gif)$/i.test(value)||value.split('/').some(part=>part==='..'||part==='.')))throw new Error('Usa una foto JPG, PNG, WebP, AVIF o GIF caricata nella libreria immagini.');if(field.widget==='object'&&value)validatePhotos(field.fields,value);}};
   validatePhotos(definition?.fields,data);
   if(collection?.name==='dog-records'&&!data.illustrative&&!data.image)throw new Error('Carica una fotografia reale prima di disattivare Scheda dimostrativa.');
  }});
  CMS.init({config});
 }catch(error){console.error('CMS:',error.message);document.querySelector('#cms-load-error').hidden=false;}
})();
