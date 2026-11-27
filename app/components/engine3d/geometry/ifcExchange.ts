import { ConstructionProject3D, BuildingLevel, WallElement, RoomZone } from '../types/bim.types';

/**
 * Parseur léger de fichiers IFC (STEP ISO-10303-21) importés depuis Revit, ArchiCAD ou BEXEL Manager
 * et exporteur IFC 2x3 / IFC4 pour échanger la maquette Chantier360 avec BEXEL Manager.
 */
export interface ImportedIfcSummary {
  fileName: string;
  schema: string;
  wallCount: number;
  slabCount: number;
  columnCount: number;
  spaceCount: number;
  doorWindowCount: number;
  extractedNames: string[];
}

export async function parseIfcFileContent(file: File): Promise<ImportedIfcSummary> {
  const text = await file.text();
  const schemaMatch = text.match(/FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'/i);
  const schema = schemaMatch ? schemaMatch[1] : 'IFC2X3 / IFC4';

  const countEntity = (entity: string) => {
    const regex = new RegExp(`=\s*${entity}\s*\(`, 'gi');
    return (text.match(regex) || []).length;
  };

  const wallCount = countEntity('IFCWALL') + countEntity('IFCWALLSTANDARDCASE');
  const slabCount = countEntity('IFCSLAB');
  const columnCount = countEntity('IFCCOLUMN');
  const spaceCount = countEntity('IFCSPACE');
  const doorWindowCount = countEntity('IFCDOOR') + countEntity('IFCWINDOW');

  const nameMatches = Array.from(
    text.matchAll(/=\s*(?:IFCWALL|IFCSLAB|IFCSPACE|IFCCOLUMN)[^;]*?'([^']{3,45})'/gi)
  ).slice(0, 12);
  const extractedNames = Array.from(new Set(nameMatches.map((m) => m[1])));

  return {
    fileName: file.name,
    schema,
    wallCount,
    slabCount,
    columnCount,
    spaceCount,
    doorWindowCount,
    extractedNames,
  };
}

export function exportProjectToIfcStep(model: ConstructionProject3D): string {
  const nowIso = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);
  let stepId = 100;
  const nextId = () => `#${stepId++}`;

  const lines: string[] = [
    'ISO-10303-21;',
    'HEADER;',
    `FILE_DESCRIPTION(('ViewDefinition [CoordinationView_V2.0]','Chantier360 BIM 4D/5D Export'),'2;1');`,
    `FILE_NAME('${model.projectName.replace(/'/g, '')}.ifc','${nowIso}',('Chantier360'),('TRAM Professionnel'),'Chantier360-BIM-Engine','Chantier360 V2.9.5','');`,
    `FILE_SCHEMA(('IFC4'));`,
    'ENDSEC;',
    'DATA;',
    `#1=IFCPERSON($,$,'Chef de Projet',$,$,$,$,$);`,
    `#2=IFCORGANIZATION($,'TRAM Professionnel',$,$,$);`,
    `#3=IFCPERSONANDORGANIZATION(#1,#2,$);`,
    `#4=IFCAPPLICATION(#2,'2.9.5','Chantier360 BIM 4D/5D','Chantier360');`,
    `#5=IFCOWNERHISTORY(#3,#4,$,.ADDED.,$,#3,#4,0);`,
    `#10=IFCPROJECT('0YvctVUKr0kugbFTf53O9L',#5,'${model.projectName.replace(/'/g, '')}','Export BIM 4D/5D compatible BEXEL Manager',$,$,$,$,$);`,
  ];

  model.levels.forEach((lvl: BuildingLevel, lIdx: number) => {
    const storeyId = nextId();
    lines.push(
      `${storeyId}=IFCBUILDINGSTOREY('LVL_${lIdx}_${lvl.id}',#5,'${lvl.name.replace(/'/g, '')}',$,$,$,$,$,.ELEMENT.,${lvl.elevation.toFixed(2)});`
    );

    lvl.walls.forEach((w: WallElement) => {
      const wid = nextId();
      lines.push(
        `${wid}=IFCWALLSTANDARDCASE('${w.bim4d5d.ifcGlobalId}',#5,'${(w.label || w.id).replace(/'/g, '')}','Avancement:${w.progress}% | Cout:${w.bim4d5d.actualCostGNF} GNF',$,$,$,$,.STANDARD.);`
      );
    });

    lvl.rooms.forEach((r: RoomZone) => {
      const rid = nextId();
      lines.push(
        `${rid}=IFCSPACE('${r.bim4d5d.ifcGlobalId}',#5,'${r.name.replace(/'/g, '')}','Avancement:${r.progress}% | Budget:${r.bim4d5d.plannedCostGNF} GNF',$,$,$,$,.ELEMENT.,.INTERNAL.,$);`
      );
    });
  });

  lines.push('ENDSEC;', 'END-ISO-10303-21;');
  return lines.join('\n');
}
