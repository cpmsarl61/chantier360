"use client";
import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { MODULES, PROJECT_TYPES, Field } from './project-model.js';
import { Entry, Project, ProjectMeta, SiteBuildingSpec, SiteConfiguration, SiteOtherComponentSpec, SiteRoadSpec, localDate } from './project-types';

export function Dialog({title,children,onClose}:{title:string;children:ReactNode;onClose:()=>void}){
 const ref=useRef<HTMLDivElement>(null),closeRef=useRef(onClose);closeRef.current=onClose;
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null;ref.current?.querySelector<HTMLElement>('input,select,textarea,button')?.focus();const handler=(e:KeyboardEvent)=>{if(e.key==='Escape')closeRef.current();if(e.key==='Tab'){const all=Array.from(ref.current?.querySelectorAll<HTMLElement>('input:not(:disabled),select:not(:disabled),textarea:not(:disabled),button:not(:disabled),a[href]')||[]);if(!all.length)return;const first=all[0],last=all[all.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}};document.addEventListener('keydown',handler);const overflow=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.removeEventListener('keydown',handler);document.body.style.overflow=overflow;previous?.focus();};},[]);
 return <div className="pj-overlay"><div className="pj-dialog" role="dialog" aria-modal="true" aria-label={title} ref={ref}><div className="pj-dialog-head"><h2>{title}</h2><button type="button" className="pj-icon" aria-label="Fermer" onClick={onClose}>×</button></div>{children}</div></div>;
}

const defaultSiteConfig = (type: string): SiteConfiguration => {
  const isBuildingType = type !== "INFRASTRUCTURE" && type !== "ROAD";
  return {
    lotissement: "",
    parcelNumber: "",
    parcelAreaM2: 600,
    parcelWidth: 30,
    parcelDepth: 20,
    includeBuildings: isBuildingType,
    buildings: isBuildingType
      ? [{
          id: "b-1",
          name: "Bâtiment 1",
          category: type === "BUSINESS" ? "LOGISTICS" : "RESIDENTIAL",
          floors: 1,
          width: 12,
          depth: 9,
          height: 3.4,
          x: 0,
          z: 0,
          rotationDeg: 0,
        }]
      : [],
    includeRoads: false,
    roads: [],
    otherComponents: [],
  };
};

export function ProjectForm({initial,busy,error,onSubmit,onClose}:{initial?:ProjectMeta;busy:boolean;error:string;onSubmit:(data:ProjectMeta)=>Promise<void>;onClose:()=>void}){
 const [v,setV]=useState<ProjectMeta>(()=>{ const base = initial||{name:'',type:'CONSTRUCTION',owner:'',location:'',description:'',startDate:localDate(),endDate:localDate()}; return { ...base, siteConfig: base.siteConfig || defaultSiteConfig(base.type) }; });
 const sc: SiteConfiguration = v.siteConfig || defaultSiteConfig(v.type);
 const updateSC = (patch: Partial<SiteConfiguration>) => setV({ ...v, siteConfig: { ...sc, ...patch } });
 const addBuilding = () => {
   const idx = sc.buildings.length + 1;
   const item: SiteBuildingSpec = { id: 'b-' + Date.now() + '-' + idx, name: 'Bâtiment ' + idx, category: 'RESIDENTIAL', floors: 1, width: 10, depth: 8, height: 3.2, x: (idx - 1) * 14, z: 0, rotationDeg: 0 };
   updateSC({ includeBuildings: true, buildings: [...sc.buildings, item] });
 };
 const updateBuilding = (id: string, patch: Partial<SiteBuildingSpec>) => updateSC({ buildings: sc.buildings.map(b => b.id === id ? { ...b, ...patch } : b) });
 const removeBuilding = (id: string) => updateSC({ buildings: sc.buildings.filter(b => b.id !== id) });

 const addRoad = () => {
   const idx = sc.roads.length + 1;
   const item: SiteRoadSpec = { id: 'r-' + Date.now() + '-' + idx, name: 'Route ' + idx, length: 100, width: 7, surface: 'ASPHALT', x: 0, z: (idx - 1) * 18, rotationDeg: 0, hasBridge: false, bridgeCount: 1, bridgeType: 'BEAM', bridgeCrossing: 'Cours d\x27eau', bridgePosition: 40, intersectionType: 'NONE', intersectionCount: 1, intersectionPosition: 60 };
   updateSC({ includeRoads: true, roads: [...sc.roads, item] });
 };
 const updateRoad = (id: string, patch: Partial<SiteRoadSpec>) => updateSC({ roads: sc.roads.map(r => r.id === id ? { ...r, ...patch } : r) });
 const removeRoad = (id: string) => updateSC({ roads: sc.roads.filter(r => r.id !== id) });

 const addOther = () => {
   const idx = sc.otherComponents.length + 1;
   const item: SiteOtherComponentSpec = { id: 'c-' + Date.now() + '-' + idx, label: 'Composant ' + idx, kind: 'FENCE', width: 20, depth: 0.4, x: 0, z: 12, details: '' };
   updateSC({ otherComponents: [...sc.otherComponents, item] });
 };
 const updateOther = (id: string, patch: Partial<SiteOtherComponentSpec>) => updateSC({ otherComponents: sc.otherComponents.map(c => c.id === id ? { ...c, ...patch } : c) });
 const removeOther = (id: string) => updateSC({ otherComponents: sc.otherComponents.filter(c => c.id !== id) });

 async function submit(e:FormEvent){e.preventDefault();await onSubmit(v);}

 const siteBuilderUI = (
   <fieldset className="pj-full" style={{ border: '1px solid rgba(148,163,184,0.35)', borderRadius: 8, padding: 12, marginTop: 8 }}>
     <legend>Configuration du site, bâtiments &amp; voirie (sans génération aléatoire)</legend>
     <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: 8 }}>
       <label>Lotissement<input value={sc.lotissement} onChange={e=>updateSC({lotissement:e.target.value})} placeholder="Ex. Lotissement Kipé / Boké"/></label>
       <label>N° de parcelle<input value={sc.parcelNumber} onChange={e=>updateSC({parcelNumber:e.target.value})} placeholder="Ex. Parcelle 142, Îlot 8"/></label>
       <label>Largeur emprise (m)<input type="number" min={5} step={1} value={sc.parcelWidth} onChange={e=>updateSC({parcelWidth:Number(e.target.value)||30})}/></label>
       <label>Profondeur emprise (m)<input type="number" min={5} step={1} value={sc.parcelDepth} onChange={e=>updateSC({parcelDepth:Number(e.target.value)||20})}/></label>
     </div>

     <div style={{ marginTop: 12 }}>
       <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
         <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
           <input type="checkbox" checked={sc.includeBuildings} onChange={e=>updateSC({includeBuildings:e.target.checked, buildings: e.target.checked && !sc.buildings.length ? [{id:'b-1',name:'Bâtiment 1',category:'RESIDENTIAL',floors:1,width:10,depth:8,height:3.2,x:0,z:0,rotationDeg:0}] : sc.buildings})}/>
           <span>Bâtiments sur le chantier ({sc.buildings.length})</span>
         </label>
         <button type="button" className="pj-btn" onClick={addBuilding}>+ Ajouter un bâtiment</button>
       </div>
       {sc.includeBuildings && sc.buildings.map((b, i) => (
         <div key={b.id} style={{ borderTop: '1px dashed rgba(148,163,184,0.3)', paddingTop: 8, marginTop: 8, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 6 }}>
           <label>Nom<input value={b.name} onChange={e=>updateBuilding(b.id,{name:e.target.value})}/></label>
           <label>Type bâtiment<select value={b.category} onChange={e=>updateBuilding(b.id,{category:e.target.value as any})}><option value="RESIDENTIAL">Résidentiel / Villa</option><option value="COMMERCIAL">Commercial / Bureau</option><option value="LOGISTICS">Entrepôt / Hangar</option><option value="INDUSTRIAL">Industriel / Atelier</option><option value="PUBLIC">Équipement public</option></select></label>
           <label>Niveaux<input type="number" min={1} max={30} value={b.floors} onChange={e=>updateBuilding(b.id,{floors:Math.max(1,Number(e.target.value)||1)})}/></label>
           <label>Longueur (m)<input type="number" min={2} step={0.5} value={b.width} onChange={e=>updateBuilding(b.id,{width:Number(e.target.value)||10})}/></label>
           <label>Largeur (m)<input type="number" min={2} step={0.5} value={b.depth} onChange={e=>updateBuilding(b.id,{depth:Number(e.target.value)||8})}/></label>
           <label>Position X (m)<input type="number" step={0.5} value={b.x} onChange={e=>updateBuilding(b.id,{x:Number(e.target.value)||0})}/></label>
           <label>Position Z (m)<input type="number" step={0.5} value={b.z} onChange={e=>updateBuilding(b.id,{z:Number(e.target.value)||0})}/></label>
           <label>Orientation (°)<input type="number" step={5} value={b.rotationDeg} onChange={e=>updateBuilding(b.id,{rotationDeg:Number(e.target.value)||0})}/></label>
           <button type="button" className="pj-btn" onClick={()=>removeBuilding(b.id)} style={{ alignSelf: 'end' }}>Supprimer #{i+1}</button>
         </div>
       ))}
     </div>

     <div style={{ marginTop: 14 }}>
       <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
         <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
           <input type="checkbox" checked={sc.includeRoads} onChange={e=>updateSC({includeRoads:e.target.checked, roads: e.target.checked ? sc.roads : []})}/>
           <span>Routes / Voirie sur le chantier ({sc.roads.length}) — aucune route par défaut si décoché</span>
         </label>
         <button type="button" className="pj-btn" onClick={addRoad}>+ Ajouter une route</button>
       </div>
       {sc.includeRoads && sc.roads.map((r, i) => (
         <div key={r.id} style={{ borderTop: '1px dashed rgba(148,163,184,0.3)', paddingTop: 8, marginTop: 8, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(135px,1fr))', gap: 6 }}>
           <label>Nom route<input value={r.name} onChange={e=>updateRoad(r.id,{name:e.target.value})}/></label>
           <label>Longueur (m)<input type="number" min={5} step={1} value={r.length} onChange={e=>updateRoad(r.id,{length:Number(e.target.value)||100})}/></label>
           <label>Largeur (m)<input type="number" min={2} step={0.5} value={r.width} onChange={e=>updateRoad(r.id,{width:Number(e.target.value)||7})}/></label>
           <label>Revêtement<select value={r.surface} onChange={e=>updateRoad(r.id,{surface:e.target.value as any})}><option value="ASPHALT">Bitume / Enrobé</option><option value="CONCRETE">Béton armé</option><option value="LATERITE">Latérite compactée</option><option value="PAVED">Pavés</option></select></label>
           <label>Position X (m)<input type="number" step={1} value={r.x} onChange={e=>updateRoad(r.id,{x:Number(e.target.value)||0})}/></label>
           <label>Position Z (m)<input type="number" step={1} value={r.z} onChange={e=>updateRoad(r.id,{z:Number(e.target.value)||0})}/></label>
           <label>Orientation (°)<input type="number" step={5} value={r.rotationDeg||0} onChange={e=>updateRoad(r.id,{rotationDeg:Number(e.target.value)||0})}/></label>
           <label>Carrefour<select value={r.intersectionType} onChange={e=>updateRoad(r.id,{intersectionType:e.target.value as any})}><option value="NONE">Aucun</option><option value="ROUNDABOUT">Rond-point</option><option value="CROSS">Carrefour en croix</option><option value="T_JUNCTION">Carrefour en T</option></select></label>
           <label>Nb carrefours<input type="number" min={0} max={20} value={r.intersectionCount} onChange={e=>updateRoad(r.id,{intersectionCount:Number(e.target.value)||0})}/></label>
           {r.intersectionType !== "NONE" && <label>Pos. carrefour (m)<input type="number" min={0} step={1} value={r.intersectionPosition??60} onChange={e=>updateRoad(r.id,{intersectionPosition:Number(e.target.value)||0})}/></label>}
           <label><input type="checkbox" checked={r.hasBridge} onChange={e=>updateRoad(r.id,{hasBridge:e.target.checked})}/> Pont / Ouvrage</label>
           {r.hasBridge && <>
             <label>Nb ponts<input type="number" min={1} max={20} value={r.bridgeCount} onChange={e=>updateRoad(r.id,{bridgeCount:Math.max(1,Number(e.target.value)||1)})}/></label>
             <label>Type pont<select value={r.bridgeType} onChange={e=>updateRoad(r.id,{bridgeType:e.target.value as any})}><option value="BEAM">Pont à poutres</option><option value="SLAB">Pont dalle</option><option value="BOX_CULVERT">Dalot / Cadre</option><option value="ARCH">Pont en arc</option><option value="TRUSS">Pont treillis / métallique</option></select></label>
             <label>Franchissement sur<input value={r.bridgeCrossing} onChange={e=>updateRoad(r.id,{bridgeCrossing:e.target.value})} placeholder="Cours d'eau, ravin, voie, vallée..."/></label>
             <label>Pos. pont (m)<input type="number" min={0} step={1} value={r.bridgePosition??50} onChange={e=>updateRoad(r.id,{bridgePosition:Number(e.target.value)||0})}/></label>
           </>}
           <button type="button" className="pj-btn" onClick={()=>removeRoad(r.id)} style={{ alignSelf: 'end' }}>Supprimer #{i+1}</button>
         </div>
       ))}
     </div>

     <div style={{ marginTop: 14 }}>
       <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
         <span>Autres composants du chantier ({sc.otherComponents.length})</span>
         <button type="button" className="pj-btn" onClick={addOther}>+ Ajouter un composant</button>
       </div>
       {sc.otherComponents.map((c, i) => (
         <div key={c.id} style={{ borderTop: '1px dashed rgba(148,163,184,0.3)', paddingTop: 8, marginTop: 8, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 6 }}>
           <label>Désignation<input value={c.label} onChange={e=>updateOther(c.id,{label:e.target.value})}/></label>
           <label>Catégorie<select value={c.kind} onChange={e=>updateOther(c.id,{kind:e.target.value as any})}><option value="FENCE">Clôture / Mur</option><option value="YARD">Aire / Plateforme</option><option value="DRAINAGE">Caniveau / Drainage</option><option value="UTILITY">Réseau / Forage / Énergie</option><option value="OTHER">Autre ouvrage</option></select></label>
           <label>Longueur (m)<input type="number" min={1} value={c.width} onChange={e=>updateOther(c.id,{width:Number(e.target.value)||10})}/></label>
           <label>Largeur (m)<input type="number" min={0.2} step={0.2} value={c.depth} onChange={e=>updateOther(c.id,{depth:Number(e.target.value)||1})}/></label>
           <label>Position X<input type="number" value={c.x} onChange={e=>updateOther(c.id,{x:Number(e.target.value)||0})}/></label>
           <label>Position Z<input type="number" value={c.z} onChange={e=>updateOther(c.id,{z:Number(e.target.value)||0})}/></label>
           <label>Détails<input value={c.details||""} onChange={e=>updateOther(c.id,{details:e.target.value})} placeholder="Précision ouvrage..."/></label>
           <button type="button" className="pj-btn" onClick={()=>removeOther(c.id)} style={{ alignSelf: 'end' }}>Retirer #{i+1}</button>
         </div>
       ))}
     </div>
   </fieldset>
 );

 return <Dialog title={initial?'Modifier la fiche projet':'Créer un projet'} onClose={onClose}><form onSubmit={submit}><fieldset disabled={busy} className="pj-form"><label>Nom du projet *<input required maxLength={160} value={v.name} onChange={e=>setV({...v,name:e.target.value})} placeholder="Construction de la maison familiale"/></label><label>Modèle *<select value={v.type} disabled={!!initial} onChange={e=>setV({...v,type:e.target.value})}>{Object.entries(PROJECT_TYPES).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label>Propriétaire / promoteur *<input required maxLength={250} value={v.owner} onChange={e=>setV({...v,owner:e.target.value})}/></label><label>Localisation<input maxLength={250} value={v.location} onChange={e=>setV({...v,location:e.target.value})}/></label><label>Début prévu *<input required type="date" value={v.startDate} onChange={e=>setV({...v,startDate:e.target.value})}/></label><label>Fin prévue *<input required type="date" min={v.startDate} value={v.endDate} onChange={e=>setV({...v,endDate:e.target.value})}/></label><label className="pj-full">Objectifs et description<textarea rows={4} maxLength={4000} value={v.description} onChange={e=>setV({...v,description:e.target.value})}/></label>{siteBuilderUI}{!initial&&<p className="pj-tip pj-full">Plusieurs projets peuvent partager les mêmes dates et la même année. Un projet peut aussi couvrir plusieurs années. Le modèle prépare des tâches à adapter, sans financement fictif.</p>}{error&&<p className="pj-error pj-full" role="alert">{error}</p>}<div className="pj-form-actions pj-full"><button type="button" className="pj-btn" onClick={onClose}>Annuler</button><button type="submit" className="pj-btn pj-primary">{busy?'Enregistrement…':initial?'Enregistrer les modifications':'Créer le projet'}</button></div></fieldset></form></Dialog>;
}
function initialValues(kind:string,project:Project,entry?:Entry){return Object.fromEntries(MODULES[kind].fields.map(f=>[f.name,entry?.[f.name]??(kind==='reports'&&f.name==='progress'?'':f.type==='refs'?[]:f.type==='select'?Object.keys(f.options||{})[0]:f.type==='date'?(f.name==='endDate'?project.endDate:localDate()):['quantity'].includes(f.type)?1:f.type==='signedQuantity'?0:['money','money0','signedMoney','nonnegative','integer0','percent'].includes(f.type)?0:'')]));}
export function EntryForm({kind,project,entry,busy,error,onSubmit,onClose,initialData,canApprove=false}:{kind:string;project:Project;entry?:Entry;initialData?:Record<string,any>;canApprove?:boolean;busy:boolean;error:string;onSubmit:(data:Record<string,any>,approve?:boolean)=>Promise<void>;onClose:()=>void}){
 const [v,setV]=useState<Record<string,any>>(()=>({...initialValues(kind,project,entry),...initialData}));
 const mod=MODULES[kind];
 const [approve,setApprove]=useState(canApprove&&!entry&&!mod.financial);
 function set(name:string,value:any){setV(old=>{const next={...old,[name]:value};if(kind==='workers'&&name==='engagement'&&value==='DIRECT')next.supplierId='';if(kind==='payments'&&name==='operation'){next.invoiceId='';next.orderId='';}if(kind==='movements'&&name==='direction'&&value==='OUT')next.orderId='';return next;});}
 function visible(f:Field){if(kind==='workers'&&f.name==='supplierId')return v.engagement==='COMPANY';if(kind==='payments'&&f.name==='invoiceId')return v.operation==='INVOICE';if(kind==='payments'&&f.name==='orderId')return v.operation==='ADVANCE';if(kind==='movements'&&f.name==='orderId')return v.direction==='IN';return true;}
 function refs(f:Field){if(f.target==='documents')return project.documents.map(d=>({id:d.id,title:d.name,state:'APPROVED'}));return (project.workspace[f.target||'']||[]).filter(e=>e.state!=='CANCELLED'&&e.id!==entry?.id&&(kind!=='applications'||f.name!=='paymentId'||e.operation==='ADVANCE'));}
 async function submit(e:FormEvent){e.preventDefault();await onSubmit(v,canApprove&&!entry?approve:false);}
 return <Dialog title={`${entry?'Modifier':'Ajouter'} · ${mod.label}`} onClose={onClose}><form onSubmit={submit}><fieldset disabled={busy} className="pj-form">{mod.fields.filter(visible).map(f=>{
 const required=f.required||(kind==='payments'&&['invoiceId','orderId'].includes(f.name))||(kind==='movements'&&f.name==='orderId'&&v.direction==='IN');
 const label=f.label+(required?' *':'');
 if(f.type==='textarea')return <label key={f.name} className="pj-full">{label}<textarea rows={3} required={required} maxLength={4000} value={v[f.name]} onChange={e=>set(f.name,e.target.value)}/></label>;
 if(f.type==='select')return <label key={f.name}>{label}<select required={required} value={v[f.name]} onChange={e=>set(f.name,e.target.value)}>{Object.entries(f.options||{}).map(([id,text])=><option key={id} value={id}>{text}</option>)}</select></label>;
 if(f.type==='ref')return <label key={f.name}>{label}<select required={required} value={v[f.name]} onChange={e=>set(f.name,e.target.value)}><option value="">Choisir…</option>{refs(f).map(e=><option key={e.id} value={e.id}>{e.title}{e.state==='DRAFT'?' (à valider)':''}</option>)}</select>{!refs(f).length&&<small>Ajoutez d’abord un élément dans {f.target==='documents'?'Documents':MODULES[f.target||'']?.label}.</small>}</label>;
 if(f.type==='refs')return <fieldset key={f.name} className="pj-checks pj-full"><legend>{label}</legend>{refs(f).length?refs(f).map(e=><label key={e.id}><input type="checkbox" checked={(v[f.name]||[]).includes(e.id)} onChange={event=>set(f.name,event.target.checked?[...(v[f.name]||[]),e.id]:(v[f.name]||[]).filter((id:string)=>id!==e.id))}/><span>{e.title}{e.state==='DRAFT'?' (à valider)':''}</span></label>):<small>Aucun élément disponible.</small>}</fieldset>;
 if(kind==='tasks'&&['actualStartDate','actualEndDate'].includes(f.name)&&(!entry||entry.executionStatus))return <label key={f.name}>{label}<input readOnly type="date" value={v[f.name]}/><small>Renseigné par les commandes de démarrage et de fin.</small></label>;
 if(kind==='tasks'&&f.name==='progress'&&entry&&project.workspace.tasks.some(t=>t.parentId===entry.id&&t.state!=='CANCELLED'))return <p key={f.name} className="pj-tip pj-full">Avancement calculé automatiquement depuis les sous-tâches.</p>;
 const numeric=['money','money0','signedMoney','quantity','signedQuantity','nonnegative','integer0','percent'].includes(f.type);
 return <label key={f.name}>{label}<input readOnly={kind==='tasks'&&f.name==='progress'&&(!entry||!!entry.executionStatus&&(entry.executionStatus!=='RUNNING'||project.status!=='ACTIVE'))} required={required} type={numeric?'number':f.type==='date'?'date':f.type==='email'?'email':'text'} min={numeric?(['signedMoney','signedQuantity'].includes(f.type)?-1e12:f.type==='quantity' ? .001 : 0):undefined} max={numeric?(f.type==='percent'?100:f.type==='quantity'?1e9:1e12):undefined} step={numeric?(['quantity','signedQuantity','nonnegative'].includes(f.type) ? .001 : 1):undefined} maxLength={!numeric&&f.type!=='date'?250:undefined} value={v[f.name]} onChange={e=>set(f.name,numeric?(e.target.value===''?'':Number(e.target.value)):e.target.value)}/></label>;
 })}{canApprove&&!entry&&<label className="pj-full"><input type="checkbox" checked={approve} onChange={e=>setApprove(e.target.checked)}/> Approuver immédiatement (chef de projet){mod.financial?' — le montant ne pourra plus être modifié, seulement annulé avec un motif.':''}</label>}{mod.financial&&<p className="pj-tip pj-full">L’enregistrement crée une opération à valider. Seules les opérations approuvées entrent dans les totaux. Une opération financière approuvée conserve son montant ; toute correction passe par une annulation motivée.</p>}{kind==='tasks'&&<p className="pj-tip pj-full">L’avancement est pondéré par le poids de chaque tâche approuvée. Créez une tâche à 0 %, approuvez-la puis utilisez Démarrer. Un prédécesseur doit être achevé et la tâche parente démarrée avant une sous-tâche. Les dates réelles proviennent des commandes.</p>}{error&&<p className="pj-error pj-full" role="alert">{error}</p>}<div className="pj-form-actions pj-full"><button type="button" className="pj-btn" onClick={onClose}>Annuler</button><button type="submit" className="pj-btn pj-primary">{busy?'Enregistrement…':'Enregistrer'}</button></div></fieldset></form></Dialog>;
}
