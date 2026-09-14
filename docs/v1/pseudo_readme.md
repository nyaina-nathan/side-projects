Sides

The goal of the project is to help dev navigate through the back and forth between side projects, work, life, personal responsibility and even other side projects. For doing so, it will give the user the access to these features:

- Pre-project draft: writing things like this one where we define the goal of the project. The user will have access to unlimited whiteboard for each project ( excalidraw makes people pay 6$ usd per month for this). Writing some other docs, joining files to it. With a cool template: why, what and how.  
- On going project features: env storage (in order to copy past later one or share to the small team if there is), github integration with the repo in order to have insight of the next todo, a todo list ( a lot of people do not know yet that we can have a todo list in github), an ai-summary which will scan the code base and the repo in order for the user to get back to the project when needed. 

Features:

1. Project crud with stage (pre-project or not)  
2. Whiteboard per project  
3. Forms with why (goal), what and how(features and brief description)  
4. Github integration to have the commit history straight into the app(readonly)  
5. Todo list per project  
6. AI sum up of the project for the user to come back to the projects later on

### **Core V1 features**

1. **Project shell (minimal CRUD)** — create/view/edit/delete a project. No pre-project stage logic, no forms — the app assumes the project already exists, matching the "manage" positioning.  
2. **Github integration (read-only)** — connect a repo, pull commit history. This is both a feature and the data source for \#3.  
3. **"Note to future self" field** — freeform text the user jots down before stepping away. Not a structured todo list with CRUD/checkboxes — that's V2.  
4. **AI summary** — the core hook. Built on:  
   * Commits \+ diffs since last visit (capped)  
   * README \+ manifest for structural context  
   * The user's own note  
   * Regenerates only when something actually changed (new commits or new note) — this also doubles as your anti-spam throttle  
   * Cached otherwise, with a daily cap on manual re-triggers as backstop