# Старий застосунок `hello-world-app`

| Поле | Значення |
|---|---|
| Локальна папка (видалена) | `~/PhpstormProjects/hello-world-app` |
| App ID | `ari:cloud:ecosystem::app/667188ca-4fcd-4cb2-8b39-d6dfc373c17c` |
| Сайт | `dzhurynvolodymyr-dev.atlassian.net` (Jira) |
| Оточення | development |
| Версія | 4.30.0 (за експортом з Developer Console, `~/Downloads/667188ca-…-1784369506677.csv`) |
| Встановлено | 15.03.2026 16:10 |
| Змінні оточення | `OPENAI_API_KEY` (encrypted); ключ відкликано, OpenAI відповідає "Incorrect API key provided" |
| Ключ модуля | `hello-world-issue-panel` (з URL `…/static/hello-world-app-hello-world-issue-panel`) |
| Тестова задача | `TEST-1`, issue id `10000`, cloud id `01d2ab55-a47f-46a3-9202-27d1f972bc46` |

Старий застосунок лишається як є і служить еталоном. Новий (`jira/requirements-assistant`) має свій App ID.

## Панелі (issue panel, UI Kit `render: native`)
1. **Requirements analyzer**: Quick Analysis / Custom Analysis.
2. **Generate test cases**: Quick Test Cases / Custom Test Cases, кнопка Export.

## Архітектура (за історією промптів)
- Опис задачі читається на фронтенді через `requestJira` (від імені користувача) і перетворюється з ADF на текст функцією `extractTextFromADF`. З бекенду (`asApp`) запит давав 401.
- Резолвер викликає OpenAI Chat Completions зі structured JSON output. Найдешевша модель, ключ береться з `process.env.OPENAI_API_KEY`.
- Генерація тест-кейсів падала по таймауту ("Tunnel could not be reached"). `timeoutSeconds` для UI-резолвера заборонений: "Timeout is not applicable for function resolver: not referenced by a consumer module". Тому треба обмежувати `max_tokens` і робити паралельні запити по модулях.

## Що не вдалося відновити
- Вихідний код: локальна папка, транскрипти Claude Code і file-history видалені. Time Machine вимкнений, git-репозиторію не знайдено.
- Фронтенд-бандл 4.30.0 можна витягти з браузера, відкривши TEST-1 (потрібне розширення Claude in Chrome). Бекенд з Forge витягти неможливо.
- `docs/analyze_requirements.md`, `task/requirement-analyzer/*`, `task/test-cases/*` (прототипи, опис, export.png).

## Стан на 02.10.2026
- `dzhurynvolodymyr-dev.atlassian.net` у Chrome віддає 404 "Page Unavailable" на всі сторінки (`/browse/TEST-1`, `/jira`), хоча `/_edge/tenant_info` ще повертає cloudId. Тому бандл старої версії витягнути не вдалося.
- Новий застосунок ставимо на `qa-automation-dev.atlassian.net` (там уже стоїть Risk assessment з `jira/risk-assistant`). Старого застосунку на цьому сайті немає.

## Фронтенд відновлено з source maps (02.10.2026)
- Користувач встановив старий застосунок на `qa-automation-dev.atlassian.net`. На SCRUM-22 панелі вантажать ресурси `main` і `testCaseMain` з `*.cdn.prod.atlassian-dev.net/667188ca-…/ce973632-…/4b84cf5c-…/`.
- Бандли віддаються разом із `*.js.map`, у яких є `sourcesContent`. Оригінальний код (`webpack://jira-issue-panel-ui-kit/./src/frontend/...`) лежить у `recovered/original/`, сирі файли в `recovered/bundles/`.
- Контракт резолверів (з фронтенду):
  - `invoke('analyzeRequirements', { description, modules })` повертає `{ result: { summary, gaps|inconsistencies|questions|assumptions: [{ title, impact, reference }] } }` або `{ error }`;
  - `invoke('generateTestCases', { description, modules })` повертає `{ result: { summary, functional|nonFunctional|blackBox|negative|edgeCase|ui: [{ title, priority, description, preconditions, steps: [{ description, testData, expectedResult }], reference }] } }` або `{ error }`.
- Бекенд у бандлах не міститься. Його відтворено в `src/` під цей контракт.

## Промпти (recovered/code1.js, code2.js)
- Псевдокод зі статті, не робочий код бекенду. Назви модулів, їхні промпти і температури (аналіз 0.2, тест-кейси 0.3) перенесено в `src/requirements-analysis.js` і `src/test-cases.js` дослівно.
- Модуль `questions` в оригіналі називався "Clarifying Questions" і шукав неоднозначності (vague quantifiers, polysemous terms).
- Промпти для `nonFunctional`, `blackBox` і `ui` не збереглися. Їх написано в тому самому стилі.
- Тест-кейси генеруються окремим викликом на кожен модуль (`generateTestCases(requirementText, module)`), так само працює і новий бекенд.
