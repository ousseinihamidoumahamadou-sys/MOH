---
name: "find-skills"
description: "Helps discover and install agent skills when the user asks \"find a skill for X\", \"is there a skill that can...\", or wants to extend capabilities."
---

# Find Skills

This skill helps you discover and install skills from the open agent skills ecosystem.

## When to Use This Skill

Use this skill when the user:

- Asks "how do I do X" where X might be a common task with an existing skill
- Says "find a skill for X" or "is there a skill for X"
- Asks "can you do X" where X is a specialized capability
- Expresses interest in extending agent capabilities
- Wants to search for tools, templates, or workflows
- Mentions they wish they had help with a specific domain (design, testing, deployment, etc.)

## What is the Skills CLI?

The Skills CLI (`npx skills`) is the package manager for the open agent skills ecosystem.

**Key commands:**

- `npx skills find [query] [--owner <owner>]` - Search for skills by keyword, optionally scoped to a GitHub owner
- `npx skills add <package>` - Install a skill from GitHub or other sources
- `npx skills update` - Update all installed skills

**Browse skills at:** https://skills.sh/

## How to Help Users Find Skills

### Step 1: Understand What They Need

Identify the domain (React, testing, design, deployment...), the specific task, and whether it is common enough that a skill likely exists.

### Step 2: Check the Leaderboard First

Before running a CLI search, check the skills.sh leaderboard (https://skills.sh/), which ranks skills by total installs. Well-known sources include `vercel-labs/agent-skills` (React, Next.js, web design) and `anthropics/skills` (frontend design, document processing).

### Step 3: Search for Skills

```bash
npx skills find [query] [--owner <owner>]
```

Examples:
- "how do I make my React app faster?" → `npx skills find react performance`
- "can you help me with PR reviews?" → `npx skills find pr review`
- "I need to create a changelog" → `npx skills find changelog`

### Step 4: Verify Quality Before Recommending

Do not recommend a skill based solely on search results. Always verify:

1. **Install count** — prefer 1K+ installs; be cautious under 100.
2. **Source reputation** — official sources (`vercel-labs`, `anthropics`, `microsoft`) are more trustworthy than unknown authors.
3. **GitHub stars** — treat repos with <100 stars with skepticism.

### Step 5: Present Options to the User

For each relevant skill give: its name and what it does, install count and source, the install command, and a link at skills.sh.

Example:

```
The "react-best-practices" skill provides React and Next.js performance guidelines from Vercel Engineering (185K installs).

To install it:
npx skills add vercel-labs/agent-skills@react-best-practices

Learn more: https://skills.sh/vercel-labs/agent-skills/react-best-practices
```

### Step 6: Offer to Install

If the user wants to proceed:

```bash
npx skills add <owner/repo@skill> -g -y
```

`-g` installs globally (user-level), `-y` skips confirmation prompts.

## Common Skill Categories

| Category        | Example Queries                          |
| --------------- | ---------------------------------------- |
| Web Development | react, nextjs, typescript, css, tailwind |
| Testing         | testing, jest, playwright, e2e           |
| DevOps          | deploy, docker, kubernetes, ci-cd        |
| Documentation   | docs, readme, changelog, api-docs        |
| Code Quality    | review, lint, refactor, best-practices   |
| Design          | ui, ux, design-system, accessibility     |
| Productivity    | workflow, automation, git                |

## Tips for Effective Searches

1. Use specific keywords: "react testing" beats "testing".
2. Try alternative terms: "deploy" → "deployment" or "ci-cd".
3. Check popular sources: `vercel-labs/agent-skills`, `ComposioHQ/awesome-claude-skills`.

## When No Skills Are Found

1. Say no existing skill was found.
2. Offer to help with the task directly.
3. Suggest creating a custom skill with `npx skills init my-skill`.