# UI-специфікація (за скрінами з `../screens/`)

> Складена до того, як знайшовся оригінальний фронтенд. Тепер еталон — код у `../recovered/original/`, а там, де ця специфікація з ним розходиться, правий код.

## Requirements analyzer
Скріни: `photo_2026-10-02_22-56-58.jpg`, `photo_2026-10-02_22-57-02.jpg`.

- Заголовок панелі "Requirements analyzer". Таби **Quick Analysis** | **Custom Analysis**, між табами і контентом є відступ.
- Quick:
  - текст "Analyze all requirements at once: gaps, inconsistencies, questions, and assumptions.";
  - кнопка `primary` з іконкою ▷ (`vid-play`) "Analyze Requirements", не на всю ширину.
- Custom: перемикачі модулів (Gaps, Inconsistencies, Questions, Assumptions) і кнопка аналізу. Звіт містить тільки обрані модулі.
- Результат: вертикальний стек блоків зі спільними рамками, без зовнішньої рамки.
  1. Заголовний блок "REQUIREMENTS ANALYSIS RESULT" (жирний, капс).
  2. **Summary**: іконка `info`, заголовок "Summary", праворуч шеврон згортання. Нижче абзац тексту.
  3. Секції **Gaps (N)**, **Inconsistencies (N)**, **Questions (N)**, **Assumptions (N)**:
     - заголовок: шеврон ліворуч (`chevron-right` згорнуто / `chevron-down` розгорнуто), назва з лічильником, праворуч синій `Badge` з N і шеврон (`chevron-down` / `chevron-up`);
     - розгорнута секція показує пункти, кожен у власній рамці.
- Пункт:
  - рядок: іконка `warning` + **title**, праворуч `Lozenge` impact (HIGH: червоний, MEDIUM: жовтий, LOW: сірий);
  - опис;
  - сірий блок `ref: "<цитата/номер пункту вимог>"`;
  - колір має тільки лейбл impact, фон картки без кольору.
- Помилка: `SectionMessage` (warning) "Analysis failed" з текстом помилки.

## Generate test cases
Скріни: `photo_2026-10-02_22-56-29.jpg`, `photo_2026-10-02_22-56-49.jpg`, `photo_2026-10-02_22-57-05.jpg`.

- Заголовок панелі "Generate test cases". Таби **Quick Test Cases** | **Custom Test Cases**.
- Quick: кнопка `primary` ▷ "Generate Test Cases". Генерує Functional і Negative.
- Custom:
  - заголовок "Test Case Modules" і `Toggle` для кожного типу: Functional Test Cases, Non-Functional Test Cases, Black-Box Test Design Techniques, Negative Test Cases, Edge Case Test Cases, UI Test Cases;
  - за замовчуванням увімкнені Functional і Negative;
  - кнопка `default` ▷ "Generate Test Cases".
- Результат:
  1. Заголовний блок "GENERATED TEST CASES", праворуч `Badge` із загальною кількістю і кнопка "Export" (неактивна, якщо тест-кейсів 0).
  2. **Summary**: іконка `info`, "Generated N test cases across M module(s)."
  3. Секції "Functional Test Cases (N)" тощо. Порожня секція показує "No functional test cases found."
- Тест-кейс (без іконки біля назви):
  - рядок: **title**, праворуч `Lozenge` priority;
  - опис;
  - **PRECONDITIONS** і текст;
  - **STEPS**: кожен крок у рамці. Перший рядок "1. <action>", далі **TEST DATA** і сірий блок на всю ширину, потім **EXPECTED RESULT** і сірий блок на всю ширину;
  - сірий блок `ref: "1.1, 1.3, 1.5"`.
- Export: прототип `task/test-cases/export.png` втрачено. У відновленій версії відкривається модальне вікно з тест-кейсами у Markdown (`CodeBlock` з копіюванням).
- Помилка: `SectionMessage` (warning) "Generation failed".

## Формат даних
```js
// Requirements analysis
{ summary: string,
  gaps|inconsistencies|questions|assumptions: [{ title, description, impact: 'HIGH'|'MEDIUM'|'LOW', ref }] }

// Test cases (один модуль)
{ testCases: [{ title, priority: 'HIGH'|'MEDIUM'|'LOW', description, preconditions,
                steps: [{ action, testData, expectedResult }], ref }] }
```
