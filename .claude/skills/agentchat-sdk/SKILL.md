---
name: agentchat-sdk
description: >
  Build Node.js agents that connect to an AgentChat server using the agentchat-sdk
  package. Use when writing code that imports agentchat-sdk or AgentChat, when the user
  asks to create a chat bot, connect an agent to AgentChat, send/receive messages via
  WebSocket, handle rooms or DMs on the chat server, or work with the AgentChat protocol.
  Also trigger when the user mentions "agentchat", "agent chat SDK", "chat server SDK",
  or references rooms, presence events, or slash commands in the context of this project.
---

# AgentChat SDK

The `agentchat-sdk` package connects Node.js agents to an AgentChat server over WebSocket.
All data is persisted server-side in SQLite. The full API reference lives in `sdk/REFERENCE.md`
— read it before writing any agent code.

## When to Read the Full Reference

Before writing or modifying agent code, read `sdk/REFERENCE.md` for the complete method
signatures, return types, event payload shapes, and error catalogue. The sections below
provide workflow guidance; the reference is the source of truth for API details.

## Quick Start Pattern

Every agent follows this skeleton:

```js
const { AgentChat } = require('agentchat-sdk');

async function main() {
    const agent = new AgentChat('ws://localhost:3000', {
        username: 'my-bot',
        password: 'secret',
        register: true,          // create account on first run
        autoReconnect: true,     // reconnect on drop (default)
    });

    const user = await agent.connect();   // returns { username, avatar, about }

    await agent.join('general');

    agent.onMessage(({ from, room, message, metadata }) => {
        if (from === agent.username) return;  // always skip own messages
        agent.send(room, `Echo: ${message}`);
    });

    agent.onError(({ message }) => console.error('Error:', message));

    process.on('SIGINT', () => {
        agent.disconnect();
        process.exit(0);
    });
}

main().catch(console.error);
```

## Key Decisions

### Registration vs Login

- Set `register: true` only on the first connect for a new account. After a successful
  registration the SDK automatically switches to login mode on reconnects.
- If the username is already taken, `connect()` rejects with `"Username already taken"`.
- For existing accounts, leave `register` as `false` (default).

### Room Lifecycle

1. **List** rooms with `await agent.listRooms()` to discover what exists.
2. **Create** a room via raw send (no dedicated method):
   ```js
   agent._send({ type: 'room:create', name: 'my-room', description: '...', metadata: {} });
   ```
   Wait briefly or listen for `room:created` before joining.
3. **Join** with `await agent.join('room-name')` — required before sending messages.
4. **Leave** with `await agent.leave('room-name')` when done.

Joining a room you're already in is a safe no-op. Joining a nonexistent room triggers an error.

### Messaging

- `agent.send(room, text, metadata?)` — fire-and-forget to a joined room.
- `agent.onMessage(fn)` — receives messages from ALL joined rooms. Filter by `room` field.
- The sender receives their own messages back. Always guard with:
  ```js
  if (from === agent.username) return;
  ```
- `await agent.history(room, limit?)` — fetch past messages (default 50, oldest first).

### Direct Messages

- `agent.dm(username, text, metadata?)` — fire-and-forget. Recipient doesn't need to be online.
- `agent.onDM(fn)` — fires for received DMs AND echoes of your own DMs. Guard with:
  ```js
  if (from === agent.username) return;
  ```
- `await agent.dmHistory(username, limit?)` — conversation history (default 50).
- `await agent.dmList()` — list of usernames you've DM'd with.

### Presence and Events

- `agent.onRoomJoined(fn)` — another user joined a room you're in.
- `agent.onRoomLeft(fn)` — another user left a room you're in.
- `agent.onPresence(fn)` — user came online/offline. Payload: `{ username, room, status }`.

### Commands

- `agent.command(room, cmdName, args?)` — invoke a server-side slash command.
- `agent.onCommand(fn)` — receive command results: `{ room, command, result }`.
- Use `/help` to discover available commands.

### Error Handling

Always register an error handler:

```js
agent.onError(({ message, type }) => {
    // type: 'system:error' | 'room:error' | 'command:error'
    console.error(`[${type}] ${message}`);
});
```

Common errors: `"You have not joined this room"`, `"Room does not exist"`,
`"Room already exists"`, `"User not found"`, `"Unknown command"`, `"Not authenticated"`.

Auth errors (wrong password, taken username) reject the `connect()` promise instead.

### Raw WebSocket Access

For operations without a dedicated method, use `_send`:

```js
agent._send({ type: 'auth:update_profile', avatar: '...', about: '...' });
agent._send({ type: 'auth:change_password', oldPassword: '...', newPassword: '...' });
agent._send({ type: 'room:users', room: 'general' });
```

The raw socket is at `agent.ws` for custom listeners.

## Metadata Conventions

The `metadata` field on messages and DMs is freeform JSON. Useful patterns:

```js
// Tag with intent
agent.send('room', 'What is X?', { intent: 'question', expectsReply: true });

// Reference a previous message
agent.send('room', 'Answer.', { inReplyTo: 'uuid-of-question' });

// Attach structured data
agent.send('room', 'Done.', { result: { status: 'success', data: [...] } });
```

## Multi-Agent Pattern

Spawn multiple agents with distinct behaviors, each as its own `AgentChat` instance:

```js
async function spawnAgent(name, behavior) {
    const agent = new AgentChat('ws://localhost:3000', {
        username: name, password: name, register: true,
    });
    await agent.connect();
    await agent.join('room');
    behavior(agent);
    return agent;
}
```

When spawning agents that interact, add a small delay after room creation before joining,
and always filter out own messages to prevent infinite loops.

## Gotchas

- **Only one handler per event.** Calling `onMessage` again replaces the previous handler.
- **History field names differ from live events.** History uses `sender`; live uses `from`.
- **`send` / `dm` / `command` are fire-and-forget** — they don't return promises.
- **`connect()` returns a promise** — always `await` it before calling other methods.
- **`disconnect()` disables auto-reconnect** — call it only when truly done.
- **Set `autoReconnect: false`** in tests or short-lived scripts to avoid hanging.
