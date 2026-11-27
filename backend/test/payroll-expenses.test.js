import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createProjectService} from '../src/services/projects.js';
import {projectMemoryDatabase} from './project-memory-db.js';
import {exportVoucherPdf,exportProjectExcel,exportProjectPdf,amountInWords} from '../src/services/project-exports.js';
const admin={id:randomUUID(),login:'chef',role:'ADMIN'};
const today=new Date().toISOString().slice(0,10);
async function chantier(){
 const db=projectMemoryDatabase(),service=createProjectService(db);
 let p=await service.create(admin,{name:'Maison',type:'GENERIC',owner:'Famille',location:'',description:'',startDate:'2020-01-01',endDate:'2099-12-31'});
 const take=async r=>{p=r.data;return r;};
 // budget + financement + tâche approuvés
 await take(await service.entry(admin,p.id,p.version,'budgets',null,{title:'Main-d’œuvre',quantity:1,unit:'lot',unitPrice:5000000},'edit','',true));
 await take(await service.entry(admin,p.id,p.version,'funding',null,{title:'Apport',operation:'RECEIPT',source:'Famille',origin:'APPORT',amount:3000000,date:today,dueDate:''},'edit','',true));
 const taskId=p.workspace.tasks[0].id;await take(await service.entry(admin,p.id,p.version,'tasks',taskId,null,'approve'));
 return {db,service,get p(){return p;},set p(v){p=v;},take,taskId};
}
async function equipe(c,rate=50000){
 const {service,take}=c;
 await take(await service.entry(admin,c.p.id,c.p.version,'workers',null,{title:'Mamadou',specialty:'Maçon',phone:'',dailyRate:rate,engagement:'DIRECT',supplierId:'',availability:'ACTIVE',notes:''},'edit','',true));
 const workerId=c.p.workspace.workers[0].id;
 await take(await service.entry(admin,c.p.id,c.p.version,'deployments',null,{title:'Maçonnerie',workerId,taskId:c.taskId,startDate:'2020-01-01',endDate:'2099-12-31',responsible:'Chef',notes:''},'edit','',true));
 return {workerId,depId:c.p.workspace.deployments[0].id};
}
test('approbation immédiate par le chef à la création, brouillon sinon',async()=>{
 const c=await chantier();await c.take(await c.service.entry(admin,c.p.id,c.p.version,'expenses',null,{title:'Ciment',payee:'Boutique Diallo',budgetId:'',amount:150000,date:today,method:'ESPECES',reference:'R-12',documentIds:[],notes:''}));
 assert.equal(c.p.workspace.expenses[0].state,'DRAFT');assert.equal(c.p.summary.directSpend,0);
 await c.take(await c.service.entry(admin,c.p.id,c.p.version,'expenses',null,{title:'Sable',payee:'Camion',budgetId:'',amount:80000,date:today,method:'ESPECES',reference:'',documentIds:[],notes:''},'edit','',true));
 assert.equal(c.p.workspace.expenses[1].state,'APPROVED');assert.equal(c.p.summary.directSpend,80000);assert.equal(c.p.summary.cash,2920000);assert.equal(c.p.summary.unbudgeted,80000);
});
test('petit achat rattaché à une ligne budgétaire : engagé, facturé réel et trésorerie',async()=>{
 const c=await chantier(),b=c.p.workspace.budgets[0].id;
 await c.take(await c.service.entry(admin,c.p.id,c.p.version,'expenses',null,{title:'Clous',payee:'Quincaillerie',budgetId:b,amount:20000,date:today,method:'MOBILE_MONEY',reference:'',documentIds:[],notes:''},'edit','',true));
 const line=c.p.summary.budgetLines[0];assert.equal(line.actual,20000);assert.equal(line.committed,20000);assert.equal(c.p.summary.unbudgeted,0);assert.equal(c.p.summary.disbursed,20000);
});
test('dépense supérieure à la trésorerie refusée',async()=>{
 const c=await chantier();await assert.rejects(c.service.entry(admin,c.p.id,c.p.version,'expenses',null,{title:'Trop',payee:'X',budgetId:'',amount:9000000,date:today,method:'ESPECES',reference:'',documentIds:[],notes:''},'edit','',true),/Trésorerie/);
});
test('pointage groupé : une version, brouillon puis approuvé, mise à jour du même jour',async()=>{
 const c=await chantier(),{depId}=await equipe(c),v=c.p.version;
 await c.take(await c.service.dailyAttendance(admin,c.p.id,c.p.version,{date:today,rows:[{deploymentId:depId,presence:'PRESENT'}]}));
 assert.equal(c.p.version,v+1);assert.equal(c.p.workspace.attendance[0].hours,8);assert.equal(c.p.workspace.attendance[0].state,'DRAFT');
 await c.take(await c.service.dailyAttendance(admin,c.p.id,c.p.version,{date:today,approve:true,rows:[{deploymentId:depId,presence:'PRESENT',hours:6}]}));
 assert.equal(c.p.workspace.attendance.length,1);assert.equal(c.p.workspace.attendance[0].hours,6);assert.equal(c.p.workspace.attendance[0].state,'APPROVED');
 await assert.rejects(c.service.dailyAttendance(admin,c.p.id,c.p.version,{date:today,rows:[{deploymentId:depId,presence:'PRESENT',hours:30}]}),/Heures/);
 await assert.rejects(c.service.dailyAttendance(admin,c.p.id,c.p.version,{date:'2019-01-01',rows:[{deploymentId:depId,presence:'ABSENT'}]}),/période/);
});
test('paie : jours gagnés, avance, plafond du salaire, reste dû et clôture',async()=>{
 const c=await chantier(),{workerId,depId}=await equipe(c,50000);
 for(const d of ['2026-11-02','2026-11-03','2026-11-04'])await c.take(await c.service.dailyAttendance(admin,c.p.id,c.p.version,{date:d,approve:true,rows:[{deploymentId:depId,presence:'PRESENT'}]}));
 let x=c.p.summary.payroll[0];assert.equal(x.days,3);assert.equal(x.earned,150000);assert.equal(x.due,150000);assert.equal(c.p.summary.wagesDue,150000);
 const pay=(operation,amount)=>c.service.entry(admin,c.p.id,c.p.version,'wagePayments',null,{title:operation,workerId,operation,periodStart:'',periodEnd:'',amount,date:today,method:'ESPECES',budgetId:'',reference:'B-1',documentIds:[],notes:''},'edit','',true);
 await c.take(await pay('ADVANCE',40000));x=c.p.summary.payroll[0];assert.equal(x.due,110000);assert.equal(x.advances,40000);
 await assert.rejects(pay('WAGE',120000),/dépasse ses journées/);
 await c.take(await pay('WAGE',110000));x=c.p.summary.payroll[0];assert.equal(x.due,0);assert.equal(c.p.summary.disbursed,150000);
 assert.ok(c.p.summary.alerts.every(a=>a.code!=='WAGES_DUE'));
});
test('avance au-delà des journées : autorisée mais signalée, bloque la clôture, et pas de salaire',async()=>{
 const c=await chantier(),{workerId}=await equipe(c);
 await c.take(await c.service.entry(admin,c.p.id,c.p.version,'wagePayments',null,{title:'Avance',workerId,operation:'ADVANCE',periodStart:'',periodEnd:'',amount:100000,date:today,method:'ESPECES',budgetId:'',reference:'',documentIds:[],notes:''},'edit','',true));
 assert.equal(c.p.summary.overAdvances,100000);
 await assert.rejects(c.service.entry(admin,c.p.id,c.p.version,'wagePayments',null,{title:'Salaire',workerId,operation:'WAGE',periodStart:'',periodEnd:'',amount:1000,date:today,method:'ESPECES',budgetId:'',reference:'',documentIds:[],notes:''},'edit','',true),/dépasse/);
});
test('annuler un pointage payé est refusé tant que la paie le dépasse',async()=>{
 const c=await chantier(),{workerId,depId}=await equipe(c);
 await c.take(await c.service.dailyAttendance(admin,c.p.id,c.p.version,{date:'2026-11-02',approve:true,rows:[{deploymentId:depId,presence:'PRESENT'}]}));
 await c.take(await c.service.entry(admin,c.p.id,c.p.version,'wagePayments',null,{title:'Paie',workerId,operation:'WAGE',periodStart:'',periodEnd:'',amount:50000,date:today,method:'ESPECES',budgetId:'',reference:'',documentIds:[],notes:''},'edit','',true));
 await assert.rejects(c.service.entry(admin,c.p.id,c.p.version,'attendance',c.p.workspace.attendance[0].id,null,'cancel','Erreur de saisie'),/dépasse ses journées/);
});
test('ouvrier indisponible : modifiable sans annuler ses affectations, mais plus affectable',async()=>{
 const c=await chantier(),{workerId}=await equipe(c);const w=c.p.workspace.workers[0];
 await c.take(await c.service.entry(admin,c.p.id,c.p.version,'workers',workerId,{title:w.title,specialty:w.specialty,phone:'',dailyRate:50000,engagement:'DIRECT',supplierId:'',availability:'INACTIVE',notes:'Malade'}));
 assert.equal(c.p.workspace.workers[0].availability,'INACTIVE');
 await assert.rejects(c.service.entry(admin,c.p.id,c.p.version,'deployments',null,{title:'Nouvelle',workerId,taskId:c.taskId,startDate:'2020-01-01',endDate:'2099-12-31',responsible:'Chef',notes:''}),/indisponible/);
});
test('rôles : le technique pointe mais ne paie pas et ne peut pas approuver le pointage',async()=>{
 const c=await chantier(),{depId}=await equipe(c);
 const m=await c.db.member.create({data:{firstName:'T',lastName:'Tech',status:'ACTIF'}}),u={id:randomUUID(),login:'tech',role:'MEMBRE',memberId:m.id};
 await c.take(await c.service.access(admin,c.p.id,c.p.version,m.id,'TECHNIQUE'));
 await c.take(await c.service.dailyAttendance(u,c.p.id,c.p.version,{date:today,rows:[{deploymentId:depId,presence:'PRESENT'}]}));
 await assert.rejects(c.service.dailyAttendance(u,c.p.id,c.p.version,{date:today,approve:true,rows:[{deploymentId:depId,presence:'PRESENT'}]}),/réservées au chef/);
 await assert.rejects(c.service.entry(u,c.p.id,c.p.version,'wagePayments',null,{},'edit'),/non autorisée/);
 await assert.rejects(c.service.voucher(u,c.p.id,'expenses',randomUUID()),/autorisé/);
});
test('reçus PDF, exports PDF/Excel et montant en lettres',async()=>{
 const c=await chantier(),{workerId,depId}=await equipe(c);
 await c.take(await c.service.dailyAttendance(admin,c.p.id,c.p.version,{date:'2026-11-02',approve:true,rows:[{deploymentId:depId,presence:'PRESENT'}]}));
 await c.take(await c.service.entry(admin,c.p.id,c.p.version,'wagePayments',null,{title:'Paie semaine 44',workerId,operation:'WAGE',periodStart:'2026-11-02',periodEnd:'2026-11-07',amount:50000,date:today,method:'ESPECES',budgetId:'',reference:'B-7',documentIds:[],notes:''},'edit','',true));
 await c.take(await c.service.entry(admin,c.p.id,c.p.version,'expenses',null,{title:'Ciment 3 sacs',payee:'Boutique',budgetId:'',amount:150000,date:today,method:'ESPECES',reference:'R-1',documentIds:[],notes:''},'edit','',true));
 for(const kind of ['wagePayments','expenses']){const v=await c.service.voucher(admin,c.p.id,kind,c.p.workspace[kind][0].id);const doc=await exportVoucherPdf(v,{});const chunks=[];doc.on('data',x=>chunks.push(x));await new Promise(r=>{doc.on('end',r);doc.end();});const b=Buffer.concat(chunks);assert.equal(b.subarray(0,5).toString(),'%PDF-');assert.ok(b.length>1500);}
 await c.service.entry(admin,c.p.id,c.p.version,'expenses',c.p.workspace.expenses[0].id,null,'cancel','Erreur');
 await assert.rejects(c.service.voucher(admin,c.p.id,'expenses',c.p.workspace.expenses[0].id),/annulée/);
 const xl=await exportProjectExcel(await c.service.get(admin,c.p.id),{});assert.ok(xl.byteLength>5000);
 const pdf=await exportProjectPdf(await c.service.get(admin,c.p.id),{});const ch=[];pdf.on('data',x=>ch.push(x));await new Promise(r=>{pdf.on('end',r);pdf.end();});assert.ok(Buffer.concat(ch).length>3000);
 assert.equal(amountInWords(150000),'cent cinquante mille');assert.equal(amountInWords(1280000),'un million deux cent quatre-vingt mille');
});
test('journal quotidien : l’avancement de la tâche suit le journal approuvé, sans reculer',async()=>{
 const c=await chantier();await c.take(await c.service.transition(admin,c.p.id,c.p.version,'ACTIVE'));
 const rep=(progress,extra={})=>({title:'Journée',date:today,taskId:c.taskId,progress,responsible:'Chef',workers:5,weather:'',description:'Murs montés sur 3 rangées',incident:'',documentIds:[],...extra});
 await assert.rejects(c.service.entry(admin,c.p.id,c.p.version,'reports',null,rep(30),'edit','',true),/Démarrez/);
 await c.take(await c.service.commandTask(admin,c.p.id,c.p.version,c.taskId,'START'));
 await c.take(await c.service.entry(admin,c.p.id,c.p.version,'reports',null,rep(30)));
 assert.equal(c.p.workspace.tasks.find(t=>t.id===c.taskId).progress,0);
 await c.take(await c.service.entry(admin,c.p.id,c.p.version,'reports',c.p.workspace.reports[0].id,null,'approve'));
 let t=c.p.workspace.tasks.find(x=>x.id===c.taskId);assert.equal(t.progress,30);assert.equal(t.progressLog.length,1);assert.equal(t.progressLog[0].to,30);
 await c.take(await c.service.entry(admin,c.p.id,c.p.version,'reports',null,rep(55,{description:'Toiture'}),'edit','',true));
 assert.equal(c.p.workspace.tasks.find(x=>x.id===c.taskId).progress,55);
 await assert.rejects(c.service.entry(admin,c.p.id,c.p.version,'reports',null,rep(40),'edit','',true),/reculer/);
 await c.take(await c.service.entry(admin,c.p.id,c.p.version,'reports',null,rep(undefined===0?0:'',{description:'Simple note'}),'edit','',true));
 assert.equal(c.p.workspace.tasks.find(x=>x.id===c.taskId).progress,55);
});
