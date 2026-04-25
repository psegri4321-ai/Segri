export const GRADES = [
  { value: '9ano', label: '9º ano (Fundamental)' },
  { value: '1em', label: '1º ano - Ensino Médio' },
  { value: '2em', label: '2º ano - Ensino Médio' },
  { value: '3em', label: '3º ano - Ensino Médio' },
] as const;

export const GRADE_LABEL: Record<string, string> = {
  '9ano': '9º ano',
  '1em': '1º EM',
  '2em': '2º EM',
  '3em': '3º EM',
};

export const GOALS = [
  'Melhorar notas',
  'Passar de ano',
  'Recuperação',
  'ENEM',
  'Vestibular',
  'Organização pessoal',
];

export const TUTOR_STYLES = [
  { value: 'Direto', desc: 'Vai direto ao ponto, sem rodeios.' },
  { value: 'Professor paciente', desc: 'Explica com calma e detalhes.' },
  { value: 'Socrático', desc: 'Te faz pensar com perguntas.' },
  { value: 'Motivador', desc: 'Te energiza para estudar mais.' },
  { value: 'Explicação simples', desc: 'Usa exemplos do dia a dia.' },
];

export const NOTEBOOK_STATUS = [
  { value: 'nao_iniciado', label: 'Não iniciado', color: '#94A3B8' },
  { value: 'estudando', label: 'Estudando', color: '#3B82F6' },
  { value: 'revisar', label: 'Revisar', color: '#F97316' },
  { value: 'dominado', label: 'Dominado', color: '#22C55E' },
];

export const ACTIVITY_TYPES = [
  { value: 'ler', label: 'Ler conteúdo', icon: 'book-open' },
  { value: 'exercicios', label: 'Exercícios', icon: 'edit-2' },
  { value: 'flashcards', label: 'Flashcards', icon: 'layers' },
  { value: 'quiz', label: 'Quiz', icon: 'help-circle' },
  { value: 'revisao', label: 'Revisão', icon: 'refresh-cw' },
  { value: 'redacao', label: 'Redação', icon: 'pen-tool' },
  { value: 'simulado', label: 'Simulado', icon: 'award' },
  { value: 'trabalho', label: 'Trabalho', icon: 'folder' },
];

export const EXAM_TYPES = [
  { value: 'prova', label: 'Prova' },
  { value: 'simulado', label: 'Simulado' },
  { value: 'trabalho', label: 'Trabalho' },
  { value: 'apresentacao', label: 'Apresentação' },
  { value: 'redacao', label: 'Redação' },
  { value: 'recuperacao', label: 'Recuperação' },
  { value: 'lista', label: 'Lista de exercícios' },
];

export const EXAM_STATUS = [
  { value: 'nao_comecei', label: 'Não comecei', color: '#94A3B8' },
  { value: 'estudando', label: 'Estudando', color: '#3B82F6' },
  { value: 'pronto', label: 'Pronto', color: '#22C55E' },
  { value: 'entregue', label: 'Entregue', color: '#A855F7' },
  { value: 'feito', label: 'Feito', color: '#10B981' },
];

export const COMMON_SUBJECTS_9 = [
  'Matemática', 'Português', 'Redação', 'História', 'Geografia',
  'Ciências', 'Inglês', 'Artes', 'Educação Física',
];

export const COMMON_SUBJECTS_EM = [
  'Matemática', 'Português', 'Literatura', 'Redação', 'História',
  'Geografia', 'Biologia', 'Física', 'Química', 'Inglês',
  'Filosofia', 'Sociologia', 'Artes', 'Educação Física',
];
