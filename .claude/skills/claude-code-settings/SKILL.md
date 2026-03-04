---
name: claude-code-settings
description: >
  Manage Claude Code project and user settings via .claude/settings.json files.
  Use this skill whenever the user wants to configure Claude Code behavior, set up
  permissions (allow/deny/ask rules), configure sandboxing, set environment variables,
  change the default model, configure hooks, manage MCP server settings, set up
  plugin configuration, exclude sensitive files, or adjust any Claude Code setting.
  Also trigger when the user mentions "settings.json", "permissions", "allowed tools",
  "deny rules", "sandbox", "Claude Code config", "project settings", "managed settings",
  or asks how to customize Claude Code behavior for their team or project. Even if
  they just say "configure Claude Code" or "set up permissions", use this skill.
---

# Claude Code Settings Skill

This skill helps users view, create, and modify Claude Code `settings.json` files.
It guides them through available options, explains the settings hierarchy, and
generates valid configuration.

## Workflow

1. **Determine scope**: Ask which settings file the user wants to modify:
   - **Project shared** (`.claude/settings.json`) — checked into git, shared with team
   - **Project local** (`.claude/settings.local.json`) — git-ignored, personal project prefs
   - **User global** (`~/.claude/settings.json`) — applies to all projects

2. **Identify what to configure**: Use the reference below or read `references/settings-reference.md` for the full settings catalog. Common categories:
   - Permissions (allow/deny/ask rules)
   - Sandbox configuration
   - Environment variables
   - Model override
   - Hooks
   - MCP server settings
   - Plugin configuration
   - Company announcements
   - Other options (cleanup period, co-authored-by, output style, etc.)

3. **Generate or update the settings file**: Read the existing file if present, merge the user's requested changes, and write it back. Always validate JSON.

4. **Explain what changed**: Briefly tell the user what each setting does and any precedence implications.

## Settings File Locations

| Scope | Path | Shared? | Precedence |
|-------|------|---------|------------|
| Enterprise managed | `/Library/Application Support/ClaudeCode/managed-settings.json` (macOS) or `/etc/claude-code/managed-settings.json` (Linux) | IT-deployed | Highest |
| CLI arguments | `--flag` on launch | Session only | ↑ |
| Project local | `.claude/settings.local.json` | No (git-ignored) | ↑ |
| Project shared | `.claude/settings.json` | Yes (committed) | ↑ |
| User global | `~/.claude/settings.json` | No | Lowest |

Higher-precedence settings override lower ones. Enterprise policies cannot be overridden.

## Quick Reference: Top-Level Keys

For full details on every key, its type, allowed values, and examples, read:
`references/settings-reference.md`

| Key | What it does |
|-----|-------------|
| `permissions` | Allow/deny/ask rules, default mode, additional directories, bypass control |
| `sandbox` | Enable bash sandboxing, auto-allow, excluded commands, network settings |
| `env` | Environment variables applied to every session |
| `model` | Override the default Claude model |
| `hooks` | Run custom commands before/after tool executions |
| `companyAnnouncements` | Messages shown to users at startup |
| `includeCoAuthoredBy` | Toggle `co-authored-by Claude` in git commits (default: true) |
| `cleanupPeriodDays` | Days before inactive sessions are deleted (default: 30) |
| `apiKeyHelper` | Script to generate auth credentials |
| `statusLine` | Custom status line display |
| `outputStyle` | Adjust system prompt style (e.g. "Explanatory") |
| `enableAllProjectMcpServers` | Auto-approve all MCP servers in `.mcp.json` |
| `enabledMcpjsonServers` | Allowlist specific MCP servers from `.mcp.json` |
| `disabledMcpjsonServers` | Denylist specific MCP servers from `.mcp.json` |
| `enabledPlugins` | Enable/disable plugins by name@marketplace |
| `extraKnownMarketplaces` | Additional plugin marketplace sources |
| `disableAllHooks` | Disable all hooks |
| `forceLoginMethod` | Restrict login to `claudeai` or `console` |
| `forceLoginOrgUUID` | Auto-select org during login |

## Permission Rules Syntax

Permission rules are strings in the format `Tool(pattern)`:

```
"Bash(npm run lint)"       — exact command
"Bash(npm run test:*)"     — prefix wildcard (matches anything starting with "npm run test:")
"Read(./.env)"             — specific file
"Read(./.env.*)"           — glob pattern
"Read(./secrets/**)"       — recursive glob
"WebFetch"                 — entire tool (no pattern = all uses)
"Edit(./src/**)"           — restrict edits to src directory
```

**Important**: Bash rules use **prefix matching**, not regex. The `*` matches any suffix.

### Permission Categories

```json
{
  "permissions": {
    "allow": ["Bash(npm run lint)", "Bash(npm run test:*)"],
    "ask": ["Bash(git push:*)"],
    "deny": ["Bash(curl:*)", "Read(./.env)", "Read(./secrets/**)"],
    "defaultMode": "allowEdits",
    "additionalDirectories": ["../shared-lib/"]
  }
}
```

- **allow**: Auto-approved, no prompt
- **ask**: Prompt user for confirmation each time
- **deny**: Blocked entirely — takes precedence over allow
- **defaultMode**: One of `"plan"`, `"allowEdits"`, `"acceptEdits"`, `"bypassPermissions"`
- **additionalDirectories**: Extra directories Claude can access

## Sandbox Configuration

```json
{
  "sandbox": {
    "enabled": true,
    "autoAllowBashIfSandboxed": true,
    "excludedCommands": ["git", "docker"],
    "network": {
      "allowUnixSockets": ["/var/run/docker.sock"],
      "allowLocalBinding": true
    }
  }
}
```

Filesystem access inside the sandbox is controlled via `permissions.deny` Read/Edit rules.
Network access is controlled via WebFetch permission rules.

## Common Recipes

### Exclude sensitive files
```json
{
  "permissions": {
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Read(./secrets/**)",
      "Read(./config/credentials.json)"
    ]
  }
}
```

### Team project with standard tooling
```json
{
  "permissions": {
    "allow": [
      "Bash(npm run lint)",
      "Bash(npm run test:*)",
      "Bash(npm run build)"
    ],
    "deny": [
      "Bash(curl:*)",
      "Bash(wget:*)",
      "Read(./.env)",
      "Read(./.env.*)"
    ]
  },
  "env": {
    "NODE_ENV": "development"
  },
  "includeCoAuthoredBy": true
}
```

### Enable sandboxing with Docker access
```json
{
  "sandbox": {
    "enabled": true,
    "autoAllowBashIfSandboxed": true,
    "excludedCommands": ["docker", "docker-compose"],
    "network": {
      "allowUnixSockets": ["/var/run/docker.sock"],
      "allowLocalBinding": true
    }
  }
}
```

### Use a specific model
```json
{
  "model": "claude-sonnet-4-5-20250929"
}
```

## JSON Schema Validation

Add this as the first key in any settings file for IDE autocompletion:

```json
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json"
}
```

## Implementation Steps

When the user requests a settings change:

1. Read the target settings file if it exists (check `.claude/settings.json`, `.claude/settings.local.json`, or `~/.claude/settings.json`)
2. Parse the current JSON
3. Merge the requested changes (preserve existing settings the user didn't mention)
4. Validate the result is well-formed JSON
5. Write the updated file
6. Summarize what was changed and any relevant precedence notes

If the user isn't sure what they want, walk them through the categories above and help them decide. If they need the full reference for a specific section, read `references/settings-reference.md`.
