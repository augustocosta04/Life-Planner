import React, { useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Circle,
  GraduationCap,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  PlannerState,
  ProjectItem,
  ReadingItem,
  StudyAssessment,
  StudyCourse,
  TaskItem,
} from '../types/planner';
import { formatDateShortPT, getYearFromISO } from '../utils/dates2027';
import { createId } from '../utils/id';

interface ProjectsViewProps {
  state: PlannerState;
  onAddProject: (p: Omit<ProjectItem, 'id'>) => void;
  onUpdateProject: (id: string, patch: Partial<ProjectItem>) => void;
  onDeleteProject: (id: string) => void;
  onAddTask: (task: Omit<TaskItem, 'id'>) => void;
  onToggleTask: (id: string) => void;
  onAddReading: (r: Omit<ReadingItem, 'id'>) => void;
  onUpdateReading: (id: string, patch: Partial<ReadingItem>) => void;
  onDeleteReading: (id: string) => void;
  onAddStudyCourse: (c: Omit<StudyCourse, 'id'>) => void;
  onUpdateStudyCourse: (id: string, patch: Partial<StudyCourse>) => void;
  onDeleteStudyCourse: (id: string) => void;
}

function calcCourseAverage(assessments: StudyAssessment[]): number | null {
  const graded = assessments.filter((a) => typeof a.grade === 'number');
  if (graded.length === 0) return null;
  const totalWeight = graded.reduce((acc, a) => acc + (a.weight > 0 ? a.weight : 0), 0);
  if (totalWeight > 0) {
    const weighted = graded.reduce(
      (acc, a) => acc + (a.grade ?? 0) * (a.weight > 0 ? a.weight : 0),
      0
    );
    return Number((weighted / totalWeight).toFixed(1));
  }
  const simple = graded.reduce((acc, a) => acc + (a.grade ?? 0), 0) / graded.length;
  return Number(simple.toFixed(1));
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  state,
  onAddProject,
  onUpdateProject,
  onDeleteProject,
  onAddTask,
  onToggleTask,
  onAddReading,
  onUpdateReading,
  onDeleteReading,
  onAddStudyCourse,
  onUpdateStudyCourse,
  onDeleteStudyCourse,
}) => {
  const [subTab, setSubTab] = useState<'studies' | 'projects' | 'readings'>('studies');

  const activeYear = getYearFromISO(state.selectedDate);
  const [projTitle, setProjTitle] = useState('');
  const [projArea, setProjArea] = useState<ProjectItem['area']>('Carreira');
  const [projNext, setProjNext] = useState('');
  const [projGoalId, setProjGoalId] = useState('');
  const [showArchivedProjects, setShowArchivedProjects] = useState(false);
  const [inlineTaskByProject, setInlineTaskByProject] = useState<Record<string, string>>({});

  const [readTitle, setReadTitle] = useState('');
  const [readAuthor, setReadAuthor] = useState('');
  const [readKind, setReadKind] = useState<ReadingItem['kind']>('Livro');

  // Faculdade / Semestre
  const [courseName, setCourseName] = useState('');
  const [courseEcts, setCourseEcts] = useState(6);
  const [courseSemester, setCourseSemester] = useState('2027.1 (Fev–Jul)');
  const [asmDrafts, setAsmDrafts] = useState<
    Record<string, { title: string; date: string; weight: string; createTask: boolean }>
  >({});

  const activeGoals = state.goals.filter((g) => !g.archived && g.year === activeYear);
  const archivedProjectsCount = state.projects.filter((p) => p.archived).length;
  const visibleProjects = state.projects.filter((p) =>
    showArchivedProjects ? true : !p.archived
  );

  const totalEcts = state.studyCourses.reduce((acc, c) => acc + c.ects, 0);
  const completedEcts = state.studyCourses
    .filter((c) => c.status === 'done')
    .reduce((acc, c) => acc + c.ects, 0);

  const handleAddCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseName.trim()) return;
    onAddStudyCourse({
      name: courseName.trim(),
      ects: Math.max(0, Number(courseEcts) || 0),
      semester: courseSemester.trim() || '2027.1 (Fev–Jul)',
      status: 'active',
      assessments: [],
    });
    setCourseName('');
  };

  const getAsmDraft = (courseId: string) =>
    asmDrafts[courseId] || {
      title: '',
      date: state.selectedDate,
      weight: '30',
      createTask: true,
    };

  const handleAddAssessment = (course: StudyCourse) => {
    const draft = getAsmDraft(course.id);
    if (!draft.title.trim()) return;
    const newAsm: StudyAssessment = {
      id: createId('asm'),
      title: draft.title.trim(),
      date: draft.date || state.selectedDate,
      weight: Math.min(100, Math.max(0, Number(draft.weight) || 0)),
      done: false,
    };
    onUpdateStudyCourse(course.id, {
      assessments: [...course.assessments, newAsm],
    });
    if (draft.createTask) {
      onAddTask({
        title: `[${course.name}] ${newAsm.title}`,
        date: newAsm.date,
        priority: 'high',
        done: false,
        category: 'Faculdade',
        studyCourseId: course.id,
      });
    }
    setAsmDrafts((prev) => ({
      ...prev,
      [course.id]: { ...draft, title: '' },
    }));
  };

  const handleUpdateAssessment = (
    course: StudyCourse,
    asmId: string,
    patch: Partial<StudyAssessment>
  ) => {
    onUpdateStudyCourse(course.id, {
      assessments: course.assessments.map((a) => (a.id === asmId ? { ...a, ...patch } : a)),
    });
  };

  const handleDeleteAssessment = (course: StudyCourse, asmId: string) => {
    onUpdateStudyCourse(course.id, {
      assessments: course.assessments.filter((a) => a.id !== asmId),
    });
  };

  const handleAddProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projTitle.trim()) return;
    onAddProject({
      title: projTitle.trim(),
      area: projArea,
      status: 'active',
      nextStep: projNext.trim() || 'Definir próximo passo',
      progress: 0,
      goalId: projGoalId || undefined,
    });
    setProjTitle('');
    setProjNext('');
    setProjGoalId('');
  };

  const handleAddReading = (e: React.FormEvent) => {
    e.preventDefault();
    if (!readTitle.trim()) return;
    onAddReading({
      title: readTitle.trim(),
      authorOrSource: readAuthor.trim() || 'Autor / Plataforma',
      kind: readKind,
      status: 'want',
      progress: 0,
    });
    setReadTitle('');
    setReadAuthor('');
  };

  const handleAddProjectTask = (projectId: string) => {
    const title = (inlineTaskByProject[projectId] || '').trim();
    if (!title) return;
    onAddTask({
      title,
      date: state.selectedDate,
      priority: 'medium',
      done: false,
      projectId,
    });
    setInlineTaskByProject((prev) => ({ ...prev, [projectId]: '' }));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Sub-navegação */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <button
          className={`btn btn-sm ${subTab === 'studies' ? 'btn-primary' : ''}`}
          onClick={() => setSubTab('studies')}
        >
          <GraduationCap size={15} /> Faculdade & Semestre ({state.studyCourses.length})
        </button>
        <button
          className={`btn btn-sm ${subTab === 'projects' ? 'btn-primary' : ''}`}
          onClick={() => setSubTab('projects')}
        >
          <Briefcase size={15} /> Projetos & Carreira ({visibleProjects.length})
        </button>
        <button
          className={`btn btn-sm ${subTab === 'readings' ? 'btn-primary' : ''}`}
          onClick={() => setSubTab('readings')}
        >
          <BookOpen size={15} /> Livros & Cursos ({state.readings.length})
        </button>
      </div>

      {/* ABA 1: FACULDADE / SEMESTRE */}
      {subTab === 'studies' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div className="grid-3">
            <div className="card">
              <div className="stat-label">Cadeiras / Disciplinas</div>
              <div className="stat-value">{state.studyCourses.length}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                {state.studyCourses.filter((c) => c.status === 'done').length} concluídas
              </div>
            </div>
            <div className="card">
              <div className="stat-label">ECTS do Semestre</div>
              <div className="stat-value">
                {completedEcts}/{totalEcts}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                Créditos concluídos / inscritos
              </div>
            </div>
            <div className="card">
              <div className="stat-label">Avaliações Pendentes</div>
              <div className="stat-value">
                {state.studyCourses.reduce(
                  (acc, c) => acc + c.assessments.filter((a) => !a.done).length,
                  0
                )}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                Provas, trabalhos e entregas
              </div>
            </div>
          </div>

          <form
            onSubmit={handleAddCourse}
            className="card"
            style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}
          >
            <input
              className="input"
              style={{ flex: '2 1 220px' }}
              placeholder="Nome da disciplina / cadeira (ex: Projeto Final, IA)..."
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
            />
            <input
              className="input"
              style={{ flex: '1 1 160px' }}
              placeholder="Semestre"
              value={courseSemester}
              onChange={(e) => setCourseSemester(e.target.value)}
            />
            <input
              type="number"
              className="input"
              style={{ flex: '0 1 100px' }}
              min={0}
              max={60}
              placeholder="ECTS"
              value={courseEcts}
              onChange={(e) => setCourseEcts(Number(e.target.value))}
            />
            <button type="submit" className="btn btn-primary">
              <Plus size={15} /> Cadeira
            </button>
          </form>

          {state.studyCourses.length === 0 ? (
            <div className="card" style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              Adicione as disciplinas do seu último semestre (Fev–Jul 2027) acima. As avaliações
              criadas aqui podem ir direto para o seu Planejamento!
            </div>
          ) : (
            <div className="grid-2">
              {state.studyCourses.map((course) => {
                const avg = calcCourseAverage(course.assessments);
                const draft = getAsmDraft(course.id);
                return (
                  <div key={course.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: '8px',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '15px' }}>{course.name}</div>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
                          <span className="badge">{course.semester}</span>
                          <span className="badge badge-accent">{course.ects} ECTS</span>
                          {avg !== null && (
                            <span className={`badge ${avg >= 9.5 ? 'badge-success' : 'badge-danger'}`}>
                              Média: {avg}/20
                            </span>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <select
                          className="select"
                          style={{ width: 'auto', padding: '4px 8px', fontSize: '12px' }}
                          value={course.status}
                          onChange={(e) =>
                            onUpdateStudyCourse(course.id, {
                              status: e.target.value as 'active' | 'done',
                            })
                          }
                        >
                          <option value="active">Em curso</option>
                          <option value="done">Concluída</option>
                        </select>
                        <button
                          className="btn btn-sm btn-danger"
                          onClick={() => onDeleteStudyCourse(course.id)}
                          title="Excluir disciplina"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Lista de avaliações */}
                    <div className="list-stack">
                      {course.assessments.length === 0 ? (
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                          Sem avaliações registradas.
                        </div>
                      ) : (
                        course.assessments
                          .slice()
                          .sort((a, b) => a.date.localeCompare(b.date))
                          .map((asm) => (
                            <div key={asm.id} className="list-row" style={{ padding: '8px 10px' }}>
                              <button
                                onClick={() =>
                                  handleUpdateAssessment(course, asm.id, { done: !asm.done })
                                }
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '8px',
                                  background: 'none',
                                  border: 'none',
                                  cursor: 'pointer',
                                  textAlign: 'left',
                                  flex: 1,
                                  padding: 0,
                                }}
                              >
                                {asm.done ? (
                                  <CheckCircle2 size={15} color="var(--success)" />
                                ) : (
                                  <Circle size={15} color="var(--text-secondary)" />
                                )}
                                <div>
                                  <div
                                    style={{
                                      fontSize: '13px',
                                      fontWeight: 600,
                                      textDecoration: asm.done ? 'line-through' : 'none',
                                    }}
                                  >
                                    {asm.title}
                                  </div>
                                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                                    {formatDateShortPT(asm.date)} • Peso {asm.weight}%
                                  </div>
                                </div>
                              </button>
                              <input
                                type="number"
                                step="0.1"
                                min={0}
                                max={20}
                                className="input"
                                style={{ width: '68px', padding: '4px 6px', fontSize: '12px' }}
                                placeholder="Nota"
                                title="Nota (0 a 20)"
                                value={asm.grade ?? ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  handleUpdateAssessment(course, asm.id, {
                                    grade: val === '' ? undefined : Number(val),
                                  });
                                }}
                              />
                              <button
                                className="btn btn-sm btn-danger"
                                style={{ padding: '4px' }}
                                onClick={() => handleDeleteAssessment(course, asm.id)}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          ))
                      )}
                    </div>

                    {/* Adicionar avaliação */}
                    <div
                      style={{
                        borderTop: '1px solid var(--border)',
                        paddingTop: '10px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <input
                          className="input"
                          style={{ flex: '2 1 130px', padding: '6px 8px', fontSize: '12px' }}
                          placeholder="Nova avaliação / entrega..."
                          value={draft.title}
                          onChange={(e) =>
                            setAsmDrafts((prev) => ({
                              ...prev,
                              [course.id]: { ...draft, title: e.target.value },
                            }))
                          }
                        />
                        <input
                          type="date"
                          className="input"
                          style={{ flex: '1 1 125px', padding: '6px 8px', fontSize: '12px' }}
                          value={draft.date}
                          onChange={(e) =>
                            setAsmDrafts((prev) => ({
                              ...prev,
                              [course.id]: { ...draft, date: e.target.value },
                            }))
                          }
                        />
                        <input
                          type="number"
                          className="input"
                          style={{ width: '68px', padding: '6px 8px', fontSize: '12px' }}
                          placeholder="Peso%"
                          value={draft.weight}
                          onChange={(e) =>
                            setAsmDrafts((prev) => ({
                              ...prev,
                              [course.id]: { ...draft, weight: e.target.value },
                            }))
                          }
                        />
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => handleAddAssessment(course)}
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '11.5px',
                          color: 'var(--text-secondary)',
                          cursor: 'pointer',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={draft.createTask}
                          onChange={(e) =>
                            setAsmDrafts((prev) => ({
                              ...prev,
                              [course.id]: { ...draft, createTask: e.target.checked },
                            }))
                          }
                        />
                        Adicionar automaticamente como tarefa no Planejamento
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ABA 2: PROJETOS & CARREIRA */}
      {subTab === 'projects' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <Briefcase size={16} color="var(--accent)" /> Projetos Ativos
            </div>
            {archivedProjectsCount > 0 && (
              <button
                className={`btn btn-sm ${showArchivedProjects ? 'btn-primary' : ''}`}
                onClick={() => setShowArchivedProjects((v) => !v)}
              >
                <Archive size={14} />
                {showArchivedProjects
                  ? 'Ocultar arquivados'
                  : `Arquivados (${archivedProjectsCount})`}
              </button>
            )}
          </div>

          <form
            onSubmit={handleAddProject}
            style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}
          >
            <input
              className="input"
              style={{ flex: '2 1 200px' }}
              placeholder="Nome do projeto..."
              value={projTitle}
              onChange={(e) => setProjTitle(e.target.value)}
            />
            <input
              className="input"
              style={{ flex: '2 1 200px' }}
              placeholder="Próximo passo..."
              value={projNext}
              onChange={(e) => setProjNext(e.target.value)}
            />
            <select
              className="select"
              style={{ flex: '0 1 130px' }}
              value={projArea}
              onChange={(e) => setProjArea(e.target.value as ProjectItem['area'])}
            >
              <option value="Carreira">Carreira</option>
              <option value="Estudos">Estudos</option>
              <option value="Pessoal">Pessoal</option>
              <option value="Negócios">Negócios</option>
            </select>
            {activeGoals.length > 0 && (
              <select
                className="select"
                style={{ flex: '1 1 160px' }}
                value={projGoalId}
                onChange={(e) => setProjGoalId(e.target.value)}
              >
                <option value="">Meta (opcional)</option>
                {activeGoals.map((g) => (
                  <option key={g.id} value={g.id}>
                    Meta: {g.title}
                  </option>
                ))}
              </select>
            )}
            <button type="submit" className="btn btn-primary">
              <Plus size={15} /> Projeto
            </button>
          </form>

          {visibleProjects.length === 0 ? (
            <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              Nenhum projeto ativo ainda. Crie seu primeiro projeto acima.
            </div>
          ) : (
            <div className="grid-2">
              {visibleProjects.map((p) => {
                const linkedGoal = state.goals.find((g) => g.id === p.goalId);
                const linkedTasks = state.tasks.filter((t) => t.projectId === p.id && !t.archived);
                return (
                  <div
                    key={p.id}
                    className="list-row"
                    style={{
                      flexDirection: 'column',
                      alignItems: 'stretch',
                      opacity: p.archived ? 0.65 : 1,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: '14px' }}>{p.title}</span>
                        <span className="badge">{p.area}</span>
                        {linkedGoal && <span className="badge badge-accent">{linkedGoal.title}</span>}
                      </div>
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <select
                          className="select"
                          style={{ width: 'auto', padding: '4px 8px', fontSize: '12px' }}
                          value={p.status}
                          onChange={(e) =>
                            onUpdateProject(p.id, {
                              status: e.target.value as ProjectItem['status'],
                            })
                          }
                        >
                          <option value="backlog">Backlog</option>
                          <option value="active">Em andamento</option>
                          <option value="done">Concluído</option>
                        </select>
                        <button
                          className="btn btn-sm"
                          title={p.archived ? 'Restaurar projeto' : 'Arquivar projeto'}
                          onClick={() => onUpdateProject(p.id, { archived: !p.archived })}
                        >
                          {p.archived ? <ArchiveRestore size={13} /> : <Archive size={13} />}
                        </button>
                        <button
                          className="btn btn-sm btn-danger"
                          title="Excluir projeto"
                          onClick={() => onDeleteProject(p.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                    <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                      Próximo passo: {p.nextStep}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={p.progress}
                        onChange={(e) => onUpdateProject(p.id, { progress: Number(e.target.value) })}
                        style={{ flex: 1 }}
                      />
                      <span className="badge badge-accent">{p.progress}%</span>
                    </div>

                    <div
                      style={{
                        marginTop: '6px',
                        paddingTop: '8px',
                        borderTop: '1px solid var(--border)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                      }}
                    >
                      <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                        Tarefas vinculadas ({linkedTasks.filter((t) => t.done).length}/{linkedTasks.length})
                      </div>
                      {linkedTasks.map((t) => (
                        <button
                          key={t.id}
                          onClick={() => onToggleTask(t.id)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            background: 'none',
                            border: 'none',
                            padding: '2px 0',
                            cursor: 'pointer',
                            textAlign: 'left',
                            fontSize: '12.5px',
                            color: t.done ? 'var(--text-secondary)' : 'var(--text)',
                            textDecoration: t.done ? 'line-through' : 'none',
                          }}
                        >
                          {t.done ? (
                            <CheckCircle2 size={14} color="var(--success)" />
                          ) : (
                            <Circle size={14} color="var(--text-secondary)" />
                          )}
                          <span>{t.title}</span>
                        </button>
                      ))}
                      <div style={{ display: 'flex', gap: '6px', marginTop: '2px' }}>
                        <input
                          className="input"
                          style={{ padding: '6px 9px', fontSize: '12px' }}
                          placeholder="Adicionar tarefa ligada a este projeto..."
                          value={inlineTaskByProject[p.id] || ''}
                          onChange={(e) =>
                            setInlineTaskByProject((prev) => ({
                              ...prev,
                              [p.id]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddProjectTask(p.id);
                            }
                          }}
                        />
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => handleAddProjectTask(p.id)}
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ABA 3: LIVROS & CURSOS */}
      {subTab === 'readings' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <BookOpen size={16} color="var(--accent)" /> Leituras & Estudos
            </div>
          </div>

          <form
            onSubmit={handleAddReading}
            style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}
          >
            <input
              className="input"
              style={{ flex: '2 1 200px' }}
              placeholder="Título do livro ou curso..."
              value={readTitle}
              onChange={(e) => setReadTitle(e.target.value)}
            />
            <input
              className="input"
              style={{ flex: '1 1 160px' }}
              placeholder="Autor / Plataforma..."
              value={readAuthor}
              onChange={(e) => setReadAuthor(e.target.value)}
            />
            <select
              className="select"
              style={{ flex: '0 1 110px' }}
              value={readKind}
              onChange={(e) => setReadKind(e.target.value as ReadingItem['kind'])}
            >
              <option value="Livro">Livro</option>
              <option value="Curso">Curso</option>
            </select>
            <button type="submit" className="btn btn-primary">
              <Plus size={15} /> Adicionar
            </button>
          </form>

          {state.readings.length === 0 ? (
            <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              Nenhum livro ou curso cadastrado ainda.
            </div>
          ) : (
            <div className="grid-2">
              {state.readings.map((r) => (
                <div
                  key={r.id}
                  className="list-row"
                  style={{ flexDirection: 'column', alignItems: 'stretch' }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '14px' }}>{r.title}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {r.kind} • {r.authorOrSource}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <select
                        className="select"
                        style={{ width: 'auto', padding: '4px 8px', fontSize: '12px' }}
                        value={r.status}
                        onChange={(e) =>
                          onUpdateReading(r.id, { status: e.target.value as ReadingItem['status'] })
                        }
                      >
                        <option value="want">Quero fazer</option>
                        <option value="reading">Em progresso</option>
                        <option value="done">Concluído</option>
                      </select>
                      <button
                        className="btn btn-sm btn-danger"
                        onClick={() => onDeleteReading(r.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={r.progress}
                      onChange={(e) => onUpdateReading(r.id, { progress: Number(e.target.value) })}
                      style={{ flex: 1 }}
                    />
                    <span className="badge badge-accent">{r.progress}%</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
