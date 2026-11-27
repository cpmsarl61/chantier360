import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import {createFamilyPdf,finishFamilyPdf,ensurePdfSpace,prepareFamilyWorkbook,createFamilyWorksheet} from './family-layout.js';
import { MODULES, PROJECT_TYPES, PROJECT_STATUSES, STATE_LABELS, taskProgress, taskExecution, workerPayroll } from './project-model.js';
const money=n=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:0}).format(n).replace(/[\u202f\u00a0]/g,' ')+' GNF';
const indicators=p=>[
 ['Budget initial',p.summary.baseline],['Avenants approuvés',p.summary.variations],['Budget révisé',p.summary.budget],
 ['Promesses externes (non encaissées par nature)',p.summary.pledged],['Cotisations affectées',p.summary.allocated],['Encaissements externes',p.summary.external],['Financement reçu',p.summary.received],
 ['Engagement total (factures + commandes restant à facturer)',p.summary.committed],['Factures constatées',p.summary.invoiced],['Engagement restant à facturer',p.summary.remainingCommitments],
 ['Décaissements (avances incluses)',p.summary.disbursed],['Trésorerie disponible',p.summary.cash],['Factures restant à payer',p.summary.payable],['Petits achats et paies déjà réglés',p.summary.directSpend],['Salaires gagnés restant à payer',p.summary.wagesDue],['Avances restant à imputer',p.summary.unappliedAdvances],['Coût final prévisionnel',p.summary.forecast],['Besoin de financement complémentaire',p.summary.fundingGap]
];
function value(p,f,e){const v=f.name==='progress'?taskProgress(p.workspace,e):e[f.name];if(f.type==='ref')return (p.workspace[f.target]||p.documents||[]).find(x=>x.id===v)?.title||(f.target==='documents'?p.documents.find(x=>x.id===v)?.name:'')||v||'';if(f.type==='refs')return (v||[]).map(id=>f.target==='documents'?p.documents.find(x=>x.id===id)?.name||id:p.workspace[f.target]?.find(x=>x.id===id)?.title||id).join(' ; ');if(f.type==='select')return f.options[v]||v;return v??'';}
function sheet(wb,name,columns,rows){return createFamilyWorksheet(wb,name,name,columns,rows);}
export async function exportProjectExcel(p,branding={}){
 const wb=prepareFamilyWorkbook(new ExcelJS.Workbook(),branding);
 sheet(wb,'Fiche projet',['Champ','Valeur'],[['Projet',p.name],['Référence',p.id],['Type',PROJECT_TYPES[p.type]],['Statut',PROJECT_STATUSES[p.status]],['Propriétaire',p.owner],['Localisation',p.location],['Début',p.startDate],['Fin',p.endDate],['Description',p.description],['Version',p.version],['Exporté le',new Date().toISOString()],['Devise','GNF'],['Avancement physique %',p.summary.progress],['Convention prévision','Dernière prévision approuvée par ligne ; à défaut maximum du budget révisé et des engagements.'],['Promesses','Les promesses ne sont jamais ajoutées à la trésorerie.']]);
 const synthesis=sheet(wb,'Synthèse financière',['Indicateur','Montant GNF'],indicators(p));synthesis.getColumn(2).numFmt='#,##0';
 sheet(wb,'Suivi du budget',['Lot','Initial','Révisé','Facturé','Engagé','Prévision'],p.summary.budgetLines.map(b=>[b.title,b.initial,b.revised,b.actual,b.committed,b.forecast]));
 sheet(wb,'Commandes des tâches',['Tâche','État d’exécution','Commande','Date','Par'],p.workspace.tasks.flatMap(t=>(t.executionLog?.length?t.executionLog:[{}]).map(l=>[t.title,taskExecution(t),l.action||'',l.date||'',l.actor||''])));
 for(const [kind,m]of Object.entries(MODULES))sheet(wb,m.label,['État',...m.fields.map(f=>f.label),'Créé par','Approuvé par','Motif annulation'],(p.workspace[kind]||[]).map(e=>[STATE_LABELS[e.state],...m.fields.map(f=>value(p,f,e)),e.createdBy||'',e.approvedBy||'',e.cancellationReason||'']));
 sheet(wb,'Situation des ouvriers',['Ouvrier','Métier','Salaire/jour','Jours pointés','Gagné','Salaires versés','Avances','Reste dû'],p.summary.payroll.map(x=>[x.title,x.specialty,x.rate,x.days,x.earned,x.wages,x.advances,x.due]));
 sheet(wb,'Commandes révisées',['Commande','Montant révisé GNF','Quantité révisée'],p.summary.orderLines.map(o=>[o.title,o.amount,o.quantity]));
 sheet(wb,'Affectations cotisations',['Référence','Campagne','Source','Montant GNF','Affecté le','Par'],p.allocations.map(a=>[a.id,a.campaign?`${a.campaign.name} — ${a.campaign.year}`:a.payment?.year?`${a.payment.year.name} — ${a.payment.year.year}`:a.payment?.name||'Cotisation historique',a.campaignId||a.paymentId,Number(a.amount),String(a.createdAt),a.createdBy]));
 sheet(wb,'Stocks calculés',['Matériau','Unité','Disponible','Seuil'],p.summary.stocks.map(r=>[r.title,r.unit,r.quantity,r.minimum]));
 sheet(wb,'Documents',['Nom','Catégorie','Octets','Empreinte SHA256','Ajouté le','Par'],p.documents.map(d=>[d.name,d.category,d.size,d.sha256,String(d.createdAt),d.createdBy]));
 sheet(wb,'Alertes',['Code','Message'],p.summary.alerts.map(a=>[a.code,a.message]));
 return wb.xlsx.writeBuffer();
}
export async function exportProjectPdf(p,branding={}){
 const doc=createFamilyPdf(PDFDocument,branding,{margin:42,info:{Title:`Situation du projet — ${p.name}`}}),theme=doc.familyTheme;
 const title=text=>{ensurePdfSpace(doc,90);doc.moveDown(.6).font('Helvetica-Bold').fontSize(14).fillColor(theme.accentText).text(text).moveDown(.35);};
 const text=(label,v)=>{doc.font('Helvetica').fontSize(10);ensurePdfSpace(doc,doc.heightOfString(`${label} : ${v}`,{width:doc.page.width-84})+12);doc.font('Helvetica').fontSize(10).fillColor('#222').text(`${label} : ${v}`,{lineGap:3});};
 doc.font('Helvetica-Bold').fontSize(18).fillColor(theme.accentText).text('SITUATION DU PROJET');doc.moveDown(.4);
 title(p.name);text('Référence',p.id);text('Type',PROJECT_TYPES[p.type]);text('Statut',PROJECT_STATUSES[p.status]);text('Propriétaire',p.owner);text('Localisation',p.location||'—');text('Période prévue',`${p.startDate} au ${p.endDate}`);text('Version / édition',`${p.version} / ${new Date().toISOString().slice(0,10)}`);text('Avancement physique',`${p.summary.progress} %`);
 title('Situation financière');for(const [label,n]of indicators(p))text(label,money(n));
 text('Méthode de prévision',p.status==='CLOSED'?'Projet clôturé : coût final constaté = factures approuvées.':'Coût facturé + coût restant estimé approuvé ; à défaut, maximum du budget révisé et des engagements par lot.');
 title('Suivi des lots');for(const b of p.summary.budgetLines){text(b.title,`budget ${money(b.revised)} ; engagé ${money(b.committed)} ; prévision ${money(b.forecast)}`);}
 title('Affectations des campagnes');for(const a of p.allocations)text(a.campaign?`${a.campaign.name} — ${a.campaign.year}`:a.payment?.year?`${a.payment.year.name} — ${a.payment.year.year}`:'Affectation historique',money(Number(a.amount)));
 title('Planning et avancement');for(const t of p.workspace.tasks.filter(x=>x.state!=='CANCELLED'))text(t.title,`${t.startDate} > ${t.endDate} | ${taskProgress(p.workspace,t)} % | ${STATE_LABELS[t.state]} | ${t.responsible} | ${taskExecution(t)}`);
 title('Ouvriers et affectations');for(const w of p.workspace.workers||[])if(w.state!=='CANCELLED')text(w.title,`${w.specialty} | ${w.engagement==='DIRECT'?'En direct':'Entreprise'} | ${STATE_LABELS[w.state]}`);for(const d of p.workspace.deployments||[])if(d.state!=='CANCELLED')text(d.title,`${p.workspace.workers.find(w=>w.id===d.workerId)?.title||''} > ${p.workspace.tasks.find(t=>t.id===d.taskId)?.title||''} | ${d.startDate} > ${d.endDate}`);

 title('Pointage des ouvriers');for(const a of p.workspace.attendance||[])if(a.state!=='CANCELLED'){const d=p.workspace.deployments.find(d=>d.id===a.deploymentId),w=p.workspace.workers.find(w=>w.id===d?.workerId);text(w?.title||a.title,`${a.date} | ${a.presence} | ${a.hours} h | ${STATE_LABELS[a.state]}`);}
 title('Situation de paie des ouvriers');for(const x of p.summary.payroll)text(x.title,`${x.days} j × ${money(x.rate)} = ${money(x.earned)} ; versé ${money(x.wages)} ; avances ${money(x.advances)} ; reste dû ${money(x.due)}`);
 title('Petits achats et dépenses');for(const e of p.workspace.expenses.filter(x=>x.state==='APPROVED'))text(`${e.date} ${e.title}`,`${money(e.amount)} ; ${e.payee} ; reçu ${e.reference||'—'}`);
 title('Factures restant à payer');for(const i of p.summary.invoiceLines.filter(i=>i.amount>i.paid))text(i.number,`${i.title} : ${money(i.amount-i.paid)} ; échéance ${i.dueDate}`);
 title('Alertes');if(!p.summary.alerts.length)text('Situation','Aucune alerte calculée à la date d’édition.');for(const a of p.summary.alerts)text(a.code,a.message);
 title('Réserves de réception');for(const r of p.workspace.reserves.filter(x=>x.state==='APPROVED'))text(r.title,`${r.status==='RESOLVED'?'Levée':'À corriger'} ; ${r.responsible} ; ${r.dueDate} ; ${r.resolution||''}`);
 title('Garanties');for(const g of p.workspace.warranties.filter(x=>x.state==='APPROVED'))text(g.title,`${g.startDate} > ${g.endDate} ; ${g.status==='OPEN'?'À suivre':'Terminée'}`);
 title('Interventions de maintenance');for(const m of p.workspace.maintenance.filter(x=>x.state==='APPROVED'))text(m.title,`${m.status==='DONE'?'Réalisée':'À réaliser'} ; ${m.date} ; ${m.responsible}`);
 return finishFamilyPdf(doc);
}

const UNITS=['zéro','un','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize','dix-sept','dix-huit','dix-neuf'],TENS=['','','vingt','trente','quarante','cinquante','soixante'];
function below100(n){if(n<20)return UNITS[n];if(n<70){const t=Math.floor(n/10),u=n%10;return TENS[t]+(u===1?' et un':u?'-'+UNITS[u]:'');}if(n<80){const u=n-60;return 'soixante'+(u===11?' et onze':'-'+UNITS[u]);}const u=n-80;return 'quatre-vingt'+(u?'-'+UNITS[u]:'s');}
function below1000(n){const h=Math.floor(n/100),r=n%100;let out='';if(h)out=(h>1?UNITS[h]+' ':'')+'cent'+(h>1&&!r?'s':'');if(r)out+=(out?' ':'')+below100(r);return out;}
export function amountInWords(n){
 if(!Number.isSafeInteger(n)||n<0)return '';if(n===0)return 'zéro';
 const parts=[[1e9,'milliard'],[1e6,'million']];let out=[],rest=n;
 for(const [size,name] of parts){const q=Math.floor(rest/size);if(q){out.push(below1000(q)+' '+name+(q>1?'s':''));rest%=size;}}
 const th=Math.floor(rest/1000);if(th){out.push((th===1?'':below1000(th)+' ')+'mille');rest%=1000;}
 if(rest)out.push(below1000(rest));
 return out.join(' ').replace(/quatre-vingts (mille|million|milliard)/g,'quatre-vingt $1').replace(/\bcents (mille)/g,'cent $1');
}
const VOUCHER={expenses:['DEP','REÇU DE DÉPENSE'],wagePayments:['PAIE','REÇU DE PAIEMENT À UN OUVRIER'],payments:['REG','BON DE RÈGLEMENT']};
export function voucherNumber(kind,entry,index){return `${VOUCHER[kind][0]}-${String(entry.date||entry.createdAt||'').slice(0,4)||'0000'}-${String(index+1).padStart(4,'0')}`;}
export async function exportVoucherPdf({project:p,kind,entry,index,issuedBy},branding={}){
 const doc=createFamilyPdf(PDFDocument,branding,{margin:42,info:{Title:`${VOUCHER[kind][1]} ${voucherNumber(kind,entry,index)}`}}),theme=doc.familyTheme,W=doc.page.width-84;
 const line=(label,v)=>{doc.font('Helvetica-Bold').fontSize(10).fillColor('#33465a').text(label+' : ',{continued:true}).font('Helvetica').fillColor('#111').text(String(v??'—'));doc.moveDown(.2);};
 const methods={ESPECES:'Espèces',MOBILE_MONEY:'Mobile Money',VIREMENT:'Virement',AUTRE:'Autre'};
 doc.font('Helvetica-Bold').fontSize(17).fillColor(theme.accentText).text(VOUCHER[kind][1]);doc.font('Helvetica').fontSize(10).fillColor('#444').text(`N° ${voucherNumber(kind,entry,index)}`);doc.moveDown(.8);
 if(entry.state!=='APPROVED')doc.font('Helvetica-Bold').fontSize(11).fillColor('#b42318').text('BROUILLON — non valable tant que le chef de projet n’a pas approuvé l’opération.').moveDown(.6);
 line('Projet',p.name);line('Date',entry.date);line('Objet',entry.title);
 let who=entry.payee;
 if(kind==='wagePayments'){const w=p.workspace.workers.find(x=>x.id===entry.workerId);who=w?`${w.title}${w.specialty?' ('+w.specialty+')':''}`:'';line('Bénéficiaire',who);line('Nature',entry.operation==='ADVANCE'?'Avance sur salaire':'Salaire');if(entry.periodStart)line('Période',`${entry.periodStart} au ${entry.periodEnd||''}`);}
 else if(kind==='payments'){const inv=p.workspace.invoices.find(i=>i.id===entry.invoiceId)||{},ord=p.workspace.orders.find(o=>o.id===entry.orderId)||{},sup=p.workspace.suppliers.find(x=>x.id===(inv.supplierId||ord.supplierId));line('Bénéficiaire',sup?.title);line('Nature',entry.operation==='ADVANCE'?'Avance sur commande':'Règlement de facture');}
 else line('Payé à',who);
 doc.moveDown(.4);
 doc.rect(42,doc.y,W,52).lineWidth(1).strokeColor(theme.secondary).stroke();const y=doc.y;
 doc.font('Helvetica-Bold').fontSize(15).fillColor(theme.accentText).text(money(entry.amount),52,y+8,{width:W-20});
 doc.font('Helvetica').fontSize(9).fillColor('#33465a').text(`Arrêté la présente somme à : ${amountInWords(Number(entry.amount))} francs guinéens.`,52,y+30,{width:W-20});
 doc.y=y+64;doc.x=42;
 line('Mode de paiement',methods[entry.method]||entry.method);line('Référence / bon',entry.reference||'—');
 if(kind==='wagePayments'){const x=(p.summary.payroll||[]).find(r=>r.id===entry.workerId);if(x){doc.moveDown(.3).font('Helvetica-Bold').fontSize(11).fillColor(theme.accentText).text('Situation de l’ouvrier à la date d’édition').moveDown(.2);line('Journées pointées approuvées',`${x.days} × ${money(x.rate)} = ${money(x.earned)}`);line('Total déjà versé (salaires + avances)',money(x.paid));line('Reste dû',money(x.due));if(x.overAdvance)line('Avance non régularisée',money(x.overAdvance));}}
 if(entry.notes)line('Observations',entry.notes);
 line('État',STATE_LABELS[entry.state]+(entry.approvedBy?` — approuvé par ${entry.approvedBy}`:''));line('Enregistré par',entry.createdBy||'—');line('Édité le / par',`${new Date().toISOString().slice(0,10)} / ${issuedBy}`);
 ensurePdfSpace(doc,120);doc.moveDown(2);const top=doc.y,col=W/3;
 ['Le bénéficiaire\n(nom, signature ou empreinte)','Le payeur','Le chef de projet'].forEach((t,i)=>{doc.font('Helvetica').fontSize(9).fillColor('#33465a').text(t,42+i*col,top,{width:col-12});doc.moveTo(42+i*col,top+70).lineTo(42+(i+1)*col-18,top+70).strokeColor('#999').lineWidth(.6).stroke();});
 return finishFamilyPdf(doc);
}
