# Як працюють Requirements analyzer і Generate test cases

Що насправді робить код у `src/` станом на 04.12.2026. Там, де інші документи в `docs/` розходяться з кодом, див. [Де документація і код розходяться](#де-документація-і-код-розходяться).

## Огляд

`requirements-assistant` — Forge-застосунок для Jira. Він додає дві **issue panel** (UI Kit, `render: native`), оголошені в [`manifest.yml`](../manifest.yml):

| Назва панелі | Ключ модуля | Ресурс фронтенду | Вхідний файл | Інструмент (`tool`) |
|---|---|---|---|---|
| Requirements analyzer | `requirements-analyzer-panel` | `main` | `src/frontend/index.jsx` | `analyzer` → `analyzeRequirements` |
| Generate test cases | `test-cases-panel` | `testCaseMain` | `src/frontend/testCaseIndex.jsx` | `testCases` → `generateTestCases` |

Обидві панелі працюють через **запуски (run)**: панель запускає run і читає його стан, а виклик OpenAI робить фонова функція з черги. Тому результат переживає закриття панелі, і відповідь AI можна чекати довше, ніж 25 с ліміту UI-резолвера.

Функції бекенду:
- `resolver` → `index.handler`: UI-резолвери `startRun` і `getRun`, таймаут 25 с, не налаштовується;
- `run-worker` → `index.runWorker`: споживач черги `ai-runs` (модуль `consumer` `run-consumer`), `timeoutSeconds: 300` (Forge дозволяє до 900).

Дозволи: `read:jira-work` (опис задачі), `storage:app` (запуски в Forge KVS) і вихідні запити з бекенду на `api.openai.com`.

## Спільний потік обох панелей

```mermaid
sequenceDiagram
    actor U as Користувач
    participant FE as Панель (UI Kit)
    participant R as UI-резолвер (src/index.js)
    participant J as Jira REST API
    participant S as Forge KVS
    participant Q as Черга ai-runs
    participant W as run-worker
    participant O as OpenAI Chat Completions

    FE->>R: getRun (при відкритті панелі)
    R->>S: latest:<tool>:<issueId> → run:<runId>
    R-->>FE: останній run або null
    U->>FE: Натискає "Analyze Requirements" / "Generate Test Cases"
    FE->>R: startRun({ modules })
    R->>J: asUser GET /rest/api/3/issue/{id}?fields=summary,description
    J-->>R: назва + опис (ADF) → текст
    R->>S: run:<runId> { status: running }, latest:<tool>:<issueId> → runId
    R->>Q: push({ body: { runId, requirements } })
    R-->>FE: run { status: running }
    Q->>W: подія
    W->>O: аналізатор: 1 виклик; генератор: по виклику на модуль
    O-->>W: JSON за схемою
    W->>S: run:<runId> { status: done, result } або { status: failed, error }
    loop кожні 3 с, поки running
        FE->>R: getRun
        R-->>FE: run
    end
    FE->>U: результат, "хто і коли", попередження, якщо назва чи опис змінилися
```

Покроково:

1. **Відкриття панелі.** [`useRun`](../src/frontend/utils/useRun.js) викликає `getRun` і показує останній run цієї панелі на цій задачі: результат, помилку або спінер, якщо run ще йде. Результат спільний для всіх користувачів задачі.
2. **Звідки беруться задача й інструмент.** `issueId` — з `context.extension.issue.id`, інструмент — з `context.moduleKey` резолвера ([`src/index.js`](../src/index.js), [`toolForModule`](../src/runs.js)). З браузера приходить тільки список `modules`.
3. **Старт.** `startRun` ([`src/runs.js`](../src/runs.js)):
   - якщо останній run ще `running` і не застарів, повертає його: подвійний клік або другий користувач приєднуються до того самого запуску;
   - `selectModules` перевіряє модулі;
   - бекенд сам читає назву (`summary`) і опис задачі від імені користувача ([`src/jira.js`](../src/jira.js) `readIssue`, `api.asUser().requestJira`) і перетворює ADF опису на текст ([`src/adf.js`](../src/adf.js)); `requireText` відхиляє порожній опис, навіть якщо назва є: сама назва — не вимоги;
   - `requirementsText` ([`src/validation.js`](../src/validation.js)) складає текст для моделі: `Title: <назва>`, порожній рядок, `Description:` і опис. Так модель знає, про яку фічу йдеться. Цей текст отримують обидві панелі;
   - записує `run:<runId>` зі статусом `running` і вказівник `latest:<tool>:<issueId>`, потім кладе подію `{ runId, requirements }` у чергу. Якщо черга недоступна, run одразу стає `failed`.
4. **Згода користувача.** Перший виклик `asUser` просить користувача дозволити доступ. `respond()` не перехоплює помилки платформи Forge (`isForgePlatformError`), щоб Forge показав "Allow access". Саме ця помилка ("Authentication Required") з'являлася в березні, коли опис уперше пробували читати з бекенду (див. `history.md`).
5. **Виконання.** `runWorker` ([`processRun`](../src/runs.js)) викликає ті самі `analyzeRequirements` / `generateTestCases`, що й раніше, і записує `done` + `result` або `failed` + `error` з `finishedAt`. Він ніколи не кидає помилку: інакше Forge доставив би подію повторно і OpenAI викликався б ще раз. Повторно доставлену подію (`retryContext`) або вже завершений run він пропускає без виклику OpenAI.
6. **Очікування.** Поки run `running`, панель опитує `getRun` кожні 3 с (ланцюжком `setTimeout`, зупиняється при закритті панелі). Панель можна закрити: результат збережеться, і при наступному відкритті вона його покаже.
7. **Таймаути.** Функція `run-worker` живе до 300 с (`WORKER_TIMEOUT_SECONDS`, тест звіряє його з `manifest.yml`). Виклики OpenAI одного run мають бюджет 270 с (`RUN_BUDGET_MS`): воркер створює `AbortSignal.timeout` і передає його в інструмент, а 30 с лишаються на запис результату. Run, що лишається `running` довше за 360 с (`STALE_AFTER_MS`), `getRun` показує як `failed: "The run timed out"`, і можна запустити новий.
8. **"Назва чи опис змінилися".** Run зберігає sha256 тексту, який отримала модель (`inputHash`; `requirementsText`, потім `normalizeText`: обрізані пробіли, ≤ 20 000 символів). Для `done` `getRun` знову читає задачу і повертає `issueChanged`; панель показує попередження. Run, зроблені до появи назви у вводі, мають старе поле `descriptionHash`, тож після деплою показують це попередження.
9. **Валідація і OpenAI** без змін:
   - `requireText` відхиляє порожній текст, обрізає пробіли і **скорочує текст до 20 000 символів**; `selectModules`: `undefined` → усі модулі, масив → відомі ключі в канонічному порядку, порожній результат → "Select at least one module."
   - `requestStructuredOutput` ([`src/openai.js`](../src/openai.js)): `POST https://api.openai.com/v1/chat/completions`, `response_format` `json_schema` strict. Модель і її параметри задає інструмент (`MODEL` у своєму файлі): `temperature` надсилається тільки якщо задана, `reasoning_effort` теж, бо reasoning-моделі відхиляють `temperature`, а старші моделі — `reasoning_effort`. Кидає помилку, якщо немає `OPENAI_API_KEY`, HTTP-статус не 2xx, модель відмовилася, `finish_reason === 'length'`, відповідь не JSON або бюджет часу run вичерпано (зокрема під час читання відповіді).
   - `unquote()` ([`src/format.js`](../src/format.js)) прибирає лапки на початку і в кінці кожного `reference`, бо UI виводить його як `ref: "<reference>"`.
10. **Рендер.** [`RunView`](../src/frontend/ui/RunView.jsx): спінер під час першого читання і поки run іде (з текстом, що панель можна закрити); `SectionMessage` для помилки запиту або `failed` run; для `done` — рядок "Last run on <час>", попередження про змінений опис і результат через `CollapsiblePanel`. Кнопки неактивні, поки run іде, зокрема чужий.

### Сховище

Forge KVS, обидва ключі з TTL 365 днів (максимум KVS), тож записи видалених задач зникають самі:

| Ключ | Значення | Хто пише |
|---|---|---|
| `latest:<tool>:<issueId>` | `runId` останнього запуску | тільки `startRun` |
| `run:<runId>` | `{ runId, tool, issueId, status, modules, startedAt, finishedAt?, startedBy, inputHash, result?, error? }` | `startRun` (`running`), далі тільки `runWorker` цього run |

Кожен запис має одного автора, тож записи не затирають один одного. `startedBy` — accountId користувача, який запустив run; панелі воно не передається. Сам опис у сховищі не зберігається, тільки його хеш.

## Requirements analyzer

### UI

[`RequirementsAnalyzer.jsx`](../src/frontend/RequirementsAnalyzer/RequirementsAnalyzer.jsx) має два таби:

- **Quick Analysis**: одна primary-кнопка, завжди запускає всі чотири модулі ([`:63`](../src/frontend/RequirementsAnalyzer/RequirementsAnalyzer.jsx#L63)).
- **Custom Analysis**: `Toggle` для кожного модуля, за замовчуванням усі **увімкнені**, і кнопка, яка надсилає тільки увімкнені модулі. Якщо жоден не увімкнений, кнопка неактивна.

Лейбли перемикачів: `Gaps`, `Logical Inconsistencies`, `Include Questions`, `Include Assumptions`.

### Модулі

Визначені в [`src/requirements-analysis.js`](../src/requirements-analysis.js). Промпти перенесено дослівно з оригінального застосунку (`recovered/code1.js`).

| Ключ | Назва в промпті | Що модель має знайти |
|---|---|---|
| `gaps` | Gaps | Відсутні деталі, неповна логіка, невизначені умови, відсутні бізнес-правила, неописані edge cases |
| `inconsistencies` | Logical Inconsistencies | Суперечності, конфліктні правила, взаємовиключні твердження |
| `questions` | Clarifying Questions | **Неоднозначності**: розмиті кількісні формулювання (vague quantifiers), нечіткі посилання, багатозначні терміни, формулювання з кількома правильними прочитаннями |
| `assumptions` | Assumptions | Що розробник чи тестувальник, імовірно, припустить через відсутню або неоднозначну інформацію |

Модуль `questions` шукає неоднозначності, а не питання як такі, тож знахідки можуть бути сформульовані як твердження.

### Бекенд: один запит на всі обрані модулі

`analyzeRequirements(payload)` робить **один виклик** reasoning-моделі `gpt-5.4-mini` з `reasoning_effort: medium` (`MODEL` у [`src/requirements-analysis.js`](../src/requirements-analysis.js)). Reasoning-модель обдумує вимоги перед відповіддю; це стало можливим, коли виклик переїхав у `run-worker` і 25-секундного ліміту не стало. У цієї моделі за замовчуванням reasoning вимкнений (`none`), тому `medium` задано явно.

- **Ввід**: назва і опис задачі (`requirementsText`, див. "Старт").
- **Системний промпт** (`buildAnalysisPrompt(modules)`): "You are a requirements analyst… from a Jira issue description", далі секція `## <Name> (key: <key>)` для кожного обраного модуля, далі правила виводу:
  - не більше 10 знахідок на модуль, найважливіші першими, порожній масив, якщо знахідок немає;
  - `reference` — номер вимоги або короткий дослівний фрагмент, без лапок;
  - impact: `HIGH` блокує розробку чи тестування, `MEDIUM` призводить до переробок, `LOW` — дрібниця;
  - `summary`: 2–3 речення про те, що охоплюють вимоги, і головні знайдені проблеми;
  - писати мовою вимог.
- **Схема** (`buildAnalysisSchema(modules)`): збирається з обраних модулів, тож модель мусить повернути `summary` і рівно обрані ключі модулів, нічого більше.
- **Параметри**: `max_completion_tokens: 25000` (стеля, а не ціль: reasoning-токени теж у неї входять; OpenAI радить резервувати щонайменше 25 000), `temperature` не надсилається.

### Результат (`run.result`)

```js
{
  summary: string,                    // пише модель
  gaps?:            Finding[],        // присутні тільки обрані модулі
  inconsistencies?: Finding[],
  questions?:       Finding[],
  assumptions?:     Finding[],
}
// Finding = { title: string, impact: 'HIGH' | 'MEDIUM' | 'LOW', reference: string }
```

### Рендер

[`AnalysisResultPanel.jsx`](../src/frontend/RequirementsAnalyzer/AnalysisResultPanel.jsx) перетворює результат на пропси `CollapsiblePanel`:

- заголовок "REQUIREMENTS ANALYSIS RESULT", summary за замовчуванням розгорнуте;
- секція для кожного модуля, який є в результаті, у фіксованому порядку. Лейбли секцій: `Gaps`, `Inconsistencies`, `Questions`, `Assumptions`;
- іконки секцій: `warning` (gaps, inconsistencies), `question-circle` (questions), `information` (assumptions);
- кожна знахідка — "simple"-елемент: іконка + title, `Lozenge` з impact (HIGH → `removed`/червоний, MEDIUM → `moved`/жовтий, LOW → `default`/сірий) і сірий блок `ref: "<reference>"`;
- секції за замовчуванням **згорнуті**. У заголовку `Label (N)` і `Badge` з N (синій, якщо N > 0). Розгорнута порожня секція показує "No <label> found."

## Generate test cases

### UI

[`TestCaseGenerator.jsx`](../src/frontend/TestCaseGenerator/TestCaseGenerator.jsx) має два таби:

- **Quick Test Cases**: одна primary-кнопка, завжди надсилає `["functional", "negative"]` ([`:74`](../src/frontend/TestCaseGenerator/TestCaseGenerator.jsx#L74)). Цей список захардкожено у фронтенді.
- **Custom Test Cases**: шість перемикачів, за замовчуванням увімкнені тільки **Functional** і **Negative**. Якщо жоден не увімкнений, кнопка неактивна.

### Модулі

Визначені в [`src/test-cases.js`](../src/test-cases.js).

| Ключ | Назва | Джерело промпту | Фокус |
|---|---|---|---|
| `functional` | Functional Test Cases | оригінал (`recovered/code2.js`) | Основні функції, позитивні сценарії, головні user journeys, взаємодія функцій |
| `nonFunctional` | Non-Functional Test Cases | написано заново (оригінал втрачено) | Продуктивність, безпека, зручність, доступність, надійність, сумісність |
| `blackBox` | Black-Box Test Design Techniques | написано заново | Класи еквівалентності, граничні значення, таблиці рішень, переходи станів; техніка вказується в назві кожного тест-кейсу |
| `negative` | Negative Test Cases | оригінал | Невалідний ввід, помилкові ситуації, неавторизований доступ, неочікувана поведінка користувача |
| `edgeCase` | Edge Case Test Cases | оригінал | Граничні умови, екстремальні значення, порожній ввід, максимальна довжина, незвичні, але валідні комбінації |
| `ui` | UI Test Cases | написано заново | Верстка, візуальні стани, повідомлення валідації, навігація, адаптивність |

### Бекенд: по запиту на модуль, паралельно

`generateTestCases(payload)` запускає `generateModule(description, module)` для кожного обраного модуля через `Promise.all` ([`test-cases.js:103`](../src/test-cases.js#L103)). Так кожен виклик вкладається у свій ліміт токенів, а загальний час приблизно дорівнює часу найповільнішого модуля. Спочатку це був обхід 25-секундного таймауту UI-резолвера ("Tunnel could not be reached"); тепер генерація йде у `run-worker`, і цього ліміту вже немає.

Кожен виклик на модуль:

- **Системний промпт** (`buildTestCasesPrompt(module)`): "You are a test case engineer…", одна секція `## <Name>`, далі правила виводу:
  - не більше 4 тест-кейсів, найважливіші першими, порожній масив, якщо тестувати нічого;
  - 2–5 коротких кроків у кожному; `testData` дорівнює `"N/A"`, коли дані не потрібні;
  - priority: `HIGH` для основних сценаріїв і ризиків втрати даних, `MEDIUM` для другорядних сценаріїв, `LOW` для решти;
  - `reference` — номери покритих вимог або короткий дослівний фрагмент, якщо вимоги не пронумеровані, без лапок;
  - писати мовою вимог.
- **Схема**: фіксована `TEST_CASES_SCHEMA`, `{ testCases: TestCase[] }`, однакова для всіх модулів.
- **Параметри**: модель `gpt-4o-mini`, `max_completion_tokens: 1800`, `temperature: 0.3`.

Потім бекенд об'єднує списки і **сам формує summary** (модель його не пише): `Generated ${total} test cases across ${modules.length} module(s).`

### Результат (`run.result`)

```js
{
  summary: string,                 // формує бекенд, не модель
  functional?:    TestCase[],      // присутні тільки обрані модулі
  nonFunctional?: TestCase[],
  blackBox?:      TestCase[],
  negative?:      TestCase[],
  edgeCase?:      TestCase[],
  ui?:            TestCase[],
}
// TestCase = {
//   title, priority: 'HIGH' | 'MEDIUM' | 'LOW', description, preconditions,
//   steps: [{ description, testData, expectedResult }],
//   reference
// }
```

### Рендер

[`TestCaseResultPanel.jsx`](../src/frontend/TestCaseGenerator/TestCaseResultPanel.jsx) перетворює результат на пропси `CollapsiblePanel` з елементами `type: "testCase"`:

- заголовок "GENERATED TEST CASES". Праворуч `Badge` "N test cases" (загальна кількість, рахується на фронтенді) і кнопка **Export**, яка завжди неактивна ([`:91`](../src/frontend/TestCaseGenerator/TestCaseResultPanel.jsx#L91));
- секція для кожного присутнього модуля з повною назвою модуля, без іконки, за замовчуванням згорнута;
- кожен тест-кейс показує: title + `Lozenge` priority (ті самі кольори, що й impact), опис, **PRECONDITIONS**, **STEPS** (кожен крок у рамці: `n. <description>`, далі **TEST DATA** і **EXPECTED RESULT** у сірих блоках на всю ширину, з `"N/A"` за замовчуванням) і `ref: "<reference>"`.

## Спільний UI-компонент: `CollapsiblePanel`

[`src/frontend/ui/CollapsiblePanel.jsx`](../src/frontend/ui/CollapsiblePanel.jsx) — загальний компонент без доменної логіки. Пропси: `title`, `headerRight`, `summary`, `sections[]`. Кожна секція: `{ key, label, icon, items, defaultExpanded }`. Елементи мають спільний заголовок (необов'язкова іконка + title + необов'язковий бейдж `Lozenge`), а тіло вибирається за `item.type`:

- `"simple"` (за замовчуванням): `SimpleItemBody`, сірий блок із `secondaryText`. Використовує аналізатор.
- `"testCase"`: `TestCaseItemBody`, фіксована розмітка для опису, передумов, кроків і reference. Використовує генератор.

Стан розгорнуто/згорнуто локальний (`useState`). Summary спочатку розгорнуте, секції беруть `defaultExpanded`. Усі блоки стоять у суміжних рамках без зовнішньої рамки, як у прототипі.

## Порівняння

| | Requirements analyzer | Generate test cases |
|---|---|---|
| Інструмент (`tool`) | `analyzer` → `analyzeRequirements` | `testCases` → `generateTestCases` |
| Модулів | 4 | 6 |
| Quick надсилає | усі 4 | `functional`, `negative` |
| Custom за замовчуванням | усі увімкнені | увімкнені `functional`, `negative` |
| Модель | `gpt-5.4-mini`, `reasoning_effort: medium` | `gpt-4o-mini` |
| Викликів OpenAI | 1 на всі обрані модулі | по 1 на кожен обраний модуль, паралельно |
| Схема | збирається з обраних модулів | фіксована, однакова для кожного модуля |
| `max_completion_tokens` | 25000 (разом з reasoning) | 1800 на виклик |
| `temperature` | не надсилається | 0.3 |
| Ліміт елементів | ≤ 5 знахідок на модуль | ≤ 4 тест-кейси на модуль, 2–5 кроків у кожному |
| Хто пише summary | модель | бекенд (рядок з кількістю) |
| Тип елемента в UI | `simple` | `testCase` |
| Export | немає | кнопка є, завжди неактивна |

## Конфігурація і обмеження

- `OPENAI_API_KEY`: encrypted змінна Forge, обов'язкова. Без неї кожен запит падає з повідомленням, як її задати.
- Модель задається в коді кожного інструмента (`MODEL`), а не змінною: від моделі залежать її параметри (`temperature` чи `reasoning_effort`), а змінна однаково діє тільки після `forge deploy`. Змінну `OPENAI_MODEL` код більше не читає.
- Зміни змінних діють тільки після `forge deploy`.
- Ввід обмежено 20 000 символів.
- Таймаут UI-резолвера близько 25 с, налаштувати його не можна; тому OpenAI викликається тільки в `run-worker`.
- `run-worker`: `timeoutSeconds: 300` у `manifest.yml`, те саме число в `WORKER_TIMEOUT_SECONDS` (`src/runs.js`), тест перевіряє збіг. Виклики OpenAI одного run мають 270 с. Run, що висить у `running` довше за 360 с, вважається невдалим.
- Новий scope (`storage:app`) вимагає `forge deploy --approve MAJOR_VERSION_RULE` і `forge install --upgrade` на кожному сайті.

## Тести

`npm test` (`node --test test/*.test.js`): 26 тестів, усі проходять станом на 04.12.2026. Покривають:

- `requireText` і `selectModules` (значення за замовчуванням, канонічний порядок, невідомі ключі, порожній вибір, обрізання до 20 000 символів);
- схема аналізу містить рівно обрані модулі;
- `analyzeRequirements`: один виклик `gpt-5.4-mini`, `reasoning_effort: medium`, без `temperature`, `max_completion_tokens` 25 000, strict-схема, сигнал часу run; у system-повідомленні тільки промпти обраних модулів; прибирання лапок з reference;
- `requirementsText`: назва і опис з мітками `Title:` / `Description:`, обрізані пробіли;
- `generateTestCases`: по виклику на модуль, `gpt-4o-mini`, temperature 0.3, без `reasoning_effort`, рядок summary, прибирання фігурних лапок;
- помилки OpenAI: HTTP-помилка, обрізана відповідь (`finish_reason: length`), відсутній ключ, вичерпаний час run (і під час запиту, і під час читання відповіді);
- запуски (`test/runs.test.js`, сховище і черга — фейки в пам'яті): `timeoutSeconds` у `manifest.yml` дорівнює `WORKER_TIMEOUT_SECONDS`; інструмент з moduleKey; `startRun` пише run і вказівник з TTL і кладе в подію назву й опис; порожній опис (навіть з назвою) або модулі нічого не пишуть; приєднання до run, що йде, і новий run після застарівання; панелі не змішуються; збій черги → `failed`; застарілий run → `failed`; worker пише `done`/`failed` і передає сигнал часу; `issueChanged` при зміні назви чи опису, зокрема для тексту довшого за ліміт; повторна доставка і завершений run не викликають OpenAI; worker ніколи не кидає;
- `extractTextFromADF`: заголовки, hard breaks, вкладені нумеровані й марковані списки, згадки, посилання, таблиці.

Компоненти фронтенду (`useRun`, `RunView`), запит до Jira (`src/jira.js`) і реальні KVS та черга автотестами не покриті: їх перевіряють на dev-сайті.

## Де документація і код розходяться

Знайдено під час читання коду. Правий код (`ui-spec.md` каже те саме).

1. **Export не реалізовано.** `README.md` пише, що тест-кейси експортуються в Markdown, а `ui-spec.md` описує модальне вікно з Markdown у `CodeBlock`, яке неактивне лише при 0 тест-кейсів. У коді кнопка безумовно `isDisabled` і не має обробника.
2. **Формат знахідки.** `requirements.md` і формат даних у `ui-spec.md` мають у знахідках `description` і `ref`, а в кроках `action`. Схема має `title`, `impact`, `reference` (без `description`), а кроки використовують `description`, а не `action`.

## Що варто знати

Це не помилки в сенсі неправильного коду, а неочевидні речі, які впливають на користувачів або на майбутні зміни:

- **Немає часткових результатів.** Якщо в генераторі падає виклик одного модуля (таймаут, обрізана відповідь, відмова), `Promise.all` відхиляється, і користувач бачить тільки помилку, навіть якщо інші модулі відпрацювали.
- **Мовчазне обрізання.** Описи довші за 20 000 символів обрізаються без попередження, тож модель може аналізувати неповний текст.
- **Списки модулів у кількох місцях.** Кожна функція визначає ключі й лейбли модулів у бекенді (`MODULES`), у компоненті панелі (`ALL_MODULES`, `MODULE_TOGGLE_LABELS`) і в панелі результату (`ALL_MODULES`, `MODULE_META`). Щоб додати чи перейменувати модуль, треба правити три файли на кожну функцію, і лейбли вже розходяться ("Clarifying Questions" у промпті, "Include Questions" на перемикачі, "Questions" у результатах). Єдиним власником цього списку має бути визначення в бекенді, а фронтенд має брати його звідти.
- **Значення за замовчуванням з бекенду з UI не використовується.** `selectModules(undefined)` означає "усі модулі", але обидві панелі завжди надсилають явний список, а набір Quick у генераторі (`functional` + `negative`) існує тільки у фронтенді.
- **Граматика summary.** Summary генератора пише "Generated 1 test cases".
