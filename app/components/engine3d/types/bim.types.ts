export type TaskStatus = 'pending' | 'in_progress' | 'completed';

export type MaterialPreset =
  | 'concrete_raw'
  | 'concrete_smooth'
  | 'brick_masonry'
  | 'steel_structural'
  | 'plaster_interior'
  | 'tile_floor'
  | 'glass_architectural'
  | 'earth_excavation'
  | 'roof_metal'
  | 'wood_joinery';

export type ConstructionStage =
  | 'terrassement'
  | 'fondations'
  | 'gros_oeuvre'
  | 'toiture'
  | 'second_oeuvre'
  | 'finitions';

export type VarianceStatus5D =
  | 'completed_on_budget' // Terminé & conforme budget (Vert)
  | 'in_progress_ok'      // En cours dans les délais/coûts (Bleu/Ambre)
  | 'delayed'             // En retard par rapport au planning prévu (Orange)
  | 'over_budget'         // Dépassement budgétaire 5D (Rouge)
  | 'not_started';        // Non démarré (Gris)

export interface Opening3D {
  id: string;
  type: 'door' | 'window' | 'bay';
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

export interface Bim4D5DMetadata {
  ifcClass: string;          // ex: IfcWall, IfcSlab, IfcColumn, IfcSpace, IfcRoof
  ifcGlobalId: string;       // GUID IFC standard
  taskId?: string;           // ID de la tâche dans project.workspace.tasks
  taskTitle?: string;
  plannedStart: string;      // Début prévu (4D)
  plannedEnd: string;        // Fin prévue (4D)
  actualStart?: string;      // Début réel (4D)
  actualEnd?: string;        // Fin réelle (4D)
  plannedProgress: number;   // % théorique à la date d'inspection (4D)
  actualProgress: number;    // % réel constaté (4D)
  budgetLineId?: string;     // Ligne budgétaire liée (5D)
  budgetLineTitle?: string;
  plannedCostGNF: number;    // Coût budgété (PV / BAC)
  earnedValueGNF: number;    // Valeur acquise (EV = BAC * actualProgress%)
  actualCostGNF: number;     // Coût réel engagé/facturé (AC)
  varianceStatus: VarianceStatus5D;
}

export interface WallElement {
  id: string;
  label?: string;
  start: [number, number];
  end: [number, number];
  height: number;
  thickness: number;
  isExterior: boolean;
  material: MaterialPreset;
  stage: ConstructionStage;
  openings: Opening3D[];
  taskId?: string;
  progress: number;
  bim4d5d: Bim4D5DMetadata;
}

export interface RoomZone {
  id: string;
  name: string;
  category: 'bureau' | 'entrepot' | 'technique' | 'sanitaire' | 'circulation' | 'sejour' | 'chambre';
  polygon: [number, number][];
  floorMaterial: MaterialPreset;
  ceilingHeight: number;
  stage: ConstructionStage;
  progress: number;
  bim4d5d: Bim4D5DMetadata;
}

export interface StructuralColumn {
  id: string;
  position: [number, number];
  width: number;
  depth: number;
  height: number;
  material: MaterialPreset;
  progress: number;
  bim4d5d: Bim4D5DMetadata;
}

export interface Equipment3D {
  id: string;
  type: 'excavator' | 'crane' | 'loader' | 'truck' | 'mixer';
  label: string;
  position: [number, number, number];
  rotationY: number;
  activeStage: ConstructionStage;
}

export interface BuildingLevel {
  id: string;
  name: string;
  elevation: number;
  height: number;
  slabThickness: number;
  slabPolygon: [number, number][];
  slabProgress: number;
  slabBim4d5d: Bim4D5DMetadata;
  columns: StructuralColumn[];
  walls: WallElement[];
  rooms: RoomZone[];
}

export interface ConstructionProject3D {
  siteConfig?: any;
  id: string;
  projectName: string;
  location: string;
  inspectionDate: string;
  globalProgress: number;
  plannedProgressAtDate: number;
  budgetTotalGNF: number;
  earnedValueTotalGNF: number;
  actualCostTotalGNF: number;
  cpi: number; // Cost Performance Index (EV / AC)
  spi: number; // Schedule Performance Index (EV / PV)
  levels: BuildingLevel[];
  equipments: Equipment3D[];
}
