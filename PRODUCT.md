# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Employees of a company that already uses Alcatel-Lucent Rainbow. They join communities organized around a topic, practice, or team, follow themed sub-groups, ask and answer questions, and attend community events (video calls). Within a community, users hold one of three roles: **member**, **moderator**, or **creator/admin**. Moderators manage membership, roles, visibility, warnings, exclusions, the FAQ, and pinned messages.

## Product Purpose

ALCATeams adds structure and lasting knowledge on top of Rainbow's raw messaging and calls. Rainbow carries the conversations. ALCATeams organizes them into communities and sub-groups, and keeps important answers so people don't have to ask the same question twice. It works when an employee can find the right community, take part in its discussions, and find an existing answer (FAQ, pinned message, knowledge base, search) instead of asking again.

## Positioning

- **Structure over Rainbow:** communities, themed sub-groups, moderator roles, and join or visibility rules, all built on the company's existing Rainbow identity and messaging rather than replacing them.
- **Knowledge retention:** the FAQ, pinned messages, a structured knowledge base, and global search keep useful answers from disappearing in the message flow. Plain chat tools (Rainbow, Teams, Discord) don't offer this as a core feature.

## Operating Context

- Used during the workday next to Rainbow. Sign-in and messaging go through Rainbow (`backend/src/modules/auth/rainbow-identity-provider.adapter.ts`, `messaging-provider.port.ts`).
- Main flows: join or request to join a community, browse and join sub-groups, post messages, check the FAQ and pinned messages, search across communities, get notifications, and join event calls.
- Moderation flows: approve join requests, change roles, warn or exclude members, view a member's history, change community visibility, and edit the FAQ.

## Capabilities and Constraints

- Source of truth for scope: `ALCATeams US.csv` (user stories US-0xx). Epics: 1 Authentification, 2 Communautés, 3 Rôles, 4 Sous-groupes, 5 Communication Rainbow, 6 Base de connaissance, 7 Événements, 8 Recherche, 9 Proposer un thème.
- Stack already in place: React + Vite + TanStack Router + shadcn/ui (started from the shadcn-admin template) on the frontend, and a Node/Prisma backend.
- Template leftovers (team switcher "Acme", the placeholder user in `sidebar-data.ts`, dashboard/tasks/apps demo routes) are not product content.
- Still open: event reminders and video calls (US-07x), theme suggestions (US-091), and the structured knowledge base (US-063).

## Brand Commitments

- **French-only UI.** All interface copy is in French. `index.html` still says `lang="en"`, which needs fixing.
- **Alcatel-Lucent Enterprise / Rainbow alignment.** The product should feel like part of the Rainbow ecosystem, not a generic admin template.
- Name: **ALCATeams**.

## Evidence on Hand

- User stories and acceptance criteria: `ALCATeams US.csv`.
- Favicons: `frontend/public/images/favicon*.{png,svg}`.
- There are no testimonials, metrics, or customer logos. Don't invent any.

## Product Principles

1. Answers outlast conversations: anything worth asking twice should be easy to pin, file, or find.
2. Rainbow is the backbone: reuse its identity and messaging, and never duplicate what it already does.
3. Moderators have clear, reversible control, and every serious action asks for confirmation.
4. Community first, then sub-group: the hierarchy should always show where a message or answer belongs.
