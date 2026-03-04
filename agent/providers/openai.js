const OpenAI = require('openai');

// Cheap, fast trigger evaluation — determines if the agent should respond.
// Returns { triggered: boolean, reason: string } so callers can log the reasoning.
async function judgeTrigger(triggerDescription, recentMessages, apiKey) {
    const client = new OpenAI({ apiKey });

    // Format the recent messages for the prompt
    const formatted = recentMessages
        .map((m) => `[${m.from}]: ${m.message}`)
        .join('\n');

    const response = await client.chat.completions.create({
        model: 'gpt-4.1-nano',
        temperature: 0,
        max_tokens: 50,
        messages: [
            {
                role: 'system',
                content:
                    'You are a trigger evaluator. You receive a trigger description and recent chat messages. ' +
                    'Respond in this exact format:\n' +
                    'DECISION: yes/no\n' +
                    'REASON: <one short sentence explaining why>',
            },
            {
                role: 'user',
                content: `Trigger: ${triggerDescription}\n\nRecent messages:\n${formatted}`,
            },
        ],
    });

    const raw = response.choices[0].message.content.trim();
    const triggered = raw.toLowerCase().includes('decision: yes');
    // Extract the reason line, or fall back to the full raw output
    const reasonMatch = raw.match(/REASON:\s*(.+)/i);
    const reason = reasonMatch ? reasonMatch[1].trim() : raw;

    return { triggered, reason };
}

// Full response generation using the agent's configured model and parameters
async function generateResponse(systemPrompt, conversationMessages, llmConfig, apiKey) {
    const client = new OpenAI({ apiKey });

    const messages = [
        { role: 'system', content: systemPrompt },
        ...conversationMessages,
    ];

    // GPT-5 family models are reasoning models — they reject sampling params
    // (temperature, top_p, frequency_penalty, presence_penalty).
    // GPT-4.x models support them. Route based on model name.
    const isReasoning = llmConfig.config.model.startsWith('gpt-5');

    const params = { model: llmConfig.config.model, messages };

    if (isReasoning) {
        // Reasoning models only accept reasoning_effort
        if (llmConfig.config.reasoning_effort) {
            params.reasoning_effort = llmConfig.config.reasoning_effort;
        }
    } else {
        // Standard models accept sampling parameters
        if (llmConfig.temperature != null) params.temperature = llmConfig.temperature;
        if (llmConfig.top_p != null) params.top_p = llmConfig.top_p;
        if (llmConfig.frequency_penalty) params.frequency_penalty = llmConfig.frequency_penalty;
        if (llmConfig.presence_penalty) params.presence_penalty = llmConfig.presence_penalty;
    }

    const response = await client.chat.completions.create(params);

    return response.choices[0].message.content;
}

module.exports = { judgeTrigger, generateResponse };
