# Open product questions

These questions are ordered roughly by how much they affect the first usable version. They are prompts for discussion, not blockers to exploring the concept.

## 1. How configurable are workflows?

- Can each project customize its flow after creation?
- Do initiatives and tasks share a project workflow, or can each level have its own?
- What happens to existing items when a workflow changes?

**Decision:** begin with a small number of named project templates and allow per-project customization only after the defaults prove useful. Keep statuses scoped to a workflow and do not treat categories as columns.

## 2. How should the app feel day to day?

- What is the home screen: today’s tasks, an inbox, a goal overview, or a dashboard chosen by the user?
- Is the main interaction a kanban board, a nested outline, or a combination?
- How quickly should a thought become a task, and what fields are essential at capture time?

**Decision:** provide a fast inbox for uncategorized capture plus focused boards and an outline for navigating context. Only title and type will be required for capturing an item. Keep due date, priority, and estimates optional until their value is clear.

## Decisions to record

When resolving a question, add the chosen rule and its reason to the product brief (or a concise decision log if the list grows). Update the model table and implementation guidance so the same ambiguity is not rediscovered later.

## Current prototype direction

- Use one shared Item entity with an item-type discriminator and optional type-specific details, rather than five unrelated entities.
- Keep containment (proposed: zero or one parent per item) distinct from many-to-many contribution links.
- Keep item type and workflow status as separate concepts.
