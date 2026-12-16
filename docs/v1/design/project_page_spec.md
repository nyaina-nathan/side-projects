# Side Projects App — Project Page Mockup Specification

**Purpose:** Create a static HTML + CSS mockup (no JavaScript) of the project detail/context restoration page. This page is the primary re-entry point when a user returns to a side project after time away.

---

## Overall Concept

A **minimalist, document-like layout** that prioritizes context restoration. The page answers: "What happened while I was gone? What do I need to do next?"

**Information hierarchy (top to bottom):**
1. Project identity (title, last updated, GitHub status)
2. Recent activity (last 5 commits — a quick scan of what changed)
3. AI summary (context + next steps inferred from commits, docs, and your notes)
4. Todos (project-scoped tasks with status, search, filters, sorting, and optional deadlines)
5. Your sticky note (reminders you left for yourself)
6. Full commit history (detailed timeline for deeper exploration)
7. Commit diffs (expandable on click — not visible in static mockup)

**Design philosophy:**
- Lots of whitespace — content breathes
- Typography-heavy — font sizes and weights carry hierarchy, not colors or decorative elements
- Minimal visual noise — clean borders, simple spacing, one accent color (yellow) for the sticky note
- Functional only — no decorative elements, everything serves a purpose
- Document-like — reads like scrolling through a well-formatted text document

---

## Typography & Fonts

- **Font family:** JetBrains Mono (Google Fonts) — monospace, used for everything (headings, body, labels, buttons)
- **Font sizes:**
  - Project title (h1): 32px, weight 600
  - Section titles: 14px, weight 600, uppercase, letter-spacing 1px
  - Body text: 15px, line-height 1.8
  - Commit message: 14px, weight 600
  - Labels/meta: 12px-13px, uppercase where appropriate
  - Sticky note label: 12px, weight 600, uppercase
- **Line height:** 1.7-1.8 for readability (generous spacing between lines)

---

## Color Palette

- **Background:** Light gray (#fafafa) — entire page
- **Card/content background:** White (#fff)
- **Text primary:** Dark gray (#333)
- **Text secondary:** Medium gray (#444, #666)
- **Text tertiary:** Light gray (#999)
- **Borders:** Light gray (#ddd for main, #eee for subtle)
- **Accent (sticky note):** Yellow (#fffbeb background, #fbbf24 border)
- **Link/back button:** Light gray (#999), darker on hover (#333)

---

## Layout Structure

### 1. Back Link (Navigation)
- **Text:** "← Back to projects"
- **Style:** Inline link, 13px font, light gray (#999), underline on hover
- **Margin:** 40px bottom (creates distance from header)
- **Functionality:** Links back to home page (not in static mockup)

### 2. Project Header
- **Container:** No background or border (blends into page)
- **Layout:** Vertical stack
- **Items:**
  - **Title (h1):** Project name, 32px, bold, dark gray
  - **Meta row:** Flexbox, gap 24px (stacks vertically on mobile)
    - "Last updated: [date] at [time]"
    - "🐙 GitHub connected" (octopus emoji if connected)
    - Font: 13px, light gray
- **Margin:** 60px bottom (large separation from content)

### 3. Section (Repeating Container)
- **Structure:** Each major section follows the same pattern
- **Components:**
  - **Section title:** 14px, weight 600, uppercase, letter-spacing 1px, dark gray
    - Has a 1px bottom border (#ddd), 12px padding below
  - **Section content:** Varies by section (see below)
- **Margin:** 60px bottom (consistent breathing room between sections)

### 4. Last 5 Commits Section
- **Title:** "Last 5 Commits"
- **Container:** Flex column, gap 16px
- **Commit item (repeated 5 times):**
  - **Background:** White (#fff)
  - **Border:** 1px solid #ddd
  - **Border-radius:** 6px
  - **Padding:** 16px
  - **Layout:** Flexbox row, space-between, align-items flex-start
  - **Left side (flex 1):**
    - **Commit message:** 14px, weight 600, dark gray, margin-bottom 6px
    - **Commit meta:** 12px, light gray ("by you • [date]")
  - **Right side (flex 0):**
    - **Relative time:** 12px, light gray, white-space nowrap ("2h ago", "1d ago", etc.)
  - **Hover:** Optional subtle background shift (not required for static)

### 5. AI Summary Section
- **Title:** "Summary"
- **Container:** White background (#fff), 1px border (#ddd), border-radius 6px, padding 32px
- **Content layout:**
  - **Prose block:** Font 15px, line-height 1.8, color #444
  - **Paragraphs:** Margin-bottom 16px (last paragraph has 0)
  - **Emphasis:** Use `<strong>` tags for key phrases (project name, features)
  - **Next steps subsection:**
    - Top margin: 24px
    - Top padding: 24px
    - Top border: 1px solid #eee
    - **Label:** "Next Steps" (12px, weight 600, uppercase)
    - **List:** Unordered, custom bullet (arrow "→")
      - Each item: 14px, color #444, margin-bottom 8px
      - Arrow positioned absolutely 20px left, 0 top
      - List-style: none (custom bullets)

### 6. Todos Section
- **Title:** "Todos"
- **Visual treatment:** Grayscale like the rest of the page. Cards use white backgrounds and 1px `#ddd` borders; only the sticky note keeps the yellow accent.
- **Toolbar:**
  - Status filter buttons: All, Todo, In Progress, Done. Each shows a count. The active filter is filled dark (`#333`) with white text.
  - Search input with placeholder "Search todos..." and a 300ms debounce.
  - Sort select: "Newest" (default) or "Deadline" (nearest first, undated last).
- **Add todo:** Inline "+ Add todo" control opens a form with a required title, optional description, and optional deadline date input. New todos start in Todo status.
- **Todo row:**
  - A status selector on the left moves directly between Todo, In Progress, and Done.
  - Title and optional description occupy the main area. Completed titles are muted and struck through.
  - Optional deadline appears as a date-only label. Past deadlines on incomplete todos show "Overdue · [date]" in red. Incomplete todos due today show "Due today"; completed todos never show an overdue warning.
  - Inline Edit form and a confirmed Delete action.
- **Filtering behavior:** Filter, search, and sort changes reload the list and counts from the API. Counts respect the search query but ignore the active status filter. Empty states distinguish "no todos yet" from "no matches," with a clear-filters action in the latter.
- **Form limits:** Title 1–200 characters; description up to 2,000 characters. Editing can clear the deadline or description.
- **Responsive behavior:** Controls wrap or stack on mobile; rows keep editable content full-width and avoid horizontal scrolling.

### 7. Sticky Note Section
- **Title:** "Your Note"
- **Container:** Sticky note box
  - **Background:** Light yellow (#fffbeb)
  - **Border:** 2px solid #fbbf24
  - **Border-radius:** 6px
  - **Padding:** 20px
- **Content:**
  - **Label:** "Note to Future Self" (12px, weight 600, uppercase, light gray #666)
    - Margin-bottom: 12px
  - **Note text:** Italicized, 14px, color #333, line-height 1.6
  - **Edit link:** "Thin 12px link, light gray (#666), underlined, margin-top 12px
    - Text: "+ Edit note"
    - Cursor: pointer

**Empty state (if no note exists):**
- **Text:** "No note yet." (italicized, light gray #999)
- **Edit link:** Still clickable to add a note

### 8. Full Commit History Section
- **Title:** "Full Commit History"
- **Container:** No background (transparent), flex column
- **Commit history item (repeated):**
  - **Layout:** Flexbox row, space-between, align-items center
  - **Padding:** 12px vertical, 0 horizontal
  - **Border:** 1px bottom solid #eee (last item: no border)
  - **Font:** 13px
  - **Components:**
    - **Commit hash:** 7 chars (monospace), weight 600, dark gray (#333), letter-spacing 0.5px
      - Flex: 0 0 auto (fixed width)
    - **Commit message:** Flexible, margin 0 16px, color #666
    - **Date/meta:** 12px, light gray (#999), flex 0 0 auto
    - **"See details" button:**
      - Background: White (#fff)
      - Border: 1px solid #ddd
      - Padding: 6px 12px
      - Border-radius: 4px
      - Font: 12px, JetBrains Mono
      - Cursor: pointer
      - Hover: Background #f9f9f9
      - Flex: 0 0 auto

---

## Responsive Behavior

**Desktop (≥768px):**
- All layouts horizontal/flex row where applicable
- Commit history items in a single row
- Ample whitespace maintained

**Mobile (<768px):**
- Project meta: Stack vertically (flex-direction column), gap 8px
- Commit items: Stack vertically (flex-direction column)
- Commit history items: Vertical stack (flex-direction column), align-items flex-start, gap 8px
- Padding: Reduced to 20px
- All items remain full-width (no columns)

---

## Key Notes for AI Generation

1. **No JavaScript:** This is a static mockup. Do NOT add click handlers, expandable sections, or dynamic interactions. Diffs/details are stubbed (mentioned in the spec but not shown).

2. **Minimalist philosophy:** Use whitespace liberally. Avoid colors except where specified (white, gray, yellow sticky note). No gradients, shadows (except hover), or decorative elements.

3. **Typography hierarchy:** All hierarchy comes from font size and weight, not color. The page should feel like reading a well-formatted document.

4. **Section separation:** Each section must have consistent spacing (60px margins). This creates visual rhythm.

5. **Sticky note as accent:** The yellow sticky note (#fffbeb, #fbbf24 border) is the *only* color accent on the page. Everything else is grayscale.

6. **Sample summary data:** The AI summary should be 2-3 paragraphs of realistic prose, followed by a 4-item bullet list of next steps. Don't leave it empty or too short.

7. **Fonts:** JetBrains Mono for everything. Load from Google Fonts via `<link>` tag. No fallbacks.

8. **Hover states:** Minimal — buttons get background shift (#f9f9f9), links darken. No elaborate animations or transforms.

9. **Back link:** Must be present and clearly visible at the top (small, unobtrusive, but functional).

10. **GitHub indicator:** Show "🐙 GitHub connected" in the header meta if the project has a GitHub connection. Visual indicator that this data is synced.

---

## Layout Order (Critical)

The information hierarchy is **intentional and must be preserved:**

1. Back link → Project title → Last 5 commits → Summary → Todos → Sticky note → Full history

This order guides the user from "Where am I?" → "What changed?" → "What do I need to know?" → "What do I need to do next?" → "My notes" → "Dig deeper if needed."

---

## Example Data

**Project:** study-buddy
- **GitHub:** Connected (🐙)
- **Last updated:** Sep 14, 2026 at 14:32

**Last 5 commits:**
1. "Fix auth edge case in login flow" — by you • Sep 14, 2026 — 2h ago
2. "Add user profile avatar support" — by you • Sep 13, 2026 — 1d ago
3. "Update README with setup instructions" — by you • Sep 12, 2026 — 2d ago
4. "Refactor session storage to use database" — by you • Sep 11, 2026 — 3d ago
5. "Initial project setup with Next.js" — by you • Sep 10, 2026 — 4d ago

**AI Summary (example):**
```
You've made solid progress on study-buddy over the last few days. The auth flow 
is now more robust after fixing that edge case, and you've added user avatar 
support which brings the profile feature closer to complete. The README is 
updated, so onboarding new contributors (or future you) will be smoother.

The refactor to move session storage to the database is a good move for 
scalability—now the app can handle multiple instances. You're currently at a 
point where the core auth and user management are stable.

Next Steps:
→ Complete the dashboard UI (based on your wireframes in /docs)
→ Set up email notifications for study reminders
→ Add GitHub integration for syncing commits to user stats
→ Write tests for the auth edge case (to prevent regressions)
```

**Sticky note (example):**
```
Remember: the email notification system needs to respect user timezone preferences. 
Test with different locales before going live. Also, figure out the GitHub 
integration scope limits—check API rate limits for heavy users.
```

**Full commit history (sample 6 items):**
- a1b2c3d | Fix auth edge case in login flow | Sep 14 | See details
- e4f5g6h | Add user profile avatar support | Sep 13 | See details
- i7j8k9l | Update README with setup instructions | Sep 12 | See details
- m0n1o2p | Refactor session storage to use database | Sep 11 | See details
- q3r4s5t | Initial project setup with Next.js | Sep 10 | See details
- u6v7w8x | Add initial dependencies and config | Sep 9 | See details

---

## Accessibility Notes

- Use semantic HTML (`<a>`, `<button>`, proper heading hierarchy)
- Contrast ratios: All text meets WCAG AA (dark gray on white, light gray on white acceptable for secondary text)
- Font sizes are readable (minimum 12px for labels, 14px+ for body)
- Whitespace aids cognitive load (not cramped)
- Back link is first interactive element (easy keyboard navigation)

---

## Output Format

Generate a single HTML file with embedded CSS (no external stylesheets except Google Fonts). The file should:
- Include proper DOCTYPE, meta tags (charset, viewport), and semantic HTML
- Use CSS variables or inline styles for the color palette
- Be valid HTML5
- Include comments marking major sections
- Be readable and maintainable
- Include 6 sample commit history items (not just 5)
- Have a realistic AI summary with "Next Steps" subsection
- Have a populated sticky note (not empty)

---

## Design Inspiration

Minimalist, document-like — think a well-designed blog post or digital note. Focus on readability and breathing room. No dashboard clutter, no colorful cards. Just content, well-formatted, with generous spacing.
