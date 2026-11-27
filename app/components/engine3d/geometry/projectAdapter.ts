import { Project } from '../../project-types';
import {
  ConstructionProject3D,
  ConstructionStage,
  WallElement,
  RoomZone,
  Bim4D5DMetadata,
  VarianceStatus5D,
} from '../types/bim.types';

function computePlannedProgressAtDate(startDate: string, endDate: string, inspectionDate: string): number {
  if (!startDate || !endDate) return 50;
  if (inspectionDate <= startDate) return 0;
  if (inspectionDate >= endDate) return 100;
  const start = Date.parse(startDate);
  const end = Date.parse(endDate);
  const current = Date.parse(inspectionDate);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 50;
  return Math.round(((current - start) / (end - start)) * 100);
}

function resolveVarianceStatus(
  actualProgress: number,
  plannedProgress: number,
  actualCost: number,
  earnedValue: number,
  plannedCost: number
): VarianceStatus5D {
  if (actualCost > plannedCost && plannedCost > 0) return 'over_budget';
  if (actualProgress > 0 && actualCost > earnedValue * 1.12) return 'over_budget';
  if (actualProgress >= 100) return 'completed_on_budget';
  if (actualProgress <= 0 && plannedProgress <= 0) return 'not_started';
  if (actualProgress + 10 < plannedProgress) return 'delayed';
  return 'in_progress_ok';
}


function applySiteConfigToModel(rawModel: any, project: any) {
  const siteCfg = project?.siteConfig || null;
  if (!siteCfg) return { ...rawModel, siteConfig: null };
  let levels = Array.isArray(rawModel.levels) ? rawModel.levels : [];
  let equipments = Array.isArray(rawModel.equipments) ? rawModel.equipments : [];
  if (siteCfg.includeBuildings === false) {
    levels = [];
    equipments = [];
  } else if (Array.isArray(siteCfg.buildings) && siteCfg.buildings.length > 0) {
    const nextLevels: any[] = [];
    for (const b of siteCfg.buildings) {
      const bw = Math.max(2, Number(b.width || 10));
      const bd = Math.max(2, Number(b.depth || 8));
      const bh = Math.max(2.4, Number(b.height || 3.2));
      const floors = Math.max(1, Number(b.floors || 1));
      const ox = Number(b.x || 0);
      const oz = Number(b.z || 0);
      const hw = bw / 2;
      const hd = bd / 2;
      const rotRad = (Number(b.rotationDeg || 0) * Math.PI) / 180;
      const cosR = Math.cos(rotRad);
      const sinR = Math.sin(rotRad);
      const rotPt = (px: number, pz: number): [number, number] => {
        const dx = px - ox;
        const dz = pz - oz;
        return [ox + dx * cosR - dz * sinR, oz + dx * sinR + dz * cosR];
      };

      for (let f = 0; f < floors; f++) {
        const elev = f * (bh + 0.25);
        nextLevels.push({
          id: (b.id || "bld") + "-lvl-" + f,
          name: (b.name || "Bâtiment") + " · Niv " + (f + 1),
          elevation: elev,
          height: bh,
          slabThickness: 0.22,
          slabPolygon: [
            rotPt(ox - hw - 0.3, oz - hd - 0.3),
            rotPt(ox + hw + 0.3, oz - hd - 0.3),
            rotPt(ox + hw + 0.3, oz + hd + 0.3),
            rotPt(ox - hw - 0.3, oz + hd + 0.3),
          ],
          slabProgress: 100,
          slabBim4d5d: rawModel.levels?.[0]?.slabBim4d5d,
          columns: [],
          walls: [
            { id: b.id + "-wn-" + f, name: b.name + " · Nord", start: rotPt(ox - hw, oz - hd), end: rotPt(ox + hw, oz - hd), thickness: 0.25, height: bh, material: b.category === "LOGISTICS" ? "sandwich_panel" : "concrete_block", stage: "gros_oeuvre", progress: 100, bim4d5d: rawModel.levels?.[0]?.slabBim4d5d },
            { id: b.id + "-ws-" + f, name: b.name + " · Sud", start: rotPt(ox - hw, oz + hd), end: rotPt(ox + hw, oz + hd), thickness: 0.25, height: bh, material: b.category === "LOGISTICS" ? "sandwich_panel" : "concrete_block", stage: "gros_oeuvre", progress: 100, bim4d5d: rawModel.levels?.[0]?.slabBim4d5d },
            { id: b.id + "-wo-" + f, name: b.name + " · Ouest", start: rotPt(ox - hw, oz - hd), end: rotPt(ox - hw, oz + hd), thickness: 0.25, height: bh, material: b.category === "LOGISTICS" ? "sandwich_panel" : "concrete_block", stage: "gros_oeuvre", progress: 100, bim4d5d: rawModel.levels?.[0]?.slabBim4d5d },
            { id: b.id + "-we-" + f, name: b.name + " · Est", start: rotPt(ox + hw, oz - hd), end: rotPt(ox + hw, oz + hd), thickness: 0.25, height: bh, material: b.category === "LOGISTICS" ? "sandwich_panel" : "concrete_block", stage: "gros_oeuvre", progress: 100, bim4d5d: rawModel.levels?.[0]?.slabBim4d5d },
          ],
          rooms: [
            {
              id: b.id + "-rm-" + f,
              name: b.name + (floors > 1 ? " (Niv " + (f + 1) + ")" : ""),
              category: b.category === "LOGISTICS" ? "stockage" : "bureau",
              polygon: [rotPt(ox - hw + 0.4, oz - hd + 0.4), rotPt(ox + hw - 0.4, oz - hd + 0.4), rotPt(ox + hw - 0.4, oz + hd - 0.4), rotPt(ox - hw + 0.4, oz + hd - 0.4)],
              floorMaterial: "concrete_screed",
              ceilingHeight: bh,
              stage: "finitions",
              progress: 100,
              bim4d5d: rawModel.levels?.[0]?.slabBim4d5d,
            },
          ],
        });
      }
    }
    levels = nextLevels;
  }
  return { ...rawModel, levels, equipments, siteConfig: siteCfg };
}

export function buildProject3DModel(
  project: Project,
  overrideProgress?: number,
  inspectionDateOverride?: string
): ConstructionProject3D {
  const inspectionDate = inspectionDateOverride || new Date().toISOString().slice(0, 10);
  const globalProgress =
    typeof overrideProgress === 'number'
      ? Math.max(0, Math.min(100, overrideProgress))
      : Math.max(0, Math.min(100, Number(project.summary?.progress ?? 0)));

  const plannedProgressAtDate =
    typeof overrideProgress === 'number'
      ? globalProgress
      : computePlannedProgressAtDate(project.startDate, project.endDate, inspectionDate);

  const tasks = (project.workspace?.tasks || []).filter((t) => t.state !== 'CANCELLED');
  const budgetLines = project.summary?.budgetLines || [];

  const totalBudget = Math.max(
    Number(project.summary?.budget || 0),
    Number(project.summary?.committed || 0),
    100_000_000 // Valeur de démonstration si budget pas encore saisi
  );
  const totalActualCost = Number(project.summary?.committed || project.summary?.disbursed || 0);

  // Associe chaque phase BIM à une vraie tâche et ligne budgétaire du dossier
  const buildPhase4D5D = (
    ifcClass: string,
    ifcGlobalId: string,
    keywords: string[],
    fallbackMultiplier: number,
    costShareRatio: number
  ): { progress: number; meta: Bim4D5DMetadata } => {
    const matchedTask = tasks.find((t) =>
      keywords.some((k) => `${t.title} ${t.phase || ''}`.toLowerCase().includes(k))
    );
    const matchedBudget = budgetLines.find((b) =>
      keywords.some((k) => b.title.toLowerCase().includes(k))
    );

    const actualProgress =
      typeof overrideProgress === 'number'
        ? Math.max(0, Math.min(100, Math.round(overrideProgress * fallbackMultiplier)))
        : matchedTask
          ? Math.round(Number(matchedTask.progress || 0))
          : Math.max(0, Math.min(100, Math.round(globalProgress * fallbackMultiplier)));

    const plannedStart = matchedTask?.startDate || project.startDate || '2026-01-01';
    const plannedEnd = matchedTask?.endDate || project.endDate || '2026-12-31';
    const plannedProgress =
      typeof overrideProgress === 'number'
        ? actualProgress
        : computePlannedProgressAtDate(plannedStart, plannedEnd, inspectionDate);

    const plannedCostGNF = matchedBudget
      ? Math.round(Number(matchedBudget.revised || matchedBudget.initial || 0) * costShareRatio)
      : Math.round(totalBudget * costShareRatio);

    const actualCostGNF = matchedBudget
      ? Math.round(Number(matchedBudget.committed || matchedBudget.actual || 0) * costShareRatio)
      : Math.round(totalActualCost * costShareRatio);

    const earnedValueGNF = Math.round((plannedCostGNF * actualProgress) / 100);

    const varianceStatus = resolveVarianceStatus(
      actualProgress,
      plannedProgress,
      actualCostGNF,
      earnedValueGNF,
      plannedCostGNF
    );
  const finalModel = { ...model, siteConfig: siteCfg };

    return {
      progress: actualProgress,
      meta: {
        ifcClass,
        ifcGlobalId,
        taskId: matchedTask?.id,
        taskTitle: matchedTask?.title || `Phase ${keywords[0]}`,
        plannedStart,
        plannedEnd,
        actualStart: matchedTask?.actualStartDate || undefined,
        actualEnd: matchedTask?.actualEndDate || undefined,
        plannedProgress,
        actualProgress,
        budgetLineId: matchedBudget?.id,
        budgetLineTitle: matchedBudget?.title || 'Lot Construction',
        plannedCostGNF,
        earnedValueGNF,
        actualCostGNF,
        varianceStatus,
      },
    };
  };

  const isLogisticsOrCommercial =
    `${project.name} ${project.type} ${project.description}`.toLowerCase().includes('logistique') ||
    `${project.name} ${project.type} ${project.description}`.toLowerCase().includes('entrepôt') ||
    project.type === 'BUSINESS';

  
  const siteCfg = (project as any).siteConfig || null;

const model = isLogisticsOrCommercial
    ? buildLogisticsBuilding3D(project, globalProgress, plannedProgressAtDate, inspectionDate, buildPhase4D5D)
    : buildResidentialBuilding3D(project, globalProgress, plannedProgressAtDate, inspectionDate, buildPhase4D5D);

  // Agrégation globale 4D/5D (CPI & SPI)
  const allElements4D5D = [
    ...model.levels.map((l) => l.slabBim4d5d),
    ...model.levels.flatMap((l) => l.columns.map((c) => c.bim4d5d)),
    ...model.levels.flatMap((l) => l.walls.map((w) => w.bim4d5d)),
    ...model.levels.flatMap((l) => l.rooms.map((r) => r.bim4d5d)),
  ];

  const sumPV = allElements4D5D.reduce((s, e) => s + Math.round((e.plannedCostGNF * e.plannedProgress) / 100), 0);
  const sumEV = allElements4D5D.reduce((s, e) => s + e.earnedValueGNF, 0);
  const sumAC = allElements4D5D.reduce((s, e) => s + e.actualCostGNF, 0);
  const sumBAC = allElements4D5D.reduce((s, e) => s + e.plannedCostGNF, 0);

  model.budgetTotalGNF = Number(project.summary?.budget || sumBAC);
  model.earnedValueTotalGNF = sumEV;
  model.actualCostTotalGNF = Number(project.summary?.committed || sumAC);
  model.cpi = sumAC > 0 ? Number((sumEV / sumAC).toFixed(2)) : 1.0;
  model.spi = sumPV > 0 ? Number((sumEV / sumPV).toFixed(2)) : 1.0;

  return model;
}

type PhaseBuilder = (
  ifcClass: string,
  ifcGlobalId: string,
  keywords: string[],
  fallbackMultiplier: number,
  costShareRatio: number
) => { progress: number; meta: Bim4D5DMetadata };

function buildLogisticsBuilding3D(
  project: Project,
  globalProgress: number,
  plannedProgressAtDate: number,
  inspectionDate: string,
  buildPhase: PhaseBuilder
): ConstructionProject3D {
  const fond = buildPhase('IfcSlab', '2O2Fr$t4X7Zf8NOew3FLOH', ['terrassement', 'fondation', 'dalle'], 1.25, 0.18);
  const murNord = buildPhase('IfcWallStandardCase', '3vB2YO$rLBxv3Vx840123A', ['gros', 'maçonnerie', 'mur', 'élévation'], 1.05, 0.12);
  const murSud = buildPhase('IfcWallStandardCase', '3vB2YO$rLBxv3Vx840123B', ['gros', 'maçonnerie', 'mur'], 1.05, 0.11);
  const murOuest = buildPhase('IfcWallStandardCase', '3vB2YO$rLBxv3Vx840123C', ['structure', 'mur', 'gros'], 1.05, 0.09);
  const murEst = buildPhase('IfcWallStandardCase', '3vB2YO$rLBxv3Vx840123D', ['structure', 'mur', 'gros'], 1.02, 0.09);
  const cloison = buildPhase('IfcWall', '1kL9PO$rLBxv3Vx840991X', ['cloison', 'intérieur', 'menuiserie', 'plomberie'], 0.85, 0.08);
  const toit = buildPhase('IfcRoof', '0mN8QW$rLBxv3Vx840774R', ['toit', 'charpente', 'couverture', 'étanchéité'], 0.9, 0.15);
  const finition = buildPhase('IfcSpace', '2pQ7AZ$rLBxv3Vx840552S', ['finition', 'carrelage', 'peinture', 'revêtement'], 0.78, 0.18);

  const walls: WallElement[] = [
    {
      id: 'w-ext-nord',
      label: 'Façade Principale Nord (Portail & Bureaux)',
      start: [-13, -8],
      end: [13, -8],
      height: 4.8,
      thickness: 0.3,
      isExterior: true,
      material: 'brick_masonry',
      stage: 'gros_oeuvre',
      progress: murNord.progress,
      bim4d5d: murNord.meta,
      openings: [
        { id: 'op-n1', type: 'window', offsetX: 1.8, offsetY: 1.1, width: 2.2, height: 1.4 },
        { id: 'op-n2', type: 'window', offsetX: 5.2, offsetY: 1.1, width: 2.2, height: 1.4 },
        { id: 'op-n3', type: 'door', offsetX: 14.5, offsetY: 0, width: 4.2, height: 3.6 },
      ],
    },
    {
      id: 'w-ext-sud',
      label: 'Façade Arrière Sud',
      start: [13, 8],
      end: [-13, 8],
      height: 4.8,
      thickness: 0.3,
      isExterior: true,
      material: 'brick_masonry',
      stage: 'gros_oeuvre',
      progress: murSud.progress,
      bim4d5d: murSud.meta,
      openings: [
        { id: 'op-s1', type: 'window', offsetX: 3.0, offsetY: 2.8, width: 3.0, height: 1.1 },
        { id: 'op-s2', type: 'window', offsetX: 18.0, offsetY: 2.8, width: 3.0, height: 1.1 },
      ],
    },
    {
      id: 'w-ext-ouest',
      label: 'Pignon Ouest (Zone Administrative)',
      start: [-13, 8],
      end: [-13, -8],
      height: 4.8,
      thickness: 0.3,
      isExterior: true,
      material: 'concrete_raw',
      stage: 'gros_oeuvre',
      progress: murOuest.progress,
      bim4d5d: murOuest.meta,
      openings: [
        { id: 'op-o1', type: 'window', offsetX: 3.0, offsetY: 1.1, width: 2.0, height: 1.4 },
        { id: 'op-o2', type: 'window', offsetX: 11.0, offsetY: 1.1, width: 2.0, height: 1.4 },
      ],
    },
    {
      id: 'w-ext-est',
      label: 'Pignon Est (Quai de Déchargement)',
      start: [13, -8],
      end: [13, 8],
      height: 4.8,
      thickness: 0.3,
      isExterior: true,
      material: 'concrete_raw',
      stage: 'gros_oeuvre',
      progress: murEst.progress,
      bim4d5d: murEst.meta,
      openings: [
        { id: 'op-e1', type: 'door', offsetX: 5.5, offsetY: 0, width: 5.0, height: 3.8 },
      ],
    },
    {
      id: 'w-int-sep-hall',
      label: 'Cloison Séparation Hall / Bureaux',
      start: [-4.5, -7.7],
      end: [-4.5, 7.7],
      height: 3.2,
      thickness: 0.18,
      isExterior: false,
      material: 'plaster_interior',
      stage: 'second_oeuvre',
      progress: cloison.progress,
      bim4d5d: cloison.meta,
      openings: [
        { id: 'op-i1', type: 'door', offsetX: 3.2, offsetY: 0, width: 1.1, height: 2.15 },
        { id: 'op-i2', type: 'door', offsetX: 11.5, offsetY: 0, width: 1.1, height: 2.15 },
      ],
    },
    {
      id: 'w-int-hse',
      label: 'Cloison Bureau HSE & Supervision',
      start: [-12.7, -1.5],
      end: [-4.5, -1.5],
      height: 3.2,
      thickness: 0.15,
      isExterior: false,
      material: 'plaster_interior',
      stage: 'second_oeuvre',
      progress: cloison.progress,
      bim4d5d: cloison.meta,
      openings: [
        { id: 'op-i3', type: 'door', offsetX: 5.8, offsetY: 0, width: 1.0, height: 2.15 },
      ],
    },
    {
      id: 'w-int-tech',
      label: 'Cloison Local Technique & Sanitaires',
      start: [-12.7, 3.2],
      end: [-4.5, 3.2],
      height: 3.2,
      thickness: 0.15,
      isExterior: false,
      material: 'plaster_interior',
      stage: 'second_oeuvre',
      progress: cloison.progress,
      bim4d5d: cloison.meta,
      openings: [
        { id: 'op-i4', type: 'door', offsetX: 2.2, offsetY: 0, width: 0.9, height: 2.1 },
        { id: 'op-i5', type: 'door', offsetX: 6.0, offsetY: 0, width: 0.9, height: 2.1 },
      ],
    },
    {
      id: 'w-int-san-split',
      label: 'Séparation Sanitaire / TGBT',
      start: [-8.8, 3.2],
      end: [-8.8, 7.7],
      height: 3.2,
      thickness: 0.12,
      isExterior: false,
      material: 'plaster_interior',
      stage: 'second_oeuvre',
      progress: cloison.progress,
      bim4d5d: cloison.meta,
      openings: [],
    },
  ];

  const rooms: RoomZone[] = [
    {
      id: 'room-hse',
      name: 'Bureau Supervision & HSE',
      category: 'bureau',
      polygon: [[-12.7, -7.7], [-4.5, -7.7], [-4.5, -1.5], [-12.7, -1.5]],
      floorMaterial: 'tile_floor',
      ceilingHeight: 3.2,
      stage: 'finitions',
      progress: finition.progress,
      bim4d5d: { ...finition.meta, ifcGlobalId: 'SPC_HSE_01', plannedCostGNF: Math.round(finition.meta.plannedCostGNF * 0.25), actualCostGNF: Math.round(finition.meta.actualCostGNF * 0.25), earnedValueGNF: Math.round(finition.meta.earnedValueGNF * 0.25) },
    },
    {
      id: 'room-meeting',
      name: 'Salle de Contrôle & Plans',
      category: 'bureau',
      polygon: [[-12.7, -1.5], [-4.5, -1.5], [-4.5, 3.2], [-12.7, 3.2]],
      floorMaterial: 'tile_floor',
      ceilingHeight: 3.2,
      stage: 'finitions',
      progress: finition.progress,
      bim4d5d: { ...finition.meta, ifcGlobalId: 'SPC_CTRL_02', plannedCostGNF: Math.round(finition.meta.plannedCostGNF * 0.2), actualCostGNF: Math.round(finition.meta.actualCostGNF * 0.2), earnedValueGNF: Math.round(finition.meta.earnedValueGNF * 0.2) },
    },
    {
      id: 'room-tech',
      name: 'Local Technique & Énergie',
      category: 'technique',
      polygon: [[-12.7, 3.2], [-8.8, 3.2], [-8.8, 7.7], [-12.7, 7.7]],
      floorMaterial: 'concrete_smooth',
      ceilingHeight: 3.2,
      stage: 'second_oeuvre',
      progress: cloison.progress,
      bim4d5d: { ...cloison.meta, ifcClass: 'IfcSpace', ifcGlobalId: 'SPC_TECH_03', plannedCostGNF: Math.round(finition.meta.plannedCostGNF * 0.15), actualCostGNF: Math.round(finition.meta.actualCostGNF * 0.15), earnedValueGNF: Math.round(finition.meta.earnedValueGNF * 0.15) },
    },
    {
      id: 'room-sanitaire',
      name: 'Vestiaires & Sanitaires',
      category: 'sanitaire',
      polygon: [[-8.8, 3.2], [-4.5, 3.2], [-4.5, 7.7], [-8.8, 7.7]],
      floorMaterial: 'tile_floor',
      ceilingHeight: 3.2,
      stage: 'finitions',
      progress: finition.progress,
      bim4d5d: { ...finition.meta, ifcGlobalId: 'SPC_SAN_04', plannedCostGNF: Math.round(finition.meta.plannedCostGNF * 0.1), actualCostGNF: Math.round(finition.meta.actualCostGNF * 0.1), earnedValueGNF: Math.round(finition.meta.earnedValueGNF * 0.1) },
    },
    {
      id: 'room-hall',
      name: 'Hall Logistique Principal',
      category: 'entrepot',
      polygon: [[-4.5, -7.7], [12.7, -7.7], [12.7, 7.7], [-4.5, 7.7]],
      floorMaterial: 'concrete_smooth',
      ceilingHeight: 4.8,
      stage: 'gros_oeuvre',
      progress: murNord.progress,
      bim4d5d: { ...murNord.meta, ifcClass: 'IfcSpace', ifcGlobalId: 'SPC_HALL_05', plannedCostGNF: Math.round(finition.meta.plannedCostGNF * 0.3), actualCostGNF: Math.round(finition.meta.actualCostGNF * 0.3), earnedValueGNF: Math.round(finition.meta.earnedValueGNF * 0.3) },
    },
  ];

  const colPositions: [number, number][] = [
    [-4.5, -7.7], [-4.5, 0], [-4.5, 7.7],
    [4.0, -7.7], [4.0, 0], [4.0, 7.7],
  ];

  return {
    id: project.id,
    projectName: project.name,
    location: project.location || 'Conakry, Guinée',
    inspectionDate,
    globalProgress,
    plannedProgressAtDate,
    budgetTotalGNF: 0,
    earnedValueTotalGNF: 0,
    actualCostTotalGNF: 0,
    cpi: 1,
    spi: 1,
    levels: [
      {
        id: 'lvl-rdc',
        name: 'Rez-de-chaussée (0.00 m)',
        elevation: 0,
        height: 4.8,
        slabThickness: 0.25,
        slabPolygon: [[-13.2, -8.2], [13.2, -8.2], [13.2, 8.2], [-13.2, 8.2]],
        slabProgress: fond.progress,
        slabBim4d5d: fond.meta,
        columns: colPositions.map((pos, idx) => ({
          id: `col-${idx + 1}`,
          position: pos,
          width: 0.4,
          depth: 0.4,
          height: 4.8,
          material: 'steel_structural',
          progress: murNord.progress,
          bim4d5d: {
            ...murNord.meta,
            ifcClass: 'IfcColumn',
            ifcGlobalId: `COL_HEB_${idx + 1}`,
            plannedCostGNF: Math.round(murNord.meta.plannedCostGNF * 0.08),
            actualCostGNF: Math.round(murNord.meta.actualCostGNF * 0.08),
            earnedValueGNF: Math.round(murNord.meta.earnedValueGNF * 0.08),
          },
        })),
        walls,
        rooms,
      },
      {
        id: 'lvl-toiture',
        name: 'Couverture & Charpente (+5.05 m)',
        elevation: 5.05,
        height: 0.25,
        slabThickness: 0.18,
        slabPolygon: [[-13.5, -8.5], [13.5, -8.5], [13.5, 8.5], [-13.5, 8.5]],
        slabProgress: toit.progress,
        slabBim4d5d: toit.meta,
        columns: [],
        walls: [],
        rooms: [],
      },
    ],
    equipments: [
      {
        id: 'eq-excavator-1',
        type: 'excavator',
        label: 'Pelle hydraulique Lovol FR215F',
        position: [-17.5, 0, -4.5],
        rotationY: 0.65,
        activeStage: 'terrassement',
      },
      {
        id: 'eq-loader-1',
        type: 'loader',
        label: 'Chargeuse Lovol FL955K',
        position: [17.0, 0, 3.0],
        rotationY: -1.1,
        activeStage: 'gros_oeuvre',
      },
      {
        id: 'eq-truck-1',
        type: 'truck',
        label: 'Camion benne Lovol LT90',
        position: [17.5, 0, -5.5],
        rotationY: 2.3,
        activeStage: 'second_oeuvre',
      },
    ],
  };
}

function buildResidentialBuilding3D(
  project: Project,
  globalProgress: number,
  plannedProgressAtDate: number,
  inspectionDate: string,
  buildPhase: PhaseBuilder
): ConstructionProject3D {
  const fond = buildPhase('IfcSlab', 'VILLA_SLAB_01', ['terrassement', 'fondation'], 1.25, 0.2);
  const murs = buildPhase('IfcWallStandardCase', 'VILLA_WALL_01', ['structure', 'élévation', 'mur', 'maçonnerie'], 1.05, 0.35);
  const cloison = buildPhase('IfcWall', 'VILLA_PART_01', ['plomberie', 'électricité', 'menuiserie', 'cloison'], 0.85, 0.15);
  const toit = buildPhase('IfcRoof', 'VILLA_ROOF_01', ['charpente', 'couverture', 'toit'], 0.9, 0.15);
  const finition = buildPhase('IfcSpace', 'VILLA_FIN_01', ['revêtement', 'finition', 'carrelage'], 0.75, 0.15);

  const colPositions: [number, number][] = [
    [-7.7, -5.7], [7.7, -5.7], [7.7, 5.7], [-7.7, 5.7],
  ];

  return applySiteConfigToModel({
    id: project.id,
    projectName: project.name,
    location: project.location || 'Conakry, Guinée',
    inspectionDate,
    globalProgress,
    plannedProgressAtDate,
    budgetTotalGNF: 0,
    earnedValueTotalGNF: 0,
    actualCostTotalGNF: 0,
    cpi: 1,
    spi: 1,
    levels: [
      {
        id: 'lvl-villa-rdc',
        name: 'Rez-de-chaussée Villa',
        elevation: 0,
        height: 3.2,
        slabThickness: 0.22,
        slabPolygon: [[-8, -6], [8, -6], [8, 6], [-8, 6]],
        slabProgress: fond.progress,
        slabBim4d5d: fond.meta,
        columns: colPositions.map((pos, idx) => ({
          id: `vc-${idx + 1}`,
          position: pos,
          width: 0.3,
          depth: 0.3,
          height: 3.2,
          material: 'concrete_raw',
          progress: murs.progress,
          bim4d5d: { ...murs.meta, ifcClass: 'IfcColumn', ifcGlobalId: `VILLA_COL_${idx + 1}` },
        })),
        walls: [
          {
            id: 'vw-nord',
            label: 'Façade Principale',
            start: [-8, -6],
            end: [8, -6],
            height: 3.2,
            thickness: 0.25,
            isExterior: true,
            material: 'brick_masonry',
            stage: 'gros_oeuvre',
            progress: murs.progress,
            bim4d5d: murs.meta,
            openings: [
              { id: 'vop-1', type: 'door', offsetX: 7.2, offsetY: 0, width: 1.4, height: 2.2 },
              { id: 'vop-2', type: 'window', offsetX: 2.2, offsetY: 1.0, width: 2.0, height: 1.3 },
              { id: 'vop-3', type: 'window', offsetX: 11.5, offsetY: 1.0, width: 2.0, height: 1.3 },
            ],
          },
          {
            id: 'vw-sud',
            label: 'Façade Jardin',
            start: [8, 6],
            end: [-8, 6],
            height: 3.2,
            thickness: 0.25,
            isExterior: true,
            material: 'brick_masonry',
            stage: 'gros_oeuvre',
            progress: murs.progress,
            bim4d5d: murs.meta,
            openings: [
              { id: 'vop-4', type: 'window', offsetX: 3.0, offsetY: 1.0, width: 2.4, height: 1.3 },
            ],
          },
          {
            id: 'vw-ouest',
            label: 'Mur Ouest',
            start: [-8, 6],
            end: [-8, -6],
            height: 3.2,
            thickness: 0.25,
            isExterior: true,
            material: 'brick_masonry',
            stage: 'gros_oeuvre',
            progress: murs.progress,
            bim4d5d: murs.meta,
            openings: [],
          },
          {
            id: 'vw-est',
            label: 'Mur Est',
            start: [8, -6],
            end: [8, 6],
            height: 3.2,
            thickness: 0.25,
            isExterior: true,
            material: 'brick_masonry',
            stage: 'gros_oeuvre',
            progress: murs.progress,
            bim4d5d: murs.meta,
            openings: [],
          },
          {
            id: 'vw-int-1',
            label: 'Cloison Séjour / Chambres',
            start: [0, -5.7],
            end: [0, 5.7],
            height: 3.0,
            thickness: 0.15,
            isExterior: false,
            material: 'plaster_interior',
            stage: 'second_oeuvre',
            progress: cloison.progress,
            bim4d5d: cloison.meta,
            openings: [
              { id: 'vop-i1', type: 'door', offsetX: 2.5, offsetY: 0, width: 0.95, height: 2.1 },
              { id: 'vop-i2', type: 'door', offsetX: 8.2, offsetY: 0, width: 0.95, height: 2.1 },
            ],
          },
          {
            id: 'vw-int-2',
            label: 'Cloison Chambre 1 / Chambre 2',
            start: [0, 0],
            end: [7.7, 0],
            height: 3.0,
            thickness: 0.15,
            isExterior: false,
            material: 'plaster_interior',
            stage: 'second_oeuvre',
            progress: cloison.progress,
            bim4d5d: cloison.meta,
            openings: [],
          },
        ],
        rooms: [
          {
            id: 'vr-sejour',
            name: 'Grand Séjour & Cuisine',
            category: 'sejour',
            polygon: [[-7.7, -5.7], [0, -5.7], [0, 5.7], [-7.7, 5.7]],
            floorMaterial: 'tile_floor',
            ceilingHeight: 3.0,
            stage: 'finitions',
            progress: finition.progress,
            bim4d5d: finition.meta,
          },
          {
            id: 'vr-ch1',
            name: 'Chambre Principale',
            category: 'chambre',
            polygon: [[0, -5.7], [7.7, -5.7], [7.7, 0], [0, 0]],
            floorMaterial: 'tile_floor',
            ceilingHeight: 3.0,
            stage: 'finitions',
            progress: finition.progress,
            bim4d5d: finition.meta,
          },
          {
            id: 'vr-ch2',
            name: 'Chambre 2 & Salle d’eau',
            category: 'chambre',
            polygon: [[0, 0], [7.7, 0], [7.7, 5.7], [0, 5.7]],
            floorMaterial: 'tile_floor',
            ceilingHeight: 3.0,
            stage: 'finitions',
            progress: finition.progress,
            bim4d5d: finition.meta,
          },
        ],
      },
      {
        id: 'lvl-villa-toit',
        name: 'Dalle Toiture Terrasse',
        elevation: 3.42,
        height: 0.2,
        slabThickness: 0.2,
        slabPolygon: [[-8.3, -6.3], [8.3, -6.3], [8.3, 6.3], [-8.3, 6.3]],
        slabProgress: toit.progress,
        slabBim4d5d: toit.meta,
        columns: [],
        walls: [],
        rooms: [],
      },
    ],
    equipments: [
      {
        id: 'eq-villa-loader',
        type: 'loader',
        label: 'Chargeuse Lovol FL955K',
        position: [-11.5, 0, -2.5],
        rotationY: 0.5,
        activeStage: 'gros_oeuvre',
      },
    ],
  }, project);
}
