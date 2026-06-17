# BigQuery Release Notes Hub & Share App

A modern, high-performance web application built with **Python Flask** on the backend and **vanilla HTML5, CSS3, and JavaScript** on the frontend. The application pulls Google Cloud BigQuery's XML/Atom release notes feed, parses individual updates by category, allows searching and filtering, and lets users preview and tweet specific updates via a custom-styled Twitter/X compose mockup.

---

## 🌟 Key Features

1. **Atom Feed Parsing & Chunking**: Fetches from `https://docs.cloud.google.com/feeds/bigquery-release-notes.xml`. The app parses the entries and splits daily updates (which often contain multiple distinct notes) into discrete, category-specific update cards.
2. **Category Tracking**: Categorizes updates automatically (e.g. *Features*, *Announcements*, *Issues*) and shows statistical summaries.
3. **Advanced Plaintext Search**: Live search highlights keywords matching query terms on-the-fly.
4. **Mock X (Twitter) Compose Box**: Selecting an update launches an X-themed composer modal that pre-formats the tweet text (Title, Date, Content snippet, original Documentation Link, and tags). It includes a live character counter (with X's 280-char limit) and dynamic SVG progress ring, allowing edits before redirecting to Twitter/X's Web Intent page.
5. **Ultra-Premium UI/UX**:
   - Sleek glassmorphic components using CSS `backdrop-filter`.
   - Subtle hover micro-animations and glowing accent borders.
   - Dynamic ambient color glow blobs in the background.
   - Smart dark/light theme switcher (saves preference via LocalStorage).
   - Animated skeleton loader cards during background fetching.
6. **Smart Feed Caching**: Implements a 5-minute in-memory caching mechanism to avoid hitting Google's endpoints repeatedly, falling back to cache if fetching fails, and supporting forced bypass via the Refresh button.

---

## 🛠️ Technology Stack

- **Backend**: Python Flask (leveraging Python standard libraries `urllib` and `xml.etree` for fast parsing)
- **Frontend**: Vanilla HTML5, Vanilla JavaScript (ES6+), Vanilla CSS3 Custom Variables
- **Dependencies**: Minimal (only `Flask`) managed via `uv`

---

## 🚀 Running the App

The project has been fully configured and dependencies have been installed using the fast Python package manager **`uv`**.

### Quick Start
To start the Flask development server, open a PowerShell/CMD terminal in this folder and run:
```bash
.venv\Scripts\python.exe app.py
```

The server will launch in development mode, listening on:
👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 📂 Project Structure

- [app.py](file:///C:/Users/sejal/agy-cli-projects/app.py): Flask application server containing feed parsing, cache controls, and API endpoints.
- [templates/index.html](file:///C:/Users/sejal/agy-cli-projects/templates/index.html): HTML page template with custom SVGs, skeletal structure, detail viewer, and the X share composer modal.
- [static/css/style.css](file:///C:/Users/sejal/agy-cli-projects/static/css/style.css): Custom stylesheet implementing light/dark themes, responsive CSS grids, glassmorphism, shimmer animations, and layout details.
- [static/js/app.js](file:///C:/Users/sejal/agy-cli-projects/static/js/app.js): Application logic containing feed loading, search filtering, textual highlighting, character limits calculation, and modal controls.
- [requirements.txt](file:///C:/Users/sejal/agy-cli-projects/requirements.txt): Python dependencies.
