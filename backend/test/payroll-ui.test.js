import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {componentRunner} from './project-ui-runner.js';
import {blankWorkspace} from '../src/services/project-model.js';
const day=new Date().toISOString().slice(0,10);
function project(){const w=blankWorkspace(),t={id:randomUUID(),title:'Murs',state:'APPROVED',progress:0,weight:1,startDate:'2020-01-01',endDate:'2099-12-31'},wk={id:randomUUID(),title:'Mamadou',state:'APPROVED',specialty:'Maçon',engagement:'DIRECT'},d={id:randomUUID(),state:'APPROVED',workerId:wk.id,taskId:t.id,startDate:'2020-01-01',endDate:'2099-12-31',responsible:'Chef'};w.tasks=[t];w.workers=[wk];w.deployments=[d];return {workspace:w,status:'ACTIVE',documents:[],summary:{progress:0,payroll:[{id:wk.id,title:'Mamadou',specialty:'Maçon',rate:50000,days:3,earned:150000,wages:0,advances:40000,paid:40000,due:110000,overAdvance:0}]}};}
test('pointage du jour : tout présent puis enregistrement groupé avec approbation',async()=>{
 const p=project();let call;const v=componentRunner('../../app/components/ProjectWorkforce.tsx',{project:p,onTask(){},editable:true,canApprove:true,onSaveDay:async(date,rows,approve)=>{call={date,rows,approve};return true;}});await v.flush();
 assert.match(v.text(),/Pointage du jour/);await v.click('Tout le monde présent');await v.click('Enregistrer et approuver');
 assert.equal(call.date,day);assert.equal(call.approve,true);assert.equal(call.rows.length,1);assert.equal(call.rows[0].presence,'PRESENT');assert.equal(call.rows[0].hours,8);assert.match(v.text(),/enregistré/);v.dispose();
});
test('pointage : refus d’un envoi vide et grille masquée en lecture seule',async()=>{
 const p=project();let called=false;const v=componentRunner('../../app/components/ProjectWorkforce.tsx',{project:p,onTask(){},editable:true,onSaveDay:async()=>{called=true;return true;}});await v.flush();await v.click('Enregistrer le pointage');assert.equal(called,false);assert.match(v.text(),/au moins une présence/);v.dispose();
 const r=componentRunner('../../app/components/ProjectWorkforce.tsx',{project:p,onTask(){},editable:false});await r.flush();assert.ok(!r.text().includes('Pointage du jour —'));r.dispose();
});
test('paie : reste dû affiché et boutons payer le solde / avance',async()=>{
 const p=project(),calls=[];const v=componentRunner('../../app/components/ProjectWorkforce.tsx',{project:p,onTask(){},editable:true,onPay:(id,op,amount)=>calls.push([op,amount])});await v.flush();
 assert.match(v.text(),/Paie des ouvriers/);assert.match(v.text(),/110/);await v.click('Payer le solde');await v.click('Avance');assert.deepEqual(calls,[['WAGE',110000],['ADVANCE',0]]);v.dispose();
});
