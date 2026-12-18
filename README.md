# Requirements assistant

Forge-застосунок для Jira з двома issue panel (UI Kit):
- **Requirements analyzer** шукає в тексті задачі gaps, inconsistencies, questions і assumptions;
- **Generate test cases** генерує тест-кейси за типами і експортує їх у Markdown.

Це відновлена версія видаленого `hello-world-app`. Звідки взято вимоги і що відомо про старий застосунок, описано в `docs/`.

## Структура
```
manifest.yml                         модулі (дві панелі, черга ai-runs), ресурси, permissions
src/index.js                         резолвери startRun, getRun → { result } | { error }; runWorker для черги
src/runs.js                          запуски: старт, стан, фонове виконання, зберігання в Forge KVS
src/jira.js                          читання опису задачі від імені користувача
src/adf.js                           ADF → текст зі збереженням рядків і нумерації
src/openai.js                        виклик OpenAI (structured JSON output, спільний бюджет часу run)
src/requirements-analysis.js         промпт і схема аналізу вимог (reasoning-модель)
src/test-cases.js                    промпт і схема тест-кейсів (паралельно, один запит на модуль)
src/frontend/                        фронтенд старого застосунку (з source maps); стан запуску в useRun і RunView
recovered/original/                  оригінальний фронтенд без змін, як він був у версії 4.30.0
recovered/bundles/                   сирі бандли і source maps з CDN Forge
docs/                                історія промптів, вимоги, UI-специфікація, факти про старий застосунок
screens/                             скріни старої версії
```

## Команди
Forge CLI 13.x не працює на Node 22.23.1, тому спершу `nvm use` (`.nvmrc` = 22.12.0).

```sh
npm install
npm test                                   # юніт-тести (node --test)
forge register "Requirements analyzer"     # один раз: вписує app.id у manifest.yml
forge variables set --encrypt -e development OPENAI_API_KEY <ключ>
forge lint
forge deploy -e development                # після зміни scopes: --approve MAJOR_VERSION_RULE
forge install --site qa-automation-dev.atlassian.net --product jira -e development
forge install --upgrade --site qa-automation-dev.atlassian.net --product jira -e development   # після зміни scopes
forge logs -e development --since 15m
```

Після зміни змінних оточення потрібен `forge deploy`, бо значення підхоплюються тільки новим деплоєм.

## Обмеження
- UI-резолвер має фіксований таймаут 25 с, тому OpenAI викликається у фоновій функції `run-worker` з черги (до 300 с). Панель запускає run і опитує його стан; результат зберігається у Forge KVS і спільний для всіх користувачів задачі.
- Опис задачі читає бекенд від імені користувача (`asUser`). Перший запуск просить користувача дозволити доступ.
