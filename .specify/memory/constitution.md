```markdown
<!-- 
  SYNC IMPACT REPORT
  ==================
  
  Version Change: N/A (Template) → 1.0.0
  Bump Rationale: MINOR - Initial comprehensive constitution created with 5 core principles
  
  Principles Created:
  - I. Code Quality First
  - II. Test-First Development (NON-NEGOTIABLE)
  - III. User Experience Consistency
  - IV. Performance Requirements
  - V. Observability & Debuggability
  
  Sections Added:
  - Testing Standards (with coverage minimums and test types)
  - Code Quality Standards (with naming, complexity, and documentation requirements)
  - User Experience Consistency (CLI and API patterns)
  - Performance Requirements (with baseline targets and optimization discipline)
  - Governance (amendment process, compliance verification, versioning policy)
  
  Templates Requiring Updates:
  - ✅ plan-template.md: Constitution Check section aligns with Code Quality First and Testing Standards
  - ✅ spec-template.md: User stories align with Test-First and UX Consistency principles
  - ✅ tasks-template.md: Task organization supports Testing Standards and Code Quality principles
  - ⚠️ PENDING: Review commands/*.md files for any principle-specific guidance needed
  
  Dependent Files Status:
  - No immediate breaking changes (this is the baseline constitution)
  - Future feature specs should reference these principles
  - CI/CD configuration should enforce testing and linting gates
  
  Recommended Follow-up:
  1. Create .specify/guidance/development.md with runtime guidance
  2. Configure pre-commit hooks to validate linting and test execution
  3. Setup CI pipeline to enforce test coverage and performance benchmarks
  4. Create code review checklist based on governance compliance requirements
-->

# speckit-workshop Constitution

## Core Principles

### I. Code Quality First
Every line of code MUST be intentional, well-named, and maintainable. Code quality is not optional—it is a
prerequisite for all other principles. All code MUST follow established style guides, pass linting checks, and maintain
a cyclomatic complexity under 10 per function. Code reviews MUST focus on readability, testability, and adherence to
established patterns. Refactoring for clarity is a priority equal to feature delivery.

### II. Test-First Development (NON-NEGOTIABLE)
Test-driven development is mandatory: write tests before implementation, ensure tests fail, then implement to pass.
Every user story MUST include unit tests (target: >80% coverage), integration tests for workflows, and contract tests
for public interfaces. No code ships without a green test suite. Tests MUST be fast (<100ms for unit tests), isolated,
and independently runnable. Tests document expected behavior—they are primary requirements, not afterthoughts.

### III. User Experience Consistency
All features MUST deliver consistent, predictable user experiences. User interfaces, CLI outputs, and API contracts
MUST follow established patterns and conventions. Error messages MUST be actionable and help users solve problems. Every
user-facing change MUST be validated against the principle: "Would a user understand this without external documentation?"
Consistency applies across all platforms/formats: web, CLI, JSON, human-readable output. User feedback MUST inform
interface design.

### IV. Performance Requirements
Performance is a functional requirement, not an afterthought. All components MUST have explicit performance targets
(latency, throughput, memory). Critical paths MUST be benchmarked and monitored. Optimization MUST be data-driven: measure
before optimizing. No optimization without a failing performance test. Scalability decisions MUST be justified against
actual usage projections. Code review MUST include performance assessment for changes touching critical paths.

### V. Observability & Debuggability
All systems MUST be observable in production. Structured logging is mandatory—all logs MUST include context (user ID,
request ID, timestamp). CLI tools MUST support verbose/debug modes. API responses MUST include request IDs. Errors MUST
be tracked with full context. Metrics MUST be collected for performance monitoring. Debugging aids (stack traces, source
maps, logs) MUST be available without requiring special builds.

## Testing Standards

### Test Organization & Coverage
- **Unit Tests**: Fast (<100ms), isolated, testing single functions/methods in isolation
- **Integration Tests**: Testing workflows across multiple components, database interactions, external APIs
- **Contract Tests**: Testing public interfaces (APIs, CLI contracts), ensuring compatibility across versions
- **E2E Tests**: Full user journeys through the system (if applicable)

All tests MUST be:
- Named descriptively (not "test1", "test2")
- Organized by feature/user story
- Independently executable
- Free of shared state or flaky timing dependencies

### Test Coverage Minimums
- **Core libraries**: ≥85% code coverage
- **Public APIs/Services**: ≥80% code coverage
- **UI/CLI**: ≥70% coverage (behavior-focused)
- **Critical business logic**: 100% coverage with edge cases

Failed tests MUST block merges. Coverage reports MUST be published with every PR.

### Test Execution
Tests MUST run in CI/CD on every commit. Test execution MUST complete in <10 minutes for unit tests, <30 minutes for
full suite. Flaky tests MUST be fixed immediately or disabled pending fix.

## Code Quality Standards

### Style & Formatting
All code MUST pass automated linting (eslint, pylint, rustfmt, swiftformat, etc.). Formatting MUST be automated
(prettier, black, cargo fmt, etc.) to prevent style debates. All code MUST follow language-specific idioms and
conventions. Comments MUST explain WHY, not WHAT—the code shows what it does.

### Naming Conventions
- Functions/methods: Action verbs (getUser, calculateTotal, validateEmail)
- Variables: Descriptive nouns (userName, maxRetries, isActive)
- Constants: SCREAMING_SNAKE_CASE with semantic meaning
- Classes/Types: PascalCase, semantic (User not U, Config not C)
- Avoid abbreviations except domain-standard (ID, URL, HTTP)

### Complexity Limits
- Functions MUST have cyclomatic complexity ≤10 (maximum 15 with justification)
- Nesting depth MUST be ≤3 levels (extract to functions as needed)
- Functions MUST be <50 lines (target: <20 lines)
- Parameters MUST be ≤5 (use objects for groups)
- Long functions MUST be refactored—no exemptions without architecture review

### Documentation
Every public API MUST have:
- Clear parameter descriptions (types, constraints, examples)
- Return value documentation (type, possible values, exceptions)
- Usage example for non-obvious cases
- Links to related functions/concepts

User stories MUST include:
- Acceptance criteria (Given/When/Then format)
- Edge cases and error scenarios
- Performance expectations if applicable

## User Experience Consistency

### CLI Interface Consistency
- Output format MUST be consistent: structured (JSON) or human-readable (tables, lists)
- Error messages MUST always go to stderr, success to stdout
- Exit codes MUST be meaningful (0=success, 1=generic error, 2=invalid usage, etc.)
- Help text MUST be complete and auto-generated from code (not hard-coded duplicates)
- Input validation MUST provide specific feedback on what's wrong, not generic "invalid input"

### API Consistency
- Response structure MUST be consistent (all APIs use same envelope format)
- Error responses MUST include: error code (machine-readable), message (human-readable), details (for debugging)
- HTTP status codes MUST follow REST semantics (200 OK, 201 Created, 400 Bad Request, 404 Not Found, 500 Server Error)
- Request IDs MUST be generated and returned for tracing
- Pagination/filtering MUST use consistent parameter names across all endpoints

### User Story Acceptance
All user stories MUST pass user validation: "Can a user complete this task without documentation?"
If documentation is required, the UX has failed. Polish and clarity are prerequisites, not post-launch concerns.

## Performance Requirements

### Performance Targets (Baseline—adjust per project)
- **API response times**: p95 <200ms (p99 <500ms)
- **CLI command execution**: <5 seconds for common operations
- **Database queries**: <100ms for typical operations
- **Memory footprint**: <100MB for typical usage patterns
- **Startup time**: <2 seconds for CLI tools, <5 seconds for services

### Performance Testing
- All performance targets MUST be validated by automated tests
- Load tests MUST be run for services (simulating peak usage)
- Benchmarks MUST be tracked across versions to detect regressions
- New features affecting performance MUST include before/after metrics in PR description

### Optimization Discipline
1. Measure current performance (baseline)
2. Identify bottleneck with profiling tools
3. Propose optimization with expected improvement
4. Implement and measure
5. Document if optimization trades off readability or maintainability
6. Only accept if improvement justifies trade-off

No speculative optimization—data first.

### Scalability Planning
Services MUST document:
- Maximum users/requests per second before degradation
- Scaling strategy (vertical, horizontal, caching, pagination)
- Known bottlenecks and mitigation plans
- Resource monitoring and alerting

## Governance

### Amendment Process
Constitution amendments MUST:
1. Be proposed in a PR with clear rationale
2. Include impact analysis (which rules change, which projects affected)
3. Include migration plan if changing existing principles
4. Be reviewed by project leads
5. Update version number per semantic versioning

### Compliance Verification
Every PR MUST verify:
- Code quality: Linting passes, style consistent, complexity acceptable
- Testing: Tests written first, all tests pass, coverage meets minimums
- Performance: Targets met, benchmarks pass, no regressions
- UX: Changes validated against consistency principles
- Observability: Logging added, errors tracked, metrics captured

Code review MUST explicitly verify constitution compliance. If a PR violates constitution, it MUST be rejected or
reworked—no exceptions without documented amendment proposal.

### Version Numbering Policy
- **MAJOR**: Principle removal or backward-incompatible redefinition
- **MINOR**: New principle added, significant guidance expansion, new standards introduced
- **PATCH**: Clarifications, refinements, non-semantic wording improvements

### Review Cycle
Constitution MUST be reviewed quarterly to ensure relevance. Annual review by full team with stakeholder input.

**Version**: 1.0.0 | **Ratified**: 2025-11-17 | **Last Amended**: 2025-11-17
