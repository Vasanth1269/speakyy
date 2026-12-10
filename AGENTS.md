Read the following files in order before implementing or making any architectural decision:

context/project-overview.md — product definition, goals, features, and scope
context/architecture.md — system structure, boundaries, storage model, auth model, and invariants
context/ui-context.md — theme, colors, typography, component library, layout patterns, and icons
context/code-standards.md — implementation rules, coding conventions, and file organization
context/ai-workflow-rules.md — development workflow, scoping rules, approval process, and delivery approach
context/progress-tracker.md — current phase, completed work, open questions, and next steps

Update context/progress-tracker.md after each meaningful implementation change.

If implementation changes the architecture, product scope, database design, UI system, or coding standards documented in the context files, update the relevant context file before continuing.

Do not invent product requirements, architectural decisions, database behavior, or UI decisions that are not defined in the context files.

Before implementing a new feature:

Read all context files.
Understand the current project state.
Explain the implementation approach.
Identify the files and system areas that will change.
Identify required database, architecture, UI, or documentation changes.
Get approval before implementation.
Implement only the approved scope.
Verify the implementation.
Update the relevant context files and progress tracker.

When requirements are ambiguous or missing, stop and ask for clarification rather than silently making a decision.

When an implementation reveals a required architecture or scope change, stop, explain the change, get approval, update the relevant context file, and then continue.