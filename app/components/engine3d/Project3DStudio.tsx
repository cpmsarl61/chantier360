"use client";
import React, { useMemo, useRef, useState } from 'react';
import { Project, money } from '../project-types';
import { buildProject3DModel } from './geometry/projectAdapter';
import {
  parseIfcFileContent,
  exportProjectToIfcStep,
  ImportedIfcSummary,
} from './geometry/ifcExchange';
import { Chantier360Viewport } from './Chantier360Viewport';

export default function Project3DStudio({ project }: { project: Project }) {
  const [simulatedProgress, setSimulatedProgress] = useState<number | undefined>(undefined);
  const [ifcSummary, setIfcSummary] = useState<ImportedIfcSummary | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const model3D = useMemo(
    () => buildProject3DModel(project, simulatedProgress),
    [project, simulatedProgress]
  );

  const allRooms = model3D.levels.flatMap((l) => l.rooms);
  const allWalls = model3D.levels.flatMap((l) => l.walls);
  const allSlabs = model3D.levels.map((l) => ({
    id: l.id,
    label: l.name,
    progress: l.slabProgress,
    bim4d5d: l.slabBim4d5d,
  }));

  async function handleIfcImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const summary = await parseIfcFileContent(file);
    setIfcSummary(summary);
    e.target.value = '';
  }

  function handleIfcExport() {
    const ifcText = exportProjectToIfcStep(model3D);
    const blob = new Blob([ifcText], { type: 'application/x-step' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.replace(/[^a-zA-Z0-9_-]/g, '_')}-BIM-4D5D.ifc`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="pj-3d-studio-wrapper" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="pj-section-head">
        <div>
          <h3>Studio BIM Intégré 3D · 4D (Planning) · 5D (Coûts) — Chantier360</h3>
          <p>
            Architecture unifiée inspirée de <b>BEXEL Manager</b> et <b>Maxon</b> : liaison directe entre maquette 3D/IFC, tâches du planning et coûts réels en GNF.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".ifc"
            onChange={handleIfcImport}
            style={{ display: 'none' }}
          />
          <button
            type="button"
            className="pj-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            Importer maquette IFC (Revit / ArchiCAD)
          </button>
          <button
            type="button"
            className="pj-btn pj-primary"
            onClick={handleIfcExport}
          >
            Exporter IFC 4D/5D (BEXEL)
          </button>
        </div>
      </div>

      {ifcSummary && (
        <div className="pj-panel" style={{ borderLeft: '4px solid #3b82f6' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>Maquette IFC chargée : {ifcSummary.fileName} ({ifcSummary.schema})</strong>
            <button type="button" className="pj-link" onClick={() => setIfcSummary(null)}>Fermer</button>
          </div>
          <p className="pj-muted" style={{ marginTop: 4 }}>
            Composants détectés : <b>{ifcSummary.wallCount}</b> mur(s), <b>{ifcSummary.slabCount}</b> dalle(s),{' '}
            <b>{ifcSummary.columnCount}</b> poteau(x), <b>{ifcSummary.spaceCount}</b> pièce(s),{' '}
            <b>{ifcSummary.doorWindowCount}</b> ouverture(s).
          </p>
        </div>
      )}

      {/* Tableau de bord 4D / 5D (Valeur Acquise EVM style BEXEL Manager) */}
      <div className="pj-kpis">
        <div className="pj-kpi">
          <span>Avancement 4D (Réel vs Prévu)</span>
          <strong>{model3D.globalProgress} % <small style={{ fontWeight: 400 }}>/ {model3D.plannedProgressAtDate} %</small></strong>
          <small>Indice Délai (SPI) : <b>{model3D.spi}</b> {model3D.spi >= 1 ? '(Dans les temps)' : '(Retard)'}</small>
        </div>
        <div className="pj-kpi">
          <span>Budget 5D (BAC)</span>
          <strong>{money(model3D.budgetTotalGNF)}</strong>
          <small>Coût total budgété de la maquette</small>
        </div>
        <div className="pj-kpi">
          <span>Valeur Acquise 5D (EV)</span>
          <strong>{money(model3D.earnedValueTotalGNF)}</strong>
          <small>Valeur physique réellement produite</small>
        </div>
        <div className="pj-kpi">
          <span>Coût Réel 5D (AC)</span>
          <strong>{money(model3D.actualCostTotalGNF)}</strong>
          <small>Indice Coût (CPI) : <b>{model3D.cpi}</b> {model3D.cpi >= 1 ? '(Maîtrisé)' : '(Dépassement)'}</small>
        </div>
      </div>

      <Chantier360Viewport
        project3D={model3D}
        simulatedProgress={simulatedProgress}
        onSimulatedProgressChange={setSimulatedProgress}
      />

      {/* Matrice 3D / 4D / 5D composant par composant (style BEXEL Manager) */}
      <div className="pj-panel">
        <h4>Matrice BIM 4D/5D par composant — Comparaison Prévu vs Réel</h4>
        <p className="pj-muted">
          Chaque ouvrage (dalles, murs extérieurs, cloisons, pièces intérieures) est lié à sa tâche 4D et sa ligne budgétaire 5D.
        </p>
        <div className="pj-table-scroll">
          <table>
            <thead>
              <tr>
                <th>Composant / Espace BIM</th>
                <th>Classe IFC</th>
                <th>4D Prévu vs Réel</th>
                <th>5D Budget (BAC)</th>
                <th>5D Valeur Acquise (EV)</th>
                <th>5D Coût Réel (AC)</th>
                <th>Statut 4D/5D</th>
              </tr>
            </thead>
            <tbody>
              {[
                ...allSlabs.map((s) => ({ id: s.id, name: s.label, meta: s.bim4d5d })),
                ...allWalls.map((w) => ({ id: w.id, name: w.label || w.id, meta: w.bim4d5d })),
                ...allRooms.map((r) => ({ id: r.id, name: `Pièce : ${r.name}`, meta: r.bim4d5d })),
              ].map((item) => {
                const statusMap: Record<string, [string, string]> = {
                  completed_on_budget: ['Achevé conforme', '#16a34a'],
                  in_progress_ok: ['En cours conforme', '#2563eb'],
                  delayed: ['Retard 4D', '#d97706'],
                  over_budget: ['Dépassement 5D', '#dc2626'],
                  not_started: ['Non démarré', '#64748b'],
                };
                const [statusLabel, statusColor] = statusMap[item.meta.varianceStatus] || ['En cours', '#2563eb'];

                return (
                  <tr key={item.id}>
                    <td><strong>{item.name}</strong><small>{item.meta.taskTitle}</small></td>
                    <td><code>{item.meta.ifcClass}</code></td>
                    <td>
                      Prévu : {item.meta.plannedProgress}% · <b>Réel : {item.meta.actualProgress}%</b>
                    </td>
                    <td>{money(item.meta.plannedCostGNF)}</td>
                    <td>{money(item.meta.earnedValueGNF)}</td>
                    <td><b>{money(item.meta.actualCostGNF)}</b></td>
                    <td>
                      <span
                        style={{
                          color: '#fff',
                          background: statusColor,
                          padding: '2px 8px',
                          borderRadius: '999px',
                          fontSize: '11px',
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {statusLabel}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
