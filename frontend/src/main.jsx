import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Admin from './Admin.jsx';
import FireBackground from './FireBackground.jsx';
import '@fontsource/pirata-one/400.css';
import '@fontsource/spectral/400.css';
import '@fontsource/spectral/600.css';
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

// Llamas por todo el borde: cada una nace en un punto y apunta hacia fuera [x%, y%, giro]
const RING = [[12,0,0],[37,0,0],[63,0,0],[88,0,0],[100,25,90],[100,75,90],[88,100,180],[63,100,180],[37,100,180],[12,100,180],[0,75,270],[0,25,270]];
function FlameRing() { return <span className="flame-ring" aria-hidden="true">{RING.map(([x,y,turn],n) => <i key={n} style={{left:`${x}%`,top:`${y}%`,rotate:`${turn}deg`,animationDelay:`-${(n%5)*0.17}s`}}/>)}</span>; }
function Header({ active }) {
  return <header className="sticky top-0 z-30 bg-paper/95 backdrop-blur"><div className="mx-auto flex max-w-6xl justify-center px-5 py-1 sm:py-2.5">
    <nav className="flex w-full justify-between text-sm sm:w-auto sm:text-base sm:justify-center sm:gap-6">{[['Inicio','/'],['Recetario','/recetario'],['Salsas','/catalogo'],['Bar','/bar']].map(([label, href]) => <a aria-current={active===href?'page':undefined} className="nav-link inline-flex min-h-11 min-w-11 items-center justify-center px-1" href={href} key={href}>{label}</a>)}</nav>
  </div><div className="seam" aria-hidden="true"/></header>;
}
function Footer(){ return <footer className="mt-auto"><div className="seam" aria-hidden="true"/><div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 pt-12 pb-24 sm:flex-row sm:items-baseline sm:justify-between"><a href="/" className="wordmark text-3xl">El Festín de Belcebú</a><p className="text-sm text-muted">Recetas para cocinar al fuego</p></div></footer>; }
function Shell({ active, children }) { return <><FireBackground/><div className="fire-stage flex min-h-screen flex-col"><Header active={active}/><div className="mb-16 w-full">{children}</div><Footer/></div></>; }
function Photo({ src, alt, className, ...rest }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <div role="img" aria-label={alt} className={`${className} flex items-center justify-center bg-paper-3 px-4 text-center text-sm text-muted`}>Foto no disponible</div>;
  return <img src={src} alt={alt} className={className} onError={() => setBroken(true)} {...rest}/>;
}
function CardSkeletons({ label }) {
  return <div role="status" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"><span className="sr-only">{label}</span>{[0, 1, 2].map(n => <div key={n} aria-hidden="true" className="animate-pulse overflow-hidden rounded-[var(--radius-card)] border border-rule bg-paper-2"><div className="h-48 bg-paper-3"/><div className="space-y-3 p-5"><div className="h-4 w-16 rounded bg-paper-3"/><div className="h-5 w-3/4 rounded bg-paper-3"/><div className="h-4 rounded bg-paper-3"/><div className="h-4 w-5/6 rounded bg-paper-3"/></div></div>)}</div>;
}
function Card({ item, type='recipe' }) {
  const title = item.titulo || item.nombre;
  const content = <><Photo src={item.imagen} alt={title} loading="lazy" className="card-media"/><div className="flex flex-1 flex-col p-6">
      <h3 className="card-title">{title}</h3>{type==='recipe'&&<p className="mt-2 text-sm font-semibold text-accent-2">{[DM().LABELS_EQUIPO[item.equipo],item.tiempoCoccion&&`Cocción ${item.tiempoCoccion}`].filter(Boolean).join(' · ')}</p>}<p className="mt-3 line-clamp-3 text-base text-muted">{item.descripcion}</p>
      <p className="mt-auto pt-4 text-sm text-ink-2">{DM().LABELS_CARNE[item.carne] || DM().LABELS_TIPO_CATALOGO[item.tipo] || DM().LABELS_TIPO_BAR[item.tipo] || item.carne || item.tipo}</p>
    </div></>;
  const openPreparation = () => window.dispatchEvent(new CustomEvent('show-prep', { detail: item }));

  if (type !== 'recipe') {
    return <button type="button" onClick={openPreparation} className="card group">
      {content}
      <span className="block px-6 pb-6 text-sm font-semibold text-accent-2">Ver preparación</span>
    </button>;
  }

  return <article className="h-full">
    <a href={`/receta?slug=${encodeURIComponent(item.slug)}`} className="card group focus-visible:-outline-offset-2">{content}</a>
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
  return <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-rule-2 bg-paper-2 px-4 py-3 text-sm">
    <p>No pudimos actualizar el contenido. Te mostramos el que tenemos guardado.</p>
    <button type="button" onClick={onRetry} className="btn-quiet">Reintentar</button>
  </div>;
}
function Home(){
  const [lit,setLit]=useState('');
  const ignite=(event,value)=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.button!==0||window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    event.preventDefault(); setLit(value);
    setTimeout(()=>location.assign(`/recetario?equipo=${value}`),600);
  };
  // Al volver con "atrás" el navegador restaura la página: se apaga
  useEffect(()=>{const reset=()=>setLit('');window.addEventListener('pageshow',reset);return()=>window.removeEventListener('pageshow',reset)},[]);
  const {items,loading,error,retry}=useLoad(()=>DM().getRecetas(),'recipes',()=>DM().getRecetasBase());
  return <Shell active="/"><section id="hero" className="relative"><div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 py-8 md:grid-cols-2 md:py-16">
    <div>
      <h1 className="mb-4 text-[length:var(--text-display)] text-accent-2">El Festín de Belcebú</h1>
      <p className="mb-3 font-display text-[length:var(--text-3xl)] leading-tight text-balance">El fuego cuenta su propia receta.</p>
      <p className="mb-6 max-w-md text-[length:var(--text-lead)] text-ink-2">Un recetario al fuego: elige tu equipo, tu carne y encuentra la técnica para tu plato ideal.</p>
      <h2 className="mb-3 text-[length:var(--text-xl)]">Empieza por tu equipo</h2>
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-3">{equipment.map(([value,label])=><a key={value} href={`/recetario?equipo=${value}`} onClick={event=>ignite(event,value)} className={`card min-h-14 items-center justify-center px-3 py-2 text-center font-display text-xl leading-snug ${lit===value?'burning':''}`}>{label}{lit===value&&<FlameRing/>}</a>)}</div>
      <a href="/recetario" className="btn-primary">Explorar recetario</a>
    </div>
    <Photo className="h-72 w-full rounded-[var(--radius-card)] border border-rule object-cover md:h-96" src="https://images.unsplash.com/photo-1544025162-d76694265947?q=80&w=1200&auto=format&fit=crop" alt="Asado a la parrilla"/>
  </div></section>
  <section className="mx-auto max-w-6xl px-5"><div className="border-t border-rule pt-12"/><div className="mb-7 flex items-end justify-between gap-4"><div><h2 className="text-[length:var(--text-section)]">Recetas destacadas</h2><p className="mt-3 text-lg text-muted">Las últimas incorporaciones al recetario.</p></div><a href="/recetario" className="link-signal inline-flex min-h-11 shrink-0 items-center font-semibold">Ver todas</a></div>{error&&<LoadNotice onRetry={retry}/>}{loading?<CardSkeletons label="Cargando recetas…"/>:<div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{items.slice(0,3).map(i=><Card item={i} key={i.slug}/>)}</div>}</section>
  <section className="mx-auto grid max-w-6xl gap-5 px-5 py-12 sm:grid-cols-2">{[['/catalogo','Salsas y Acompañamientos','Chimichurris, cremas y guarniciones para el maridaje.'],['/bar','Bar y Coctelería','Bebidas con y sin alcohol para acompañar la brasa.']].map(([url,title,desc])=><a key={url} href={url} className="card group p-10"><h2 className="card-title mb-3 text-[length:var(--text-3xl)]">{title}</h2><p className="text-lg text-muted">{desc}</p></a>)}</section></Shell>;
}
function RecipeList(){
  const params=new URLSearchParams(location.search); const [eq,setEq]=useState(params.get('equipo')||''); const [protein,setProtein]=useState('');
  const {items,loading,error,retry}=useLoad(()=>DM().getRecetas(),'recipes',()=>DM().getRecetasBase());
  const filtered=useMemo(()=>items.filter(i=>(!eq||i.equipo===eq)&&(!protein||i.carne===protein)),[items,eq,protein]);
  const chips=(entries,value,setValue,all,fire)=> <div className="flex flex-wrap gap-2">{[['',all],...entries].map(([v,label])=><button type="button" key={v} aria-pressed={value===v} onClick={()=>setValue(v)} className={`chip min-w-11 justify-center ${fire&&v&&value===v?'burning':''}`}>{label}{v&&value===v&&fire&&<FlameRing/>}</button>)}</div>;
  return <Shell active="/recetario"><main className="mx-auto max-w-6xl px-5 py-12"><h1 className="mb-5 text-[length:var(--text-display-s)]">Encuentra tu receta ideal</h1><p className="mb-10 max-w-2xl text-[length:var(--text-lead)] text-ink-2">Elige primero tu equipo de cocción y luego la proteína.</p><section className="mb-8"><h2 className="mb-4 text-[length:var(--text-2xl)]">Paso 1 · ¿Con qué equipo vas a cocinar?</h2>{chips(equipment,eq,setEq,'Todos',true)}</section><section className="mb-10"><h2 className="mb-4 text-[length:var(--text-2xl)]">Paso 2 · ¿Qué proteína quieres preparar?</h2>{chips(proteins,protein,setProtein,'Todas',true)}</section><div className="mb-4 flex justify-between"><h2 className="text-[length:var(--text-2xl)]">Resultados</h2><span aria-live="polite" className="text-sm tabular-nums text-muted">{loading?'':`${filtered.length} ${filtered.length===1?'receta':'recetas'}`}</span></div>{error&&<LoadNotice onRetry={retry}/>}{loading?<CardSkeletons label="Cargando recetas…"/>:filtered.length?<div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{filtered.map(i=><Card key={i.slug} item={i}/>)}</div>:<div className="py-16 text-center"><p className="mb-4 text-muted">No hay recetas para esta combinación todavía.</p><button type="button" onClick={()=>{setEq('');setProtein('')}} className="btn-quiet">Quitar filtros</button></div>}</main></Shell>;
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
  return <dialog ref={ref} aria-labelledby="preparation-title" onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => event.target === event.currentTarget && onClose()} className="m-auto mb-0 max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-[var(--radius-card)] border border-rule-2 bg-paper-2 p-0 text-ink backdrop:bg-field/85 sm:mb-auto">
    <div className="p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <h2 id="preparation-title" className="text-[length:var(--text-3xl)]">{item.nombre || item.titulo}</h2>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="btn-quiet size-11 shrink-0 px-0">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>
      </div>
      <p className="mb-5 text-sm text-muted">{item.descripcion}</p>
      <p className="mb-5 text-sm text-muted">Prep: {item.tiempoPrep || '—'} · Rinde: {item.porciones || '—'}</p>
      <h3 className="mb-2 text-[length:var(--text-xl)] text-accent-2">Ingredientes</h3>
      <ul className="mb-6 list-outside list-disc space-y-1 pl-5">{(item.ingredientes || []).map((ingredient, index) => <li key={index}>{ingredient}</li>)}</ul>
      <h3 className="mb-2 text-[length:var(--text-xl)] text-accent-2">Preparación</h3>
      <ol className="list-outside list-decimal space-y-3 pl-5">{(item.pasos || []).map((step, index) => <li key={index}>{step}</li>)}</ol>
    </div>
  </dialog>;
}
function Collection({kind}) { const isBar=kind==='bar'; const {items,loading,error,retry}=useLoad(()=>isBar?DM().getBar():DM().getCatalogo(),isBar?'bar':'catalogo',()=>isBar?DM().getBarBase():DM().getCatalogoBase()); const [modal,setModal]=useState(null); useEffect(()=>{const handler=e=>setModal(e.detail);window.addEventListener('show-prep',handler);return()=>window.removeEventListener('show-prep',handler)},[]); return <Shell active={isBar?'/bar':'/catalogo'}><main className="mx-auto max-w-6xl px-5 py-12"><h1 className="mb-5 text-[length:var(--text-display-s)]">{isBar?'Bar y Coctelería':'Salsas y Acompañamientos'}</h1><p className="mb-10 max-w-2xl text-[length:var(--text-lead)] text-ink-2">{isBar?'Bebidas para acompañar carnes a la brasa.':'Salsas y acompañamientos para el maridaje de cada receta.'}</p>{error&&<LoadNotice onRetry={retry}/>}{loading?<CardSkeletons label="Cargando…"/>:<div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{items.map(i=><Card item={i} type="collection" key={i.slug}/>)}</div>}</main><PreparationModal item={modal} onClose={()=>setModal(null)}/></Shell>; }
function RecipeDetail(){const slug=new URLSearchParams(location.search).get('slug');const [recipe,setRecipe]=useState(()=>readContentCache('recipes')?.find(item=>item.slug===slug)||null);const [catalog,setCatalog]=useState(()=>readContentCache('catalogo')||[]);const [drinks,setDrinks]=useState(()=>readContentCache('bar')||[]);const [loaded,setLoaded]=useState(()=>Boolean(readContentCache('recipes')?.some(item=>item.slug===slug)));const [modal,setModal]=useState(null);const [checks,setChecks]=useState({});const [failed,setFailed]=useState(false);const [attempt,setAttempt]=useState(0);useEffect(()=>{const key=`portal_gastronomico_progreso_${slug}`;try{setChecks(JSON.parse(localStorage.getItem(key)||'{}'))}catch{};withTimeout(Promise.all([DM().getRecetas(),DM().getCatalogo(),DM().getBar()])).then(([r,c,b])=>{writeContentCache('recipes',r);writeContentCache('catalogo',c);writeContentCache('bar',b);setRecipe(r.find(item=>item.slug===slug)||null);setCatalog(c);setDrinks(b);setFailed(false)}).catch(()=>{setFailed(true);setRecipe(current=>current||DM().getRecetasBase().find(item=>item.slug===slug)||null);setCatalog(current=>current.length?current:DM().getCatalogoBase());setDrinks(current=>current.length?current:DM().getBarBase())}).finally(()=>setLoaded(true))},[slug,attempt]);const toggle=(key)=>setChecks(old=>{const next={...old,[key]:!old[key]};try{localStorage.setItem(`portal_gastronomico_progreso_${slug}`,JSON.stringify(next))}catch{};return next});if(!loaded)return <Shell active="/recetario"><p role="status" className="mx-auto max-w-5xl px-5 py-10 text-muted">Cargando receta…</p></Shell>;const notice=failed&&<div className="mx-auto max-w-5xl px-5 pt-6"><LoadNotice onRetry={()=>setAttempt(n=>n+1)}/></div>;if(!recipe)return <Shell active="/recetario">{notice}<main className="py-24 text-center"><h1 className="mb-6 mx-auto text-[length:var(--text-display-s)]">Receta no encontrada</h1><a href="/recetario" className="btn-primary">Volver al recetario</a></main></Shell>;const pair = (keys, items) => items.filter(item => (keys || []).includes(item.slug));
  const related=[...pair(recipe.maridajeSalsas,catalog),...pair(recipe.maridajeEnsaladas,catalog),...pair(recipe.maridajeBebidas,drinks)];return <Shell active="/recetario">{notice}<main className="mx-auto max-w-5xl px-5 py-10"><Photo className="mb-8 h-72 w-full rounded-[var(--radius-card)] border border-rule object-cover sm:h-96" src={recipe.imagen} alt={recipe.titulo}/><h1 className="mb-5 text-[length:var(--text-display-s)]">{recipe.titulo}</h1><p className="mb-4 text-sm font-medium text-accent-2">{DM().LABELS_CARNE[recipe.carne]} · {DM().LABELS_EQUIPO[recipe.equipo]}</p><p className="mb-8 max-w-3xl text-muted">{recipe.descripcion}</p><div className="mb-9 flex flex-wrap gap-6 text-sm text-muted"><span>Preparación: {recipe.tiempoPrep}</span><span>Cocción: {recipe.tiempoCoccion}</span><span>Porciones: {recipe.porciones}</span></div><div className="mb-10 grid gap-10 sm:grid-cols-2"><section><h2 className="mb-4 text-[length:var(--text-3xl)] text-accent-2">Ingredientes</h2><ul>{(recipe.ingredientes||[]).map((x,i)=><li key={i}><label className="check-row"><input className="tick" type="checkbox" checked={!!checks[`i${i}`]} onChange={()=>toggle(`i${i}`)}/><span><span className={checks[`i${i}`]?'burnt':''}>{x}</span></span></label></li>)}</ul></section><section><h2 className="mb-4 text-[length:var(--text-3xl)] text-accent-2">Preparación</h2><ol className="space-y-2">{(recipe.pasos||[]).map((x,i)=><li key={i}><label className="check-row"><input className="tick" type="checkbox" checked={!!checks[`p${i}`]} onChange={()=>toggle(`p${i}`)}/><span className={checks[`p${i}`]?'text-muted line-through':''}>{x}</span></label></li>)}</ol></section></div>{related.length>0&&<section><h2 className="mb-5 text-[length:var(--text-3xl)]">Maridaje recomendado</h2><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{related.map(item=><Card key={item.slug} item={item} type="collection"/>)}</div></section>}</main><PreparationModal item={modal} onClose={()=>setModal(null)}/><RecipeRelatedEvents onSelect={setModal}/></Shell>}
function RecipeRelatedEvents({onSelect}) { useEffect(()=>{const handler=e=>onSelect(e.detail);window.addEventListener('show-prep',handler);return()=>window.removeEventListener('show-prep',handler)},[onSelect]);return null; }
function App(){const path=location.pathname.replace(/\.html$|\/$/,'')||'/';if(path==='/admin'||path==='/admin-panel'||path==='/admin-login')return <Admin/>;if(path==='/recetario')return <RecipeList/>;if(path==='/receta')return <RecipeDetail/>;if(path==='/catalogo')return <Collection kind="catalogo"/>;if(path==='/bar')return <Collection kind="bar"/>;return <Home/>;}

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
