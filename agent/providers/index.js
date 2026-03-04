const providers = {
    openai: require('./openai'),
    // gemini: require('./gemini'),
    // anthropic: require('./anthropic'),
};

// Maps provider names to their environment variable for the API key
const API_KEY_MAP = {
    openai: 'OPENAI_API_KEY',
    // gemini: 'GOOGLE_API_KEY',
    // anthropic: 'ANTHROPIC_API_KEY',
};

function getProvider(name) {
    const provider = providers[name];
    if (!provider) {
        const available = Object.keys(providers).join(', ');
        throw new Error(`Unknown LLM provider: "${name}". Available: ${available}`);
    }
    return provider;
}

module.exports = { getProvider, API_KEY_MAP };
