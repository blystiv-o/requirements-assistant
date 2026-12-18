// Модулі генерації тест-кейсів за типами тестування
const TEST_CASE_MODULES = {
    functional: {
        name: 'Functional Test Cases',
        prompt: `Generate functional test cases that verify core                                                    
        features and expected behavior. Cover positive flows,
        main user journeys, and feature interactions.`,
    },
    negative: {
        name: 'Negative Test Cases',
        prompt: `Generate negative test cases that verify the system
        handles invalid input, error conditions, unauthorized
        access, and unexpected user behavior gracefully.`,
    },
    edgeCase: {
        name: 'Edge Case Test Cases',
        prompt: `Generate edge case test cases targeting boundary
        conditions, extreme values, empty inputs, maximum
        lengths, and unusual but valid input combinations.`,
    },
    // ... nonFunctional, ui
};

// Схема вихідного тест-кейсу
const TEST_CASE_SCHEMA = {
    title:         'string',
    priority:      'HIGH | MEDIUM | LOW',
    description:   'string',
    preconditions: 'string',
    steps: [{
        description:    'string',
        testData:       'string',
        expectedResult: 'string',
    }],
    reference: 'string',
};

// Генерація тест-кейсів на основі проаналізованих вимог
async function generateTestCases(requirementText, module) {
    const result = await invokeTransformer({
        instruction: {
            role: 'test_case_engineer',
            moduleName:   module.name,
            modulePrompt: module.prompt,
            outputSchema: TEST_CASE_SCHEMA,
        },
        input:       requirementText,
        temperature: 0.3,
    });

    return result;
}