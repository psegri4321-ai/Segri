# Estuda+ AI - Product Requirements

## Vision
Companheiro de estudos premium para alunos do **9º ano e ensino médio (14-18 anos)**, em português do Brasil. Inspirado em NotebookLM, mas adaptado para a rotina escolar (provas, simulados, recuperação, ENEM, vestibular).

## Stack
- **Frontend:** Expo Router (React Native), TypeScript, AsyncStorage, expo-image-picker, expo-document-picker, expo-haptics, @expo/vector-icons (Feather + MaterialCommunityIcons - sem emoji nas UI)
- **Backend:** FastAPI + Motor (MongoDB)
- **Auth:** JWT customizado (email/senha) com bcrypt
- **IA:** Claude Sonnet 4.5 via emergentintegrations (Universal Key) para chat / resumos / flashcards / quiz / mapa mental / plano de estudo / correção de redação
- **OCR:** GPT-4o-mini Vision via Emergent gateway (imagens → texto)
- **Transcrição:** Whisper-1 via Emergent gateway (áudio → texto)

## Implemented (v1)

### Auth & Onboarding
- Cadastro 5 passos: conta → série → objetivo → matérias (favoritas/difíceis) → estilo do tutor
- Login email/senha
- Persistência de sessão (AsyncStorage)
- Logout + exclusão de conta (apaga todos os dados do usuário)
- Edição de perfil (Settings)

### Dashboard (Home)
- Saudação personalizada
- XP, nível, streak (fogo)
- Card sugestão da IA (heurístico baseado em revisões atrasadas / próximas provas / matérias fracas)
- Tarefas de hoje
- Provas próximas (com contador de dias)
- Notebooks recentes
- Matérias fortes / fracas (acurácia média)
- Ações rápidas: novo notebook, prova, redação, progresso

### Notebooks
- Lista com busca, filtros por matéria (chips coloridos com contador) e status
- 4 status: Não iniciado / Estudando / Revisar / Dominado
- Criar / editar / excluir / duplicar notebook
- Detalhe em 3 abas: Estudo / Materiais / Prática

### Materiais
- Tipos: texto, imagem, PDF/áudio, link
- Image picker → upload base64 → OCR automático (GPT-4o Vision)
- Document picker (PDF/áudio) → upload → transcrição (Whisper) para áudio
- Texto/link manuais
- Lista com preview do conteúdo extraído

### IA do notebook (Ações rápidas)
- "Resumir isso" → gera resumo (markdown)
- "Explicar fácil" → linguagem acessível
- "Estilo ENEM" → conexão com competências/exemplos
- "Criar flashcards" → 8 cards JSON
- "Criar quiz" → 5 questões múltipla escolha
- "Mapa mental" → markdown indentado
- Resultados salvos como notes/flashcards/quizzes na DB

### Flashcards + Repetição espaçada
- Player imersivo (front → flip → back)
- 4 ratings: Não sei (4h) / Quase (1d) / Acertei (3d × streak) / Fácil (7d × streak)
- Mastery score (0-100), consecutive_correct, next_review_at
- XP por revisão (2-8 pontos)
- Haptic feedback

### Quizzes
- Player com progresso, A/B/C/D, confirmação
- Resultado: acurácia, score, revisão por questão (correta/errada + explicação)
- Quiz attempts salvos para analytics
- XP: 20 + 2 por acerto

### Provas e Trabalhos (/exams)
- 7 tipos: prova, simulado, trabalho, apresentação, redação, recuperação, lista
- 5 status: não comecei → estudando → pronto → entregue → feito
- Contador de dias até a prova
- "Gerar plano de estudo" automático via IA (cria blocos no calendário)

### Plano de estudo (/(tabs)/plan)
- Lista agrupada por dia
- 8 tipos de atividade (ler, exercícios, flashcards, quiz, revisão, redação, simulado, trabalho)
- "Gerar com IA" - cria semana baseada em perfil + provas próximas + matérias fracas
- Adicionar manual (modal completo)
- Marcar concluído (+30 XP), excluir

### Mentor Escolar AI
- Chat dedicado (tab Mentor) + FAB flutuante em todo app
- Contexto enriquecido: série, objetivo, matérias, notebooks, provas, flashcards atrasados, últimos quizzes
- Estilo do tutor configurável (Direto / Paciente / Socrático / Motivador / Simples)
- Conversa persistida em mentor_conversations / mentor_messages
- Sugestões iniciais (chips clicáveis)

### Redação
- Lista + criação com sugestões de temas ENEM
- Editor estruturado: introdução / desenvolvimento / conclusão / repertório
- Checklist de critérios (tese, argumentos, coesão, intervenção, ortografia, conclusão)
- Correção por IA (competências, nota total, pontos fortes/fracos, sugestões)
- Tips de repertório (jornalismo, filósofos, dados, filmes, história)

### Revisões (/reviews)
- Resumo: atrasadas, hoje, dominadas, futuras, total
- Agrupamento por notebook com contador
- Atalho direto para o player de flashcards

### Progresso (/progress)
- XP, streak, flashcards total/dominados, quizzes, blocos feitos
- Acurácia por matéria (barras coloridas)
- Estado vazio útil quando não há quizzes

### Gamificação
- XP por ação: notebook +10, flashcard manual +5, revisão +2-8, quiz +20-30, bloco +30
- Nível = XP / 100 + 1
- Streak diário (last_active_date)

### Configurações
- Editar perfil completo (nome, escola, série, objetivo, horas, estilo)
- Tema: Claro / Escuro / Automático (sistema) - persistido
- Privacidade: dados isolados por usuário
- Excluir conta + todos os dados

## Backend Endpoints (resumo)

```
POST   /api/auth/signup
POST   /api/auth/login
GET    /api/auth/me
PATCH  /api/auth/me
DELETE /api/auth/me

GET    /api/subjects
POST   /api/subjects
PATCH  /api/subjects/:id
DELETE /api/subjects/:id

GET    /api/notebooks (filters: subject_id, status, q, tag)
GET    /api/notebooks/counts
GET    /api/notebooks/:id (full bundle: files, notes, flashcards, quizzes)
POST   /api/notebooks
PATCH  /api/notebooks/:id
DELETE /api/notebooks/:id (soft)
POST   /api/notebooks/:id/duplicate

POST   /api/source-files (text/image/audio/pdf/link with base64)
DELETE /api/source-files/:id
POST   /api/source-files/:id/ocr
POST   /api/source-files/:id/transcribe

POST   /api/notes
DELETE /api/notes/:id

POST   /api/ai/summary | /api/ai/explain | /api/ai/mind-map | /api/ai/flashcards | /api/ai/quiz

GET    /api/flashcards (filters: notebook_id, due_only)
POST   /api/flashcards
DELETE /api/flashcards/:id
POST   /api/flashcards/:id/review

GET    /api/reviews/summary

GET    /api/quizzes/:id
POST   /api/quizzes (manual)
DELETE /api/quizzes/:id
POST   /api/quiz-attempts
GET    /api/quiz-attempts

GET    /api/exams
POST   /api/exams
PATCH  /api/exams/:id
DELETE /api/exams/:id
POST   /api/exams/:id/auto-plan

GET    /api/study-blocks
POST   /api/study-blocks
PATCH  /api/study-blocks/:id
DELETE /api/study-blocks/:id
POST   /api/study-blocks/:id/complete
POST   /api/study-blocks/generate-week

GET    /api/mentor/conversations
GET    /api/mentor/conversations/:id
POST   /api/mentor/message
DELETE /api/mentor/conversations/:id

GET    /api/essays
POST   /api/essays
GET    /api/essays/:id
PATCH  /api/essays/:id
DELETE /api/essays/:id
POST   /api/essays/:id/correct

GET    /api/dashboard
GET    /api/analytics
```

## Privacy / Safety
- Sem chat público entre alunos
- Sem ranking público (XP/nível são individuais)
- Dados isolados por user_id em todas as queries
- Excluir conta apaga tudo
- Apenas dados estritamente necessários

## Future enhancements (não implementados na v1)
- Boss Battle (simulado mega-semanal) — UI placeholder, lógica pode reutilizar quizzes
- Badges/Conquistas formais (XP/streak já visíveis)
- Banco oficial de questões ENEM
- Compartilhamento opcional de progresso para responsáveis
- Mapa mental com diagrama visual (atualmente texto markdown)
