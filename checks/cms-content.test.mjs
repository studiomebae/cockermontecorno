import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,cp,readFile,writeFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile),root=fileURLToPath(new URL('../',import.meta.url));
async function fixture(t){const dir=await mkdtemp(join(tmpdir(),'montecorno-cms-'));t.after(()=>rm(dir,{recursive:true,force:true}));await cp(join(root,'content'),join(dir,'content'),{recursive:true});await (await import('node:fs/promises')).mkdir(join(dir,'output'));return {dir,content:join(dir,'content'),output:join(dir,'output')};}
async function edit(f,path,change){const full=join(f.content,path);const data=JSON.parse(await readFile(full,'utf8'));await writeFile(full,JSON.stringify(change(data)));}
async function generate(f){return run(process.execPath,[join(root,'scripts/generate.mjs')],{cwd:f.output,env:{...process.env,MONTECORNO_CONTENT_ROOT:f.content,SITE_URL:'https://montecorno.example'}});}
const html=(f,path='index.html')=>readFile(join(f.output,path),'utf8');

test('existing content builds translated pages with original business contacts',async t=>{const f=await fixture(t);await generate(f);assert.match(await html(f),/Cocker Spaniel Inglesi,/);assert.match(await html(f,'en/index.html'),/English Cocker Spaniels,/);assert.match(await html(f),/data-whatsapp="393473351061"/);const published=(await Promise.all((await readdir(join(f.content,'dogs'))).map(async file=>JSON.parse(await readFile(join(f.content,'dogs',file),'utf8'))))).filter(d=>d.published).length;assert.equal((await html(f,'i-nostri-cani/index.html')).match(/class="dog-card"/g).length,published);});

test('page text and SEO updates are rendered safely as plain text',async t=>{const f=await fixture(t);await edit(f,'pages/home.it.json',data=>{data.heroTitle.line1='Una nuova <storia> & amicizia';data.seo.title='Cocker "Montecorno" & famiglia';data.seo.description='Una descrizione <script>alert(1)</script> con caratteri speciali.';return data;});await generate(f);const it=await html(f);assert.match(it,/Una nuova &lt;storia&gt; &amp; amicizia/);assert.match(it,/<title>Cocker &quot;Montecorno&quot; &amp; famiglia<\/title>/);assert(!it.includes('<script>alert(1)</script>'));assert.match(await html(f,'en/index.html'),/English Cocker Spaniels,/);});

test('main photography and both language descriptions can be replaced',async t=>{const f=await fixture(t);await edit(f,'settings.json',data=>{data.photos.hero.src='/images/cocker-portrait.webp';data.photos.hero.altIt='Una fotografia nuova';data.photos.hero.altEn='A new photograph';return data;});await generate(f);const it=await html(f);assert.match(it,/src="\/images\/cocker-portrait.webp" alt="Una fotografia nuova"/);assert.match(await html(f,'en/index.html'),/alt="A new photograph"/);assert.match(it,/property="og:image" content="https:\/\/montecorno.example\/images\/cocker-portrait.webp"/);});

test('dog records support adding, hiding, custom images and negative checkboxes',async t=>{const f=await fixture(t);for(const file of await readdir(join(f.content,'dogs')))await edit(f,'dogs/'+file,data=>({...data,published:false}));await writeFile(join(f.content,'dogs','luna.json'),JSON.stringify({name:'Luna',coat:'orangeWhite',born:2024,pedigree:false,tests:false,image:'/images/cocker-portrait.webp',illustrative:false,published:true,order:0}));await generate(f);const page=await html(f,'i-nostri-cani/index.html');assert.equal(page.match(/class="dog-card"/g).length,1);assert.match(page,/<h2>Luna<\/h2>/);assert.match(page,/dog-photo-custom/);assert.match(page,/aria-label="Non indicato">—/);assert(!page.includes('class="demo-note"'));assert(!page.includes('<h2>Miele</h2>'));});

test('gallery additions, hiding, order and captions use the editable collection',async t=>{const f=await fixture(t);await edit(f,'gallery/foto-1.json',data=>({...data,published:false}));await writeFile(join(f.content,'gallery','nuova.json'),JSON.stringify({name:'Nuova',image:'/images/cocker-portrait.webp',captionIt:'Il nostro nuovo incontro',captionEn:'Our new hello',altIt:'Una foto nuova',altEn:'A new photo',illustrative:false,published:true,order:0}));await generate(f);const it=await html(f,'galleria/index.html');assert.match(it,/data-gallery-index="0" aria-label="Apri fotografia: Il nostro nuovo incontro"/);assert.match(await html(f,'en/gallery/index.html'),/Open photograph: Our new hello/);const shown=(await Promise.all((await readdir(join(f.content,'gallery'))).map(async file=>JSON.parse(await readFile(join(f.content,'gallery',file),'utf8'))))).filter(p=>p.published).length;assert.equal(it.match(/class="gallery-photo"/g).length,shown);});

test('phone, WhatsApp, contact name, branding and SEO location follow settings',async t=>{const f=await fixture(t);await edit(f,'settings.json',data=>{Object.assign(data.business,{phone:'+39 333 1234567',whatsapp:'393331234567',contactName:'Elena',town:'Siena',name:'Allevamento Cocker Montecorno',brandTitle:'Montecorno'});return data;});await generate(f);const page=await html(f);assert.match(page,/href="https:\/\/wa.me\/393331234567"/);assert.match(page,/data-whatsapp="393331234567" data-contact-name="Elena"/);assert.match(page,/"addressLocality":"Siena"/);});

test('empty published collections render useful empty states',async t=>{const f=await fixture(t);for(const folder of ['dogs','gallery'])for(const file of await readdir(join(f.content,folder)))await edit(f,folder+'/'+file,data=>({...data,published:false}));await generate(f);const gp=JSON.parse(await readFile(join(f.content,'pages/gallery.it.json'),'utf8')),dp=JSON.parse(await readFile(join(f.content,'pages/dogs.it.json'),'utf8'));assert((await html(f,'galleria/index.html')).includes(gp.galleryEmpty));assert((await html(f,'i-nostri-cani/index.html')).includes(dp.dogsEmpty));});

test('missing images, invalid records and unverified photo removal stop bad builds',async t=>{
 for(const [file,change,expected] of [
  ['settings.json',d=>{d.photos.hero.src='/images/non-esiste.jpg';return d;},/fotografia non trovata/],
  ['dogs/miele.json',d=>({...d,born:'ieri'}),/numero fuori intervallo/],
  ['dogs/miele.json',d=>({...d,illustrative:false,image:''}),/carica una foto reale/],
  ['pages/home.it.json',d=>{delete d.heroTitle.line1;return d;},/campo mancante/],
 ]){const f=await fixture(t);await edit(f,file,change);await assert.rejects(generate(f),expected);}
});

test('categories, descriptions and show results follow one shared dog record',async t=>{
 const f=await fixture(t);await edit(f,'dogs/miele.json',d=>({...d,name:'Miele',retired:true,champion:true,availableForFoster:true,awardsIt:'Esposizione di prova 2026 — risultato dimostrativo',awardsEn:'Example show 2026 — demonstration result',descriptionIt:'Una storia nuova, da raccontare.'}));
 await generate(f);const champions=await html(f,'i-cani-della-nostra-storia/index.html'),dogsPage=await html(f,'i-nostri-cani/index.html'),foster=await html(f,'affido/index.html');
 assert.match(champions,/Esposizione di prova 2026/);assert.match(dogsPage,/<h2>Miele<\/h2><span class="dog-status">Ritirato<\/span>/);assert.match(dogsPage,/Una storia nuova/);assert.match(foster,/<h2>Miele<\/h2>/);assert(!existsSync(join(f.output,'cani-ritirati')));
});

test('litter edits automatically update the home teaser and the puppy page',async t=>{
 const f=await fixture(t);await edit(f,'pages/puppies.it.json',d=>{d.currentLitter.readyPeriod='Fine dicembre 2026';d.nextLitter.period='Febbraio 2027';return d;});await generate(f);
 for(const path of ['index.html','cuccioli/index.html']){assert.match(await html(f,path),/Fine dicembre 2026/);assert.match(await html(f,path),/Febbraio 2027/);}
});

test('new coats and confirmed sexes render in both languages while older records remain unspecified',async t=>{
 const f=await fixture(t);await edit(f,'dogs/miele.json',d=>{const {sex,...rest}=d;return rest;});await generate(f);
 assert.match(await html(f,'i-nostri-cani/index.html'),/<dt>Sesso<\/dt><dd>Non indicato<\/dd>/);
 for(const [sex,coat,it,en] of [['male','blueRoanTan','Maschio','Male'],['female','liverWhiteTan','Femmina','Female']]){
  await edit(f,'dogs/miele.json',d=>({...d,sex,coat,champion:true,retired:true,availableForFoster:true}));await generate(f);
  for(const [path,label,value] of [['i-cani-della-nostra-storia/index.html','Sesso',it],['i-nostri-cani/index.html','Sesso',it],['affido/index.html','Sesso',it],['en/dogs-of-our-history/index.html','Sex',en]])assert.match(await html(f,path),new RegExp(`<dt>${label}</dt><dd>${value}</dd>`));
 }
 await edit(f,'dogs/miele.json',d=>({...d,sex:'invalid'}));await assert.rejects(generate(f),/opzione non riconosciuta/);
});

test('each dog can have a photo gallery that opens from its card',async t=>{
 const f=await fixture(t);await edit(f,'dogs/miele.json',d=>({...d,image:'/images/cocker-portrait.webp',gallery:['/images/cocker-editorial.webp','/images/cocker-linen-puppies.webp']}));await generate(f);
 const page=await html(f,'i-nostri-cani/index.html');assert.match(page,/data-dog-photos="\[&quot;\/images\/cocker-portrait.webp&quot;,&quot;\/images\/cocker-editorial.webp&quot;,&quot;\/images\/cocker-linen-puppies.webp&quot;\]"/);assert.match(page,/1 \/ 3 foto/);assert.match(page,/id="dog-dialog"/);
 await edit(f,'dogs/miele.json',d=>({...d,gallery:['/images/uploads/manca.jpg']}));await assert.rejects(generate(f),/fotografia non trovata/);
});

test('VAT number is shown on the home page and in structured data',async t=>{
 const f=await fixture(t);await generate(f);const page=await html(f);assert.match(page,/P\. IVA 01786070530/);assert.match(page,/"vatID":"IT01786070530"/);assert.match(await html(f,'en/index.html'),/VAT 01786070530/);
});

test('history page shows the editable list and its photo gallery',async t=>{
 const f=await fixture(t);await edit(f,'pages/champions.it.json',d=>({...d,historyGallery:[{image:'/images/cocker-portrait.webp',caption:'Eevi in giardino',alt:''}]}));await generate(f);
 const page=await html(f,'i-cani-della-nostra-storia/index.html');assert.match(page,/Northworth Higgledy Piggledy aka Eevi<\/span><span class="history-note">\(il primo amore\)/);assert.match(page,/<p class="eyebrow">E poi<\/p>/);assert.match(page,/aria-label="Apri fotografia: Eevi in giardino"/);assert.match(page,/id="gallery-dialog"/);
});
