# Claude Code Settings Reference

Complete reference for all `settings.json` keys, types, defaults, and examples.

## Table of Contents

1. [Top-Level Settings](#top-level-settings)
2. [Permission Settings](#permission-settings)
3. [Sandbox Settings](#sandbox-settings)
4. [Environment Variables](#environment-variables)
5. [Plugin Configuration](#plugin-configuration)
6. [Available Tools](#available-tools)
7. [Common Environment Variables](#common-environment-variables)

---

## Top-Level Settings

### `apiKeyHelper`
- **Type**: `string`
- **Description**: Path to a shell script executed via `/bin/sh` that generates an auth value. The returned value is sent as both `X-Api-Key` and `Authorization: Bearer` headers.
- **Example**: `"/bin/generate_temp_api_key.sh"`

### `cleanupPeriodDays`
- **Type**: `number`
- **Default**: `30`
- **Description**: Sessions inactive for longer than this period are deleted at startup. Set to `0` to immediately delete all sessions.
- **Example**: `20`

### `companyAnnouncements`
- **Type**: `string[]`
- **Description**: Messages displayed to users at startup. If multiple, one is shown at random.
- **Example**: `["Welcome to Acme Corp! Review our code guidelines at docs.acme.com"]`

### `env`
- **Type**: `Record<string, string>`
- **Description**: Environment variables applied to every session.
- **Example**: `{"FOO": "bar", "NODE_ENV": "development"}`

### `includeCoAuthoredBy`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Whether to include the `co-authored-by Claude` byline in git commits and pull requests.
- **Example**: `false`

### `hooks`
- **Type**: `object`
- **Description**: Configure custom commands to run before or after tool executions. Hook types: `PreToolUse`, `PostToolUse`, `SessionStart`.
- **Example**:
```json
{
  "hooks": {
    "PreToolUse": {
      "Bash": "echo 'Running command...'"
    }
  }
}
```

### `disableAllHooks`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Disable all hooks.
- **Example**: `true`

### `model`
- **Type**: `string`
- **Description**: Override the default model used by Claude Code.
- **Example**: `"claude-sonnet-4-5-20250929"`

### `statusLine`
- **Type**: `object`
- **Description**: Configure a custom status line display.
- **Example**: `{"type": "command", "command": "~/.claude/statusline.sh"}`

### `outputStyle`
- **Type**: `string`
- **Description**: Configure output style to adjust the system prompt.
- **Example**: `"Explanatory"`

### `forceLoginMethod`
- **Type**: `string`
- **Values**: `"claudeai"` | `"console"`
- **Description**: Restrict login to Claude.ai accounts (`claudeai`) or Claude Console/API accounts (`console`).

### `forceLoginOrgUUID`
- **Type**: `string` (UUID format)
- **Description**: Auto-select an organization during login. Requires `forceLoginMethod` to be set.
- **Example**: `"xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"`

### `enableAllProjectMcpServers`
- **Type**: `boolean`
- **Description**: Automatically approve all MCP servers defined in project `.mcp.json` files.
- **Example**: `true`

### `enabledMcpjsonServers`
- **Type**: `string[]`
- **Description**: Allowlist of specific MCP server names from `.mcp.json` to approve.
- **Example**: `["memory", "github"]`

### `disabledMcpjsonServers`
- **Type**: `string[]`
- **Description**: Denylist of specific MCP server names from `.mcp.json` to reject.
- **Example**: `["filesystem"]`

### `allowedMcpServers` (managed-settings only)
- **Type**: `object[]`
- **Description**: Allowlist of MCP servers users can configure. Empty array = lockdown. Denylist takes precedence.
- **Example**: `[{"serverName": "github"}]`

### `deniedMcpServers` (managed-settings only)
- **Type**: `object[]`
- **Description**: Denylist of MCP servers that are explicitly blocked.
- **Example**: `[{"serverName": "filesystem"}]`

### `awsAuthRefresh`
- **Type**: `string`
- **Description**: Custom script that modifies the `.aws` directory for credential refresh.
- **Example**: `"aws sso login --profile myprofile"`

### `awsCredentialExport`
- **Type**: `string`
- **Description**: Custom script that outputs JSON with AWS credentials.
- **Example**: `"/bin/generate_aws_grant.sh"`

---

## Permission Settings

All under the `"permissions"` key.

### `permissions.allow`
- **Type**: `string[]`
- **Description**: Rules that auto-approve tool use without prompting.
- **Syntax**: `"ToolName(pattern)"` — Bash uses prefix matching with `*` wildcard.
- **Examples**:
  - `"Bash(npm run lint)"` — exact command
  - `"Bash(npm run test:*)"` — any command starting with `npm run test:`
  - `"Read(~/.zshrc)"` — specific file
  - `"Edit(./src/**)"` — recursive glob for edits

### `permissions.ask`
- **Type**: `string[]`
- **Description**: Rules that prompt for user confirmation each time.
- **Examples**: `["Bash(git push:*)"]`

### `permissions.deny`
- **Type**: `string[]`
- **Description**: Rules that block tool use entirely. **Deny always takes precedence over allow.**
- **Examples**:
  - `"Bash(curl:*)"` — block all curl commands
  - `"Read(./.env)"` — block reading .env
  - `"Read(./.env.*)"` — block all .env variants
  - `"Read(./secrets/**)"` — block entire secrets directory
  - `"WebFetch"` — block all web fetching

### `permissions.defaultMode`
- **Type**: `string`
- **Values**: `"plan"` | `"allowEdits"` | `"acceptEdits"` | `"bypassPermissions"`
- **Description**: Default permission mode when opening Claude Code.
  - `"plan"` — Claude analyzes and plans but cannot execute changes
  - `"allowEdits"` — standard mode, asks for approval on tools
  - `"acceptEdits"` — auto-approves file edits, still asks for bash/other
  - `"bypassPermissions"` — auto-approves everything (dangerous)

### `permissions.additionalDirectories`
- **Type**: `string[]`
- **Description**: Extra working directories Claude can access (read and edit).
- **Example**: `["../docs/", "../shared-lib/"]`

### `permissions.disableBypassPermissionsMode`
- **Type**: `string`
- **Values**: `"disable"`
- **Description**: Prevents `bypassPermissions` mode from being activated. Disables the `--dangerously-skip-permissions` flag. Typically set in managed settings.

---

## Sandbox Settings

All under the `"sandbox"` key. macOS/Linux only.

### `sandbox.enabled`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Enable bash command sandboxing with filesystem and network isolation.

### `sandbox.autoAllowBashIfSandboxed`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Auto-approve bash commands when running inside the sandbox.

### `sandbox.excludedCommands`
- **Type**: `string[]`
- **Description**: Commands that bypass the sandbox and run directly.
- **Example**: `["git", "docker"]`

### `sandbox.allowUnsandboxedCommands`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Allow commands to escape the sandbox via `dangerouslyDisableSandbox`. Set `false` to enforce strict sandboxing.

### `sandbox.network.allowUnixSockets`
- **Type**: `string[]`
- **Description**: Unix socket paths accessible inside the sandbox.
- **Example**: `["~/.ssh/agent-socket", "/var/run/docker.sock"]`

### `sandbox.network.allowLocalBinding`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Allow binding to localhost ports (macOS only).

### `sandbox.network.httpProxyPort`
- **Type**: `number`
- **Description**: HTTP proxy port for bring-your-own-proxy setups.

### `sandbox.network.socksProxyPort`
- **Type**: `number`
- **Description**: SOCKS5 proxy port for bring-your-own-proxy setups.

### `sandbox.enableWeakerNestedSandbox`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Enable weaker sandbox for unprivileged Docker environments (Linux only). **Reduces security.**

---

## Plugin Configuration

### `enabledPlugins`
- **Type**: `Record<string, boolean>`
- **Format**: `"plugin-name@marketplace-name": true/false`
- **Description**: Enable or disable specific plugins.
- **Example**:
```json
{
  "enabledPlugins": {
    "formatter@company-tools": true,
    "deployer@company-tools": true,
    "analyzer@security-plugins": false
  }
}
```

### `extraKnownMarketplaces`
- **Type**: `Record<string, object>`
- **Description**: Additional plugin marketplace sources. Typically in project settings so team members get prompted to install.
- **Source types**: `github` (uses `repo`), `git` (uses `url`), `directory` (uses `path`, dev only)
- **Example**:
```json
{
  "extraKnownMarketplaces": {
    "company-tools": {
      "source": {
        "source": "github",
        "repo": "company-org/claude-plugins"
      }
    }
  }
}
```

---

## Available Tools

These are the tools Claude Code can use, and the tool names used in permission rules:

| Tool Name | Description | Requires Permission |
|-----------|-------------|-------------------|
| `Bash` | Execute shell commands | Yes |
| `Edit` | Make targeted file edits | Yes |
| `Write` | Create or overwrite files | Yes |
| `Read` | Read file contents | No |
| `Glob` | Find files by pattern | No |
| `Grep` | Search file contents | No |
| `WebFetch` | Fetch URL content | Yes |
| `WebSearch` | Web search with domain filtering | Yes |
| `NotebookEdit` | Modify Jupyter notebook cells | Yes |
| `Task` | Run a sub-agent | No |
| `Skill` | Execute a skill | Yes |
| `SlashCommand` | Run custom slash command | Yes |

---

## Common Environment Variables

These can be set in the `"env"` key of settings.json or as actual env vars.

### Model Configuration
| Variable | Purpose |
|----------|---------|
| `ANTHROPIC_MODEL` | Override the model used |
| `ANTHROPIC_DEFAULT_SONNET_MODEL` | Default Sonnet model |
| `ANTHROPIC_DEFAULT_OPUS_MODEL` | Default Opus model |
| `ANTHROPIC_DEFAULT_HAIKU_MODEL` | Default Haiku model |
| `CLAUDE_CODE_SUBAGENT_MODEL` | Model for sub-agents |

### Bash Behavior
| Variable | Purpose |
|----------|---------|
| `BASH_DEFAULT_TIMEOUT_MS` | Default timeout for bash commands |
| `BASH_MAX_TIMEOUT_MS` | Maximum timeout the model can set |
| `BASH_MAX_OUTPUT_LENGTH` | Max characters before truncation |
| `CLAUDE_BASH_MAINTAIN_PROJECT_WORKING_DIR` | Reset to project dir after each command |

### Feature Toggles
| Variable | Purpose |
|----------|---------|
| `DISABLE_AUTOUPDATER` | Set `1` to disable auto-updates |
| `DISABLE_TELEMETRY` | Set `1` to opt out of telemetry |
| `DISABLE_ERROR_REPORTING` | Set `1` to opt out of Sentry |
| `DISABLE_COST_WARNINGS` | Set `1` to disable cost warnings |
| `DISABLE_PROMPT_CACHING` | Set `1` to disable prompt caching |
| `DISABLE_NON_ESSENTIAL_MODEL_CALLS` | Set `1` to disable flavor text calls |
| `MAX_THINKING_TOKENS` | Enable extended thinking with token budget |
| `CLAUDE_CODE_MAX_OUTPUT_TOKENS` | Max output tokens per request |

### Networking
| Variable | Purpose |
|----------|---------|
| `HTTP_PROXY` | HTTP proxy server |
| `HTTPS_PROXY` | HTTPS proxy server |
| `NO_PROXY` | Domains/IPs to bypass proxy |

### MCP
| Variable | Purpose |
|----------|---------|
| `MCP_TIMEOUT` | MCP server startup timeout (ms) |
| `MCP_TOOL_TIMEOUT` | MCP tool execution timeout (ms) |
| `MAX_MCP_OUTPUT_TOKENS` | Max tokens in MCP responses (default: 25000) |

### Authentication
| Variable | Purpose |
|----------|---------|
| `ANTHROPIC_API_KEY` | API key for Claude SDK |
| `ANTHROPIC_AUTH_TOKEN` | Custom Authorization header value |
| `ANTHROPIC_CUSTOM_HEADERS` | Additional request headers (`Name: Value`) |

### Cloud Providers
| Variable | Purpose |
|----------|---------|
| `CLAUDE_CODE_USE_BEDROCK` | Use Amazon Bedrock |
| `CLAUDE_CODE_USE_VERTEX` | Use Google Vertex AI |
| `CLAUDE_CODE_USE_FOUNDRY` | Use Microsoft Foundry |
