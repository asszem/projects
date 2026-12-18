# I'll Do It Today!

## From intention to commitment

A mindful productivity app that turns a short daily plan into a meaningful personal commitment. Its latest evolution connects today's priorities with future intentions and a visual record of every task's journey.

## Making fewer commitments

A growing backlog can make it difficult to decide what genuinely matters today. I'll Do It Today! introduces a deliberate constraint: a maximum of five daily tasks. Once the plan is locked, task names stay fixed, while users can complete or reopen tasks. The design encourages realistic expectations and a sense of commitment to the day.

## Every task has a story

A dedicated task journal reconstructs the recorded lifecycle of an individual task as a chronological flowchart. Creation, postponement, renewed commitments and eventual resolution become visible steps in its journey. Summary statistics show its current status, creation date, elapsed days and return count. Previous and next controls support exploration of other task journals.

The journal offers an opportunity to reflect on patterns of postponement and changing priorities. The illustrated example, Complex Task Lifecycle, was eventually released after 11 days and two returns.

## Today and Someday

Today holds up to five immediate commitments. Someday gives future intentions a dedicated space, showing how long each task has been waiting. Swipe gestures make it easy to reconsider priorities and bring a deferred task back into today's plan when capacity permits.

## A conscious daily review

Unfinished tasks from yesterday can be brought forward, deferred or deliberately released. Individual gestures and bulk actions make the review efficient. Letting go is a meaningful outcome when an earlier intention no longer deserves attention.

## A history with context

The historical overview groups previous outcomes by day, distinguishing completed, deferred and released tasks. Transition counts add context, and individual entries open their task journals. The history becomes a personal record of decisions and accomplishments.

## Productivity with personality

A mobile-first interface combines animated text decorations, gesture-based interactions and configurable visual and audio feedback. Colour themes, motivational styles, sound themes and Hungarian and English language options let users personalize their experience.

## Engineering the experience

The application uses Vue 3 and Vite for its mobile-first PWA frontend, with PHP and MariaDB supporting signed-in state. Guests can keep their plans in the browser; signed-in users can synchronize across devices. The documented architecture includes a browser cache and retry outbox, version checks, transactional operations and idempotent client mutation retries. The repository provides targeted verification scripts for state transitions, synchronization, conflict handling and portable data operations.

The task journal adds an interesting engineering challenge: preserving task identity across days and translating recorded transitions into a readable visual history.

## An evolving product

The project began with a focused idea about daily commitments and has grown into a system for managing intentions over time. Its development reflects my approach to AI-enabled product engineering: establish a clear product philosophy, build a working experience and expand its capabilities while preserving the simplicity of the core routine.
