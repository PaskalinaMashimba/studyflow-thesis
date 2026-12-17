import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { env } from '../config/env.js';
import { executeWithSchemaValidationAndRetry } from './aiProvider.js';

export type SupportedCountry =
  | 'Poland'
  | 'Germany'
  | 'United Kingdom'
  | 'United States'
  | 'Netherlands'
  | 'Tanzania'
  | 'European Union';

export type SupportedLang = 'en' | 'pl';

export const SUPPORTED_COUNTRIES: SupportedCountry[] = [
  'Poland',
  'Germany',
  'United Kingdom',
  'United States',
  'Netherlands',
  'Tanzania',
  'European Union',
];

export const careerInsightSchema = z.object({
  relevanceSummary: z.string().min(20),
  howAiIsUsed: z.array(z.string().min(10)).min(3).max(5),
  employmentFocus: z.array(z.string().min(10)).min(3).max(5),
  targetRoles: z.array(z.string().min(2)).min(3).max(6),
  humanEdgeSkills: z.array(z.string().min(6)).min(3).max(4),
  countryHubNote: z.string().min(15),
  motivationTip: z.string().min(15),
});

export type CareerInsightOutput = z.infer<typeof careerInsightSchema>;

type DomainKey = 'databases' | 'os' | 'networks' | 'software' | 'ai_data' | 'math' | 'business' | 'general';

function detectDomain(text: string): DomainKey {
  const s = text.toLowerCase();
  if (/(database|sql|postgres|b-tree|normaliz|acid|mvcc|bazy danych|relacyjn)/.test(s)) return 'databases';
  if (/(operating system|kernel|schedul|deadlock|virtual memory|thread|process|systemy operacyj)/.test(s)) return 'os';
  if (/(network|tcp|udp|http|tls|cyber|security|routing|dns|sieci komputer|bezpiecze)/.test(s)) return 'networks';
  if (/(machine learning|deep learning|neural|data science|artificial intelligence|nlp|llm|uczenie maszynow)/.test(s)) return 'ai_data';
  if (/(software|algorithm|data structure|web|react|java|python|c\+\+|oop|programow|algorytm|inżynieria oprogram)/.test(s)) return 'software';
  if (/(math|calculus|linear algebra|probability|statistic|matematyk|statystyk|algebr)/.test(s)) return 'math';
  if (/(business|econom|finance|marketing|management|account|ekonom|zarządzan|finans)/.test(s)) return 'business';
  return 'general';
}

const COUNTRY_CONTEXT: Record<SupportedCountry, { en: string; pl: string }> = {
  Poland: {
    en: 'Poland is one of Central Europe’s strongest tech and engineering hubs (Warsaw, Kraków, Wrocław, Gdańsk, Katowice, and growing regional centers like Kielce), with high demand in FinTech, Cloud/SaaS, banking IT, cybersecurity, and international R&D teams (B2B and UoP roles).',
    pl: 'Polska jest jednym z najsilniejszych hubów technologicznych Europy Środkowej (Warszawa, Kraków, Wrocław, Gdańsk, Katowice oraz rozwijające się ośrodki regionalne jak Kielce), z wysokim popytem w FinTech, Cloud/SaaS, bankowości IT, cyberbezpieczeństwie i międzynarodowych centrach R&D (UoP i B2B).',
  },
  Germany: {
    en: 'Germany’s job market (Berlin, Munich, Frankfurt, Hamburg, Stuttgart) strongly values solid engineering fundamentals, cloud infrastructure, automotive/industrial software, data privacy (GDPR), and verifiable project portfolios.',
    pl: 'Niemiecki rynek pracy (Berlin, Monachium, Frankfurt, Hamburg, Stuttgart) szczególnie ceni solidne podstawy inżynierskie, infrastrukturę chmurową, oprogramowanie przemysłowe/automotive, zgodność z RODO oraz konkretne portfolio projektowe.',
  },
  'United Kingdom': {
    en: 'The UK market (London, Manchester, Edinburgh, Bristol, Cambridge) offers strong graduate schemes and mid-level hiring in FinTech, AI engineering, cloud security, and scalable SaaS platforms.',
    pl: 'Rynek brytyjski (Londyn, Manchester, Edynburg, Bristol, Cambridge) oferuje silne programy absolwenckie oraz rekrutacje w FinTech, inżynierii AI, bezpieczeństwie chmury i skalowalnych platformach SaaS.',
  },
  'United States': {
    en: 'The US tech market (Bay Area, Seattle, New York, Austin, Boston, plus remote roles) prioritizes strong systems design, production AI integration, measurable engineering impact, and practical problem-solving interviews.',
    pl: 'Rynek amerykański (Dolina Krzemowa, Seattle, Nowy Jork, Austin, Boston oraz praca zdalna) stawia na architekturę systemów, produkcyjne wdrażanie AI, mierzalny wpływ inżynierski i praktyczne rozmowy techniczne.',
  },
  Netherlands: {
    en: 'The Netherlands (Amsterdam, Eindhoven, Utrecht, Rotterdam) features an English-friendly international market with strong demand in high-tech systems, FinTech, logistics data platforms, and cloud engineering.',
    pl: 'Holandia (Amsterdam, Eindhoven, Utrecht, Rotterdam) oferuje otwarty rynek anglojęzyczny z dużym popytem na systemy high-tech, FinTech, platformy danych logistycznych oraz inżynierię chmurową.',
  },
  Tanzania: {
    en: 'Tanzania and East Africa (Dar es Salaam, Arusha, Dodoma, Nairobi corridor) are seeing rapid growth in mobile FinTech, digital banking, telecom infrastructure, e-government systems, and remote international software engineering.',
    pl: 'Tanzania i Afryka Wschodnia (Dar es Salaam, Arusha, Dodoma oraz korytarz Nairobi) notują szybki wzrost w mobilnym FinTechu, bankowości cyfrowej, infrastrukturze telekomunikacyjnej, e-administracji i zdalnej inżynierii oprogramowania.',
  },
  'European Union': {
    en: 'Across the European Union remote & hybrid market, employers prioritize EU AI Act & GDPR awareness, cloud-native architecture, English technical communication, and engineers who can verify and harden AI-generated output.',
    pl: 'Na zdalnym i hybrydowym rynku Unii Europejskiej pracodawcy cenią znajomość AI Act i RODO, architekturę cloud-native, techniczną komunikację po angielsku oraz umiejętność weryfikacji i zabezpieczania wyników generowanych przez AI.',
  },
};

function buildLocalCareerInsights(
  courseName: string,
  courseDescription: string,
  materialTitles: string[],
  country: SupportedCountry,
  lang: SupportedLang
): CareerInsightOutput {
  const domain = detectDomain(`${courseName} ${courseDescription} ${materialTitles.join(' ')}`);
  const hubNote = COUNTRY_CONTEXT[country][lang];

  if (lang === 'pl') {
    const mapPl: Record<DomainKey, Omit<CareerInsightOutput, 'countryHubNote'>> = {
      databases: {
        relevanceSummary:
          'W erze AI bazy danych są jeszcze ważniejsze niż kiedyś: każdy system AI, aplikacja FinTech i platforma RAG potrzebuje niezawodnych, szybkich i bezpiecznych danych. AI potrafi napisać zapytanie SQL, ale to inżynier odpowiada za poprawny model danych, indeksy i spójność transakcji.',
        howAiIsUsed: [
          'Wyszukiwanie semantyczne i RAG (np. pgvector w PostgreSQL) łączą relacyjne tabele z osadzeniami wektorowymi dla asystentów AI.',
          'Narzędzia AI wspierają optymalizację zapytań SQL, analizę planów EXPLAIN oraz wykrywanie anomalii obciążenia w produkcji.',
          'Copiloty przyspieszają pisanie migracji i zapytań, lecz wymagają ludzkiej weryfikacji pod kątem blokad, indeksów i wycieków danych.',
        ],
        employmentFocus: [
          'Opanuj projektowanie schematów (3NF, klucze obce, ograniczenia CHECK) oraz czytanie planów wykonania EXPLAIN ANALYZE.',
          'Zbuduj w portfolio projekt z PostgreSQL, indeksami B-Tree/GIN, transakcjami ACID i kontrolą dostępu (RBAC/RLS).',
          'Poznaj podstawy połączenia baz relacyjnych z AI (JSONB, wyszukiwanie wektorowe, bezpieczne zapytania parametryzowane).',
        ],
        targetRoles: ['Backend Engineer', 'Data Engineer', 'Database / PostgreSQL Engineer', 'AI Systems Engineer'],
        humanEdgeSkills: [
          'Projektowanie odpornego schematu pod realne wymagania biznesowe i prywatność',
          'Diagnozowanie wolnych zapytań, zakleszczeń (deadlocks) i wąskich gardeł pod obciążeniem',
          'Odpowiedzialność za integralność danych, kopie zapasowe i bezpieczeństwo transakcji',
        ],
        motivationTip:
          'Nie ucz się składni na pamięć — skup się na tym, DLACZEGO indeks przyspiesza zapytanie i jak uniknąć utraty danych. Tego pracodawcy szukają na rozmowach.',
      },
      os: {
        relevanceSummary:
          'Systemy operacyjne to fundament całej chmury, kontenerów (Docker/Kubernetes) i serwerów uruchamiających modele AI. Gdy aplikacja w produkcji zacina się lub zużywa za dużo pamięci, rozwiązuje to osoba rozumiejąca procesy, wątki, pamięć wirtualną i planowanie CPU.',
        howAiIsUsed: [
          'Nowoczesne klastry AI wykorzystują zaawansowane planowanie zasobów CPU/GPU i pamięć współdzieloną do trenowania i inferencji modeli.',
          'AIOps analizuje metryki jądra Linux i telemetrię eBPF, aby przewidywać awarie serwerów i wycieki pamięci zanim dotkną użytkowników.',
          'Asystenci AI pomagają generować skrypty automatyzacji i konfiguracje Linux, ale diagnoza race conditions i deadlocków wymaga głębokiego zrozumienia systemu.',
        ],
        employmentFocus: [
          'Zrozum procesy, wątki, synchronizację (mutexy, semafory, zakleszczenia) oraz pamięć wirtualną — to częste pytania na rozmowach inżynierskich.',
          'Przećwicz praktyczną pracę z Linuxem, kontenerami Docker, monitorowaniem CPU/RAM oraz analizą logów procesów.',
          'Połącz wiedzę z OS z chmurą (Kubernetes, CI/CD, optymalizacja kosztów i wydajności infrastruktury).',
        ],
        targetRoles: ['Systems / Linux Engineer', 'DevOps & Cloud Engineer', 'Site Reliability Engineer (SRE)', 'Embedded / C++ Engineer'],
        humanEdgeSkills: [
          'Debugowanie trudnych błędów współbieżności, wycieków pamięci i przeciążeń systemu',
          'Projektowanie wydajnej, bezpiecznej infrastruktury serwerowej i kontenerowej',
          'Podejmowanie decyzji kompromisowych między opóźnieniem, przepustowością a kosztem',
        ],
        motivationTip:
          'Zrozumienie działania pamięci, wątków i planowania CPU odróżnia programistę kopiującego kod od inżyniera, któremu firmy płacą za rozwiązywanie krytycznych awarii.',
      },
      networks: {
        relevanceSummary:
          'Każda usługa chmurowa i API AI działa przez sieć, a rozwój AI jednocześnie zwiększył skalę cyberataków i popyt na specjalistów od sieci i bezpieczeństwa. Zrozumienie TCP/IP, HTTP/HTTPS, TLS i DNS to jedna z najbardziej odpornych na automatyzację kompetencji w IT.',
        howAiIsUsed: [
          'Systemy cyberbezpieczeństwa (SOC/SIEM) używają uczenia maszynowego do wykrywania nietypowego ruchu, ataków DDoS i prób włamań w czasie rzeczywistym.',
          'AIOps automatyzuje analizę awarii trasowania i wydajności sieci w dużych centrach danych i chmurze.',
          'Narzędzia AI wspierają audyty bezpieczeństwa API, ale weryfikacja architektury Zero Trust i konfiguracji TLS należy do inżyniera.',
        ],
        employmentFocus: [
          'Opanuj dokładnie TCP vs UDP, cykl żądania HTTP/HTTPS, TLS 1.3, DNS, nagłówki bezpieczeństwa i diagnostykę (curl, Wireshark, traceroute).',
          'Poznaj standardy OWASP Top 10, uwierzytelnianie JWT/OAuth2, CORS oraz ograniczanie ruchu (rate limiting).',
          'Rozważ certyfikację lub projekty praktyczne z bezpieczeństwa aplikacji webowych i sieci chmurowych (AWS/Cloudflare/Linux).',
        ],
        targetRoles: ['Cybersecurity / AppSec Engineer', 'Cloud Network Engineer', 'Backend & API Engineer', 'DevSecOps Engineer'],
        humanEdgeSkills: [
          'Analiza zagrożeń i projektowanie bezpiecznej komunikacji zgodnej z OWASP',
          'Szybka diagnostyka problemów z opóźnieniami, certyfikatami TLS, CORS i routingiem',
          'Ocena ryzyka bezpieczeństwa w systemach produkcyjnych i ochronie danych użytkowników',
        ],
        motivationTip:
          'Gdy aplikacja nie działa w produkcji z powodu TLS, CORS czy timeoutów sieciowych, AI zgaduje — osoba znająca podstawy sieci naprawia problem w 5 minut.',
      },
      software: {
        relevanceSummary:
          'W epoce AI pisanie prostego kodu jest tańsze, ale rośnie wartość inżynierów potrafiących projektować architekturę, oceniać złożoność algorytmów, testować i bezpiecznie rozwijać całe systemy. AI jest mnożnikiem dla osób z solidnymi podstawami.',
        howAiIsUsed: [
          'Asystenci kodowania (Copilot, agenci AI) generują szablony, testy jednostkowe i propozycje refaktoryzacji.',
          'Modele AI integruje się bezpośrednio z aplikacjami webowymi poprzez REST API, walidację schematów (Zod) i potoki przetwarzania danych.',
          'Zautomatyzowane narzędzia wspierają code review, jednak końcowa odpowiedzialność za poprawność i bezpieczeństwo spoczywa na inżynierze.',
        ],
        employmentFocus: [
          'Skup się na architekturze (czysty podział warstw, REST API, testy automatyczne) oraz czytelności i weryfikacji kodu generowanego przez AI.',
          'Zbuduj 2–3 wdrożone projekty live (GitHub + działający link chmurowy) z dokumentacją i testami.',
          'Ćwicz struktury danych, złożoność obliczeniową i umiejętność jasnego tłumaczenia decyzji projektowych.',
        ],
        targetRoles: ['Full-Stack Developer', 'Software Engineer', 'AI Application Engineer', 'QA Automation Engineer'],
        humanEdgeSkills: [
          'Przekładanie niejasnych potrzeb użytkownika na prostą, odporną architekturę',
          'Krytyczny przegląd kodu, wyłapywanie subtelnych błędów i zabezpieczanie aplikacji',
          'Współpraca zespołowa, testy end-to-end i utrzymanie jakości produktu',
        ],
        motivationTip:
          'Firmy nie szukają już „klepaczy składni” — szukają inżynierów, którzy potrafią mądrze wykorzystać AI, zweryfikować wynik i dowieźć działający produkt.',
      },
      ai_data: {
        relevanceSummary:
          'Ten przedmiot znajduje się w samym centrum transformacji rynku pracy. Zrozumienie zasad działania modeli, jakości danych i rzetelnej ewaluacji pozwala tworzyć wiarygodne systemy AI zamiast traktować je jak „czarną skrzynkę”.',
        howAiIsUsed: [
          'Modele językowe i klasyfikatory zasilają wyszukiwanie wiedzy, automatyzację analiz, rekomendacje i systemy wspomagania decyzji.',
          'Techniki ewaluacji, walidacji schematów i detekcji halucynacji są kluczowe przy wdrażaniu AI w środowiskach produkcyjnych.',
          'Przetwarzanie danych, feature engineering i monitorowanie dryfu modeli decydują o tym, czy projekt AI działa poza laboratorium.',
        ],
        employmentFocus: [
          'Skup się na ewaluacji modeli (metryki, testy A/B, zapobieganie przeuczeniu i halucynacjom) oraz inżynierii danych.',
          'Naucz się łączyć modele AI z realnym backendem (walidacja JSON, limity kosztów, opóźnienia, prywatność danych).',
          'Pokaż w portfolio przynajmniej jeden projekt z mierzalnymi wynikami eksperymentalnymi, a nie samo wywołanie API.',
        ],
        targetRoles: ['AI / ML Engineer', 'Data Scientist', 'Applied NLP Engineer', 'Analytics Engineer'],
        humanEdgeSkills: [
          'Projektowanie rzetelnych eksperymentów i krytyczna ocena jakości wyników modelu',
          'Dbanie o etykę, prywatność danych i zgodność z regulacjami (np. EU AI Act)',
          'Łączenie metod statystycznych z realną wartością dla użytkowników końcowych',
        ],
        motivationTip:
          'Każdy potrafi wpisać prompt — prawdziwą przewagę daje rozumienie metryk, ograniczeń modeli i umiejętność sprawdzenia, kiedy AI się myli.',
      },
      math: {
        relevanceSummary:
          'Matematyka i statystyka stanowią język algorytmów, kryptografii, grafiki i uczenia maszynowego. Choć AI potrafi wykonywać rachunki, umiejętność modelowania problemu i weryfikowania założeń jest bezcenna w zawodach analitycznych i inżynierskich.',
        howAiIsUsed: [
          'Algebra liniowa, rachunek prawdopodobieństwa i optymalizacja stoją u podstaw sieci neuronowych i analizy danych.',
          'Systemy AI wspomagają symboliczne obliczenia i wizualizacje, ale często popełniają subtelne błędy logiczne wymagające kontroli człowieka.',
          'Modele prognostyczne w finansach, logistyce i inżynierii wymagają poprawnej interpretacji wariancji, ryzyka i istotności statystycznej.',
        ],
        employmentFocus: [
          'Koncentruj się na intuicji i zastosowaniach (prawdopodobieństwo, statystyka, macierze, optymalizacja) zamiast wyłącznie mechanicznych obliczeń.',
          'Łącz teorię z kodem (Python, analiza danych, symulacje, weryfikacja hipotez).',
          'Ćwicz tłumaczenie wyników liczbowych na jasne wnioski biznesowe lub inżynierskie.',
        ],
        targetRoles: ['Data Analyst / Scientist', 'Quantitative Analyst', 'Machine Learning Engineer', 'Algorithm Engineer'],
        humanEdgeSkills: [
          'Krytyczne sprawdzanie założeń statystycznych i wykrywanie błędnych wniosków',
          'Formułowanie precyzyjnych modeli matematycznych dla złożonych problemów',
          'Rzetelna interpretacja niepewności i wyników eksperymentów',
        ],
        motivationTip:
          'AI policzy całkę w sekundę, ale nie weźmie odpowiedzialności za błędny model ryzyka — dlatego rozumienie idei matematycznych ciągle daje przewagę.',
      },
      business: {
        relevanceSummary:
          'W erze AI technologia przyspiesza analizę i tworzenie treści, ale decyzje strategiczne, zaufanie klientów, prawo i zarządzanie projektami pozostają głęboko ludzkie. Specjaliści łączący wiedzę dziedzinową z narzędziami AI awansują najszybciej.',
        howAiIsUsed: [
          'AI automatyzuje wstępną analizę raportów, prognozowanie popytu, segmentację klientów i przygotowywanie szkiców dokumentów.',
          'Narzędzia BI wspomagane przez AI pomagają szybciej wykrywać trendy finansowe i operacyjne.',
          'Zespoły produktowe używają AI do prototypowania, badań rynku i personalizacji usług.',
        ],
        employmentFocus: [
          'Połącz solidne podstawy merytoryczne przedmiotu z praktyczną pracą na danych (Excel/SQL/BI) i krytyczną weryfikacją analiz AI.',
          'Rozwijaj umiejętności prezentacji rekomendacji, zarządzania ryzykiem i pracy projektowej.',
          'Zbuduj konkretne studia przypadków (case studies) pokazujące realne decyzje poparte danymi.',
        ],
        targetRoles: ['Business Analyst', 'Product Manager', 'Financial / Operations Analyst', 'Project Coordinator'],
        humanEdgeSkills: [
          'Podejmowanie decyzji w warunkach niepełnych informacji i odpowiedzialność za wynik',
          'Negocjacje, komunikacja z interesariuszami i etyka biznesowa',
          'Łączenie możliwości technologii AI z realnymi potrzebami klientów',
        ],
        motivationTip:
          'Największe szanse na rynku mają osoby, które rozumieją fundamenty swojej dziedziny i potrafią wykorzystać AI jako szybszego asystenta analitycznego.',
      },
      general: {
        relevanceSummary:
          `Przedmiot „${courseName}” buduje trwałe podstawy myślenia analitycznego i terminologii dziedzinowej. W erze AI przewagę zdobywają osoby, które potrafią zadawać trafne pytania, weryfikować odpowiedzi AI i stosować wiedzę w praktyce.`,
        howAiIsUsed: [
          `Specjaliści w obszarze „${courseName}” używają AI do szybkiego przeglądu literatury, tworzenia szkiców i porządkowania złożonych materiałów.`,
          'Systemy AI wspomagają analizę danych i automatyzację powtarzalnych zadań, zwalniając czas na trudniejsze decyzje.',
          'Weryfikacja faktów, kontekst lokalny oraz odpowiedzialność merytoryczna wciąż wymagają wykształconego człowieka.',
        ],
        employmentFocus: [
          'Skup się na zrozumieniu głównych pojęć, zależności i praktycznych przykładów zamiast biernego zapamiętywania definicji.',
          'Dokumentuj swoje projekty, raporty lub analizy w czytelnym portfolio potwierdzającym praktyczne umiejętności.',
          'Ćwicz używanie AI jako narzędzia do nauki i sprawdzania wiedzy (np. quizy i pytania kontrolne), a nie zastępstwa dla własnego myślenia.',
        ],
        targetRoles: ['Junior Specialist / Analyst', 'Project & Research Associate', 'Domain Consultant', 'AI-Augmented Practitioner'],
        humanEdgeSkills: [
          'Krytyczna ocena poprawności i rzetelności informacji generowanych przez AI',
          'Rozwiązywanie niestandardowych problemów wymagających kontekstu i osądu',
          'Jasna komunikacja wniosków i współpraca w zespole',
        ],
        motivationTip:
          'Każdy temat, który naprawdę rozumiesz, zamienia AI z konkurenta w narzędzie pracujące na Twoją korzyść.',
      },
    };
    return { ...mapPl[domain], countryHubNote: hubNote };
  }

  // English profiles
  const mapEn: Record<DomainKey, Omit<CareerInsightOutput, 'countryHubNote'>> = {
    databases: {
      relevanceSummary:
        'Databases are even more critical in the age of AI: every AI assistant, FinTech platform, and RAG pipeline depends on reliable, fast, secure data. AI can draft SQL queries, but engineers remain accountable for schema design, indexing, privacy, and transaction safety.',
      howAiIsUsed: [
        'Vector search and RAG (e.g., PostgreSQL + pgvector) combine relational tables with semantic embeddings to ground AI assistants.',
        'AI copilots accelerate SQL drafting, migration writing, and EXPLAIN plan diagnostics—while requiring human review for locks and leaks.',
        'ML-powered observability tools detect slow queries, schema anomalies, and workload spikes across cloud databases.',
      ],
      employmentFocus: [
        'Master relational modeling (3NF, foreign keys, CHECK constraints), B-Tree/GIN indexing, and reading EXPLAIN ANALYZE query plans.',
        'Build a portfolio project using PostgreSQL, ACID transactions, parameterized queries, and role/row-level privacy controls.',
        'Learn how relational databases integrate with modern AI backends (JSONB payloads, vector search, clean API data modeling).',
      ],
      targetRoles: ['Backend Engineer', 'Data Engineer', 'Database / PostgreSQL Engineer', 'AI Systems Engineer'],
      humanEdgeSkills: [
        'Designing resilient schemas that protect user privacy and data integrity',
        'Diagnosing slow queries, deadlocks, and indexing bottlenecks under real load',
        'Owning migrations, backups, and security boundaries that AI cannot guarantee',
      ],
      motivationTip:
        'Do not memorize syntax—focus on WHY an index speeds up queries and how transactions protect data. That is exactly what technical interviewers test.',
    },
    os: {
      relevanceSummary:
        'Operating Systems power every cloud server, Docker container, Kubernetes cluster, and GPU inference node running AI today. When production systems stall, leak memory, or deadlock, employers rely on engineers who truly understand processes, threads, scheduling, and virtual memory.',
      howAiIsUsed: [
        'Modern AI clusters rely on OS-level CPU/GPU scheduling, shared memory, and Linux container isolation to serve models efficiently.',
        'AIOps platforms analyze kernel metrics and eBPF telemetry to predict memory leaks and outages before users notice.',
        'AI tools help generate shell scripts and Linux configs, but debugging race conditions and deadlocks still requires deep systems knowledge.',
      ],
      employmentFocus: [
        'Understand processes, threads, synchronization (mutexes, semaphores, deadlocks), and virtual memory—staples of engineering interviews.',
        'Practice hands-on Linux administration, Docker containers, CPU/RAM profiling, and reading real service logs.',
        'Connect OS fundamentals to cloud infrastructure (Kubernetes, CI/CD, and cloud performance/cost tuning).',
      ],
      targetRoles: ['Systems / Linux Engineer', 'DevOps & Cloud Engineer', 'Site Reliability Engineer (SRE)', 'Embedded / C++ Engineer'],
      humanEdgeSkills: [
        'Debugging subtle concurrency bugs, memory leaks, and kernel/container bottlenecks',
        'Designing reliable, secure Linux and cloud deployment infrastructure',
        'Making smart engineering trade-offs between latency, throughput, and cost',
      ],
      motivationTip:
        'Understanding memory, threads, and scheduling separates someone who pastes AI snippets from an engineer trusted with real production systems.',
    },
    networks: {
      relevanceSummary:
        'Every cloud app and AI API runs over computer networks—and AI has simultaneously increased cyberattacks and employer demand for security-minded engineers. Mastering TCP/IP, HTTP/HTTPS, TLS, DNS, and API security is one of the most automation-resistant skill sets in tech.',
      howAiIsUsed: [
        'Security operations (SOC/SIEM) use machine learning to detect anomalous traffic, DDoS spikes, and intrusion patterns in real time.',
        'AIOps automates root-cause analysis for routing degradation and latency spikes across large cloud networks.',
        'AI assists with automated security scanning, while human engineers architect Zero Trust boundaries, TLS configs, and OWASP defenses.',
      ],
      employmentFocus: [
        'Master TCP vs. UDP, HTTP/HTTPS lifecycles, TLS 1.3, DNS, security headers, and real troubleshooting (curl, Wireshark, traceroute).',
        'Learn practical OWASP Top 10 defenses: JWT/OAuth2 session security, CORS, rate limiting, and secret management.',
        'Showcase hands-on projects securing a live API/cloud deployment or consider entry-level networking/cloud security certifications.',
      ],
      targetRoles: ['Cybersecurity / AppSec Engineer', 'Cloud Network Engineer', 'Backend & API Engineer', 'DevSecOps Engineer'],
      humanEdgeSkills: [
        'Threat modeling and designing OWASP-aligned authentication and API defenses',
        'Rapidly diagnosing TLS, CORS, DNS, and latency failures in live cloud environments',
        'Making high-stakes privacy and security risk decisions for real users',
      ],
      motivationTip:
        'When a live app breaks because of TLS, CORS, or network timeouts, AI guesses—an engineer who understands networking fixes it in minutes.',
    },
    software: {
      relevanceSummary:
        'AI has made typing boilerplate code cheaper, which makes real software engineering skills—architecture, testing, security, debugging, and product clarity—more valuable than ever. Strong fundamentals turn AI into a force multiplier for your career.',
      howAiIsUsed: [
        'Coding assistants accelerate scaffolding, unit tests, refactoring, and documentation across modern TypeScript, Python, and Java teams.',
        'Engineers integrate LLMs directly into products via structured APIs, schema validation, fallback logic, and async pipelines.',
        'Automated AI review tools flag common patterns, but human engineers own architecture, edge cases, and production reliability.',
      ],
      employmentFocus: [
        'Focus on clean full-stack architecture, automated testing, security basics, and critically reviewing AI-assisted code.',
        'Publish 2–3 live deployed projects (GitHub + working cloud URL) demonstrating end-to-end engineering rather than toy tutorials.',
        'Practice explaining design trade-offs clearly—employers hire engineers who think cleanly under ambiguity.',
      ],
      targetRoles: ['Full-Stack Developer', 'Software Engineer', 'AI Application Engineer', 'QA Automation Engineer'],
      humanEdgeSkills: [
        'Turning messy human requirements into simple, maintainable software design',
        'Auditing, testing, and hardening code for security and real-world edge cases',
        'Team communication, ownership, and end-to-end product delivery',
      ],
      motivationTip:
        'Employers are not hiring syntax typists anymore—they hire problem-solvers who can direct AI wisely, catch its mistakes, and ship reliable systems.',
    },
    ai_data: {
      relevanceSummary:
        'This field sits directly at the center of the modern job market. Understanding how models work, how data quality shapes results, and how to evaluate outputs rigorously lets you build trustworthy AI systems instead of treating AI as a black box.',
      howAiIsUsed: [
        'LLMs and predictive models power search, document workflows, diagnostics, recommendations, and decision support across industries.',
        'Evaluation harnesses, schema validation, and hallucination guardrails are essential for taking AI from prototype to production.',
        'Data engineering, feature pipelines, and drift monitoring determine whether an AI system remains reliable over time.',
      ],
      employmentFocus: [
        'Focus on rigorous evaluation (benchmarks, precision/recall, error analysis) and clean data pipelines—not just calling an API.',
        'Learn production AI engineering: structured outputs, latency/cost budgets, privacy boundaries, and fallback design.',
        'Include measurable experiments and clear visualizations in your portfolio projects.',
      ],
      targetRoles: ['AI / ML Engineer', 'Data Scientist', 'Applied NLP Engineer', 'Analytics Engineer'],
      humanEdgeSkills: [
        'Designing unbiased benchmarks and catching subtle model failure modes',
        'Navigating data privacy, copyright, and compliance (e.g., EU AI Act / GDPR)',
        'Connecting statistical modeling to genuine human and business value',
      ],
      motivationTip:
        'Anyone can type a prompt—your career edge comes from understanding metrics, data pipelines, and knowing exactly when and why a model fails.',
    },
    math: {
      relevanceSummary:
        'Mathematics and statistics form the language behind algorithms, cryptography, graphics, and machine learning. Even though AI can run calculations, employers highly value people who can model problems accurately and spot flawed assumptions.',
      howAiIsUsed: [
        'Linear algebra, probability, and optimization directly power neural networks, simulations, and quantitative forecasting.',
        'AI assists with symbolic math and plotting, yet still makes subtle logical errors that require trained human verification.',
        'Data-driven teams depend on sound statistics to separate real signals from noise in experiments and financial models.',
      ],
      employmentFocus: [
        'Prioritize conceptual intuition and real-world modeling (probability, statistics, matrices, optimization) over rote hand calculation.',
        'Pair math concepts with code (Python simulations, data analysis, hypothesis testing) to make your skills immediately employable.',
        'Practice explaining quantitative conclusions clearly to non-technical stakeholders.',
      ],
      targetRoles: ['Data Analyst / Scientist', 'Quantitative Analyst', 'Machine Learning Engineer', 'Algorithm Engineer'],
      humanEdgeSkills: [
        'Detecting invalid statistical assumptions and misleading correlations',
        'Formulating clean mathematical models for complex engineering problems',
        'Communicating uncertainty and experimental evidence accurately',
      ],
      motivationTip:
        'AI can compute an integral in a second, but it cannot take responsibility for a flawed risk model—true mathematical intuition stays rare and valuable.',
    },
    business: {
      relevanceSummary:
        'AI speeds up research and drafting, but strategic judgment, client trust, regulation, and execution remain deeply human. Graduates who combine strong domain knowledge with data literacy and smart AI usage stand out immediately.',
      howAiIsUsed: [
        'AI accelerates market research, financial report synthesis, demand forecasting, and customer segmentation.',
        'AI-assisted BI dashboards help teams spot revenue, cost, and operational anomalies much faster.',
        'Product and operations teams use AI to prototype ideas while humans validate feasibility and stakeholder fit.',
      ],
      employmentFocus: [
        'Combine your core subject knowledge with practical data tools (Excel, SQL, BI dashboards) and critical review of AI-generated analysis.',
        'Build concise case studies showing measurable decisions backed by real numbers.',
        'Strengthen communication, project delivery, and compliance awareness relevant to your target country.',
      ],
      targetRoles: ['Business Analyst', 'Product Manager', 'Financial / Operations Analyst', 'Project Coordinator'],
      humanEdgeSkills: [
        'Making accountable decisions under ambiguity and real-world constraints',
        'Stakeholder alignment, negotiation, and ethical leadership',
        'Translating AI capabilities into measurable customer and business outcomes',
      ],
      motivationTip:
        'The strongest candidates are domain thinkers who treat AI as a fast junior analyst while keeping full ownership of judgment and quality.',
    },
    general: {
      relevanceSummary:
        `Studying "${courseName}" builds durable analytical thinking and domain vocabulary. In the age of AI, employers reward graduates who know how to ask the right questions, verify AI outputs critically, and apply concepts to real problems.`,
      howAiIsUsed: [
        `Professionals in "${courseName}" use AI to synthesize dense literature, draft structured outlines, and explore scenarios faster.`,
        'AI automates repetitive information gathering, freeing specialists to focus on complex judgment and real-world execution.',
        'Fact verification, local context, ethics, and accountability still depend entirely on well-trained human specialists.',
      ],
      employmentFocus: [
        'Focus on mastering core concepts, trade-offs, and practical applications rather than passively memorizing text.',
        'Document real projects, reports, or problem analyses in a clean portfolio employers can inspect.',
        'Use AI actively to test and sharpen your own understanding (quizzes, follow-up questions) rather than replacing your thinking.',
      ],
      targetRoles: ['Junior Specialist / Analyst', 'Research & Project Associate', 'Domain Consultant', 'AI-Augmented Practitioner'],
      humanEdgeSkills: [
        'Critically auditing AI outputs for accuracy, bias, and missing context',
        'Solving open-ended problems that require human judgment and domain expertise',
        'Clear communication and collaborative execution in real teams',
      ],
      motivationTip:
        'Every concept you genuinely understand turns AI from a threat into a tool that multiplies your own capability.',
    },
  };

  return { ...mapEn[domain], countryHubNote: hubNote };
}

export async function generateCareerInsights(params: {
  courseName: string;
  courseDescription: string;
  materialTitles: string[];
  country: SupportedCountry;
  lang: SupportedLang;
}): Promise<{ insights: CareerInsightOutput; provider: string; model: string }> {
  const { courseName, courseDescription, materialTitles, country, lang } = params;

  if (!env.GEMINI_API_KEY) {
    return {
      insights: buildLocalCareerInsights(courseName, courseDescription, materialTitles, country, lang),
      provider: 'local-career-advisor',
      model: 'career-outlook-v1',
    };
  }

  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  const langLabel = lang === 'pl' ? 'Polish (natural, idiomatic academic Polish)' : 'English (clear, encouraging, concise)';

  try {
    const { data } = await executeWithSchemaValidationAndRetry(
      careerInsightSchema,
      async (repairHint) => {
        const prompt = [
          `You are a practical career & learning advisor helping a university student stay motivated in the age of AI.`,
          `Write ALL output strictly in ${langLabel}.`,
          `Subject: ${courseName}`,
          courseDescription ? `Description: ${courseDescription}` : '',
          materialTitles.length > 0 ? `Student's uploaded materials: ${materialTitles.join('; ')}` : '',
          `Target employment country/market: ${country}`,
          `Return ONLY valid JSON with keys:`,
          `- relevanceSummary (2 concise motivating sentences on why this subject still matters in the AI era)`,
          `- howAiIsUsed (array of 3 concrete bullet points on how professionals use AI in this exact field today)`,
          `- employmentFocus (array of 3 concrete things the student should focus on to get hired in ${country})`,
          `- targetRoles (array of 4 realistic job titles in ${country})`,
          `- humanEdgeSkills (array of 3 high-value human skills AI cannot replace in this subject)`,
          `- countryHubNote (1-2 sentences describing the hiring market & main hubs/sectors in ${country})`,
          `- motivationTip (1 short, punchy motivating takeaway sentence)`,
          repairHint ? `Fix previous JSON issue: ${repairHint}` : '',
        ]
          .filter(Boolean)
          .join('\n');

        const interaction = await ai.interactions.create({
          model: env.GEMINI_MODEL,
          input: prompt,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
          },
        });
        const outputs = (interaction as unknown as { outputs?: Array<{ type?: string; text?: string }> }).outputs ?? [];
        const textOut = outputs.find((o) => o.type === 'text' && typeof o.text === 'string')?.text;
        if (!textOut) throw new Error('Empty Gemini response');
        return textOut;
      },
      1
    );

    return {
      insights: data,
      provider: 'gemini',
      model: env.GEMINI_MODEL,
    };
  } catch (err) {
    console.warn('[CareerInsights] Falling back to local career advisor:', err instanceof Error ? err.message : err);
    return {
      insights: buildLocalCareerInsights(courseName, courseDescription, materialTitles, country, lang),
      provider: 'local-career-advisor',
      model: 'career-outlook-v1',
    };
  }
}
