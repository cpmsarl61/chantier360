export type Entry={id:string;title:string;state:'DRAFT'|'APPROVED'|'CANCELLED';[field:string]:any};
export type ProjectDocument={id:string;name:string;category:string;mime:string;size:number;createdBy:string;createdAt:string;sha256:string};
export type ProjectSummary={baseline:number;variations:number;budget:number;allocated:number;external:number;received:number;pledged:number;disbursed:number;cash:number;invoiced:number;remainingCommitments:number;committed:number;payable:number;unappliedAdvances:number;forecast:number;fundingGap:number;progress:number;pending:number;budgetLines:{id:string;title:string;initial:number;revised:number;actual:number;committed:number;forecast:number;manualForecast:boolean}[];invoiceLines:Entry[];advanceLines:Entry[];orderLines:Entry[];stocks:Entry[];alerts:{code:string;message:string;kind:string;id:string|null}[];directSpend?:number;unbudgeted?:number;wagesDue?:number;overAdvances?:number;payroll?:{id:string;title:string;specialty:string;rate:number;days:number;earned:number;wages:number;advances:number;paid:number;due:number;overAdvance:number}[]};
export type Access={memberId:string;role:string;member:{id:string;firstName:string;lastName:string}};
export type Allocation={id:string;campaignId?:string|null;campaign?:{id:string;name:string;year:number}|null;payment?:{name:string;year?:{name:string;year:number}}|null;paymentId:string|null;amount:string|number;createdAt:string;createdBy:string};

export type BuildingCategory = 'RESIDENTIAL' | 'COMMERCIAL' | 'LOGISTICS' | 'INDUSTRIAL' | 'PUBLIC';
export type RoadSurfaceType = 'ASPHALT' | 'CONCRETE' | 'LATERITE' | 'PAVED';
export type BridgeStructureType = 'BEAM' | 'SLAB' | 'BOX_CULVERT' | 'ARCH';
export type IntersectionKind = 'NONE' | 'CROSS' | 'T_JUNCTION' | 'ROUNDABOUT';

export interface SiteBuildingSpec {
  id: string;
  name: string;
  category: BuildingCategory;
  floors: number;
  width: number;
  depth: number;
  height: number;
  x: number;
  z: number;
  rotationDeg: number;
}

export interface SiteRoadSpec {
  id: string;
  name: string;
  length: number;
  width: number;
  surface: RoadSurfaceType;
  x: number;
  z: number;
  rotationDeg: number;
  hasBridge: boolean;
  bridgeCount: number;
  bridgeType: BridgeStructureType;
  bridgeCrossing: string;
  bridgePosition: number;
  intersectionType: IntersectionKind;
  intersectionCount: number;
  intersectionPosition: number;
}

export interface SiteOtherComponentSpec {
  id: string;
  label: string;
  kind: 'FENCE' | 'YARD' | 'DRAINAGE' | 'UTILITY' | 'OTHER';
  width: number;
  depth: number;
  x: number;
  z: number;
  details: string;
}

export interface SiteConfiguration {
  lotissement: string;
  parcelNumber: string;
  parcelAreaM2: number;
  parcelWidth: number;
  parcelDepth: number;
  includeBuildings: boolean;
  buildings: SiteBuildingSpec[];
  includeRoads: boolean;
  roads: SiteRoadSpec[];
  otherComponents: SiteOtherComponentSpec[];
}

export type Project={archived?:boolean;id:string;name:string;type:string;owner:string;location:string;description:string;startDate:string;endDate:string;status:string;version:number;role:string;createdAt:string;updatedAt:string;workspace:Record<string,Entry[]>;summary:ProjectSummary;access:Access[];allocations:Allocation[];documents:ProjectDocument[];siteConfig?:SiteConfiguration};
export type ProjectMeta=Pick<Project,'name'|'type'|'owner'|'location'|'description'|'startDate'|'endDate'> & {siteConfig?:SiteConfiguration};
export type Request=(path:string,options?:RequestInit)=>Promise<any>;
export const money=(n:number|string)=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:0}).format(Number(n||0))+' GNF';
export const number=(n:number|string)=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:3}).format(Number(n||0));
export const localDate=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};

export async function prepareImage(file:File,maxSide=1600,quality=.8):Promise<File>{
 if(!/^image\/(jpeg|png|webp)$/.test(file.type)||typeof createImageBitmap!=='function'||typeof document==='undefined')return file;
 if(file.size<=900*1024)return file;
 try{
  const bitmap=await createImageBitmap(file),ratio=Math.min(1,maxSide/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');
  canvas.width=Math.round(bitmap.width*ratio);canvas.height=Math.round(bitmap.height*ratio);
  const ctx=canvas.getContext('2d');if(!ctx)return file;ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const blob:Blob|null=await new Promise(r=>canvas.toBlob(r,'image/jpeg',quality));
  if(!blob||blob.size>=file.size)return file;
  return new File([blob],file.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'});
 }catch{return file;}
}
