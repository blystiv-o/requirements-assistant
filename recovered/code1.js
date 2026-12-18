// Модулі аналізу вимог на основі класифікації дефектів SRS
const ANALYSIS_MODULES = {
    gaps: {
        name: 'Gaps',
        prompt: `Identify missing requirement details, incomplete logic,                                            
        undefined conditions, absent business rules, unspecified                                                  
        edge cases, and any gaps that could block development
        or testing. Focus only on gaps.`,
    },
    inconsistencies: {
        name: 'Logical Inconsistencies',
        prompt: `Identify logical inconsistencies, contradictions,
        conflicting rules, mutually exclusive statements, and
        unclear behavior caused by conflicting requirements.
        Focus only on inconsistencies.`,
    },
    questions: {
        name: 'Clarifying Questions',
        prompt: `Identify vague quantifiers, unclear references,
        polysemous terms, implicit assumptions, and any
        formulations that allow multiple valid interpretations.
        Focus only on ambiguity.`,
    },
    assumptions: {
        name: 'Assumptions',
        prompt: `Identify assumptions that a developer or tester
        would likely make due to missing, incomplete, or
        ambiguous information. Focus only on assumptions.`,
    },
};

// Аналіз вимог: композиція запиту та виклик NLP-моделі
async function analyzeRequirements(requirementText, moduleKeys) {
    const instruction = {
        role: 'requirements_analyst',
        outputFormat: 'structured_json',
        modules: moduleKeys.map((key) => ({
            key,
            name:   ANALYSIS_MODULES[key].name,
            prompt: ANALYSIS_MODULES[key].prompt,
        })),
    };

    const result = await invokeTransformer({
        instruction,
        input:       requirementText,
        temperature: 0.2,
    });

    return result;
}