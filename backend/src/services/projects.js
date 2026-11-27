import {campaignBalance} from './campaigns.js';
import { randomUUID, createHash } from 'node:crypto';
import { MODULES, PROJECT_TYPES, PROJECT_ROLES, blankWorkspace, parseEntry, validDate, fail, sum, isId, assertEntryAction, assertProjectTransition, validateWorkspace, summarizeProject, TEMPLATE_TASKS, normalizeWorkspace, taskProgress, taskExecution, assertTaskCommand, assertDeploymentWorker, workerPayroll } from './project-model.js';

const documentSelect={id:true,name:true,category:true,mime:true,size:true,sha256:true,createdBy:true,createdAt:true};
const projectInclude={access:{include:{member:{select:{id:true,firstName:true,lastName:true}}}},allocations:{where:{cancelledAt:null},include:{campaign:{select:{id:true,name:true,year:true}},payment:{select:{name:true,year:{select:{name:true,year:true}}}}}},documents:{select:documentSelect,orderBy:{createdAt:'desc'}}};
const plain=x=>JSON.parse(JSON.stringify(x));
function boundedText(value,label,max=250,required=true){if(typeof value!=='string'||(required&&!value.trim())||value.length>max)fail(`${label} invalide.`,400);return value.trim();}
export function parseProject(input){
 const keys=['name','type','owner','location','description','startDate','endDate','siteConfig'];
 if(!input||typeof input!=='object'||Object.keys(input).some(k=>!keys.includes(k)))fail('Fiche projet invalide ou champ inconnu.',400);
 const out={name:boundedText(input.name,'Nom du projet',160),type:input.type,owner:boundedText(input.owner,'Propriétaire'),location:boundedText(input.location||'','Localisation',250,false),description:boundedText(input.description||'','Description',4000,false),startDate:input.startDate,endDate:input.endDate};
 if(!Object.hasOwn(PROJECT_TYPES,out.type))fail('Type de projet invalide.',400);
 if(!validDate(out.startDate)||!validDate(out.endDate)||out.endDate<out.startDate)fail('Dates du projet invalides.',400);
 if(input.siteConfig!==undefined){out._siteConfig=input.siteConfig&&typeof input.siteConfig==='object'?plain(input.siteConfig):null;}
 return out;
}
export function roleFor(user,project){if(user.role==='ADMIN')return 'CHEF';return project.access?.find(a=>a.memberId===user.memberId)?.role||null;}
function requireRole(role,allowed=['CHEF']){if(!allowed.includes(role))fail('Accès non autorisé à cette opération.',403);}
function checkId(id){if(!isId(id))fail('Identifiant invalide.',400);}
function checkVersion(version){if(!Number.isInteger(version)||version<1)fail('Version du projet requise.',400);}
export function parseDocument(input){
 const name=boundedText(input.name,'Nom du fichier',160).replace(/[\r\n/\\\x00-\x1f]/g,'_');
 const category=boundedText(input.category,'Catégorie',80);
 const mimes={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',txt:'text/plain',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
 const ext=name.split('.').pop().toLowerCase();if(!mimes[ext])fail('Formats acceptés : PDF, PNG, JPG, WEBP, TXT, DOCX, XLSX.',400);
 if(typeof input.base64!=='string'||input.base64.length>4194304||input.base64.length%4!==0)fail('Fichier invalide ou supérieur à 3 Mio.',400);
 const content=Buffer.from(input.base64,'base64');if(content.toString('base64')!==input.base64)fail('Encodage du fichier invalide.',400);if(!content.length||content.length>3145728)fail('Fichier vide ou supérieur à 3 Mio.',400);
 const signature=content.subarray(0,12);
 if(ext==='pdf'&&signature.subarray(0,5).toString()!=='%PDF-')fail('Contenu PDF invalide.',400);
 if(ext==='png'&&signature.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')fail('Contenu PNG invalide.',400);
 if(['jpg','jpeg'].includes(ext)&&signature.subarray(0,3).toString('hex')!=='ffd8ff')fail('Contenu JPEG invalide.',400);
 if(ext==='webp'&&(signature.subarray(0,4).toString()!=='RIFF'||signature.subarray(8,12).toString()!=='WEBP'))fail('Contenu WEBP invalide.',400);
 if(['docx','xlsx'].includes(ext)&&signature.subarray(0,2).toString()!=='PK')fail('Document Office invalide.',400);
 return {name,category,mime:mimes[ext],size:content.length,sha256:createHash('sha256').update(content).digest('hex'),content};
}
export function createProjectService(db){
 async function find(tx,user,id){checkId(id);const p=await tx.project.findUnique({where:{id},include:projectInclude});if(!p)fail('Projet introuvable.',404);const role=roleFor(user,p);if(!role)fail('Accès interdit à ce projet.',403);p.workspace=normalizeWorkspace(p.workspace);return {p,role};}
 function present(p,role){const w=normalizeWorkspace(p.workspace);return {...p,workspace:w,siteConfig:p.workspace?.siteConfig||null,role,summary:summarizeProject(w,p.allocations,undefined,p.status)};}
 async function mutate(user,id,version,action,fn){
  checkId(id);checkVersion(version);
  return db.$transaction(async tx=>{
   // La mise à jour sans incrément verrouille la ligne jusqu'au COMMIT.
   const lock=await tx.project.updateMany({where:{id,version},data:{version:{increment:0}}});
   if(lock.count!==1){await find(tx,user,id);fail('Ce projet a été modifié dans une autre fenêtre. Actualisez avant de recommencer.',409);}
   const {p,role}=await find(tx,user,id);if(p.archived)fail('Ce projet est archivé. Réactivez-le avant toute modification.');if(p.status==='CLOSED')fail('Ce projet est clôturé et reste consultable en lecture seule.');
   const result=await fn(tx,p,role);
   const current=await tx.project.findUnique({where:{id},include:projectInclude});
   validateWorkspace(current.workspace,current.allocations,current.documents);
   const saved=await tx.project.update({where:{id},data:{version:{increment:1}},include:projectInclude});
   await tx.projectRevision.create({data:{projectId:id,version:saved.version,action,actor:user.login,snapshot:plain(saved)}});
   await tx.activityLog.create({data:{userId:user.id,action:'PROJET_'+action,entity:'projets',entityId:id,details:{version:saved.version}}});
   return {data:present(saved,roleFor(user,saved)||role),result};
  },{timeout:20000});
 }
 return {
  async list(user){const where=user.role==='ADMIN'?{}:{access:{some:{memberId:user.memberId||'00000000-0000-0000-0000-000000000000'}}};const list=await db.project.findMany({where,include:{access:true,allocations:{where:{cancelledAt:null}}},orderBy:{updatedAt:'desc'}});return list.map(p=>{const {workspace,allocations,access,...rest}=p;return {...rest,siteConfig:workspace?.siteConfig||null,role:roleFor(user,p),summary:summarizeProject(workspace,allocations,undefined,p.status)};});},
  async archive(user,id,version,archived){requireRole(user.role,['ADMIN']);checkVersion(version);if(typeof archived!=='boolean')fail('Statut d’archivage invalide.',400);return db.$transaction(async tx=>{const lock=await tx.project.updateMany({where:{id,version},data:{version:{increment:0}}});if(lock.count!==1)fail('Projet modifié ou introuvable. Actualisez.',409);await find(tx,user,id);const p=await tx.project.update({where:{id},data:{archived,version:{increment:1}},include:projectInclude});await tx.projectRevision.create({data:{projectId:id,version:p.version,action:archived?'ARCHIVAGE':'REACTIVATION',actor:user.login,snapshot:plain(p)}});await tx.activityLog.create({data:{userId:user.id,action:archived?'PROJET_ARCHIVAGE':'PROJET_REACTIVATION',entity:'projets',entityId:id}});return {data:present(p,'CHEF')};});},
  async remove(user,id,version,confirmation){requireRole(user.role,['ADMIN']);checkVersion(version);if(confirmation!==true)fail('Confirmation de suppression requise.',400);return db.$transaction(async tx=>{const lock=await tx.project.updateMany({where:{id,version},data:{version:{increment:0}}});if(lock.count!==1)fail('Projet modifié ou introuvable. Actualisez.',409);const {p}=await find(tx,user,id);if(p.version!==1||await tx.projectAllocation.count({where:{projectId:id}})||await tx.projectDocument.count({where:{projectId:id}})||await tx.projectAccess.count({where:{projectId:id}}))fail('Seul un dossier initial vide peut être supprimé. Archivez ce projet pour conserver son historique.');await tx.projectRevision.deleteMany({where:{projectId:id}});await tx.project.deleteMany({where:{id,version}});await tx.activityLog.create({data:{userId:user.id,action:'PROJET_SUPPRESSION_VIDE',entity:'projets',entityId:id,details:{name:p.name}}});return {message:'Dossier vide supprimé.'};});},
  async get(user,id){const {p,role}=await find(db,user,id);return present(p,role);},
  async create(user,input){requireRole(user.role,['ADMIN']);const {_siteConfig,...meta}=parseProject(input);const workspace=blankWorkspace();if(_siteConfig!==undefined)workspace.siteConfig=_siteConfig;workspace.tasks=TEMPLATE_TASKS[meta.type].map((title,i)=>({id:randomUUID(),title,state:'DRAFT',executionStatus:'PLANNED',phase:String(i+1).padStart(2,'0'),responsible:meta.owner,startDate:meta.startDate,endDate:meta.endDate,actualStartDate:'',actualEndDate:'',progress:0,weight:1,dependencies:[],notes:'À planifier : dates, poids et dépendances à adapter.',documentIds:[],createdAt:new Date().toISOString(),createdBy:user.login}));
   return db.$transaction(async tx=>{const p=await tx.project.create({data:{...meta,workspace,createdBy:user.login},include:projectInclude});await tx.projectRevision.create({data:{projectId:p.id,version:1,action:'CREATION',actor:user.login,snapshot:plain(p)}});await tx.activityLog.create({data:{userId:user.id,action:'PROJET_CREATION',entity:'projets',entityId:p.id}});return present(p,'CHEF');});},
  update(user,id,version,input){return mutate(user,id,version,'FICHE',async(tx,p,role)=>{requireRole(role);const {_siteConfig,...meta}=parseProject(input);if(meta.type!==p.type)fail('Le modèle d’un projet existant ne peut pas être changé.');const data={...meta};if(_siteConfig!==undefined){const w=normalizeWorkspace(plain(p.workspace));w.siteConfig=_siteConfig;data.workspace=w;}await tx.project.update({where:{id},data});});},
  transition(user,id,version,status){return mutate(user,id,version,'STATUT_'+status,async(tx,p,role)=>{requireRole(role);assertProjectTransition(p.status,status,p.workspace,p.allocations,p.documents);await tx.project.update({where:{id},data:{status}});});},
  commandTask(user,id,version,taskId,action){checkId(taskId);return mutate(user,id,version,'TACHE_'+String(action),async(tx,p,role)=>{
   requireRole(role,['CHEF','TECHNIQUE']);const w=normalizeWorkspace(plain(p.workspace)),task=w.tasks.find(t=>t.id===taskId);
   if(!task)fail('Tâche introuvable.',404);const today=new Date().toISOString().slice(0,10);
   assertTaskCommand(w,task,action,p.status,today);
   task.actualStartDate=task.actualStartDate||'';task.actualEndDate=task.actualEndDate||'';
   task.executionStatus={START:'RUNNING',PAUSE:'PAUSED',RESUME:'RUNNING',FINISH:'DONE'}[action];
   if(action==='START')task.actualStartDate=today;
   if(action==='FINISH'){task.progress=100;task.actualEndDate=today;}
   task.updatedAt=new Date().toISOString();task.updatedBy=user.login;
   task.executionLog=[...(task.executionLog||[]),{action,date:task.updatedAt,actor:user.login}];
   if(task.executionLog.length>500)fail('Limite de commandes atteinte pour cette tâche.');
   validateWorkspace(w,p.allocations,p.documents);await tx.project.update({where:{id},data:{workspace:w}});
  });},
  entry(user,id,version,kind,entryId,input,action='edit',reason='',autoApprove=false){
   if(!Object.hasOwn(MODULES,kind))fail('Module inconnu.',400);
   return mutate(user,id,version,kind.toUpperCase()+'_'+(entryId?action:'create').toUpperCase(),async(tx,p,role)=>{
    const w=normalizeWorkspace(plain(p.workspace)),rows=w[kind],old=entryId?rows.find(e=>e.id===entryId):null;
    if(entryId&&!old)fail('Ligne introuvable.',404);
    assertEntryAction(role,kind,old?.state||'DRAFT',entryId?action:'create');
    if(kind==='budgets'&&p.status!=='DRAFT')fail('Le budget initial est figé. Utilisez un avenant au budget.');
    let record;
    if(!entryId||action==='edit'){
     const data=parseEntry(kind,input);
     if(kind==='tasks'){if(!old&&data.progress!==0)fail('Créez la tâche à 0 %, puis commandez son démarrage.');if(old?.executionStatus){if((data.parentId||'')!==(old.parentId||'')&&taskExecution(old)!=='PLANNED')fail('La hiérarchie est figée après le démarrage.');if(data.progress!==old.progress&&p.status!=='ACTIVE')fail('Le projet doit être en cours pour actualiser l’exécution.');if(data.progress!==old.progress&&old.executionStatus!=='RUNNING')fail('Démarrez ou reprenez la tâche avant de modifier son avancement.');if(data.actualStartDate!==old.actualStartDate||data.actualEndDate!==old.actualEndDate)fail('Les dates réelles sont renseignées par les commandes d’exécution.');if(w.tasks.some(t=>t.parentId===old.id&&t.state!=='CANCELLED')&&data.progress!==old.progress)fail('L’avancement de cette tâche est calculé depuis ses sous-tâches.');}if(!old){data.actualStartDate='';data.actualEndDate='';}}
     const instant=!old&&autoApprove===true&&role==='CHEF';record={...old,...data,id:old?.id||randomUUID(),state:old?.state||(instant?'APPROVED':'DRAFT'),...(instant?{approvedBy:user.login,approvedAt:new Date().toISOString()}:{}),createdAt:old?.createdAt||new Date().toISOString(),createdBy:old?.createdBy||user.login,updatedAt:new Date().toISOString(),updatedBy:user.login};
     if(kind==='tasks'&&!old)record.executionStatus='PLANNED';
    }else if(action==='approve')record={...old,state:'APPROVED',approvedBy:user.login,approvedAt:new Date().toISOString()};
    else if(action==='cancel')record={...old,state:'CANCELLED',cancellationReason:boundedText(reason,'Motif d’annulation',1000),cancelledBy:user.login,cancelledAt:new Date().toISOString()};
    else fail('Action inconnue.',400);
    if(kind==='deployments'&&(!entryId||action!=='cancel'))assertDeploymentWorker(w,record);
    if(kind==='reports'&&record.state==='APPROVED'&&(action==='approve'||(!old&&autoApprove===true))&&record.taskId&&typeof record.progress==='number'){
     const task=w.tasks.find(t=>t.id===record.taskId);if(!task||task.state!=='APPROVED')fail('Approuvez la tâche suivie avant de lui appliquer un avancement.');
     if(p.status!=='ACTIVE')fail('Le projet doit être en cours pour actualiser l’avancement.');
     if(taskExecution(task)!=='RUNNING')fail('Démarrez ou reprenez la tâche avant de lui appliquer un avancement.');
     if(w.tasks.some(t=>t.parentId===task.id&&t.state!=='CANCELLED'))fail('L’avancement de cette tâche est calculé depuis ses sous-tâches : renseignez le journal sur la sous-tâche.');
     if(record.progress<Number(task.progress||0))fail(`L’avancement ne peut pas reculer (actuellement ${task.progress} %). Corrigez la tâche si nécessaire.`);
     if(record.progress!==task.progress){task.progressLog=[...(task.progressLog||[]),{date:record.date,from:Number(task.progress||0),to:record.progress,by:user.login,reportId:record.id}].slice(-500);task.progress=record.progress;task.updatedAt=new Date().toISOString();task.updatedBy=user.login;}
    }
    if(old)rows[rows.findIndex(e=>e.id===old.id)]=record;else rows.push(record);
    validateWorkspace(w,p.allocations,p.documents);
    await tx.project.update({where:{id},data:{workspace:w}});return {entryId:record.id};
   });
  },
  // Pointage groupé : une seule validation et une seule version pour tous les ouvriers du jour.
  dailyAttendance(user,id,version,input){
   if(!input||typeof input!=='object'||!validDate(input.date)||!Array.isArray(input.rows)||!input.rows.length||input.rows.length>300)fail('Pointage du jour invalide.',400);
   return mutate(user,id,version,'POINTAGE_JOUR',async(tx,p,role)=>{
    assertEntryAction(role,'attendance','DRAFT','create');
    const instant=input.approve===true;if(instant)assertEntryAction(role,'attendance','DRAFT','approve');
    const w=normalizeWorkspace(plain(p.workspace)),seen=new Set(),now=new Date().toISOString();
    for(const r of input.rows){
     if(!r||!isId(r.deploymentId)||seen.has(r.deploymentId))fail('Ligne de pointage invalide ou en double.',400);seen.add(r.deploymentId);
     if(!['PRESENT','ABSENT','LEAVE'].includes(r.presence))fail('Présence invalide.',400);
     const hours=r.presence==='PRESENT'?(r.hours===undefined||r.hours===null||r.hours===''?8:r.hours):0;
     if(typeof hours!=='number'||!Number.isFinite(hours)||hours<0||hours>24||Math.abs(hours*1000-Math.round(hours*1000))>0.0001)fail('Heures invalides (0 à 24).',400);
     const description=typeof r.description==='string'?r.description.trim().slice(0,4000):'';
     const dep=w.deployments.find(d=>d.id===r.deploymentId&&d.state==='APPROVED');
     if(!dep)fail('Affectation introuvable ou non approuvée.',404);
     if(input.date<dep.startDate||input.date>dep.endDate)fail('Ce jour est hors de la période d’affectation.');
     const worker=w.workers.find(x=>x.id===dep.workerId),current=w.attendance.find(a=>a.deploymentId===dep.id&&a.date===input.date&&a.state!=='CANCELLED');
     if(current){if(current.state==='APPROVED'&&!instant&&role!=='CHEF')fail('Ce pointage est déjà approuvé.');Object.assign(current,{presence:r.presence,hours,description,updatedAt:now,updatedBy:user.login});if(instant&&current.state==='DRAFT'){current.state='APPROVED';current.approvedBy=user.login;current.approvedAt=now;}}
     else w.attendance.push({id:randomUUID(),title:`Pointage ${worker?.title||''} ${input.date}`.trim(),deploymentId:dep.id,date:input.date,presence:r.presence,hours,description,notes:'',documentIds:[],state:instant?'APPROVED':'DRAFT',...(instant?{approvedBy:user.login,approvedAt:now}:{}),createdAt:now,createdBy:user.login,updatedAt:now,updatedBy:user.login});
    }
    validateWorkspace(w,p.allocations,p.documents);await tx.project.update({where:{id},data:{workspace:w}});return {saved:input.rows.length};
   });
  },
  async voucher(user,id,kind,entryId){
   if(!['expenses','wagePayments','payments'].includes(kind))fail('Ce type d’opération n’a pas de reçu.',400);checkId(entryId);
   const {p,role}=await find(db,user,id);requireRole(role,['CHEF','TRESORIER']);
   const rows=p.workspace[kind]||[],index=rows.findIndex(e=>e.id===entryId);if(index<0)fail('Opération introuvable.',404);
   const entry=rows[index];if(entry.state==='CANCELLED')fail('Cette opération est annulée : aucun reçu valable.');
   return {project:{...p,summary:summarizeProject(p.workspace,p.allocations,undefined,p.status)},kind,entry,index,issuedBy:user.login};
  },
  async directory(user,id){const {role}=await find(db,user,id);requireRole(role);return db.member.findMany({where:{status:'ACTIF'},select:{id:true,firstName:true,lastName:true,user:{select:{id:true,active:true}}},orderBy:{lastName:'asc'}});},
  access(user,id,version,memberId,role){checkId(memberId);if(role!==null&&!Object.hasOwn(PROJECT_ROLES,role))fail('Rôle invalide.',400);return mutate(user,id,version,'ACCES',async(tx,p,r)=>{requireRole(r);if(user.role!=='ADMIN'&&memberId===user.memberId)fail('Un chef de projet ne peut pas modifier ses propres droits.');const member=await tx.member.findUnique({where:{id:memberId}});if(!member||member.status!=='ACTIF')fail('Membre actif introuvable.');if(role===null)await tx.projectAccess.deleteMany({where:{projectId:id,memberId}});else await tx.projectAccess.upsert({where:{projectId_memberId:{projectId:id,memberId}},create:{projectId:id,memberId,role},update:{role}});});},
  async availablePayments(user,id){const {role}=await find(db,user,id);requireRole(role,['CHEF','TRESORIER']);const payments=await db.payment.findMany({where:{cancelled:false},include:{member:{select:{firstName:true,lastName:true}},year:{select:{year:true}},projectAllocations:{where:{cancelledAt:null}}},orderBy:{paidAt:'desc'}});return payments.map(p=>({id:p.id,name:p.name,member:p.member,year:p.year,paidAt:p.paidAt,amount:Number(p.amount),available:Number(p.amount)-sum(p.projectAllocations.map(a=>Number(a.amount)))})).filter(p=>p.available>0);},
  async availableCampaigns(user,id){const {role}=await find(db,user,id);requireRole(role,['CHEF','TRESORIER']);const campaigns=await db.year.findMany({where:{archived:false},orderBy:[{year:'desc'},{createdAt:'desc'}]});return (await Promise.all(campaigns.map(async c=>({id:c.id,name:c.name,year:c.year,status:c.status,globalTarget:c.globalTarget,...await campaignBalance(db,c.id)})))).filter(c=>c.available>0);},
  allocateCampaign(user,id,version,campaignId,amount){checkId(campaignId);if(!Number.isSafeInteger(amount)||amount<1||amount>1e12)fail('Montant d’affectation invalide.',400);return mutate(user,id,version,'AFFECTATION_CAMPAGNE',async(tx,p,role)=>{requireRole(role);await tx.year.update({where:{id:campaignId,archived:false},data:{receiptCounter:{increment:0}}}).catch(e=>{if(e.code==='P2025')fail('Campagne introuvable.',404);throw e;});const funds=await campaignBalance(tx,campaignId);if(amount>funds.available)fail('Le montant dépasse le solde disponible de la campagne.');await tx.projectAllocation.create({data:{projectId:id,campaignId,amount,createdBy:user.login}});});},
  allocate(user,id,version,paymentId,amount){checkId(paymentId);if(!Number.isSafeInteger(amount)||amount<1||amount>1e12)fail('Montant d’affectation invalide.',400);
   return mutate(user,id,version,'AFFECTATION',async(tx,p,role)=>{requireRole(role);const before=await tx.payment.findUnique({where:{id:paymentId}});if(before?.yearId&&tx.year)await tx.year.update({where:{id:before.yearId,archived:false},data:{receiptCounter:{increment:0}}}).catch(e=>{if(e.code==='P2025')fail('Campagne archivée ou introuvable.');throw e;});const source=await tx.payment.update({where:{id:paymentId,cancelled:false},data:{cancelled:false}}).catch(e=>{if(e.code==='P2025')fail('Cotisation introuvable ou annulée.');throw e;});if(source.yearId&&tx.year){const funds=await campaignBalance(tx,source.yearId);if(amount>funds.available)fail('Le montant dépasse le solde disponible de la campagne.');}const existing=await tx.projectAllocation.findMany({where:{paymentId,cancelledAt:null}});if(sum(existing.map(x=>Number(x.amount)))+amount>Number(source.amount))fail('Le montant dépasse le solde non affecté de cette cotisation.');await tx.projectAllocation.create({data:{projectId:id,paymentId,amount,createdBy:user.login}});});
  },
  cancelAllocation(user,id,version,allocationId,reason,amount){checkId(allocationId);const text=boundedText(reason,'Motif d’annulation',1000);return mutate(user,id,version,'ANNULATION_AFFECTATION',async(tx,p,role)=>{requireRole(role);const a=await tx.projectAllocation.findFirst({where:{id:allocationId,projectId:id,cancelledAt:null}});if(!a)fail('Affectation introuvable.',404);if(a.campaignId)await tx.year.update({where:{id:a.campaignId},data:{receiptCounter:{increment:0}}});else {const source=await tx.payment.findUnique({where:{id:a.paymentId}});if(source?.yearId&&tx.year)await tx.year.update({where:{id:source.yearId},data:{receiptCounter:{increment:0}}});await tx.payment.update({where:{id:a.paymentId,cancelled:false},data:{cancelled:false}});}const release=amount===undefined?Number(a.amount):amount;if(!Number.isSafeInteger(release)||release<=0||release>Number(a.amount))fail('Montant à libérer invalide.',400);await tx.projectAllocation.update({where:{id:a.id},data:{cancelledAt:new Date(),reason:text}});if(release<Number(a.amount))await tx.projectAllocation.create({data:{projectId:id,paymentId:a.paymentId,campaignId:a.campaignId||null,amount:Number(a.amount)-release,createdBy:user.login,reason:`Solde de l’affectation ${a.id} après libération de ${release} GNF : ${text}`}});});},
  upload(user,id,version,input){const file=parseDocument(input);return mutate(user,id,version,'DOCUMENT',async(tx,p,role)=>{requireRole(role,['CHEF','TRESORIER','TECHNIQUE']);if(p.documents.reduce((n,d)=>n+d.size,0)+file.size>30*1024*1024)fail('Quota documentaire de 30 Mio par projet atteint.');const d=await tx.projectDocument.create({data:{...file,projectId:id,createdBy:user.login},select:documentSelect});return {documentId:d.id};});},
  async download(user,id,documentId){checkId(documentId);await find(db,user,id);const doc=await db.projectDocument.findFirst({where:{id:documentId,projectId:id}});if(!doc)fail('Document introuvable.',404);return doc;},
  async history(user,id){await find(db,user,id);return db.projectRevision.findMany({where:{projectId:id},select:{version:true,action:true,actor:true,createdAt:true},orderBy:{version:'desc'},take:200});},
  async revision(user,id,version){const {role}=await find(db,user,id);requireRole(role);if(!Number.isInteger(version)||version<1)fail('Version invalide.',400);const r=await db.projectRevision.findUnique({where:{projectId_version:{projectId:id,version}}});if(!r)fail('Révision introuvable.',404);return r;}
 };
}
