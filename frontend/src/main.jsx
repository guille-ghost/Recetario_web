import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Admin from './Admin.jsx';
import './style.css';

const DM = () => window.DataManager;
const CONTENT_CACHE_PREFIX = 'portal-content:';
const CONTENT_CACHE_TTL = 120_000;
function readContentCache(key){try{const cached=JSON.parse(sessionStorage.getItem(`${CONTENT_CACHE_PREFIX}${key}`)||'null');return cached&&Date.now()-cached.savedAt<CONTENT_CACHE_TTL&&Array.isArray(cached.items)?cached.items:null}catch{return null}}
function writeContentCache(key,items){try{sessionStorage.setItem(`${CONTENT_CACHE_PREFIX}${key}`,JSON.stringify({items,savedAt:Date.now()}))}catch{}}
const equipment = Object.entries({
  'caja-china': 'Caja China', cilindro: 'Cilindro', parrilla: 'Parrilla',
  'horno-barro': 'Horno de Barro', 'cocina-convencional': 'Cocina Convencional', airfryer: 'Airfryer',
});
const proteins = Object.entries({ res: 'Res', cerdo: 'Cerdo', pollo: 'Pollo', cordero: 'Cordero', pescado: 'Pescado' });

function Header({ active }) {
  return <header className="sticky top-0 z-30 border-b border-ember/30 bg-charcoal/90 backdrop-blur"><div className="mx-auto flex max-w-6xl flex-col items-center px-5 py-1 sm:flex-row sm:justify-between sm:py-2.5">
    <a href="/" className="brand-fire flex min-h-11 items-center font-display text-lg sm:text-2xl">El Festín de Belcebú</a>
    <nav className="flex w-full justify-between text-sm text-ash sm:w-auto sm:justify-start sm:gap-6">{[['Inicio','/'],['Recetario','/recetario'],['Salsas','/catalogo'],['Bar','/bar']].map(([label, href]) => <a aria-current={active===href?'page':undefined} className={`inline-flex min-h-11 min-w-11 items-center justify-center px-1 ${active===href?'text-gold':'transition hover:text-gold'}`} href={href} key={href}>{label}</a>)}</nav>
  </div></header>;
}
function Footer(){ return <footer className="mt-auto border-t border-ash/20 py-8 text-center text-xs text-ash">El Festín de Belcebú · Recetas para cocinar al fuego</footer>; }
function Shell({ active, children }) { return <div className="flex min-h-screen flex-col"><Header active={active}/><div className="mb-16 w-full">{children}</div><Footer/></div>; }
function Photo({ src, alt, className, ...rest }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <div role="img" aria-label={alt} className={`${className} flex items-center justify-center bg-charcoal px-4 text-center text-sm text-ash`}>Foto no disponible</div>;
  return <img src={src} alt={alt} className={className} onError={() => setBroken(true)} {...rest}/>;
}
function CardSkeletons({ label }) {
  return <div role="status" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"><span className="sr-only">{label}</span>{[0, 1, 2].map(n => <div key={n} aria-hidden="true" className="animate-pulse overflow-hidden rounded-xl border border-ember/20 bg-smoke/90"><div className="h-48 bg-ash/10"/><div className="space-y-3 p-5"><div className="h-4 w-16 rounded bg-ash/10"/><div className="h-5 w-3/4 rounded bg-ash/10"/><div className="h-4 rounded bg-ash/10"/><div className="h-4 w-5/6 rounded bg-ash/10"/></div></div>)}</div>;
}
function Card({ item, type='recipe' }) {
  const title = item.titulo || item.nombre;
  const content = <><Photo src={item.imagen} alt={title} loading="lazy" className="h-48 w-full object-cover transition duration-500 group-hover:scale-105"/><div className="p-5">
      <span className="rounded-full bg-ember/20 px-2 py-1 text-[11px] uppercase text-ember">{DM().LABELS_CARNE[item.carne] || DM().LABELS_TIPO_CATALOGO[item.tipo] || DM().LABELS_TIPO_BAR[item.tipo] || item.carne || item.tipo}</span>
      <h3 className="mt-3 font-display text-lg group-hover:text-ember">{title}</h3>{type==='recipe'&&<p className="mt-1 text-sm font-medium text-gold">{[DM().LABELS_EQUIPO[item.equipo],item.tiempoCoccion&&`Cocción ${item.tiempoCoccion}`].filter(Boolean).join(' · ')}</p>}<p className="mt-2 line-clamp-3 text-sm text-ash">{item.descripcion}</p>
    </div></>;
  const openPreparation = () => window.dispatchEvent(new CustomEvent('show-prep', { detail: item }));

  if (type !== 'recipe') {
    return <button type="button" onClick={openPreparation} className="group block w-full overflow-hidden rounded-xl border border-ember/20 bg-smoke/90 text-left transition hover:-translate-y-1 hover:border-ember hover:shadow-lava-glow">
      {content}
      <span className="mx-5 mb-5 block text-sm text-ember">Ver preparación →</span>
    </button>;
  }

  return <article className="overflow-hidden rounded-xl border border-ember/20 bg-smoke/90 transition hover:-translate-y-1 hover:border-ember hover:shadow-lava-glow">
    <a href={`/receta?slug=${encodeURIComponent(item.slug)}`} className="group block rounded-xl focus-visible:-outline-offset-2">{content}</a>
  </article>;
}
// Supabase reintenta varias veces; no se deja a quien cocina esperando.
const withTimeout = (promise, ms = 6000) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);
function useLoad(loader,cacheKey,fallback) {
  const [state, setState] = useState(() => {const items=readContentCache(cacheKey);return {items:items||[],loading:!items,error:false}});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let mounted = true;
    withTimeout(loader())
      .then(items => { writeContentCache(cacheKey,items); if(mounted) setState({items,loading:false,error:false}); })
      .catch(() => mounted && setState(current => ({items:current.items.length?current.items:fallback(),loading:false,error:true})));
    return () => { mounted = false; };
  }, [attempt]);
  return {...state, retry: () => setAttempt(n => n + 1)};
}
function LoadNotice({onRetry}) {
  return <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/40 bg-smoke px-4 py-3 text-sm">
    <p>No pudimos actualizar el contenido. Te mostramos el que tenemos guardado.</p>
    <button type="button" onClick={onRetry} className="min-h-11 rounded-lg border border-gold px-4 font-semibold text-gold hover:bg-gold/10">Reintentar</button>
  </div>;
}
function Home(){
  const {items,loading,error,retry}=useLoad(()=>DM().getRecetas(),'recipes',()=>DM().getRecetasBase());
  useEffect(()=>{const script=document.createElement('script');script.src='/js/brasas.js';document.body.appendChild(script);return()=>script.remove()},[]);
  return <Shell active="/"><section id="hero" className="relative overflow-hidden"><canvas id="canvas-brasas" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full"/><div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 py-8 md:grid-cols-2 md:py-16">
    <div>
      <h1 className="mb-4 text-balance font-display text-4xl leading-tight sm:text-5xl">El fuego cuenta su propia receta.</h1>
      <p className="mb-6 max-w-md text-pretty text-ash sm:text-lg">Un recetario al fuego: elige tu equipo, tu carne y encuentra la técnica para tu plato ideal.</p>
      <h2 className="mb-3 font-display text-xl">Empieza por tu equipo</h2>
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-3">{equipment.map(([value,label])=><a key={value} href={`/recetario?equipo=${value}`} className="flex min-h-14 items-center justify-center rounded-xl border border-ember/40 bg-smoke px-3 py-2 text-center font-display leading-snug transition hover:border-ember hover:bg-ember/10">{label}</a>)}</div>
      <a href="/recetario" className="inline-flex min-h-11 items-center rounded-lg bg-ember px-6 py-3 font-semibold text-charcoal transition hover:bg-gold">Explorar recetario</a>
    </div>
    <Photo className="h-72 w-full rounded-2xl object-cover shadow-lava-glow md:h-96" src="https://images.unsplash.com/photo-1544025162-d76694265947?q=80&w=1200&auto=format&fit=crop" alt="Asado a la parrilla"/>
  </div></section>
  <section className="mx-auto max-w-6xl px-5"><div className="border-t border-ash/20 pt-12"/><div className="mb-7 flex items-end justify-between gap-4"><div><h2 className="font-display text-3xl">Recetas destacadas</h2><p className="mt-2 text-ash">Las últimas incorporaciones al recetario.</p></div><a href="/recetario" className="inline-flex min-h-11 shrink-0 items-center text-sm text-ember hover:text-gold">Ver todas →</a></div>{error&&<LoadNotice onRetry={retry}/>}{loading?<CardSkeletons label="Cargando recetas…"/>:<div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{items.slice(0,3).map(i=><Card item={i} key={i.slug}/>)}</div>}</section>
  <section className="mx-auto grid max-w-6xl gap-5 px-5 py-12 sm:grid-cols-2">{[['/catalogo','Salsas y Acompañamientos','Chimichurris, cremas y guarniciones para el maridaje.'],['/bar','Bar y Coctelería','Bebidas con y sin alcohol para acompañar la brasa.']].map(([url,title,desc])=><a key={url} href={url} className="rounded-xl border border-ember/20 bg-smoke p-8 transition hover:border-ember"><h2 className="mb-2 font-display text-2xl">{title}</h2><p className="text-sm text-ash">{desc}</p></a>)}</section></Shell>;
}
function RecipeList(){
  const params=new URLSearchParams(location.search); const [eq,setEq]=useState(params.get('equipo')||''); const [protein,setProtein]=useState('');
  const {items,loading,error,retry}=useLoad(()=>DM().getRecetas(),'recipes',()=>DM().getRecetasBase());
  const filtered=useMemo(()=>items.filter(i=>(!eq||i.equipo===eq)&&(!protein||i.carne===protein)),[items,eq,protein]);
  const chips=(entries,value,setValue,all)=> <div className="flex flex-wrap gap-2">{[['',all],...entries].map(([v,label])=><button type="button" key={v} aria-pressed={value===v} onClick={()=>setValue(v)} className={`min-h-11 min-w-11 rounded-full border px-4 text-sm transition ${value===v?'font-semibold':''} ${value===v?'border-ember bg-ember/20 text-ember':'border-ash/30 text-ash hover:border-ember'}`}>{label}</button>)}</div>;
  return <Shell active="/recetario"><main className="mx-auto max-w-6xl px-5 py-12"><h1 className="page-title">Encuentra tu receta ideal</h1><p className="mb-10 max-w-2xl text-ash">Elige primero tu equipo de cocción y luego la proteína.</p><section className="mb-8"><h2 className="mb-4 font-display text-xl">Paso 1 · ¿Con qué equipo vas a cocinar?</h2>{chips(equipment,eq,setEq,'Todos')}</section><section className="mb-10"><h2 className="mb-4 font-display text-xl">Paso 2 · ¿Qué proteína quieres preparar?</h2>{chips(proteins,protein,setProtein,'Todas')}</section><div className="mb-4 flex justify-between"><h2 className="font-display text-2xl">Resultados</h2><span aria-live="polite" className="text-sm tabular-nums text-ash">{loading?'':`${filtered.length} ${filtered.length===1?'receta':'recetas'}`}</span></div>{error&&<LoadNotice onRetry={retry}/>}{loading?<CardSkeletons label="Cargando recetas…"/>:filtered.length?<div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{filtered.map(i=><Card key={i.slug} item={i}/>)}</div>:<div className="py-16 text-center"><p className="mb-4 text-ash">No hay recetas para esta combinación todavía.</p><button type="button" onClick={()=>{setEq('');setProtein('')}} className="min-h-11 rounded-lg border border-gold px-5 font-semibold text-gold hover:bg-gold/10">Quitar filtros</button></div>}</main></Shell>;
}
function PreparationModal({item,onClose}) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!item || !dialog) return;
    const opener = document.activeElement;
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; dialog.close(); opener?.focus(); };
  }, [item]);
  if (!item) return null;
  return <dialog ref={ref} aria-labelledby="preparation-title" onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => event.target === event.currentTarget && onClose()} className="m-auto mb-0 max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-2xl border border-ash/20 bg-charcoal p-0 text-inherit backdrop:bg-charcoal/80 sm:mb-auto sm:rounded-2xl">
    <div className="p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <h2 id="preparation-title" className="font-display text-2xl">{item.nombre || item.titulo}</h2>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="-mr-2 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-lg text-ash hover:text-gold">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>
      </div>
      <p className="mb-5 text-sm text-ash">{item.descripcion}</p>
      <p className="mb-5 text-sm text-ash">Prep: {item.tiempoPrep || '—'} · Rinde: {item.porciones || '—'}</p>
      <h3 className="mb-2 font-display text-lg text-ember">Ingredientes</h3>
      <ul className="mb-6 list-outside list-disc space-y-1 pl-5">{(item.ingredientes || []).map((ingredient, index) => <li key={index}>{ingredient}</li>)}</ul>
      <h3 className="mb-2 font-display text-lg text-ember">Preparación</h3>
      <ol className="list-outside list-decimal space-y-3 pl-5">{(item.pasos || []).map((step, index) => <li key={index}>{step}</li>)}</ol>
    </div>
  </dialog>;
}
function Collection({kind}) { const isBar=kind==='bar'; const {items,loading,error,retry}=useLoad(()=>isBar?DM().getBar():DM().getCatalogo(),isBar?'bar':'catalogo',()=>isBar?DM().getBarBase():DM().getCatalogoBase()); const [modal,setModal]=useState(null); useEffect(()=>{const handler=e=>setModal(e.detail);window.addEventListener('show-prep',handler);return()=>window.removeEventListener('show-prep',handler)},[]); return <Shell active={isBar?'/bar':'/catalogo'}><main className="mx-auto max-w-6xl px-5 py-12"><h1 className="page-title">{isBar?'Bar y Coctelería':'Salsas y Acompañamientos'}</h1><p className="mb-10 max-w-2xl text-ash">{isBar?'Bebidas para acompañar carnes a la brasa.':'Salsas y acompañamientos para el maridaje de cada receta.'}</p>{error&&<LoadNotice onRetry={retry}/>}{loading?<CardSkeletons label="Cargando…"/>:<div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{items.map(i=><Card item={i} type="collection" key={i.slug}/>)}</div>}</main><PreparationModal item={modal} onClose={()=>setModal(null)}/></Shell>; }
function RecipeDetail(){const slug=new URLSearchParams(location.search).get('slug');const [recipe,setRecipe]=useState(()=>readContentCache('recipes')?.find(item=>item.slug===slug)||null);const [catalog,setCatalog]=useState(()=>readContentCache('catalogo')||[]);const [drinks,setDrinks]=useState(()=>readContentCache('bar')||[]);const [loaded,setLoaded]=useState(()=>Boolean(readContentCache('recipes')?.some(item=>item.slug===slug)));const [modal,setModal]=useState(null);const [checks,setChecks]=useState({});const [failed,setFailed]=useState(false);const [attempt,setAttempt]=useState(0);useEffect(()=>{const key=`portal_gastronomico_progreso_${slug}`;try{setChecks(JSON.parse(localStorage.getItem(key)||'{}'))}catch{};withTimeout(Promise.all([DM().getRecetas(),DM().getCatalogo(),DM().getBar()])).then(([r,c,b])=>{writeContentCache('recipes',r);writeContentCache('catalogo',c);writeContentCache('bar',b);setRecipe(r.find(item=>item.slug===slug)||null);setCatalog(c);setDrinks(b);setFailed(false)}).catch(()=>{setFailed(true);setRecipe(current=>current||DM().getRecetasBase().find(item=>item.slug===slug)||null);setCatalog(current=>current.length?current:DM().getCatalogoBase());setDrinks(current=>current.length?current:DM().getBarBase())}).finally(()=>setLoaded(true))},[slug,attempt]);const toggle=(key)=>setChecks(old=>{const next={...old,[key]:!old[key]};try{localStorage.setItem(`portal_gastronomico_progreso_${slug}`,JSON.stringify(next))}catch{};return next});if(!loaded)return <Shell active="/recetario"><p role="status" className="mx-auto max-w-5xl px-5 py-10 text-ash">Cargando receta…</p></Shell>;const notice=failed&&<div className="mx-auto max-w-5xl px-5 pt-6"><LoadNotice onRetry={()=>setAttempt(n=>n+1)}/></div>;if(!recipe)return <Shell active="/recetario">{notice}<main className="py-24 text-center"><h1 className="mb-3 font-display text-3xl text-ember">Receta no encontrada</h1><a href="/recetario" className="inline-flex min-h-11 items-center text-ember hover:text-gold">Volver al recetario</a></main></Shell>;const pair = (keys, items) => items.filter(item => (keys || []).includes(item.slug));
  const related=[...pair(recipe.maridajeSalsas,catalog),...pair(recipe.maridajeEnsaladas,catalog),...pair(recipe.maridajeBebidas,drinks)];return <Shell active="/recetario">{notice}<main className="mx-auto max-w-5xl px-5 py-10"><Photo className="mb-8 h-72 w-full rounded-2xl object-cover sm:h-96" src={recipe.imagen} alt={recipe.titulo}/><h1 className="page-title">{recipe.titulo}</h1><p className="mb-4 text-sm font-medium text-gold">{DM().LABELS_CARNE[recipe.carne]} · {DM().LABELS_EQUIPO[recipe.equipo]}</p><p className="mb-8 max-w-3xl text-ash">{recipe.descripcion}</p><div className="mb-9 flex flex-wrap gap-6 text-sm text-ash"><span>Preparación: {recipe.tiempoPrep}</span><span>Cocción: {recipe.tiempoCoccion}</span><span>Porciones: {recipe.porciones}</span></div><div className="mb-10 grid gap-10 sm:grid-cols-2"><section><h2 className="mb-4 font-display text-2xl text-ember">Ingredientes</h2><ul>{(recipe.ingredientes||[]).map((x,i)=><li key={i}><label className="check-row"><input type="checkbox" checked={!!checks[`i${i}`]} onChange={()=>toggle(`i${i}`)}/><span className={checks[`i${i}`]?'text-ash line-through':''}>{x}</span></label></li>)}</ul></section><section><h2 className="mb-4 font-display text-2xl text-ember">Preparación</h2><ol className="space-y-2">{(recipe.pasos||[]).map((x,i)=><li key={i}><label className="check-row"><input type="checkbox" checked={!!checks[`p${i}`]} onChange={()=>toggle(`p${i}`)}/><span className={checks[`p${i}`]?'text-ash line-through':''}>{x}</span></label></li>)}</ol></section></div>{related.length>0&&<section><h2 className="mb-5 font-display text-2xl">Maridaje recomendado</h2><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{related.map(item=><Card key={item.slug} item={item} type="collection"/>)}</div></section>}</main><PreparationModal item={modal} onClose={()=>setModal(null)}/><RecipeRelatedEvents onSelect={setModal}/></Shell>}
function RecipeRelatedEvents({onSelect}) { useEffect(()=>{const handler=e=>onSelect(e.detail);window.addEventListener('show-prep',handler);return()=>window.removeEventListener('show-prep',handler)},[onSelect]);return null; }
function App(){const path=location.pathname.replace(/\/$/,'')||'/';if(path==='/admin'||path==='/admin-panel'||path==='/admin-login')return <Admin/>;if(path==='/recetario')return <RecipeList/>;if(path==='/receta')return <RecipeDetail/>;if(path==='/catalogo')return <Collection kind="catalogo"/>;if(path==='/bar')return <Collection kind="bar"/>;return <Home/>;}

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
