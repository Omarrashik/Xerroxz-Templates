# Personal Static Template Manager

Single-user, browser-only static site for storing templates and sections. Data persists to `localStorage`.

## Features
- Password-protected (client-side only) using salted SHA-256 stored in `localStorage`.
- Sections with numbered sidebar.
- Template boxes inside each section.
- Edit Mode toggle (default: View). Only in Edit Mode you can edit, reorder, add, delete.
- Manual save per box/section and "Save All".
- Background image + blur/opacity + font size + font color (saved to `localStorage`).
- Drag & drop reordering for sections and boxes while in Edit Mode.
- Copy-to-clipboard for each box.

## Files
- `index.html` — main HTML. Contains comments marking sections: // SECTION: auth, // SECTION: UI - sidebar, etc.
- `styles.css` — variables and layout.
- `app.js` — application logic (auth, UI render, storage) with commented sections.
- `assets/` — place your reference image(s) here if desired.

## Security notes
This project is completely client-side. The password is **not** stored in plain text; instead a random salt and SHA-256 hash are stored in `localStorage`. Still, any data in `localStorage` can be inspected and edited by anyone with access to the browser profile. For true security you must host with a proper backend and server-side authentication.

## How to use
1. Copy files into a folder.
2. Open `index.html` in a browser (or host via Netlify/GitHub Pages).
3. On first run you will be asked to set a password. Remember it — it's stored only as a salted hash.
4. Create sections and boxes in Edit Mode and Save.

## Deploying
- GitHub: `git init` → add files → push to repo → enable GitHub Pages or connect to Netlify.
- Netlify: drag & drop the folder to Netlify, or connect your GitHub repo.

## Developer notes (where to edit)
- `app.js` sections are clearly labeled with comments like `// SECTION: auth`, `// SECTION: storage keys and helpers`, `// SECTION: UI bindings and rendering`.
- Style variables are at the top of `styles.css` under `:root{ }`.

## Limitations / Edge cases
- This is client-side only. Anyone who can read browser storage can view data.
- Large background images are warned and converted to data URLs; very large images will increase localStorage usage.
