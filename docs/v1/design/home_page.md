# Side Projects App — Home Page Mockup Specification

**Purpose:** Create a static HTML + CSS mockup (no JavaScript) of the home page dashboard for a side projects management app. This is a visual reference for frontend development.

---

## Overall Concept

A single-page dashboard landing that shows:
1. User profile header (avatar placeholder, name, bio placeholder)
2. User stats section (commits, most-worked project, total projects) — **PLACEHOLDER FOR NOW**
3. Grid of project cards with quick actions

The design should feel **bold, playful, and technical** — inspired by the reference design provided (high contrast, geometric shapes, retro typography vibes).

---

## Typography & Fonts

- **Header Font:** Limelight (Google Fonts) — for `h1`, `h2`, section titles. Bold, geometric, uppercase-friendly.
- **Body Font:** JetBrains Mono (Google Fonts) — for all body text, labels, button text. Monospace, technical.
- **Font Sizes:**
  - H1 (user name): 32px
  - H2 (section titles): 24px
  - Project title: 18px
  - Body text: 14px
  - Labels/meta: 12px, 13px

---

## Color Palette

- **Background:** Light gray (#f5f5f5) — page background
- **Card background:** White (#fff)
- **Text primary:** Dark gray (#333)
- **Text secondary:** Medium gray (#666)
- **Text tertiary:** Light gray (#999)
- **Borders:** Dark (#333) — thick, bold borders (3px for major sections, 2px for cards)
- **Accent (highlight):** Yellow/gold (#ffd700, #fffbeb, #fbbf24) — for avatar placeholder, stat highlight, hover states
- **Subtle borders:** Light gray (#ddd, #eee) — for inner dividers and subtle boundaries
- **Error/delete:** Red (#d32f2f) — for delete button styling

---

## Layout Structure

### 1. User Header Section
- **Container:** Full-width white card with 3px border, rounded corners (12px), padded (32px)
- **Layout:** Flexbox, row direction (horizontal)
- **Items:**
  - **Avatar placeholder:** 120×120px yellow box, 3px border, rounded (8px), centered initials (48px font, bold)
  - **User info block:** Flex column
    - Name (h1, Limelight, 32px)
    - Bio text placeholder (italic, light gray, hidden/grayed out for now)
- **Background:** Gradient (light blue to light peach) — gives it a warm, inviting feel
- **Margin:** 40px bottom after header, 40px padding on top

### 2. Stats Section
- **Container:** White card, 3px border, rounded (12px), padding (28px)
- **Layout:** CSS Grid, auto-fit columns (min 200px, max 1fr), gap 24px
- **Current state:** PLACEHOLDER
  - Show a dashed-border placeholder box spanning full grid width
  - Center text: "📊 Stats go here: total commits, most worked project, project count"
  - Light gray background (#fafafa)
- **Future state:** This will be replaced with stat cards showing:
  - Total commits (value + label)
  - Most worked project (project name + commit count)
  - Total projects (count + label)
- **Styling for future stat cards:**
  - White/light background (#f9f9f9), 2px border (#ddd)
  - Highlight cards (yellow background #fffbeb, border #fbbf24)
  - Center-aligned text, large value (36px bold), small label (12px uppercase)
- **Margin:** 40px bottom after stats

### 3. Projects Section
- **Section header:**
  - Flexbox row, space-between alignment
  - Left: h2 "Your Projects" (Limelight, 24px)
  - Right: "+ New Project" button
- **Projects grid:**
  - CSS Grid, auto-fill columns (min 300px, max 1fr), gap 24px
  - Each card is a project

### 4. Project Card (Repeatable Component)
- **Container:** White card, 3px border (#333), rounded (12px), padding (24px)
- **Hover state:** Lift up (transform translateY -4px), add subtle shadow (0 8px 24px rgba(0,0,0,0.12))
- **Layout:** Flex column
- **Elements (top to bottom):**
  - **GitHub badge (optional):** 
    - If project has GitHub connection, show octopus emoji (🐙) positioned top-right (absolute, 12px from top/right)
  - **Title:** Font 18px, bold, dark gray, margin-bottom 8px
  - **Description:** Font 13px, medium gray, line-height 1.5, margin-bottom 16px
  - **Meta row:** Flexbox space-between, font 12px, light gray, padding-top 12px, border-top 1px #eee
    - Left: "Created: [date]"
    - Right: "[X] commits"
  - **Actions row:** Flexbox gap 8px, two buttons (flex 1 each)
    - "Edit" button
    - "Delete" button (red text/border)
- **Button styling (small buttons):**
  - Font: JetBrains Mono, 12px
  - Padding: 8px 12px
  - Border: 1px solid #ddd
  - Background: Light gray (#f9f9f9)
  - Border-radius: 4px
  - Hover: Darker background (#f0f0f0)
  - Delete variant: Red text (#d32f2f), red border, hover background #ffebee

### 5. Empty State (Future)
- Optional: If projects list is empty, show centered empty state box instead of project grid
- Centered h3, descriptive text, CTA button
- Background #f9f9f9, dashed border, rounded

---

## Responsive Behavior

**Desktop (≥768px):**
- User header: Flexbox horizontal, avatar left, info right
- Projects grid: Multi-column (min 300px cards)
- Section header: Flexbox row with space-between

**Mobile (<768px):**
- User header: Flexbox column, avatar top, info centered below
- Projects grid: Single column (100% width)
- Section header: Flex column, gap 16px, align items flex-start
- Create button: Full width

---

## Key Notes for AI Generation

1. **Stats section is a placeholder:** Do NOT hardcode real stat calculations. Show a prominent placeholder box with placeholder text. The actual stat cards (with values) will be added later when backend integration is ready.

2. **Bio section is a placeholder:** The bio text under the user name should be grayed out / italicized / visually marked as "not yet added." It's not hidden, but it's clearly a placeholder state.

3. **No JavaScript:** This is a static mockup. Do NOT add click handlers, form submissions, or dynamic interactions. All elements are visual only.

4. **Sample data:** Include 4 mock project cards with realistic data (titles, descriptions, commit counts, dates) to show what a populated page looks like. Vary commit counts to show different states.

5. **GitHub indicator:** Include the octopus emoji (🐙) on some (but not all) cards to show which projects are GitHub-connected. This is purely visual; no logic behind it.

6. **Fonts:** Both Limelight and JetBrains Mono must be loaded from Google Fonts via `<link>` tag in the `<head>`. Do NOT use fallbacks; the design depends on these specific fonts.

7. **Color contrast:** Ensure all text meets WCAG AA contrast ratios. Dark text on light backgrounds, light text only on dark backgrounds.

8. **Spacing:** Use consistent spacing (40px for major sections, 24px for cards, 12px for internal padding). Avoid arbitrary numbers.

---

## Output Format

Generate a single HTML file with embedded CSS (no external stylesheets). The file should:
- Include proper DOCTYPE, meta tags (charset, viewport), and semantic HTML structure
- Use CSS variables or inline styles for the color palette (makes future theming easier)
- Be valid HTML5
- Include comments marking major sections (header, stats, projects)
- Be readable and maintainable (indentation, logical grouping)

---

## Example Data

**User:**
- Name: Nyaina Nathan
- Avatar: NA (initials)
- Bio: [Placeholder — "Bio goes here — e.g., 'Building side projects at 3 AM'"]

**Projects (4 examples):**
1. **study-buddy** — GitHub-connected
   - Description: "A tool to help devs manage their study sessions and track learning progress across multiple languages."
   - Created: Sep 14, 2026
   - Commits: 12

2. **design-system** — No GitHub connection
   - Description: "Personal component library and design tokens for rapid prototyping of side projects."
   - Created: Aug 22, 2026
   - Commits: 34

3. **cli-tool** — GitHub-connected
   - Description: "Command-line utility for automating repetitive dev tasks. Paused for 3 months."
   - Created: May 10, 2026
   - Commits: 67

4. **api-wrapper** — No GitHub connection
   - Description: "Lightweight Node.js wrapper around a third-party REST API. Barely started."
   - Created: Sep 1, 2026
   - Commits: 3

---

## Design Inspiration

Reference: JEDI trainer info card design (colorful gradients, bold borders, high-contrast blocks, playful typography, stat highlights in yellow). Adapt this retro/bold aesthetic to the Side Projects dashboard while keeping it technical and focused.