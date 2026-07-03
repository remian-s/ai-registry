# Skill Specification: Code Review

## Overview

| Field | Value |
| --- | --- |
| **Skill name** | Code review |
| **Category** | Quality |
| **Goal** | Create an Agent Skill for automated code review based on the team's engineering conventions. |

## Purpose

Provide an automated, convention-aware code review that inspects pending changes (a diff, a branch, or a pull request) and returns actionable findings grouped by severity, ending with a clear pass/fail recommendation. The review is grounded in the team's engineering conventions rather than generic style opinions, so its findings map to standards the team already agreed on.

## Triggers

Invoke this skill when the user says any of:

- "review code"
- "check this pr"
- "review changes"
- "code review"

## Inputs

| Input | Required | Description |
| --- | --- | --- |
| Change set | Yes | The code to review — a working-tree diff, a named branch, or a PR reference. Defaults to the current branch diff against the main branch when unspecified. |
| Conventions source | No | Team engineering conventions (e.g. `CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md`, `.editorconfig`, lint config). Auto-discovered from the repo when not provided. |
| Scope hint | No | Optional narrowing (specific files, directories, or a concern like "security only"). |

## Process

1. **Resolve the change set.** Determine what to review (diff, branch, or PR). If nothing is specified, diff the current branch against the main branch.
2. **Load team conventions.** Discover and read the repo's engineering conventions and lint/format config. These are the yardstick — findings should reference the specific convention violated where one exists.
3. **Analyze the diff.** Review each changed hunk for correctness, convention compliance, security, and maintainability. Read surrounding context as needed to avoid false positives.
4. **Classify findings by severity.** Assign each finding to Critical, Warning, or Suggestion (see below).
5. **Attach a file:line reference** to every finding so it is directly navigable.
6. **Form a recommendation.** Roll the findings up into an Approve / Request changes / Needs discussion verdict.
7. **Emit the report** in the output format below.

## Severity Levels

| Severity | Meaning |
| --- | --- |
| **Critical** | Must fix before merge — correctness bugs, security holes, data loss, broken builds, or clear violations of a mandatory convention. |
| **Warning** | Should fix — likely defects, risky patterns, or convention deviations that degrade quality but do not block. |
| **Suggestion** | Optional improvement — readability, simplification, or minor idiom/style nudges. |

## Output Format

Findings are organized by severity, with each finding carrying a `file:line` reference:

```
## Code Review

### 🔴 Critical
- `path/to/file.ext:42` — <description of the issue and the convention/rule it violates>

### 🟡 Warning
- `path/to/file.ext:118` — <description>

### 🔵 Suggestion
- `path/to/file.ext:7` — <description>

---

## Summary
**Recommendation: <Approve | Request changes | Needs discussion>**

<1–3 sentence rationale tying the recommendation to the findings above.>
```

### Recommendation rules

| Recommendation | When |
| --- | --- |
| **Approve** | No Critical findings; Warnings (if any) are minor or already acknowledged. |
| **Request changes** | One or more Critical findings, or a cluster of Warnings that together block merge. |
| **Needs discussion** | Findings hinge on a design/convention question the team must resolve before the change can be judged. |

## Behavioral Notes

- Ground every finding in a concrete convention or a demonstrable defect; avoid subjective style claims that no team standard supports.
- Prefer fewer, high-confidence findings over an exhaustive nitpick list.
- If no findings exist in a severity bucket, state "None" under that heading rather than omitting it.
- Always end with exactly one recommendation.
