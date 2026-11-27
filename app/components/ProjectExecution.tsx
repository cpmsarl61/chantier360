"use client";
import React from 'react';
import { Entry, Project } from './project-types';
import { taskProgress, taskExecution } from './project-model.js';

type Props = {
  project: Project;
  compact?: boolean;
  busy?: boolean;
  editable?: boolean;
  onCommand: (task: Entry, action: 'START' | 'PAUSE' | 'RESUME' | 'FINISH') => void;
  onSubtask: (task: Entry) => void;
  onView: (task: Entry) => void;
  onEdit: (task: Entry) => void;
};

const STATUS_LABELS: Record<string, string> = {
  PLANNED: 'À démarrer',
  RUNNING: 'En cours',
  PAUSED: 'Suspendue',
  DONE: 'Terminée',
};

export default function ProjectExecution({
  project,
  compact = false,
  busy = false,
  editable = false,
  onCommand,
  onSubtask,
  onView,
  onEdit,
}: Props) {
  const tasks = (project.workspace?.tasks || []).filter((t) => t.state !== 'CANCELLED');
  const activeRun = tasks.filter((t) => taskExecution(t) === 'RUNNING');
  const displayList = compact ? (activeRun.length ? activeRun : tasks.slice(0, 5)) : tasks;

  if (!tasks.length) {
    return (
      <div className="pj-panel">
        <h3>Exécution des tâches</h3>
        <p className="pj-muted">Aucune tâche définie dans le planning.</p>
      </div>
    );
  }

  return (
    <div className="pj-panel pj-table-scroll">
      <div className="pj-section-head">
        <div>
          <h3>{compact ? 'Tâches en cours d’exécution' : 'Pilotage de l’exécution du planning'}</h3>
          <p className="pj-muted">
            Avancement physique global : <b>{project.summary?.progress ?? 0} %</b> · {activeRun.length} tâche(s) en cours
          </p>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Tâche / Phase</th>
            <th>Responsable</th>
            <th>Période prévue</th>
            <th>Avancement</th>
            <th>Exécution</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {displayList.map((t) => {
            const prog = taskProgress(project.workspace, t);
            const exec = taskExecution(t);
            const isActiveProject = project.status === 'ACTIVE' && !project.archived;
            const canCmd = isActiveProject && t.state === 'APPROVED' && ['CHEF', 'TECHNIQUE'].includes(project.role);

            return (
              <tr key={t.id}>
                <td>
                  {t.parentId && <span style={{ color: '#64748b', marginRight: 6 }}>↳</span>}
                  <button type="button" className="pj-link pj-row-title" onClick={() => onView(t)}>
                    {t.title}
                  </button>
                  {t.phase && <small>Lot / Phase : {t.phase}</small>}
                </td>
                <td>{t.responsible || '—'}</td>
                <td>{t.startDate} → {t.endDate}</td>
                <td><b>{prog} %</b></td>
                <td>
                  <span className={`pj-badge pj-${exec.toLowerCase()}`}>
                    {STATUS_LABELS[exec] || exec}
                  </span>
                </td>
                <td>
                  <div className="pj-row-actions">
                    <button type="button" className="pj-link" onClick={() => onView(t)}>Détail</button>
                    {editable && (
                      <button type="button" className="pj-link" disabled={busy} onClick={() => onEdit(t)}>
                        Modifier
                      </button>
                    )}
                    {canCmd && exec === 'PLANNED' && (
                      <button type="button" className="pj-link" disabled={busy} onClick={() => onCommand(t, 'START')}>
                        Démarrer
                      </button>
                    )}
                    {canCmd && exec === 'RUNNING' && (
                      <>
                        <button type="button" className="pj-link" disabled={busy} onClick={() => onCommand(t, 'PAUSE')}>
                          Suspendre
                        </button>
                        <button type="button" className="pj-link" disabled={busy} onClick={() => onCommand(t, 'FINISH')}>
                          Terminer
                        </button>
                      </>
                    )}
                    {canCmd && exec === 'PAUSED' && (
                      <button type="button" className="pj-link" disabled={busy} onClick={() => onCommand(t, 'RESUME')}>
                        Reprendre
                      </button>
                    )}
                    {editable && (
                      <button type="button" className="pj-link" disabled={busy} onClick={() => onSubtask(t)}>
                        + Sous-tâche
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
