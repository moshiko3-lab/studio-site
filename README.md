# studio-site

The site for an AI-assisted design and development studio, in Hebrew, English
and Spanish. The studio's name is still a working name.

Nothing is built yet. The agreed design is in
[`docs/superpowers/specs/2026-12-12-agency-site-design.md`](docs/superpowers/specs/2026-12-12-agency-site-design.md)
(written in Hebrew). The implementation plan is in
[`docs/superpowers/plans/2026-12-12-agency-site-plan.md`](docs/superpowers/plans/2026-12-12-agency-site-plan.md).

The design skills are not committed. To restore them in a new session:

    npx skills install                      # taste-skill and emil-design-eng, from skills-lock.json
    npx impeccable install -y --providers=claude --scope=project --no-hooks
    npx skills add greensock/gsap-skills -a claude-code -g
    npx skills add vercel-labs/agent-skills --skill web-design-guidelines -a claude-code -g
    npx skills add anthropics/skills --skill webapp-testing -a claude-code -g

`impeccable` downloads from impeccable.style, which must be on the
environment's network allowlist.
