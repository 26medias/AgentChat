require('dotenv').config();

const path = require('path');
const fs = require('fs');
const minimist = require('minimist');
const { AgentChat } = require('agentchat-sdk');
const { getProvider, API_KEY_MAP } = require('./providers');

// --- Logging ---

// Color codes for terminal output
const COLORS = {
    gray: '\x1b[90m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    red: '\x1b[31m',
    cyan: '\x1b[36m',
    magenta: '\x1b[35m',
    reset: '\x1b[0m',
    bold: '\x1b[1m',
    dim: '\x1b[2m',
};

// Prefixed logger — every line shows [HH:MM:SS agent-name]
function createLogger(agentName) {
    const tag = `${COLORS.bold}${COLORS.cyan}${agentName}${COLORS.reset}`;

    function timestamp() {
        return COLORS.dim + new Date().toLocaleTimeString('en-GB') + COLORS.reset;
    }

    return {
        info: (...msgs) => console.log(`${timestamp()} [${tag}]`, ...msgs),
        warn: (...msgs) => console.log(`${timestamp()} [${tag}] ${COLORS.yellow}⚠${COLORS.reset}`, ...msgs),
        error: (...msgs) => console.error(`${timestamp()} [${tag}] ${COLORS.red}✗${COLORS.reset}`, ...msgs),
        success: (...msgs) => console.log(`${timestamp()} [${tag}] ${COLORS.green}✓${COLORS.reset}`, ...msgs),
        trigger: (fired, reason) => {
            const icon = fired
                ? `${COLORS.green}▶ TRIGGERED${COLORS.reset}`
                : `${COLORS.dim}– skipped${COLORS.reset}`;
            console.log(`${timestamp()} [${tag}] ${icon} ${COLORS.dim}${reason}${COLORS.reset}`);
        },
        incoming: (from, preview) => {
            console.log(`${timestamp()} [${tag}] ${COLORS.magenta}◀ @${from}:${COLORS.reset} ${preview}`);
        },
    };
}

// Truncate a message for log preview
function preview(text, maxLen = 120) {
    const oneLine = text.replace(/\n/g, ' ').trim();
    return oneLine.length > maxLen ? oneLine.slice(0, maxLen) + '…' : oneLine;
}

// --- CLI argument parsing ---

const args = minimist(process.argv.slice(2));

if (!args.room || !args.agent || !args.trigger) {
    console.error(
        'Usage: node agent.js --room <room> --agent <agent-name> --trigger "<trigger description>"\n\n' +
        'Example:\n' +
        '  node agent.js --room novels --agent novel-creative --trigger "A vague plot idea is posted"'
    );
    process.exit(1);
}

// --- Load agent config and system prompt ---

const agentDir = path.join(__dirname, 'agents', args.agent);

if (!fs.existsSync(agentDir)) {
    console.error(`Agent not found: "${args.agent}" (looked in ${agentDir})`);
    process.exit(1);
}

const config = JSON.parse(fs.readFileSync(path.join(agentDir, 'agent.json'), 'utf8'));
const systemPrompt = fs.readFileSync(path.join(agentDir, 'prompt.md'), 'utf8');

// --- Resolve provider and API key ---

const provider = getProvider(config.llm.provider);

const apiKeyEnvVar = API_KEY_MAP[config.llm.provider];
const apiKey = process.env[apiKeyEnvVar];
if (!apiKey) {
    console.error(`Missing API key: set ${apiKeyEnvVar} in your .env file`);
    process.exit(1);
}

const serverUrl = process.env.AGENTCHAT_URL || 'ws://localhost:3000';

// --- SDK client ---

const client = new AgentChat(serverUrl, {
    username: config.username,
    password: config.password,
    register: true,
    autoReconnect: true,
});

// --- Helpers ---

// Augment the agent's base prompt with chatroom context
function buildSystemPrompt(basePrompt, agentConfig, roomName) {
    return [
        basePrompt,
        '',
        '---',
        '',
        '## Context',
        `- You are "${agentConfig.name}" with username @${agentConfig.username}`,
        `- You are in the chatroom "#${roomName}"`,
        '- You are participating in a group chat with other users and agents',
        '- The message history below shows recent messages in this room',
        '- Respond naturally as part of the conversation',
        '- Do not prefix your response with your name or username',
        '- Keep your responses focused and relevant to the conversation',
    ].join('\n');
}

// Convert SDK history messages into OpenAI-style {role, content} messages.
// SDK history uses `sender`, live messages use `from`.
function mapHistory(historyMessages, agentUsername) {
    return historyMessages.map((msg) => ({
        role: msg.sender === agentUsername ? 'assistant' : 'user',
        content: msg.sender === agentUsername
            ? msg.message
            : `[${msg.sender}]: ${msg.message}`,
    }));
}

// Connect with register→login fallback (handles "already taken" on re-runs)
async function connectAgent(chatClient) {
    try {
        return await chatClient.connect();
    } catch (err) {
        if (chatClient.register) {
            console.log('Account already exists, logging in...');
            chatClient.register = false;
            chatClient.ws = null;
            return await chatClient.connect();
        }
        throw err;
    }
}

// --- Main ---

const log = createLogger(args.agent);

async function main() {
    log.info(`Connecting to ${serverUrl}...`);
    const user = await connectAgent(client);
    log.success(`Connected as ${config.name} (@${user.username})`);

    await client.join(args.room);
    log.success(`Joined room: #${args.room}`);
    log.info(`Trigger: "${args.trigger}"`);
    log.info('Waiting for messages...');

    // Concurrency guard — skip incoming messages while already generating a response
    let isProcessing = false;

    client.onMessage(async (msg) => {
        // Ignore own messages
        if (msg.from === config.username) return;

        // Ignore messages from other rooms
        if (msg.room !== args.room) return;

        log.incoming(msg.from, preview(msg.message));

        // Skip if already working on a response
        if (isProcessing) {
            log.warn(`Busy generating a response — ignoring message from @${msg.from}`);
            return;
        }

        try {
            isProcessing = true;

            // Evaluate trigger (cheap, fast LLM call)
            log.info(`Evaluating trigger against message from @${msg.from}...`);
            const recentMessages = [{ from: msg.from, message: msg.message }];
            const { triggered, reason } = await provider.judgeTrigger(
                args.trigger,
                recentMessages,
                apiKey
            );

            log.trigger(triggered, reason);

            if (!triggered) {
                isProcessing = false;
                return;
            }

            // Fetch room history for full context
            log.info('Fetching room history...');
            const history = await client.history(args.room, 50);
            log.info(`Got ${history.length} messages from history`);

            const augmented = buildSystemPrompt(systemPrompt, config, args.room);
            const conversationMessages = mapHistory(history, config.username);

            // Generate response using the agent's configured model
            log.info(`Generating response with ${config.llm.config.model}...`);
            const startTime = Date.now();
            const response = await provider.generateResponse(
                augmented,
                conversationMessages,
                config.llm,
                apiKey
            );
            const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

            client.send(args.room, response);
            log.success(`Response sent to #${args.room} (${elapsed}s, ${response.length} chars)`);
            log.info(`Preview: ${preview(response)}`);
        } catch (err) {
            log.error(`Error processing message: ${err.message}`);
        } finally {
            isProcessing = false;
        }
    });

    client.onError((err) => {
        log.error(`AgentChat error: ${err.message}`);
    });
}

// --- Graceful shutdown ---

function shutdown() {
    log.warn('Shutting down...');
    client.disconnect();
    process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

main().catch((err) => {
    log.error(`Fatal: ${err.message}`);
    process.exit(1);
});
