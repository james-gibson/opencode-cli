---
id: OCD-7
title: CLI Auto-Connect to Prototype Server
status: To Do
assignee: []
created_date: '2026-03-17 01:48'
labels:
  - cli-auto-connect
dependencies: []
priority: high
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Modify cli.sh to automatically detect and connect to prototype server with mDNS and --url flag support
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 cli.sh auto-discovers prototype server on port 7001
- [ ] #2 mDNS discovery finds local network servers
- [ ] #3 --url flag allows manual server specification
- [ ] #4 Connection flow works end-to-end
<!-- AC:END -->
