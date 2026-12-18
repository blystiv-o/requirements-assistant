# Вибір моделі для Requirements analyzer

**Перевірено: 04.12.2026.** Розглянуто лише моделі OpenAI API, які викликаються через `POST https://api.openai.com/v1/chat/completions`. Для них не треба змінювати `manifest.yml`.

Факти взято з офіційних сторінок OpenAI, посилання стоять поруч із кожним твердженням. `platform.openai.com/docs/*` тепер переадресовує (301) на `developers.openai.com/api/docs/*`. Бенчмарки з анонсів OpenAI публікує сама про себе, і вони так і позначені. Дані Artificial Analysis позначено **[вторинне]**.

## Коротко

- **Рішення (04.12.2026):** аналізатор працює на `gpt-5.4-mini` з `reasoning_effort: "medium"`, **один** виклик на аналіз. Від другого виклику-перевірки відмовилися, тож ціни й час нижче, розраховані на 2 виклики, треба ділити на 2. Для `gpt-5.4-mini` за тим самим припущенням про reasoning це приблизно $0.035 за аналіз; її швидкість тут не міряли.
- `gpt-5-mini` зараз стоїть у `src/requirements-analysis.js`, але OpenAI вимикає його **11.12.2026**, тобто через 7 днів. Як заміну OpenAI називає `gpt-6.1-terra` ([deprecations][depr]). `gpt-4o-mini` зі `src/test-cases.js` вимикається 14.01.2027 ([deprecations][depr]).
- **Рекомендація:** `gpt-6.2-sol` з `reasoning_effort: "medium"`. **Дешевший запасний варіант:** `gpt-6.1-terra` з `medium`.
- Обидві моделі працюють на Chat Completions зі strict `json_schema`. `temperature` треба прибрати з запиту.

## Порівняння

| Модель | Статус | $ за 1M: input / cached / output | Контекст / max output | `reasoning_effort` | `temperature` | Chat Completions + strict `json_schema` |
|---|---|---|---|---|---|---|
| `gpt-6.2-astra` | актуальна, найсильніша ([models][models]) | 8 / 0.40 / 40 ([astra][astra]) | 1.05M (вхід до 922K) / 128K | low, medium, high, xhigh, max; `none` → HTTP 400 ([astra][astra]) | не передавати ([g62][g62]) | так ([astra][astra]) |
| `gpt-6.2-sol` | актуальна ([models][models]) | 2 / 0.10 / 10 ([sol][sol]) | 1.05M (922K) / 128K | low…max ([models][models]); `none` → 400; дефолт на сторінці не вказано, гайд радить починати з `medium` ([g62][g62]) | не передавати ([g62][g62]) | так ([sol][sol]) |
| `gpt-6.1-terra` | актуальна, заміна `gpt-5-mini` ([depr][depr]) | 1 / 0.05 / 5 ([terra][terra]) | 1.05M (922K) / 128K | none, low, medium (дефолт), high, xhigh, max ([terra][terra]) | тільки з `none` ([g6][g6]) | так ([terra][terra]) |
| `gpt-6-luna` | актуальна, заміна `gpt-4o-mini` ([depr][depr]) | 0.10 / 0.01 / 0.50 ([luna][luna]) | 1.05M (922K) / 128K | none, low, medium (дефолт), high, xhigh, max ([luna][luna]) | тільки з `none` ([g6][g6]) | так ([luna][luna]) |
| `gpt-5.4-mini` | активна, дати вимкнення не вказано ([5.4-mini][54mini]) | 0.75 / 0.075 / 4.50 | 400K (вхід до 272K) / 128K | none (дефолт), low, medium, high, xhigh | першоджерело не уточнює | так |
| `gpt-5-mini` (зараз у коді) | **вимикається 11.12.2026** ([depr][depr]) | 0.25 / 0.025 / 2 ([5-mini][5mini]) | 400K (272K) / 128K | на сторінці моделі не перелічено | першоджерело не уточнює | так |
| `gpt-4o-mini` (у `test-cases.js`) | **вимикається 14.01.2027** ([depr][depr]) | 0.15 / 0.075 / 0.60 ([4o-mini][4omini]) | 128K / 16,384 | не reasoning-модель | так | так |
| `gpt-5.5-pro` | активна ([5.5-pro][55pro]) | 30 / — / 180 | 1.05M / 128K | medium, high (дефолт), xhigh | — | **ні, лише Responses і Batch** ([5.5-pro][55pro]) |

- Reasoning-токени оплачуються як output і займають контекст ([reasoning][reasoning]). `max_completion_tokens` рахує і видимі, і reasoning-токени ([Chat Completions reference][chatref]).
- Strict-схема на Chat Completions вмикається через `response_format: { type: "json_schema", json_schema: { strict: true, … } }` ([chatref][chatref]). Structured Outputs працюють і в Chat Completions, і в Responses ([structured outputs][so]). Обмеження схеми: усі поля в `required`, `additionalProperties: false`, корінь має бути object, до 5000 властивостей і до 10 рівнів вкладеності, `allOf`/`not`/`if-then-else` не підтримуються. Перший запит з новою схемою працює довше ([so][so]).
- Для моделей 6.2 tool calling доступний лише через Responses ([g62][g62]). Нас це не стосується, бо ми не використовуємо tools.
- Для моделей GPT-6 сторінки показують лише один snapshot без дати ([terra][terra], [luna][luna], [astra][astra]). Тобто зафіксувати версію не вийде, і поведінка може змінитися під тим самим ID.

## Що застаріло

За сторінкою [deprecations][depr]:
- **11.12.2026:** `gpt-5-mini` (→ `gpt-6.1-terra`), `gpt-5`, `gpt-5-nano`, `gpt-5-pro`, `o3`, `o3-pro`.
- **14.01.2027:** `gpt-4o-mini-2024-07-18` (→ `gpt-6-luna`), а також `gpt-4o`, `gpt-4.1` і `gpt-4.1-mini`.
- **01.04.2027:** `gpt-5.1`, `gpt-5.4-nano`.
- Уже вимкнено 23.10.2026: `o4-mini`, `o3-mini`, `o1`, `gpt-4.1-nano`. На сторінці Models o-series більше немає ([models][models]). Як заміну o3 OpenAI називає `gpt-6.2-sol`.
- Сама Chat Completions API на сторінці deprecations не значиться. Assistants API вимкнено 26.08.2026.

## Кандидати

**`gpt-6.2-astra`.** OpenAI радить її для «demanding engineering or analysis» ([model selection][select]). Заяви OpenAI про саму себе ([анонс 6.2][a-62]): +6.2 пункта на GDPval v2 порівняно з GPT-6 Astra, новий SOTA на Harvey LAB-AA (бенчмарк не зараховує відповіді з галюцинаціями), 62.5% на AA-AnalystAgent у всіх п'яти спробах. [вторинне] AA Intelligence Index v5.0.2: 62 на xhigh/max і 57 на medium ([AA][aa-astra]).

**`gpt-6.2-sol`.** OpenAI радить саме її як стартову: «For most API workflows, start with GPT-6.2 Sol at medium reasoning effort» ([select][select]). Заяви OpenAI про саму себе ([анонс 6.2][a-62]): на FrontierCode 2.0 відстає від Astra менш ніж на 0.5 пункта за ~1/5 ціни, на LifeVal випереджає GPT-6 Astra за ~1/7 ціни, на GDPval v2 має +5.3 пункта порівняно з GPT-6.1 Sol. [вторинне] AA Index 57, тобто стільки ж, скільки Astra на medium ([AA][aa-astra]).

**`gpt-6.1-terra`.** Пряма заміна `gpt-5-mini`. Заяви OpenAI про саму себе ([анонс Terra][a-terra]): на Agents' Last Exam при medium набирає на 15 пунктів більше за GPT-5.6 Terra і йде врівень із GPT-6 Astra. На внутрішньому тесті фактичних помилок частка помилок становить 16.7% на low (у GPT-5.6 Terra 53.6%) і 4.3% на max, що «nearly matching GPT-6 Astra and GPT-6.1 Sol». Вендор також пише, що вона «over three times faster» за GPT-6 Astra і GPT-6.1 Sol на агентних задачах. [вторинне] AA Index 51 ([AA][aa-astra]).

**`gpt-6-luna`.** OpenAI радить її «for small, repeatable tasks» ([select][select]). За внутрішнім тестом фактичності на вищому effort вона рівня GPT-5.6 Sol ([анонс GPT-6][a-6]). [вторинне] AA Index 28 ([AA][aa-astra]). Для аналізу вимог, де важить якість, це замало.

**Інші.** `gpt-5.4`, `gpt-5.5` і `gpt-5.6-*` належать до старішого покоління і коштують дорожче за свої GPT-6-аналоги ([pricing][pricing]). `gpt-5.4-mini` трохи дешевша за Terra, але теж старіша, і на заміну `gpt-5-mini` OpenAI називає саме Terra ([depr][depr]). `gpt-6.1-sol` має ту саму ціну, що й `gpt-6.2-sol` ([6.1-sol][sol61]). Pro-моделі не підходять. `gpt-5.5-pro` працює лише через Responses, і запит може тривати кілька хвилин ([5.5-pro][55pro]). Режим `reasoning.mode: pro` для `gpt-6.2-sol` значиться на сторінці deprecations як заміна `o3-pro` ([depr][depr]), але приклад є лише для `v1/responses`, а відповідника в Chat Completions я не знайшов. Це спирається на сніпет пошуку з reasoning guide. Інші `*-pro` (5.4, 5.2) окремо не перевіряв.

**Чого першоджерела не дають.** OpenAI не публікує окремих результатів по мовах (зокрема для української) і окремих бенчмарків на виконання інструкцій для GPT-6.x. На сторінці Models є лише загальна фраза «multilingual capabilities» ([models][models]). Long-context-бенчмарки тут неважливі: на вході ~6k токенів, а ліміт входу 922K.

## Що це означає для поточного виклику

Analyzer (`src/requirements-analysis.js`) уже передає `reasoning_effort: "medium"`, не передає `temperature` і має `MAX_TOKENS = 25_000`. Тому для переходу на `gpt-6.2-sol` чи `gpt-6.1-terra` достатньо змінити назву моделі. Правила, на яких це тримається:

1. `temperature` не передавати. На 6.2 цей параметр не підтримується ([g62][g62]). На Terra і Luna він працює лише з `reasoning_effort: "none"` ([g6][g6]), тобто фактично вимикає reasoning, а саме reasoning тут дає якість. Це стосується й `src/test-cases.js`, коли його переводитимуть з `gpt-4o-mini` (до 14.01.2027): там зараз `temperature: 0.3`.
2. `reasoning_effort: "none"` на 6.2 повертає 400, а `minimal` гайд радить замінити на `low` ([g62][g62]).
3. `max_completion_tokens` має вміщати reasoning. OpenAI радить для початку залишати щонайменше 25,000 токенів ([reasoning][reasoning]).
4. Strict `json_schema` у Chat Completions лишається як є. Переходити на Responses не потрібно.
5. Варто логувати `usage.completion_tokens_details.reasoning_tokens` ([chatref][chatref]), щоб замінити припущення нижче реальними числами.

## Вартість одного аналізу

Припущення: 2 виклики на один аналіз (чернетка і перевірка). На кожен виклик ~6k input, ~3k видимого output і **R reasoning-токенів**. R я **припускаю**, бо OpenAI не публікує типових значень: 4,000 на виклик для medium і 8,000 для песимістичного сценарію. Кешування не враховано. Формула: `12k × input + 2 × (3k + R) × output`.

| Модель | medium, R = 4k (14k output) | R = 8k (22k output) |
|---|---|---|
| `gpt-6.2-astra` | $0.66 | $0.98 |
| `gpt-6.2-sol` | **$0.16** | $0.24 |
| `gpt-6.1-terra` | **$0.08** | $0.12 |
| `gpt-5.4-mini` | $0.07 | $0.11 |
| `gpt-5-mini` (для порівняння) | $0.03 | $0.05 |
| `gpt-6-luna` | $0.008 | $0.012 |
| `gpt-4o-mini` (без reasoning, 6k output) | $0.005 | — |

## Час виконання

Першоджерела OpenAI конкретних чисел не дають, на сторінках лише якісні мітки. Нижче оцінка **[вторинне]** за Artificial Analysis на medium: швидкість у ток/с і час до першого токена відповіді (TTFAT). Час виклику ≈ TTFAT + 3,000 / швидкість.

| Модель | ток/с | TTFAT | ≈ 1 виклик | ≈ аналіз (2 виклики) | на high, аналіз |
|---|---|---|---|---|---|
| `gpt-6.2-astra` ([AA][aa-astra]) | 38 | 4.2 с | 83 с | 166 с | ~200 с |
| `gpt-6.2-sol` ([AA][aa-sol]) | 53 | 4.3 с | 61 с | 122 с | ~150 с |
| `gpt-6.1-terra` ([AA][aa-terra]) | 53 | 6.0 с | 63 с | 125 с | ~152 с |
| `gpt-6-luna` ([AA][aa-luna]) | 126 | 4.5 с | 28 с | 57 с | ~63 с |

Усі моделі вкладаються в бюджет 300 с навіть на high. У коді зараз `WORKER_TIMEOUT_SECONDS = 600` (`src/runs.js`), тож запас ще більший. Найменший запас у Astra на high.

## Рекомендація

**Основна модель: `gpt-6.2-sol` з `reasoning_effort: "medium"` для обох викликів.** Саме з неї OpenAI радить починати більшість API-задач ([select][select]). За заявами OpenAI, вона близька до Astra за значно меншу ціну ([a-62][a-62]). [вторинне] Її AA Index такий самий, як у Astra на medium. Вартість ~$0.16 за аналіз (у ~5 разів більше, ніж `gpt-5-mini`), час ~2 хв. Manifest міняти не треба.

**Чому не Astra за замовчуванням.** Вона в 4 рази дорожча (~$0.66 за аналіз) і повільніша (38 ток/с проти 53, [вторинне]). Перевага над Sol на medium не підтверджена жодним джерелом, яке я знайшов. Варто прогнати її на тому самому eval-наборі й переходити лише тоді, коли точність знахідок помітно вища.

**Дешевший запасний варіант: `gpt-6.1-terra` з `medium`.** ~$0.08 за аналіз. Це офіційна заміна `gpt-5-mini`, і для неї є вендорські дані про низьку частку фактичних помилок ([a-terra][a-terra]).

**Не брати:** `gpt-5-mini`, бо його вимикають 11.12.2026. `gpt-6-luna` теж не підходить, якщо важлива якість. Pro-моделі не підходять, бо працюють лише через Responses і відповідають хвилинами.

**Як перевірити вибір.** Взяти 20–30 реальних задач (українською та англійською) і прогнати через Sol, Terra і, за бажання, Astra. Порівняти частку знахідок, підкріплених дослівною цитатою, кількість дублікатів і загальних шаблонних пунктів, а також `reasoning_tokens`.

## Джерела

Першоджерела (OpenAI):
- Models: https://developers.openai.com/api/docs/models
- Pricing: https://developers.openai.com/api/docs/pricing
- Deprecations: https://developers.openai.com/api/docs/deprecations
- Сторінки моделей: https://developers.openai.com/api/docs/models/gpt-6.2-astra, https://developers.openai.com/api/docs/models/gpt-6.2-sol, https://developers.openai.com/api/docs/models/gpt-6.1-terra, https://developers.openai.com/api/docs/models/gpt-6-luna, https://developers.openai.com/api/docs/models/gpt-6.1-sol, https://developers.openai.com/api/docs/models/gpt-5.4-mini, https://developers.openai.com/api/docs/models/gpt-5-mini, https://developers.openai.com/api/docs/models/gpt-4o-mini, https://developers.openai.com/api/docs/models/gpt-5.5-pro
- Reasoning models: https://developers.openai.com/api/docs/guides/reasoning
- Using GPT-6.2: https://developers.openai.com/api/docs/guides/latest-model
- Using GPT-6 (GPT-6 і 6.1, правило для `temperature`): https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6-astra
- Structured Outputs: https://developers.openai.com/api/docs/guides/structured-outputs
- Model selection: https://developers.openai.com/api/docs/guides/model-selection
- Chat Completions reference: https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create
- Анонси (бенчмарки, які OpenAI публікує про себе): https://openai.com/index/introducing-gpt-6-2-astra-sol/, https://openai.com/index/introducing-gpt-6-1-terra/, https://openai.com/index/introducing-gpt-6-sol-and-luna/

Вторинні джерела (Artificial Analysis, швидкість і Intelligence Index v5.0.2; швидкість усереднено за 5 днів):
- https://artificialanalysis.ai/models/gpt-6-2-astra, https://artificialanalysis.ai/models/gpt-6-2-sol, https://artificialanalysis.ai/models/gpt-6-1-terra, https://artificialanalysis.ai/models/gpt-6-luna

[models]: https://developers.openai.com/api/docs/models
[pricing]: https://developers.openai.com/api/docs/pricing
[depr]: https://developers.openai.com/api/docs/deprecations
[astra]: https://developers.openai.com/api/docs/models/gpt-6.2-astra
[sol]: https://developers.openai.com/api/docs/models/gpt-6.2-sol
[terra]: https://developers.openai.com/api/docs/models/gpt-6.1-terra
[luna]: https://developers.openai.com/api/docs/models/gpt-6-luna
[sol61]: https://developers.openai.com/api/docs/models/gpt-6.1-sol
[54mini]: https://developers.openai.com/api/docs/models/gpt-5.4-mini
[5mini]: https://developers.openai.com/api/docs/models/gpt-5-mini
[4omini]: https://developers.openai.com/api/docs/models/gpt-4o-mini
[55pro]: https://developers.openai.com/api/docs/models/gpt-5.5-pro
[reasoning]: https://developers.openai.com/api/docs/guides/reasoning
[g62]: https://developers.openai.com/api/docs/guides/latest-model
[g6]: https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6-astra
[so]: https://developers.openai.com/api/docs/guides/structured-outputs
[select]: https://developers.openai.com/api/docs/guides/model-selection
[chatref]: https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create
[a-62]: https://openai.com/index/introducing-gpt-6-2-astra-sol/
[a-terra]: https://openai.com/index/introducing-gpt-6-1-terra/
[a-6]: https://openai.com/index/introducing-gpt-6-sol-and-luna/
[aa-astra]: https://artificialanalysis.ai/models/gpt-6-2-astra
[aa-sol]: https://artificialanalysis.ai/models/gpt-6-2-sol
[aa-terra]: https://artificialanalysis.ai/models/gpt-6-1-terra
[aa-luna]: https://artificialanalysis.ai/models/gpt-6-luna
