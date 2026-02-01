# MCP Server Suggestions for Zeste Frontend

To enhance your development experience with Antigravity, we recommend adding the following Model Context Protocol (MCP) servers to your environment.

## 1. Google Search MCP
Excellent for looking up Angular documentation, Material component usage, and solving platform-specific bugs.
- **Config**:
```json
{
  "mcpServers": {
    "google-search": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-google-search"]
    }
  }
}
```

## 2. GitHub MCP
Useful for managing issues, pull requests, and searching across your repositories.
- **Config**:
```json
{
  "mcpServers": {
    "github": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": {
        "GITHUB_PERSONAL_ACCESS_TOKEN": "your_token_here"
      }
    }
  }
}
```

## 3. SQLite MCP (For Mocking)
If you want the AI to interact with a local mock database for testing data-driven components.
- **Config**:
```json
{
  "mcpServers": {
    "sqlite": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-sqlite", "path/to/mock.db"]
    }
  }
}
```

## How to use these
Add these snippets to your Claude/Gemini Desktop configuration file (usually in `%APPDATA%\Code\User\globalStorage\saoudrizwan.claude-dev\settings\mcp_settings.json` or equivalent for your tool).
