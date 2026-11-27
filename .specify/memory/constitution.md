<!--
  SYNC IMPACT REPORT (scratch material for human review — remove before commit)
  ---------------------------------------------------------------------------
  Version change: (initial) → 1.0.0
  Reason: First constitution adoption for the project.
  Modified principles: N/A (initial)
  Added sections:
    - Core Principles: Simplicity First, Thorough Testing, Browser as State
    - Architecture Constraints
    - Development Standards
  Removed sections: N/A
  Deferred TODOs: None
-->

# Box on Spot Constitution

## Core Principles

### I. Simplicity First
Dependencies and libraries are only introduced when they simplify the code or the UI.
Avoid unnecessary complexity; prefer standard APIs and built-in capabilities.
Every dependency must earn its place by reducing overall complexity, not adding to it.
**Rationale**: Fewer dependencies reduce maintenance burden, attack surface, and build fragility.

### II. Thorough Testing
Unit and integration tests are preferred wherever possible.
E2E tests are used exclusively to validate user flows and full system integration.
Tests are a primary artifact of development, not an afterthought.
**Rationale**: Automated testing catches regressions early and gives confidence for refactoring.

### III. Browser as State
No backend server is used for application state.
Browser localStorage (or equivalent web storage APIs) is the source of truth for persistent data.
All state management happens client-side.
**Rationale**: Eliminates backend infrastructure, reduces operational complexity, and improves offline resilience.

## Architecture Constraints

Technology decisions are guided by the three core principles above.
- Client-side only: The application runs entirely in the browser.
- Zero backend dependency: No server-side data persistence or processing.
- Progressive enhancement: Features should work with minimal JavaScript when possible.

## Development Standards

- **Testing strategy**: Unit tests for logic, integration tests for component interactions, E2E tests for critical user journeys.
- **Code simplicity**: Default to standard APIs; add dependencies only when they demonstrably reduce complexity.
- **State management**: All persistent data stored via browser localStorage or Web Storage APIs.
- **Review expectations**: All changes are reviewed against these core principles before merging.

## Governance

This constitution supersedes all other development practices for this project.
Amendments require documenting the change, its rationale, and a migration plan for any affected code.
Compliance is reviewed during pull requests and code reviews.
Versioning follows semantic versioning: MAJOR for principle removals or incompatible redefinitions,
MINOR for new principles or materially expanded guidance, PATCH for wording and clarifications.

**Version**: 1.0.0 | **Ratified**: 2026-11-27 | **Last Amended**: 2026-11-27
