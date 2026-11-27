/** Modèle partagé client/serveur. Aucune dépendance externe. Montants GNF entiers. */
export const MAX_MONEY = 1_000_000_000_000;
export const PROJECT_TYPES = {CONSTRUCTION:'Construction de maison',GENERIC:'Projet personnalisé',EVENT:'Événement',AGRICULTURE:'Projet agricole',BUSINESS:'Activité commerciale'};
export const PROJECT_STATUSES = {DRAFT:'Préparation',ACTIVE:'En cours',SUSPENDED:'Suspendu',RECEIVED:'Réceptionné',CLOSED:'Clôturé'};
export const PROJECT_ROLES = {CHEF:'Chef de projet',TRESORIER:'Trésorier',TECHNIQUE:'Responsable technique',LECTEUR:'Consultation'};
export const STATE_LABELS = {DRAFT:'À valider',APPROVED:'Approuvé',CANCELLED:'Annulé'};
const field=(name,label,type='text',required=true,extra={})=>({name,label,type,required,...extra});
const ref=(name,label,target,required=true)=>field(name,label,'ref',required,{target});
const choice=(name,label,options)=>field(name,label,'select',true,{options});
const title=field('title','Libellé');
const date=field('date','Date','date');
const amount=field('amount','Montant GNF','money');
const notes=field('notes','Observations','textarea',false);
const docs=field('documentIds','Pièces justificatives','refs',false,{target:'documents'});
const supplier=ref('supplierId','Fournisseur / prestataire','suppliers');
const budget=ref('budgetId','Ligne budgétaire','budgets');
export const MODULES = {
 budgets:{label:'Budget initial',group:'Finances',financial:true,fields:[title,field('quantity','Quantité','quantity'),field('unit','Unité'),field('unitPrice','Prix unitaire GNF','money0'),notes,docs]},
 changes:{label:'Avenants au budget',group:'Finances',financial:true,fields:[title,budget,field('amount','Variation GNF (+ ou −)','signedMoney'),date,field('reason','Justification','textarea'),docs]},
 funding:{label:'Financements externes',group:'Finances',financial:true,fields:[title,choice('operation','Nature',{PLEDGE:'Promesse',RECEIPT:'Encaissement'}),field('source','Source / financeur'),choice('origin','Origine',{APPORT:'Apport',SUBVENTION:'Subvention',EMPRUNT:'Emprunt',AUTRE:'Autre'}),amount,date,field('dueDate','Échéance de la promesse','date',false),notes,docs]},
 tasks:{label:'Planning et tâches',group:'Exécution',fields:[title,ref('parentId','Tâche parente (sous-tâche)','tasks',false),field('phase','Phase / lot', 'text',false),field('responsible','Responsable'),field('startDate','Début prévu','date'),field('endDate','Fin prévue','date'),field('actualStartDate','Début réel','date',false),field('actualEndDate','Fin réelle','date',false),field('progress','Avancement %','percent'),field('weight','Poids dans le projet','quantity'),field('dependencies','Prédécesseurs','refs',false,{target:'tasks'}),notes,docs]},
 workers:{label:'Ouvriers du chantier',group:'Exécution',fields:[field('title','Nom et prénom'),field('specialty','Métier / spécialité'),field('phone','Téléphone','text',false),field('dailyRate','Salaire par journée GNF (0 si non défini)','money0',false),choice('engagement','Mode de mobilisation',{DIRECT:'Ouvrier en direct',COMPANY:'Personnel d’une entreprise'}),ref('supplierId','Entreprise (si applicable)','suppliers',false),choice('availability','Disponibilité',{ACTIVE:'Mobilisable',INACTIVE:'Indisponible'}),notes]},
 deployments:{label:'Affectations des ouvriers',group:'Exécution',fields:[title,ref('workerId','Ouvrier','workers'),ref('taskId','Tâche ou sous-tâche','tasks'),field('startDate','Début de déploiement','date'),field('endDate','Fin de déploiement','date'),field('responsible','Chef d’équipe'),notes]},
 attendance:{label:'Pointage des ouvriers',group:'Exécution',fields:[title,ref('deploymentId','Affectation sur chantier','deployments'),date,choice('presence','Présence',{PRESENT:'Présent',ABSENT:'Absent',LEAVE:'Autorisé absent'}),field('hours','Heures travaillées','nonnegative'),field('description','Travaux réalisés','textarea',false),notes,docs]},
 expenses:{label:'Petits achats et dépenses',group:'Achats',financial:true,fields:[title,field('payee','Payé à (boutique, vendeur, transporteur…)'),ref('budgetId','Ligne budgétaire (facultatif)','budgets',false),amount,date,choice('method','Mode',{ESPECES:'Espèces',MOBILE_MONEY:'Mobile Money',VIREMENT:'Virement',AUTRE:'Autre'}),field('reference','N° du reçu ou du bon','text',false),docs,notes]},
 wagePayments:{label:'Paie et avances des ouvriers',group:'Exécution',financial:true,fields:[title,ref('workerId','Ouvrier','workers'),choice('operation','Nature',{WAGE:'Salaire',ADVANCE:'Avance sur salaire'}),field('periodStart','Période du','date',false),field('periodEnd','Période au','date',false),amount,date,choice('method','Mode',{ESPECES:'Espèces',MOBILE_MONEY:'Mobile Money',VIREMENT:'Virement',AUTRE:'Autre'}),ref('budgetId','Ligne budgétaire (main-d’œuvre, facultatif)','budgets',false),field('reference','N° du reçu ou du bon','text',false),docs,notes]},
 suppliers:{label:'Fournisseurs et artisans',group:'Achats',fields:[title,field('contact','Contact'),field('phone','Téléphone','text',false),field('email','Email','email',false),field('specialty','Spécialité','text',false),notes,docs]},
 quotes:{label:'Devis à comparer',group:'Achats',fields:[title,supplier,budget,amount,date,field('validUntil','Valable jusqu’au','date',false),field('leadTime','Délai proposé','text',false),notes,docs]},
 orders:{label:'Commandes et contrats',group:'Achats',financial:true,fields:[title,supplier,budget,ref('quoteId','Devis retenu','quotes',false),ref('resourceId','Matériau (si achat de stock)','resources',false),field('quantity','Quantité commandée','quantity'),field('unitPrice','Prix unitaire GNF','money0'),date,field('dueDate','Livraison prévue','date',false),field('contractRef','Référence du contrat','text',false),field('terms','Conditions de paiement','textarea',false),notes,docs]},
 orderAmendments:{label:'Avenants de commande',group:'Achats',financial:true,fields:[title,ref('orderId','Commande / contrat','orders'),field('amount','Variation du montant GNF (+ ou −)','signedMoney'),field('quantity','Variation de quantité (+ ou −)','signedQuantity'),date,field('reason','Justification','textarea'),docs]},
 resources:{label:'Matériaux et équipements',group:'Stocks',fields:[title,field('unit','Unité'),field('minimum','Seuil de stock','nonnegative'),notes]},
 movements:{label:'Livraisons et consommations',group:'Stocks',fields:[title,ref('resourceId','Matériau','resources'),choice('direction','Mouvement',{IN:'Réception fournisseur',OUT:'Consommation chantier'}),field('quantity','Quantité','quantity'),ref('orderId','Commande (obligatoire pour réception)','orders',false),ref('taskId','Tâche concernée','tasks',false),date,notes,docs]},
 invoices:{label:'Factures et situations',group:'Finances',financial:true,fields:[title,field('number','Numéro de facture'),supplier,budget,ref('orderId','Commande / contrat','orders',false),amount,date,field('dueDate','Date d’échéance','date'),docs,notes]},
 payments:{label:'Paiements et avances',group:'Finances',financial:true,fields:[title,choice('operation','Type de décaissement',{INVOICE:'Règlement de facture',ADVANCE:'Avance sur commande'}),ref('invoiceId','Facture à régler','invoices',false),ref('orderId','Commande pour avance','orders',false),amount,date,field('reference','Référence du règlement'),choice('method','Mode',{ESPECES:'Espèces',MOBILE_MONEY:'Mobile Money',VIREMENT:'Virement',AUTRE:'Autre'}),docs,notes]},
 applications:{label:'Imputation des avances',group:'Finances',financial:true,fields:[title,ref('paymentId','Avance déjà versée','payments'),ref('invoiceId','Facture à solder','invoices'),amount,date,notes]},
 forecasts:{label:'Prévisions de coût restant',group:'Finances',financial:true,fields:[title,budget,field('amount','Coût restant estimé GNF','money0'),date,notes]},
 reports:{label:'Journal de chantier / activité',group:'Exécution',fields:[title,date,ref('taskId','Tâche suivie','tasks',false),field('progress','Avancement de la tâche après cette journée % (facultatif)','percent',false),field('responsible','Rédacteur'),field('workers','Effectif présent','integer0'),field('weather','Météo / conditions','text',false),field('description','Travaux réalisés','textarea'),field('incident','Incident / observation','textarea',false),docs]},
 risks:{label:'Risques et incidents',group:'Contrôle',fields:[title,choice('severity','Criticité',{FAIBLE:'Faible',MOYENNE:'Moyenne',FORTE:'Forte'}),choice('status','État',{OPEN:'Ouvert',CLOSED:'Traité'}),field('responsible','Responsable'),field('dueDate','Échéance','date'),field('action','Action de traitement','textarea'),docs]},
 reserves:{label:'Réception et réserves',group:'Contrôle',fields:[title,choice('status','État',{OPEN:'À corriger',RESOLVED:'Levée'}),field('responsible','Responsable de correction'),field('dueDate','Correction attendue','date'),field('resolution','Constat / correction','textarea',false),docs]},
 maintenance:{label:'Interventions de maintenance',group:'Contrôle',fields:[title,ref('warrantyId','Garantie concernée','warranties',false),ref('supplierId','Prestataire','suppliers',false),ref('invoiceId','Facture liée (si payant)','invoices',false),date,field('completedDate','Date de réalisation','date',false),choice('status','État',{SCHEDULED:'À réaliser',DONE:'Réalisée'}),field('responsible','Responsable'),field('description','Intervention / résultat','textarea'),docs]},
 warranties:{label:'Garanties',group:'Contrôle',fields:[title,supplier,field('startDate','Début de garantie','date'),field('endDate','Fin de garantie','date'),choice('status','État',{OPEN:'À suivre',CLOSED:'Terminée'}),field('contact','Contact pour intervention','text',false),notes,docs]}
};
export function fail(message,status=409){throw Object.assign(new Error(message),{projectError:true,status});}
export function validDate(value){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;}
export function sum(values){const n=values.reduce((a,b)=>a+Number(b||0),0);if(!Number.isSafeInteger(n))fail('Total monétaire hors de la plage entière sûre.');return n;}
export function lineAmount(e){const n=Math.round(e.quantity*e.unitPrice);if(!Number.isSafeInteger(n)||n<0||n>MAX_MONEY)fail('Montant de ligne hors limite.');return n;}
export function normalizeWorkspace(w){
 const sc = w && typeof w === 'object' && w.siteConfig ? w.siteConfig : undefined;return (sc ? { ...({...blankWorkspace(),...w}), siteConfig: sc } : {...blankWorkspace(),...w});}
export function blankWorkspace(){return Object.fromEntries(Object.keys(MODULES).map(k=>[k,[]]));}
export function parseEntry(kind,input){
 const mod=Object.hasOwn(MODULES,kind)?MODULES[kind]:null;if(!mod)fail('Module inconnu.',400);
 if(!input||typeof input!=='object'||Array.isArray(input))fail('Données invalides.',400);
 const known=mod.fields.map(f=>f.name);for(const key of Object.keys(input))if(!known.includes(key))fail(`Champ inconnu : ${key}.`,400);
 const out={};
 for(const f of mod.fields){let value=input[f.name];
  if(value===undefined||value===null||value===''){if(f.required)fail(`${f.label} : valeur obligatoire.`,400);out[f.name]=f.type==='refs'?[]:'';continue;}
  if(['money','money0','signedMoney','quantity','signedQuantity','nonnegative','integer0','percent'].includes(f.type)){
   if(typeof value!=='number'||!Number.isFinite(value))fail(`${f.label} : nombre requis.`,400);
   if(['money','money0','signedMoney','integer0','percent'].includes(f.type)&&!Number.isSafeInteger(value))fail(`${f.label} : montant / nombre entier requis.`,400);
   if(['money','quantity'].includes(f.type)&&value<=0)fail(`${f.label} : valeur positive requise.`,400);
   if(['money0','nonnegative','integer0','percent'].includes(f.type)&&value<0)fail(`${f.label} : valeur négative interdite.`,400);
   if(f.type==='percent'&&value>100)fail('Avancement entre 0 et 100 requis.',400);
   if(Math.abs(value)>MAX_MONEY||(f.type==='quantity'&&value>1e9))fail(`${f.label} : valeur hors limite.`,400);
   if(['quantity','signedQuantity','nonnegative'].includes(f.type)&&Math.abs(value*1000-Math.round(value*1000))>0.0001)fail(`${f.label} : trois décimales maximum.`,400);
  }else if(f.type==='refs'){
   if(!Array.isArray(value)||value.length>100||value.some(x=>!isId(x))||new Set(value).size!==value.length)fail(`${f.label} : références invalides.`,400);
  }else{
   if(typeof value!=='string')fail(`${f.label} : texte requis.`,400);value=value.trim();
   if(f.required&&!value)fail(`${f.label} : valeur obligatoire.`,400);
   if(value.length>(f.type==='textarea'?4000:250))fail(`${f.label} : texte trop long.`,400);
   if(f.type==='date'&&!validDate(value))fail(`${f.label} : date invalide.`,400);
   if(f.type==='ref'&&!isId(value))fail(`${f.label} : référence invalide.`,400);
   if(f.type==='select'&&!Object.hasOwn(f.options,value))fail(`${f.label} : choix invalide.`,400);
   if(f.type==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))fail('Email invalide.',400);
  }out[f.name]=value;
 }
 if(out.startDate&&out.endDate&&out.endDate<out.startDate)fail('La date de fin doit suivre la date de début.',400);
 if(out.actualStartDate&&out.actualEndDate&&out.actualEndDate<out.actualStartDate)fail('Dates réelles incohérentes.',400);
 if(out.periodStart&&out.periodEnd&&out.periodEnd<out.periodStart)fail('La fin de période doit suivre son début.',400);
 if(out.date&&out.dueDate&&out.dueDate<out.date)fail('L’échéance doit suivre la date de l’opération.',400);
 if(out.date&&out.validUntil&&out.validUntil<out.date)fail('Validité du devis incohérente.',400);
 if(kind==='orderAmendments'&&out.amount===0&&out.quantity===0)fail('Un avenant doit modifier un montant ou une quantité.',400);
 if(out.quantity!==undefined&&out.unitPrice!==undefined)lineAmount(out);
 return out;
}
export function isId(x){return typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);}
const technical=new Set(['tasks','workers','deployments','attendance','suppliers','quotes','resources','movements','reports','risks','reserves','warranties','maintenance']);
export function canWrite(role,kind){return role==='CHEF'||(role==='TRESORIER'&&Object.hasOwn(MODULES,kind)&&(MODULES[kind].financial||['suppliers','quotes'].includes(kind)))||(role==='TECHNIQUE'&&technical.has(kind));}
export function assertEntryAction(role,kind,state,action){
 if(!Object.hasOwn(MODULES,kind)||!canWrite(role,kind))fail('Action non autorisée pour votre rôle.',403);
 if(['approve','cancel'].includes(action)&&role!=='CHEF')fail('L’approbation et l’annulation sont réservées au chef de projet.',403);
 if(state==='CANCELLED')fail('Cet élément est annulé.');
 if(action==='approve'&&state!=='DRAFT')fail('Cet élément est déjà approuvé.');
 if(action==='edit'&&MODULES[kind].financial&&state==='APPROVED')fail('Une opération financière approuvée est immuable. Annulez-la avec un motif.');
}
export const approved=(w,k)=>(w[k]||[]).filter(e=>e.state==='APPROVED');
const active=(w,k)=>(w[k]||[]).filter(e=>e.state!=='CANCELLED');
const get=(w,k,id,requireApproved=false)=>{
 const e=(requireApproved?approved(w,k):active(w,k)).find(e=>e.id===id);
 if(!e)fail(`Référence ${MODULES[k]?.label||k} absente, annulée ou non approuvée.`);return e;
};
const forRef=(list,key,id)=>list.filter(e=>e[key]===id);
export function orderTotals(w,o){return {amount:lineAmount(o)+sum(approved(w,'orderAmendments').filter(x=>x.orderId===o.id).map(x=>x.amount)),quantity:o.quantity+approved(w,'orderAmendments').filter(x=>x.orderId===o.id).reduce((n,x)=>n+x.quantity,0)};}
// Paie : une journée de présence approuvée (par date, toutes affectations confondues) = un salaire journalier.
export function workerPayroll(w){
 const deps=approved(w,'deployments'),att=approved(w,'attendance').filter(a=>a.presence==='PRESENT'),pays=approved(w,'wagePayments');
 return approved(w,'workers').map(x=>{
  const ids=new Set(deps.filter(d=>d.workerId===x.id).map(d=>d.id));
  const days=new Set(att.filter(a=>ids.has(a.deploymentId)).map(a=>a.date)).size,rate=Number(x.dailyRate)||0,earned=days*rate;
  const mine=pays.filter(p=>p.workerId===x.id),wages=sum(mine.filter(p=>p.operation==='WAGE').map(p=>p.amount)),advances=sum(mine.filter(p=>p.operation==='ADVANCE').map(p=>p.amount)),paid=wages+advances;
  return {id:x.id,title:x.title,specialty:x.specialty||'',rate,days,earned,wages,advances,paid,due:Math.max(0,earned-paid),overAdvance:Math.max(0,paid-earned)};
 });
}
export function assertDeploymentWorker(w,d){const worker=get(w,'workers',d.workerId);if(worker.availability!=='ACTIVE')fail('Cet ouvrier est indisponible : il ne peut pas recevoir de nouvelle affectation.');}
// Parents are counted only once; draft children contribute zero to approved progress.
export function taskProgress(w,task,approvedOnly=false,seen=new Set()){
 if(seen.has(task.id))fail('Cycle dans la hiérarchie des tâches.');
 const next=new Set(seen);next.add(task.id);
 const children=active(w,'tasks').filter(t=>t.parentId===task.id);
 if(!children.length)return Number(task.progress)||0;
 const weight=children.reduce((n,t)=>n+Number(t.weight),0);
 return weight?Math.round(children.reduce((n,t)=>n+Number(t.weight)*(approvedOnly&&t.state!=='APPROVED'?0:taskProgress(w,t,approvedOnly,next)),0)/weight*100)/100:0;
}
export function taskExecution(task){return task.executionStatus||(task.progress===100?'DONE':task.actualStartDate||task.progress>0?'RUNNING':'PLANNED');}
export function assertTaskCommand(w,task,action,projectStatus,today){
 if(projectStatus!=='ACTIVE')fail('Le projet doit être en cours pour commander une tâche.');
 if(task.state!=='APPROVED')fail('Approuvez la tâche avant de commander son exécution.');
 const current=taskExecution(task),transitions={START:['PLANNED'],PAUSE:['RUNNING'],RESUME:['PAUSED'],FINISH:['RUNNING']};
 if(!transitions[action]?.includes(current))fail('Commande incompatible avec l’état d’exécution de la tâche.');
 if(['START','RESUME'].includes(action)){
  for(const id of task.dependencies||[]){const p=get(w,'tasks',id,true);if(taskProgress(w,p,true)<100)fail('Un prédécesseur doit être achevé avant le démarrage.');}
  if(task.parentId){const parent=get(w,'tasks',task.parentId,true);if(taskExecution(parent)!=='RUNNING')fail('Démarrez ou reprenez la tâche parente avant cette sous-tâche.');}
 }
 if(action==='PAUSE'&&active(w,'tasks').some(t=>t.parentId===task.id&&taskExecution(t)==='RUNNING'))fail('Suspendez d’abord les sous-tâches en cours.');
 if(action==='FINISH'&&active(w,'tasks').some(t=>t.parentId===task.id&&(t.state!=='APPROVED'||taskExecution(t)!=='DONE'||taskProgress(w,t,true)<100)))fail('Terminez et approuvez toutes les sous-tâches avant la tâche parente.');
 if(task.actualStartDate&&today<task.actualStartDate)fail('La date de commande précède le début réel.');
}
export function validateWorkspace(w,allocations=[],documents=[]){
 if(!w||typeof w!=='object')fail('Projet illisible.');
 w=normalizeWorkspace(w);
 const ids=new Set();let count=0;
 for(const kind of Object.keys(MODULES)){
  if(!Array.isArray(w[kind]))fail(`Module ${kind} illisible.`);
  count+=w[kind].length;
  for(const e of w[kind]){
   if(!isId(e.id)||ids.has(e.id))fail('Identifiant de ligne invalide ou dupliqué.');ids.add(e.id);
   if(!['DRAFT','APPROVED','CANCELLED'].includes(e.state))fail('État de ligne invalide.');
   if(e.state==='CANCELLED')continue;
   for(const f of MODULES[kind].fields){
    const refs=f.type==='refs'?(e[f.name]||[]):f.type==='ref'&&e[f.name]?[e[f.name]]:[];
    for(const id of refs){if(f.target==='documents'){if(!documents.some(d=>d.id===id))fail('Pièce justificative introuvable dans ce projet.');}
     else get(w,f.target,id,e.state==='APPROVED');}
   }
  }
 }if(count>15000)fail('Limite de 15 000 lignes par projet atteinte.');
 const tasks=active(w,'tasks'),seen=new Set(),visiting=new Set();
 function visit(t){if(visiting.has(t.id))fail('Cycle dans les dépendances des tâches.');if(seen.has(t.id))return;visiting.add(t.id);for(const id of t.dependencies||[]){const p=get(w,'tasks',id);visit(p);if((taskProgress(w,t)>0||taskExecution(t)==='RUNNING')&&taskProgress(w,p,true)<100)fail('Un prédécesseur doit être achevé avant de démarrer la tâche.');}visiting.delete(t.id);seen.add(t.id);}
 tasks.forEach(t=>{taskProgress(w,t);visit(t);if(t.parentId){const parent=get(w,'tasks',t.parentId);if(t.startDate<parent.startDate||t.endDate>parent.endDate)fail('Les dates de sous-tâche doivent rester dans celles de la tâche parente.');if(t.state==='APPROVED'&&parent.state!=='APPROVED')fail('Approuvez la tâche parente avant sa sous-tâche.');}if(t.actualEndDate&&taskProgress(w,t,true)!==100)fail('Une fin réelle exige un avancement de 100 %.');});
 for(const t of tasks){let parent=t.parentId;const ancestors=new Set();while(parent){if(ancestors.has(parent))fail('Cycle dans la hiérarchie des tâches.');ancestors.add(parent);parent=get(w,'tasks',parent).parentId;}for(const id of t.dependencies||[]){if(ancestors.has(id))fail('Une sous-tâche ne peut dépendre de l’achèvement de sa tâche parente.');let p=get(w,'tasks',id);const seen=new Set();while(p.parentId){if(seen.has(p.id))fail('Cycle dans la hiérarchie des tâches.');seen.add(p.id);if(p.parentId===t.id)fail('Une tâche ne peut avoir sa propre sous-tâche comme prédécesseur.');p=get(w,'tasks',p.parentId);}}}
 const parents=tasks.filter(t=>tasks.some(c=>c.parentId===t.id));
 for(const t of parents)if(taskExecution(t)==='DONE'&&taskProgress(w,t,true)<100)fail('Une tâche terminée ne peut recevoir de sous-tâche inachevée.');
 for(const worker of active(w,'workers')){if(worker.engagement==='COMPANY'&&!worker.supplierId)fail('Indiquez l’entreprise de cet ouvrier.');if(worker.engagement==='DIRECT'&&worker.supplierId)fail('Un ouvrier en direct ne doit pas référencer une entreprise.');}
 for(const d of active(w,'deployments')){const worker=get(w,'workers',d.workerId),t=get(w,'tasks',d.taskId);if(d.startDate<t.startDate||d.endDate>t.endDate)fail('Le déploiement doit rester dans les dates de la tâche.');}
 const attendanceKeys=new Set(),dailyHours=new Map();
 for(const row of active(w,'attendance')){const d=get(w,'deployments',row.deploymentId);if(row.date<d.startDate||row.date>d.endDate)fail('Le pointage doit être compris dans la période de déploiement.');if(row.hours>24||row.hours<0)fail('Le pointage doit être compris entre 0 et 24 heures.');if(row.presence!=='PRESENT'&&row.hours!==0)fail('Une absence doit avoir zéro heure travaillée.');if(row.presence==='PRESENT'&&row.hours<=0)fail('Indiquez les heures travaillées pour une présence.');const key=row.deploymentId+'|'+row.date;if(attendanceKeys.has(key))fail('Un pointage existe déjà pour cette affectation et cette date.');attendanceKeys.add(key);const daily=d.workerId+'|'+row.date;dailyHours.set(daily,(dailyHours.get(daily)||0)+row.hours);if(dailyHours.get(daily)>24)fail('Un ouvrier ne peut pas dépasser 24 heures de pointage par jour.');}
 const a=k=>approved(w,k);
 for(const x of workerPayroll(w))if(x.wages>0&&x.paid>x.earned)fail(`Le salaire de ${x.title} dépasse ses journées pointées et approuvées (${x.days} j × ${x.rate} GNF). Faites approuver les pointages, ou enregistrez une avance.`);
 const orders=a('orders'),invoices=a('invoices'),payments=a('payments'),apps=a('applications');
 for(const q of active(w,'quotes'))get(w,'suppliers',q.supplierId);
 for(const o of orders){if(o.quoteId){const q=get(w,'quotes',o.quoteId,true);if(q.supplierId!==o.supplierId||q.budgetId!==o.budgetId)fail('Le devis et la commande doivent concerner le même fournisseur et le même budget.');}}
 const invoiceKeys=new Set();
 for(const inv of invoices){const key=inv.supplierId+'|'+inv.number.trim().toLowerCase();if(invoiceKeys.has(key))fail('Numéro de facture déjà utilisé pour ce fournisseur.');invoiceKeys.add(key);
  if(inv.orderId){const o=get(w,'orders',inv.orderId,true);if(o.supplierId!==inv.supplierId||o.budgetId!==inv.budgetId)fail('Facture et commande : fournisseur et budget doivent correspondre.');}
 }
 for(const p of payments){
  if(p.operation==='ADVANCE'){if(!p.orderId||p.invoiceId)fail('Une avance doit référencer uniquement une commande.');get(w,'orders',p.orderId,true);}
  else if(p.operation==='INVOICE'){if(!p.invoiceId||p.orderId)fail('Un paiement doit référencer uniquement sa facture.');get(w,'invoices',p.invoiceId,true);}
  else fail('Type de paiement inconnu.');
 }
 for(const ap of apps){const advance=get(w,'payments',ap.paymentId,true),inv=get(w,'invoices',ap.invoiceId,true);if(advance.operation!=='ADVANCE'||advance.orderId!==inv.orderId)fail('L’avance et la facture doivent concerner la même commande.');}
 for(const p of payments.filter(p=>p.operation==='ADVANCE'))if(sum(forRef(apps,'paymentId',p.id).map(x=>x.amount))>p.amount)fail('Imputation supérieure au montant de l’avance.');
 for(const inv of invoices){const paid=sum(forRef(payments,'invoiceId',inv.id).map(x=>x.amount))+sum(forRef(apps,'invoiceId',inv.id).map(x=>x.amount));if(paid>inv.amount)fail('Surpaiement de la facture interdit.');}
 for(const o of orders){const revised=orderTotals(w,o);if(revised.amount<0||revised.amount>MAX_MONEY||revised.quantity<0)fail('Avenant de commande : total révisé invalide.');const invoiced=sum(forRef(invoices,'orderId',o.id).map(x=>x.amount));if(invoiced>orderTotals(w,o).amount)fail('Factures supérieures à la commande : créer un complément approuvé.');const advances=forRef(payments.filter(p=>p.operation==='ADVANCE'),'orderId',o.id);const advanceAmount=sum(advances.map(p=>p.amount));const direct=sum(payments.filter(p=>p.operation==='INVOICE'&&invoices.find(i=>i.id===p.invoiceId)?.orderId===o.id).map(p=>p.amount));if(advanceAmount+direct>orderTotals(w,o).amount)fail('Avance et règlements supérieurs au montant de la commande.');}
 const forecasts=new Set();for(const f of a('forecasts')){if(forecasts.has(f.budgetId))fail('Une seule prévision active par ligne budgétaire. Annulez la précédente avant de valider la nouvelle.');forecasts.add(f.budgetId);}
 for(const r of a('reserves'))if(r.status==='RESOLVED'&&!r.resolution?.trim())fail('Décrivez la correction pour lever la réserve.');
 for(const m of a('maintenance'))if(m.status==='DONE'&&!m.completedDate)fail('Indiquez la date de réalisation de l’intervention.');
 const movements=a('movements');
 for(const m of movements){if(m.direction==='IN'){if(!m.orderId)fail('Une livraison exige une commande approuvée.');const o=get(w,'orders',m.orderId,true);if(o.resourceId!==m.resourceId)fail('Le matériau livré doit correspondre à la commande.');}else if(m.orderId)fail('Une consommation ne doit pas référencer de commande.');}
 for(const o of orders.filter(o=>o.resourceId)){const delivered=movements.filter(m=>m.direction==='IN'&&m.orderId===o.id).reduce((n,m)=>n+m.quantity,0);if(delivered>orderTotals(w,o).quantity+0.000001)fail('Livraison supérieure à la quantité commandée.');}
 for(const r of a('resources')){
  let stock=0;for(const m of movements.filter(m=>m.resourceId===r.id).sort((x,y)=>x.date.localeCompare(y.date)||(x.direction===y.direction?x.id.localeCompare(y.id):x.direction==='IN'?-1:1))){stock+=m.direction==='IN'?m.quantity:-m.quantity;if(stock < -0.000001)fail('Stock négatif interdit : vérifier quantités et dates de réception.');}
 }
 const s=summarizeProject(w,allocations);
 if(s.budgetLines.some(b=>b.forecast<b.committed))fail('La prévision ne peut pas être inférieure aux engagements approuvés. Réduisez les commandes par avenant si nécessaire.');
 if(s.budgetLines.some(b=>b.revised<0))fail('Un avenant rend le budget négatif.');
 if(s.cash<0)fail('Trésorerie insuffisante pour approuver ce décaissement ou retirer ce financement.');
 return s;
}
export function summarizeProject(w,allocations=[],today=new Date().toISOString().slice(0,10),status='ACTIVE'){
 const a=k=>approved(w,k),invoices=a('invoices'),payments=a('payments'),apps=a('applications'),orders=a('orders');
 const baseline=sum(a('budgets').map(lineAmount)),variations=sum(a('changes').map(x=>x.amount));
 const allocated=sum(allocations.map(x=>Number(x.amount))),external=sum(a('funding').filter(x=>x.operation==='RECEIPT').map(x=>x.amount));
 const direct=[...a('expenses'),...a('wagePayments')],payroll=workerPayroll(w),wagesDue=sum(payroll.map(x=>x.due)),overAdvances=sum(payroll.map(x=>x.overAdvance));
 const disbursed=sum(payments.map(x=>x.amount))+sum(direct.map(x=>x.amount)),received=allocated+external;
 const invoiceLines=invoices.map(inv=>({...inv,paid:sum(forRef(payments,'invoiceId',inv.id).map(x=>x.amount))+sum(forRef(apps,'invoiceId',inv.id).map(x=>x.amount))}));
 const invoiced=sum(invoices.map(x=>x.amount)),remainingCommitments=sum(orders.map(o=>orderTotals(w,o).amount-sum(forRef(invoices,'orderId',o.id).map(x=>x.amount))));
 const budgetLines=a('budgets').map(b=>{const initial=lineAmount(b),revised=initial+sum(forRef(a('changes'),'budgetId',b.id).map(c=>c.amount));const actual=sum(forRef(invoices,'budgetId',b.id).map(x=>x.amount))+sum(forRef(direct,'budgetId',b.id).map(x=>x.amount));const remaining=sum(forRef(orders,'budgetId',b.id).map(o=>orderTotals(w,o).amount-sum(forRef(invoices,'orderId',o.id).map(x=>x.amount))));const f=a('forecasts').find(x=>x.budgetId===b.id);return {id:b.id,title:b.title,initial,revised,actual,committed:actual+remaining,forecast:f?actual+f.amount:Math.max(revised,actual+remaining),manualForecast:!!f};});
 const tasks=a('tasks').filter(t=>!t.parentId),weight=tasks.reduce((n,t)=>n+t.weight,0),progress=weight?Math.round(tasks.reduce((n,t)=>n+t.weight*taskProgress(w,t,true),0)/weight*100)/100:0;
 const stocks=a('resources').map(r=>({...r,quantity:Math.round(a('movements').filter(m=>m.resourceId===r.id).reduce((n,m)=>n+(m.direction==='IN'?m.quantity:-m.quantity),0)*1000)/1000}));
 const advanceLines=payments.filter(p=>p.operation==='ADVANCE').map(p=>({...p,remaining:p.amount-sum(forRef(apps,'paymentId',p.id).map(x=>x.amount))}));
 if(status==='CLOSED')for(const b of budgetLines){b.forecast=b.actual;b.manualForecast=false;}
 const unbudgeted=sum(direct.filter(x=>!x.budgetId).map(x=>x.amount)),directSpend=sum(direct.map(x=>x.amount));
 const forecast=sum(budgetLines.map(x=>x.forecast))+unbudgeted,budget=baseline+variations;
 const alerts=[];const alert=(code,message,kind,id)=>alerts.push({code,message,kind,id});
 for(const t of a('tasks'))if(taskProgress(w,t,true)<100&&t.endDate<today)alert('TASK_LATE',`Tâche en retard : ${t.title}`,'tasks',t.id);
 for(const inv of invoiceLines)if(inv.amount>inv.paid&&inv.dueDate<today)alert('INVOICE_LATE',`Facture échue : ${inv.number}`,'invoices',inv.id);
 for(const r of stocks)if(r.quantity<r.minimum)alert('LOW_STOCK',`Stock bas : ${r.title} (${r.quantity} ${r.unit})`,'resources',r.id);
 for(const r of a('risks'))if(r.status==='OPEN'&&r.severity==='FORTE')alert('HIGH_RISK',`Risque critique : ${r.title}`,'risks',r.id);
 for(const r of a('reserves'))if(r.status==='OPEN'&&r.dueDate<today)alert('RESERVE_LATE',`Réserve en retard : ${r.title}`,'reserves',r.id);
 for(const m of a('maintenance'))if(m.status==='SCHEDULED'&&m.date<today)alert('MAINTENANCE_LATE',`Intervention en retard : ${m.title}`,'maintenance',m.id);
 for(const g of a('warranties'))if(g.status==='OPEN'&&g.endDate<=new Date(Date.parse(today)+30*86400000).toISOString().slice(0,10))alert('WARRANTY',`Garantie à examiner : ${g.title} (${g.endDate})`,'warranties',g.id);
 for(const b of budgetLines)if(b.committed>b.revised)alert('BUDGET_EXCEEDED',`Engagement supérieur au budget : ${b.title}`,'budgets',b.id);
 if(forecast>budget)alert('FORECAST_EXCEEDED','Le coût prévisionnel dépasse le budget révisé.','forecasts',null);
 const payable=sum(invoiceLines.map(i=>i.amount-i.paid));if(payable+wagesDue>received-disbursed)alert('CASH_GAP','Les fonds disponibles ne couvrent pas les factures et salaires restant à payer.','funding',null);
 if(wagesDue>0)alert('WAGES_DUE',`Salaires gagnés restant à payer : ${wagesDue} GNF`,'wagePayments',null);
 if(unbudgeted>0)alert('UNBUDGETED',`Dépenses hors ligne budgétaire : ${unbudgeted} GNF`,'expenses',null);
 return {baseline,variations,budget,allocated,external,received,pledged:sum(a('funding').filter(x=>x.operation==='PLEDGE').map(x=>x.amount)),disbursed,cash:received-disbursed,invoiced,remainingCommitments,committed:invoiced+directSpend+remainingCommitments,directSpend,unbudgeted,wagesDue,overAdvances,payroll,payable,unappliedAdvances:sum(advanceLines.map(x=>x.remaining)),forecast,fundingGap:Math.max(0,forecast-received),progress,budgetLines,invoiceLines,advanceLines,orderLines:orders.map(o=>({...o,...orderTotals(w,o)})),stocks,alerts,pending:Object.keys(MODULES).reduce((n,k)=>n+(w[k]||[]).filter(x=>x.state==='DRAFT').length,0)};
}
export function assertProjectTransition(from,to,w,allocations=[],documents=[]){
 const transitions={DRAFT:['ACTIVE'],ACTIVE:['SUSPENDED','RECEIVED'],SUSPENDED:['ACTIVE'],RECEIVED:['ACTIVE','CLOSED'],CLOSED:[]};
 if(!transitions[from]?.includes(to))fail('Transition de projet non autorisée.');
 const s=validateWorkspace(w,allocations,documents);
 if(to==='ACTIVE'&&from==='DRAFT'&&(w.budgets||[]).some(b=>b.state==='DRAFT'))fail('Approuvez ou annulez toutes les lignes du budget initial avant le lancement.');
 if(to==='ACTIVE'&&from==='DRAFT'&&(!approved(w,'budgets').length||!approved(w,'tasks').length))fail('Approuvez un budget et un planning avant le lancement.');
 if(['RECEIVED','CLOSED'].includes(to)&&approved(w,'tasks').some(t=>taskProgress(w,t,true)<100||(t.executionStatus&&t.executionStatus!=='DONE')))fail('Toutes les tâches doivent être achevées avant la réception.');
 if(['RECEIVED','CLOSED'].includes(to)&&!approved(w,'tasks').length)fail('Le planning est vide.');
 if(to==='CLOSED'){
  if(approved(w,'reserves').some(r=>r.status!=='RESOLVED'))fail('Des réserves restent à lever.');
  if(s.payable>0||s.unappliedAdvances>0)fail('Soldez les factures et imputez les avances avant la clôture.');
  if(s.wagesDue>0)fail('Des salaires gagnés restent à payer avant la clôture.');
  if(s.overAdvances>0)fail('Des avances aux ouvriers dépassent leurs journées pointées : régularisez-les avant la clôture.');
  if(s.remainingCommitments>0)fail('Des commandes restent à facturer : soldez ou annulez les engagements.');
  if(s.pending>0)fail('Des éléments attendent une validation : approuvez-les ou annulez-les.');
  if(approved(w,'maintenance').some(m=>m.status!=='DONE'))fail('Des interventions de maintenance restent à réaliser.');
  if(approved(w,'risks').some(r=>r.status==='OPEN'))fail('Traitez les risques ouverts avant la clôture.');
 }
}
export const TEMPLATE_TASKS={
 CONSTRUCTION:['Définition du programme et du terrain','Vérification des pièces foncières','Topographie et étude de sol','Plans architecturaux et études techniques','Autorisations et préparation du chantier','Terrassement et fondations','Structure et élévation des murs','Charpente et couverture','Plomberie et électricité','Menuiseries et étanchéité','Revêtements et finitions','Aménagements extérieurs','Contrôles et essais','Réception et remise du dossier final'],
 GENERIC:['Cadrage et objectifs','Études et préparation','Exécution des activités','Contrôle des résultats','Livraison et réception'],
 EVENT:['Programme et budget','Réservation du lieu','Choix des prestataires','Invitations et communication','Organisation logistique','Déroulement de l’événement','Bilan et réception des prestations'],
 AGRICULTURE:['Étude de la campagne','Préparation de la parcelle','Achat des intrants','Semis / plantation','Entretien et suivi','Récolte','Stockage et commercialisation','Bilan de campagne'],
 BUSINESS:['Étude et objectifs commerciaux','Préparation des moyens','Achats et installation','Lancement de l’activité','Suivi des opérations','Bilan et ajustements']
};
