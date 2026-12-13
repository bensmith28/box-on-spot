---
name: PR Writing
description: Create accurate PR descriptions by gathering branch context, identifying new artifacts, reading actual implementation, and writing structured PRs via `gh pr create`
---

# PR Writing Skill

## Workflow

### 1. Gather context

Run in parallel:
1. `git branch --show-current`
2. `git log --oneline -10`
3. `git diff --stat HEAD`
4. `git diff --stat main` (or `origin/HEAD`)
5. `git log main --oneline -- <doc-paths>` — check which docs/bugs already exist on main

### 2. Identify new artifacts

For documentation directories (`.specify/bugs/`, `specs/`, etc.), check which are unique to this branch:

```
git log main --oneline -- .specify/bugs/<slug>/
```

No output = new to this branch. Only include those in the PR description.

### 3. Verify accuracy — read the code

**Do not hallucinate technologies.** Before writing the description:
- Read the actual implementation files to confirm what's really there
- Check what storage mechanism, APIs, or infrastructure are actually used
- Describe what the code does, not what you assumed

### 4. Write the PR

```
gh pr create \
  --base <base> \
  --head <branch> \
  --title "<type>: <summary>" \
  --body <body>
```

- Title uses conventional commit type: `feat:`, `fix:`, `chore:`, etc.
- Use `references/pr-template.md` for the body structure

### 5. Update if needed

Use `gh pr edit <number>` to fix inaccuracies or add missing info discovered during review.

## References

- `references/pr-template.md` — PR body template
