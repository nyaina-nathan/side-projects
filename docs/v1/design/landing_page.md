# Side Projects Landing Page

A one-page landing site with hero, features, pricing, screenshots, and footer.

## Structure Overview

```
Navigation (sticky)
↓
Hero Section
↓
Features Section (How it works)
↓
Pricing Section
↓
Screenshots Section (See it in action)
↓
Footer
```

---

## 1. Navigation

**Sticky nav bar** at the top of the page.

| Element | Content |
|---------|---------|
| **Logo** | "Side Projects" |
| **Links** | Features, Pricing |

---

## 2. Hero Section

**Gradient background**: `linear-gradient(135deg, #fff9e6 0%, #ffe6f0 100%)` (warm yellow to pink)

### Content

| Element | Copy |
|---------|------|
| **Main Headline** (56px, bold) | Remember where you left off — *instantly* |
| **Subheadline** (20px) | Stop spending 30 minutes re-reading old commit messages to remember what you were doing. Side Projects brings you back up to speed in seconds. |
| **CTA Button** | Sign up free |
| **Sub-text** (14px, muted) | No credit card required. Get 3 projects and 1 AI summary per day. |

**Design notes:**
- Center-aligned
- "instantly" text has a gradient highlight: `linear-gradient(120deg, #ff6b9d, #ffa500)`
- Padding: 100px top/bottom
- Button has gradient: `linear-gradient(135deg, #667eea 0%, #764ba2 100%)`

---

## 3. Features Section ("How it Works")

**Background**: White

### Section Title
- Font: 36px, bold, centered
- Text: "How it works"

### Features Grid (4 columns on desktop, responsive)

Each card has:
- **Emoji** (32px)
- **Title** (20px, bold)
- **Description** (15px, gray text)
- **Border**: Left accent stripe (4px solid #667eea)
- **Background**: #f8f8f8
- **Border radius**: 12px
- **Padding**: 40px

#### Feature 1
| Field | Content |
|-------|---------|
| Emoji | 🔗 |
| Title | Connect GitHub |
| Description | Link your repo once. We pull your commit history automatically and keep it in sync. No webhooks, no complicated setup. |

#### Feature 2
| Field | Content |
|-------|---------|
| Emoji | 📝 |
| Title | Leave a note |
| Description | Before you context-switch, jot down your thoughts. "Fix that auth bug" or "test the new dashboard"—whatever helps future-you remember. |

#### Feature 3
| Field | Content |
|-------|---------|
| Emoji | 🧠 |
| Title | AI re-entry summary |
| Description | Open the project weeks later. Our AI reads your commits, your notes, and the README to give you instant context. That "oh yes!" moment, automated. |

#### Feature 4
| Field | Content |
|-------|---------|
| Emoji | ⚡ |
| Title | No project management overhead |
| Description | This isn't Linear or Plane. No sprints, no ceremony. Just a simple dashboard for your side hustles. |

---

## 4. Pricing Section

**Background**: Gradient `linear-gradient(135deg, #f5f7ff 0%, #f0e6ff 100%)` (soft blue-purple)

### Section Title
- Font: 36px, bold, centered
- Text: "Pricing so simple it's boring"

### Pricing Card (centered, max-width 420px)

**Card styling:**
- Background: White
- Border: 2px solid #667eea
- Border radius: 12px
- Padding: 40px

#### Content

| Field | Content |
|-------|---------|
| **Plan Name** (28px, bold) | Free |
| **Price** (48px, bold, purple #667eea) | $0 |
| **Per** (14px, muted) | /month |

#### Feature List (text-left)
- ✓ **3 projects** to manage
- ✓ **1 AI summary** per day
- ✓ **GitHub integration** included
- ✓ **Sticky notes** for each project
- ✓ No ads, no tracking

**CTA Button**: "Start for free" (same gradient as hero)

**Sub-text** (14px, muted): "Everything you need to stay on top of your side projects."

---

## 5. Screenshots Section

**Background**: White

### Section Title
- Font: 36px, bold, centered
- Text: "See it in action"

### Screenshots Grid (responsive 4-column)

Each screenshot placeholder:
- Aspect ratio: 4:3
- Background: Gradient `linear-gradient(135deg, #e0e7ff 0%, #f3e8ff 100%)`
- Border: 1px solid #d0d0d0
- Border radius: 12px
- Padding: 20px
- Flexbox centered content
- Min-width: 300px

#### Placeholders

1. 📊 Project dashboard
2. 📝 Sticky note editor
3. 📈 AI summary view
4. 🔗 GitHub sync status

---

## 6. Footer

**Background**: Dark (#1a1a1a)
**Text**: White/light gray
**Padding**: 40px bottom, 20px top

### Layout

| Section | Content |
|---------|---------|
| **Logo** | "Side Projects" |
| **Links** | Docs, Twitter, Email |

### Bottom Line

**Text** (13px, muted): "© 2026 Side Projects. Built by devs, for devs."

---

## Responsive Breakpoints

**Mobile (≤768px):**
- Hero headline: 36px (down from 56px)
- Hero subtext: 16px (down from 20px)
- Features grid: Single column
- Section titles: 28px (down from 36px)
- Footer: Stack vertically

---

## Interactive Elements

### Hover States

1. **CTA Buttons**
   - Transform: translateY(-2px)
   - Box-shadow increase: 0 6px 20px rgba(102, 126, 234, 0.4)
   - Transition: 0.2s

2. **Feature Cards**
   - Transform: translateY(-4px)
   - Transition: 0.2s

3. **Footer Links**
   - Color change: #ccc → white
   - Transition: 0.2s

4. **Nav Links**
   - Color change: #666 → #1a1a1a
   - Transition: 0.2s

---

## Copy Tone

- **Playful & relatable**: Addresses real pain points (30 minutes re-reading commits)
- **Honest**: "No sprints, no ceremony"
- **Meme-adjacent**: "Pricing so simple it's boring"
- **Action-oriented**: Verb-first CTAs ("Sign up", "Start for free")

---

## Implementation Notes

- **Sticky nav**: Use `position: sticky; top: 0; z-index: 10`
- **Container**: Max-width 1200px, centered, 24px horizontal padding
- **Gradients**: Linear gradients on sections, hero headline
- **Spacing**: 80px padding between sections
- **Borders**: 0.5-2px, subtle dividers
- **No rounded corners below**: 8px radius (except cards at 12px)
- **Animations**: Subtle, under 300ms, easing out

---

## Optional Enhancements

- Add scroll-to-section behavior for nav links
- Animate feature cards on scroll
- Add actual screenshot mockups (replace emoji placeholders)
- Implement email signup modal (hero CTA)
- Add testimonials section
- Add FAQ section before footer