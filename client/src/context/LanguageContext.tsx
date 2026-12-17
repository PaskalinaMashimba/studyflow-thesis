import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

export type Lang = 'en' | 'pl';

const STORAGE_KEY = 'studyflow_lang';

const TRANSLATIONS = {
  en: {
    // Brand & Auth
    appSubtitle: 'Personal study workspace',
    signIn: 'Sign In',
    createAccount: 'Create Account',
    fullName: 'Full name',
    yourName: 'Your name',
    email: 'Email',
    password: 'Password',
    passwordMin: 'At least 8 characters',
    pleaseWait: 'Please wait…',
    studentDemo: 'Student Demo',
    adminDemo: 'Admin Demo',
    showPassword: 'Show password',
    hidePassword: 'Hide password',

    // Sidebar & Navigation
    newSubject: 'New Subject',
    newMaterial: 'New Material',
    mySubjects: 'My Subjects',
    allSubjects: 'All Subjects',
    materials: 'Materials',
    allProgress: 'All Progress',
    studyTogether: 'Study Together',
    admin: 'Admin',
    signOut: 'Sign Out',
    findSubject: 'Find subject…',
    language: 'Language',

    // Dashboard (My Subjects)
    noSubjectsYet: 'No subjects yet. Click + New Subject to start.',
    addSubjectTitle: 'Add a Subject',
    subjectName: 'Subject name',
    subjectCode: 'Code (optional)',
    semester: 'Semester / Group (optional)',
    shortNote: 'Short note (optional)',
    saveSubject: 'Save Subject',
    cancel: 'Cancel',
    materialsCount: 'materials',
    quizzesCount: 'quizzes',
    avgScore: 'avg',
    openSubject: 'Open',

    // Subject Workspace Tabs & Actions
    tabMaterials: 'Materials',
    tabStudyPlan: 'Study Plan',
    tabQuizzes: 'Quizzes',
    tabProgress: 'Progress',
    tabCareerAi: 'Career & AI',
    askAi: 'Ask AI',
    uploadMaterial: 'Upload Material',
    addMaterial: 'Add Material',
    rebuildPlan: 'Rebuild Plan',
    rebuilding: 'Rebuilding…',
    stepsCompleted: 'steps completed',
    level: 'Level',
    simpleGuideHeading: 'Simple Guide & Key Points',
    practiceQuiz: 'Practice Quiz',
    askAiFollowUp: 'Ask AI Follow-Up',
    quizShort: 'Quiz',
    toStudy: 'To Study',
    mastered: 'Mastered',
    stepLabel: 'STEP',
    noPlanYet: 'Upload a lecture PDF or note in Materials to generate your step-by-step study plan.',
    goToMaterials: 'Go to Materials',
    careerTeaser: 'Wondering why this subject matters in the AI era?',
    viewCareerOutlook: 'View Career & AI Outlook',

    // Career & AI Tab
    careerTitle: 'Relevance & Career Outlook in the Age of AI',
    countryLabel: 'Job market / Country',
    whyItMatters: 'Why This Subject Still Matters',
    howAiUsed: 'How AI Is Used in This Field Today',
    whatToFocus: 'What to Focus On for Employment',
    targetRoles: 'Target Roles',
    humanEdge: 'Human Skills AI Cannot Replace',
    marketSnapshot: 'Country Market Snapshot',
    loadingCareer: 'Loading career outlook…',

    // Materials & Material Detail
    allMaterialsTitle: 'All Materials',
    allMaterialsSubtitle: 'Upload lecture PDFs or study notes into any subject.',
    tabSummary: 'Summary',
    tabOriginalText: 'Original Text',
    generateSummary: 'Generate Summary',
    regenerate: 'Regenerate',
    generateQuiz: 'Generate Quiz',
    keyConcepts: 'Key Concepts',
    keyPoints: 'Key Points',
    startQuiz: 'Start',
    deleteLabel: 'Delete',
    questionsLabel: 'Questions',

    // Ask AI Drawer
    askAiSubtitle: 'Ask any follow-up question about your notes.',
    askPlaceholder: 'Ask about your notes…',
    quickPrompt1: 'What should I focus on next?',
    quickPrompt2: 'Explain the main idea simply',
    quickPrompt3: 'Give me a practical example',
    thinking: 'Thinking…',
    sourceLabel: 'Source',

    // Progress, Challenges, Admin
    progressTitle: 'All Progress',
    progressSubtitle: 'Track scores, weak topics, and subject mastery over time.',
    exportJson: 'Export JSON',
    studyTogetherTitle: 'Study Together',
    studyTogetherSubtitle: 'Practice with classmates using share codes without sharing private files.',
    adminTitle: 'System Administration',
    adminSubtitle: 'User accounts and platform overview.',
    privacyAdminBadge: 'Privacy-Preserving Admin Mode',
    securityAuditTitle: 'Recent Security Audit Log',
    userAccountsTitle: 'User Accounts',

    // Mastery Levels
    beginner: 'Beginner',
    medium: 'Medium',
    expert: 'Expert',
  },
  pl: {
    // Brand & Auth
    appSubtitle: 'Osobista przestrzeń do nauki',
    signIn: 'Zaloguj się',
    createAccount: 'Utwórz konto',
    fullName: 'Imię i nazwisko',
    yourName: 'Twoje imię i nazwisko',
    email: 'E-mail',
    password: 'Hasło',
    passwordMin: 'Minimum 8 znaków',
    pleaseWait: 'Chwileczkę…',
    studentDemo: 'Demo studenta',
    adminDemo: 'Demo admina',
    showPassword: 'Pokaż hasło',
    hidePassword: 'Ukryj hasło',

    // Sidebar & Navigation
    newSubject: 'Nowy przedmiot',
    newMaterial: 'Nowy materiał',
    mySubjects: 'Moje przedmioty',
    allSubjects: 'Wszystkie przedmioty',
    materials: 'Materiały',
    allProgress: 'Cały postęp',
    studyTogether: 'Nauka razem',
    admin: 'Admin',
    signOut: 'Wyloguj się',
    findSubject: 'Szukaj przedmiotu…',
    language: 'Język',

    // Dashboard (My Subjects)
    noSubjectsYet: 'Brak przedmiotów. Kliknij + Nowy przedmiot, aby zacząć.',
    addSubjectTitle: 'Dodaj przedmiot',
    subjectName: 'Nazwa przedmiotu',
    subjectCode: 'Kod (opcjonalnie)',
    semester: 'Semestr / Grupa (opcjonalnie)',
    shortNote: 'Krótki opis (opcjonalnie)',
    saveSubject: 'Zapisz przedmiot',
    cancel: 'Anuluj',
    materialsCount: 'materiałów',
    quizzesCount: 'quizów',
    avgScore: 'śr.',
    openSubject: 'Otwórz',

    // Subject Workspace Tabs & Actions
    tabMaterials: 'Materiały',
    tabStudyPlan: 'Plan nauki',
    tabQuizzes: 'Quizy',
    tabProgress: 'Postęp',
    tabCareerAi: 'Kariera i AI',
    askAi: 'Zapytaj AI',
    uploadMaterial: 'Dodaj materiał',
    addMaterial: 'Dodaj materiał',
    rebuildPlan: 'Odbuduj plan',
    rebuilding: 'Odbudowywanie…',
    stepsCompleted: 'ukończonych kroków',
    level: 'Poziom',
    simpleGuideHeading: 'Uproszczony przewodnik i kluczowe punkty',
    practiceQuiz: 'Quiz praktyczny',
    askAiFollowUp: 'Dopytaj AI',
    quizShort: 'Quiz',
    toStudy: 'Do nauki',
    mastered: 'Opanowane',
    stepLabel: 'KROK',
    noPlanYet: 'Dodaj wykład PDF lub notatki w zakładce Materiały, aby utworzyć plan nauki krok po kroku.',
    goToMaterials: 'Przejdź do Materiałów',
    careerTeaser: 'Zastanawiasz się, czy ten przedmiot ma znaczenie w erze AI?',
    viewCareerOutlook: 'Zobacz Karierę i AI',

    // Career & AI Tab
    careerTitle: 'Znaczenie przedmiotu i kariera w erze AI',
    countryLabel: 'Rynek pracy / Kraj',
    whyItMatters: 'Dlaczego ten przedmiot nadal ma znaczenie',
    howAiUsed: 'Jak AI jest dziś używane w tej dziedzinie',
    whatToFocus: 'Na czym się skupić pod kątem zatrudnienia',
    targetRoles: 'Przykładowe stanowiska',
    humanEdge: 'Ludzkie umiejętności, których AI nie zastąpi',
    marketSnapshot: 'Specyfika rynku pracy w kraju',
    loadingCareer: 'Ładowanie analizy kariery…',

    // Materials & Material Detail
    allMaterialsTitle: 'Wszystkie materiały',
    allMaterialsSubtitle: 'Wgrywaj prezentacje PDF lub własne notatki do dowolnego przedmiotu.',
    tabSummary: 'Podsumowanie',
    tabOriginalText: 'Oryginalny tekst',
    generateSummary: 'Generuj podsumowanie',
    regenerate: 'Odśwież',
    generateQuiz: 'Generuj quiz',
    keyConcepts: 'Kluczowe pojęcia',
    keyPoints: 'Kluczowe punkty',
    startQuiz: 'Rozpocznij',
    deleteLabel: 'Usuń',
    questionsLabel: 'Pytań',

    // Ask AI Drawer
    askAiSubtitle: 'Zadaj dowolne pytanie o swoje notatki.',
    askPlaceholder: 'Zapytaj o swoje notatki…',
    quickPrompt1: 'Na czym skupić się w następnej kolejności?',
    quickPrompt2: 'Wyjaśnij główne pojęcie prostym językiem',
    quickPrompt3: 'Podaj praktyczny przykład',
    thinking: 'Myślę…',
    sourceLabel: 'Źródło',

    // Progress, Challenges, Admin
    progressTitle: 'Cały postęp',
    progressSubtitle: 'Śledź wyniki, słabsze tematy i poziom opanowania przedmiotów.',
    exportJson: 'Eksportuj JSON',
    studyTogetherTitle: 'Nauka razem',
    studyTogetherSubtitle: 'Ćwicz ze znajomymi za pomocą kodów zaproszeń bez udostępniania prywatnych plików.',
    adminTitle: 'Administracja systemu',
    adminSubtitle: 'Konta użytkowników i przegląd platformy.',
    privacyAdminBadge: 'Tryb prywatności administratora',
    securityAuditTitle: 'Ostatnie zdarzenia bezpieczeństwa (Audit Log)',
    userAccountsTitle: 'Konta użytkowników',

    // Mastery Levels
    beginner: 'Początkujący',
    medium: 'Średniozaawansowany',
    expert: 'Ekspert',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.en;

interface LanguageContextValue {
  lang: Lang;
  setLang: (next: Lang) => void;
  t: (key: TranslationKey) => string;
  formatLevel: (level: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'pl' ? 'pl' : 'en';
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = (next: Lang) => setLangState(next);
  const t = (key: TranslationKey) => TRANSLATIONS[lang][key];

  const formatLevel = (level: string) => {
    const low = level.toLowerCase();
    if (low === 'beginner') return TRANSLATIONS[lang].beginner;
    if (low === 'medium') return TRANSLATIONS[lang].medium;
    if (low === 'expert') return TRANSLATIONS[lang].expert;
    return level;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, formatLevel }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
