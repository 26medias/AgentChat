---
name: skill-generator
description: >
  Generate new Claude Code skills from scratch, from a conversation workflow, or from a description.
  Use this skill whenever the user asks to "create a skill", "make a skill", "turn this into a skill",
  "build a skill for X", "generate a skill", or mentions wanting to capture a workflow as a reusable
  skill. Also trigger when the user says "new skill", "skill template", "skill from this chat",
  "package this as a skill", or wants to automate a repeatable Claude Code pattern. This skill handles
  the full lifecycle: intent capture, SKILL.md drafting, bundled resource creation, validation,
  test-case generation, iteration, and packaging into an installable .skill file.
---

# Skill Generator

Create production-quality Claude Code skills — from idea to installable `.skill` file.

## Quick Start

When the user asks to create a skill, follow this sequence:

1. **Capture intent** — understand what the skill should do and when it should trigger
2. **Draft the SKILL.md** — write the skill file following the structure guide below
3. **Add bundled resources** — scripts, references, assets, templates as needed
4. **Validate** — run the validation script to catch structural issues
5. **Test** — run test prompts against the skill, review results with the user
6. **Iterate** — refine based on feedback
7. **Package** — produce an installable `.skill` file

If the user says "turn this into a skill" referencing an existing conversation, extract the workflow
from chat history first: tools used, sequence of steps, corrections made, input/output formats.
Confirm your understanding before drafting.

---

## Step 1: Capture Intent

Gather these answers (from conversation context or by asking):

1. **What should this skill enable Claude to do?** — the core capability
2. **When should this skill trigger?** — user phrases, contexts, file types
3. **What's the expected output?** — file types, formats, structure
4. **What tools/dependencies does it need?** — bash, Python packages, APIs, MCPs
5. **Should it include test cases?** — yes for deterministic outputs, optional for subjective ones

Don't over-interview. If the user gave enough context, proceed to drafting and confirm along the way.

---

## Step 2: Draft the SKILL.md

### Anatomy of a Skill

```
skill-name/
├── SKILL.md          (required — instructions + YAML frontmatter)
├── scripts/          (optional — executable code for deterministic tasks)
├── references/       (optional — docs loaded into context as needed)
├── assets/           (optional — templates, icons, fonts used in output)
└── evals/            (optional — test cases, excluded from packaging)
    └── evals.json
```

### YAML Frontmatter (required)

```yaml
---
name: kebab-case-name
description: >
  What it does AND when to trigger. Be specific and slightly "pushy" —
  Claude tends to under-trigger skills, so include explicit trigger phrases.
  Max 1024 chars. No angle brackets.
---
```

**Allowed frontmatter keys:** `name`, `description`, `license`, `allowed-tools`, `metadata`, `compatibility`

**Name rules:** kebab-case only (`[a-z0-9-]`), max 64 chars, no leading/trailing/double hyphens.

### Writing the Description

The description is the primary trigger mechanism. It determines whether Claude consults the skill.
Write it to be comprehensive about when to trigger:

**Bad:** `"Helps with PDF tasks."`

**Good:** `"Read, create, edit, merge, split, fill, encrypt, and OCR PDF files. Use whenever the user mentions .pdf files, asks to produce a PDF, combine documents, fill forms, add watermarks, extract text/tables from PDFs, or convert content to PDF format. Trigger even for casual mentions like 'that PDF' or 'make it a PDF'."`

### Writing the Body

Follow these principles:

- **Imperative form** — "Run the script" not "You should run the script"
- **Explain the why** — LLMs respond better to reasoning than to rigid rules. Instead of `ALWAYS do X`, explain why X matters and when it applies.
- **Progressive disclosure** — Keep SKILL.md under 500 lines. Put deep reference material in `references/` with clear pointers from SKILL.md about when to read each file.
- **Include examples** — Show input/output pairs for any non-obvious formatting or behavior.
- **DRY** — If multiple steps share logic, extract it into a script in `scripts/`.
- **Theory of mind** — Write for the model that will read this. Anticipate where it might get confused or take shortcuts, and address those spots directly.

### Template

Read `templates/skill-template.md` for a starter template. Copy it to the new skill directory and fill it in. The template provides the required frontmatter and common section headings.

---

## Step 3: Add Bundled Resources

### Scripts (`scripts/`)

Use scripts for:
- Deterministic, repetitive tasks (file transforms, validation, formatting)
- Complex multi-step operations that benefit from tested code
- Operations where consistency matters more than flexibility

Scripts can be Python, Bash, or Node.js. They execute without being loaded into context (Claude calls them via bash).

**Pattern to watch for:** If you find yourself writing the same multi-step instructions that would produce boilerplate code every time, write the code once and bundle it.

### References (`references/`)

Use references for:
- Detailed documentation that's too long for SKILL.md
- Checklists and design guidelines
- API documentation or protocol specs
- Domain-specific knowledge

**Important:** Include a table of contents for files over 300 lines. In SKILL.md, tell Claude exactly when to read each reference file:

```markdown
Before finalizing your output, read `references/design-checklist.md` and verify
your work passes every item.
```

### Assets (`assets/`)

Use assets for:
- Templates (HTML, docx, etc.)
- Icons, fonts, images used in generated output
- Config file templates

---

## Step 4: Validate

Run the validation script before packaging:

```bash
python /path/to/skill-generator/scripts/validate_skill.py /path/to/new-skill
```

This checks:
- SKILL.md exists with valid YAML frontmatter
- Required fields (`name`, `description`) present
- Name follows kebab-case convention (max 64 chars)
- Description has no angle brackets (max 1024 chars)
- No unexpected frontmatter keys

Fix any issues before proceeding.

---

## Step 5: Write Test Cases

Create `evals/evals.json` with 2-4 realistic test prompts:

```json
{
  "skill_name": "my-skill",
  "evals": [
    {
      "id": 1,
      "prompt": "A realistic user request that should trigger this skill",
      "expected_output": "Description of what a good result looks like",
      "files": []
    }
  ]
}
```

**Good test prompts are:**
- Realistic — something a real user would actually type
- Varied — different phrasings, complexity levels, edge cases
- Specific — include file paths, personal context, concrete details

**Bad test prompts:** Generic, abstract, too simple to need a skill.

Share the test cases with the user: "Here are some test prompts I'd try. Look right, or want to change anything?"

### Running Tests

Since Claude Code has CLI access, test each prompt by reading the skill and then executing the task yourself:

1. Read the SKILL.md
2. Follow its instructions to complete the test prompt
3. Save outputs to a workspace directory
4. Review results with the user

Organize results by iteration:
```
my-skill-workspace/
├── iteration-1/
│   ├── eval-1/outputs/
│   └── eval-2/outputs/
└── iteration-2/
    ├── eval-1/outputs/
    └── eval-2/outputs/
```

---

## Step 6: Iterate

Based on test results and user feedback:

1. **Generalize** — don't overfit to test examples. The skill will be used across many different prompts.
2. **Keep it lean** — remove instructions that aren't pulling their weight.
3. **Explain the why** — if something keeps going wrong, explain the reasoning rather than adding rigid rules.
4. **Extract repeated work** — if test runs all produce similar boilerplate code, bundle it as a script.

Rerun tests after each revision. Keep going until the user is satisfied or feedback is all positive.

---

## Step 7: Package

Package the finished skill into an installable `.skill` file:

```bash
python /path/to/skill-generator/scripts/package_skill.py /path/to/new-skill /path/to/output
```

This creates a `.skill` file (zip format) containing the skill directory minus `evals/`, `__pycache__/`, `node_modules/`, `.pyc`, and `.DS_Store`.

The user can install the `.skill` file with:
```
/install-skill /path/to/skill-name.skill
```

---

## Domain Organization

When a skill supports multiple frameworks or variants, organize by domain:

```
cloud-deploy/
├── SKILL.md          (workflow + selection logic)
└── references/
    ├── aws.md
    ├── gcp.md
    └── azure.md
```

SKILL.md tells Claude which reference file to read based on context. Claude loads only what's needed.

---

## Checklist Before Packaging

- [ ] SKILL.md has valid frontmatter with `name` and `description`
- [ ] Name is kebab-case, max 64 chars
- [ ] Description is specific, "pushy", under 1024 chars, no angle brackets
- [ ] Body is under 500 lines (deeper content in `references/`)
- [ ] Instructions use imperative form and explain the "why"
- [ ] Examples included for non-obvious behavior
- [ ] Scripts tested and working
- [ ] References have TOC if over 300 lines
- [ ] Validation passes
- [ ] At least 2 test prompts tried and reviewed
- [ ] User has approved the final version

---

## Common Pitfalls

**Over-constraining:** Skills stuffed with ALWAYS/NEVER/MUST rules feel brittle. Explain reasoning instead — the model will generalize better.

**Under-triggering descriptions:** The #1 issue. Make descriptions comprehensive about when to trigger. List specific file types, user phrases, and contexts. Err on the side of being too inclusive.

**Giant monolith SKILL.md:** If you're past 500 lines, split into SKILL.md (core workflow) and reference files. The model reads SKILL.md every time, so keep it focused.

**No examples:** Even one input/output example dramatically improves consistency. Always include at least one.

**Forgetting the "why":** Every non-obvious instruction should explain its reasoning. "Use 8px grid spacing because inconsistent spacing is the #1 tell of AI-generated UI" works much better than "ALWAYS use 8px grid."
