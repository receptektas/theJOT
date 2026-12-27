# Changes

## 1.10.1

- Reduced repeated work when many saved selections overlap with automatic text matches.
- Narrowed web refreshes after note-only changes and local content updates.
- Reused library ordering and duplicate information during repeated filters.
- Added safeguards for large card operations and stale edits from another tab.
- Reduced redundant PDF work during review. See the [engineering notes](docs/performance.md) for the measured workloads and trade-offs.

This source distribution includes a Chromium build recipe and a separate experimental Safari port. [Upgrade in place](docs/install.md) to keep the existing profile and extension identity.
