---
name: npm-version
description: Check npm package versions - local, latest, and outdated. Use to verify package versions before debugging or upgrading.
version: 1.0.0
author: opencode
type: skill
category: development
tags:
  - npm
  - versions
  - packages
  - dependencies
  - debugging
---

# NPM Version Checker

> **Purpose**: Check npm package versions locally, latest available, and outdated packages in a project.

---

## What I Do

- **List installed versions** - See what packages are installed and their versions
- **Check latest versions** - Query npm registry for latest version of a package
- **Find outdated packages** - Identify packages with newer versions available
- **Compare versions** - See the gap between installed and latest versions

---

## How to Use Me

### Quick Start

```bash
# Check if a package is installed and its version
bash .opencode/skills/npm-version/check.sh <package-name>

# Check latest version from npm registry
bash .opencode/skills/npm-version/latest.sh <package-name>

# List all outdated packages in current project
bash .opencode/skills/npm-version/outdated.sh

# Full version report for a package
bash .opencode/skills/npm-version/report.sh <package-name>
```

---

## Commands

| Command | Description | Example |
|---------|-------------|---------|
| `check <pkg>` | Show installed version | `check react` |
| `latest <pkg>` | Show latest available version | `latest react` |
| `outdated` | List all outdated packages | `outdated` |
| `report <pkg>` | Full version report (installed, latest, wanted) | `report lodash` |

---

## Examples

### Check Installed Version

```bash
$ bash .opencode/skills/npm-version/check.sh typescript

{
  "package": "typescript",
  "installed": "5.3.3",
  "location": "node_modules/typescript/package.json"
}
```

### Check Latest Version

```bash
$ bash .opencode/skills/npm-version/latest.sh typescript

{
  "package": "typescript",
  "latest": "5.7.3",
  "registry": "https://registry.npmjs.org"
}
```

### Find Outdated Packages

```bash
$ bash .opencode/skills/npm-version/outdated.sh

{
  "outdated": [
    { "package": "lodash", "current": "4.17.20", "wanted": "4.17.21", "latest": "4.17.21" },
    { "package": "axios", "current": "1.6.0", "wanted": "1.6.8", "latest": "1.7.9" }
  ]
}
```

### Full Version Report

```bash
$ bash .opencode/skills/npm-version/report.sh react

{
  "package": "react",
  "installed": "18.2.0",
  "wanted": "18.2.0",
  "latest": "18.3.1",
  "wantedLatestDiff": "0.0.1",
  "isOutdated": true,
  "isMajorOutdated": false
}
```

---

## Structured Output Format

All commands return JSON for easy parsing:

```json
{
  "command": "check|latest|outdated|report",
  "package": "package-name",
  "result": { ... },
  "timestamp": "ISO-8601"
}
```

---

## Common Use Cases

### 1. Debugging Version Mismatches

```bash
# Before reporting a bug, check versions
bash .opencode/skills/npm-version/report.sh <problematic-package>
```

### 2. Pre-Upgrade Analysis

```bash
# See what's outdated before running npm update
bash .opencode/skills/npm-version/outdated.sh
```

### 3. Verify Installation

```bash
# Confirm a package installed correctly
bash .opencode/skills/npm-version/check.sh <package>
```

### 4. Compare Dev vs Prod Dependencies

```bash
# Check specific packages
bash .opencode/skills/npm-version/check.sh jest
bash .express/skills/npm-version/check.sh express
```

---

## Integration

This skill is pre-approved for use without explicit permission. Use it freely to:
- Verify environment setup
- Debug dependency issues
- Check for updates before upgrades
- Document version state in issues/PRs

---

## Troubleshooting

### "Package not found in node_modules"
The package may not be installed. Try `latest.sh` to check npm registry.

### "npm view failed"
Check network connectivity to `registry.npmjs.org`.

### "No outdated packages"
All installed packages are at their latest compatible versions (according to semver ranges in package.json).

---

## File Locations

- **Skill**: `.opencode/skills/npm-version/`
- **Scripts**: `.opencode/skills/npm-version/*.sh`
- **This Doc**: `.opencode/skills/npm-version/SKILL.md`

---

**NPM Version Checker** - Always know what versions you're running!
