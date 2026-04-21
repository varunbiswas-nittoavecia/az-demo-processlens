# ProcessLens — Transcript → Diagram Analyzer

Transform meeting transcripts, process documentation, and workflow descriptions into visual Mermaid diagrams using Claude AI.

## Features

- **5 diagram types**: Flowchart, Sequence, State Diagram, User Journey, Mind Map
- **Sample transcripts** included (Hiring, Incident Response, Onboarding)
- **Copy Mermaid code** for use in Confluence, Notion, GitHub, etc.
- **Zero-cost infrastructure** on Azure free tier

---

## Azure Deployment (Free Tier)

### What you're deploying

| Service | Azure Tier | Cost |
|---|---|---|
| Static Web Apps | Free | $0/month |
| Azure Functions (API) | Consumption (1M req/month free) | $0/month |
| Total | | **$0/month** |

---

### Step 1 — Fork & clone this repo

```bash
git clone https://github.com/YOUR_USERNAME/processlens.git
cd processlens
npm install
```

### Step 2 — Create Azure Static Web App

1. Go to [portal.azure.com](https://portal.azure.com)
2. Search **"Static Web Apps"** → **Create**
3. Fill in:
   - **Subscription**: Your subscription
   - **Resource Group**: Create new → `processlens-rg`
   - **Name**: `processlens`
   - **Plan type**: **Free**
   - **Region**: East US 2 (or closest to you)
   - **Source**: GitHub
   - **Repository**: `your-username/processlens`
   - **Branch**: `main`
   - **Build Presets**: React
   - **App location**: `/`
   - **API location**: `api`
   - **Output location**: `dist`
4. Click **Review + Create** → **Create**

Azure will automatically add the GitHub Actions workflow and set the `AZURE_STATIC_WEB_APPS_API_TOKEN` secret.

### Step 3 — Add your Anthropic API key

1. In Azure Portal, go to your Static Web App
2. Click **Configuration** → **Application settings**
3. Add:
   - **Name**: `ANTHROPIC_API_KEY`
   - **Value**: `sk-ant-api03-...` (your key from console.anthropic.com)
4. Click **Save**

### Step 4 — Deploy

Push to `main` — GitHub Actions will build and deploy automatically:

```bash
git add .
git commit -m "Initial deployment"
git push origin main
```

Wait ~3 minutes, then visit your Azure URL (shown in the portal).

---

## Local Development

```bash
# Install frontend deps
npm install

# Install API deps
cd api && npm install && cd ..

# Run frontend (port 5173)
npm run dev

# In another terminal — run Azure Functions locally (port 7071)
cd api
npm install -g azure-functions-core-tools@4
func start
```

The Vite dev server proxies `/api/*` to `localhost:7071/api/*` automatically via `staticwebapp.config.json`.

---

## Project Structure

```
processlens/
├── src/
│   ├── main.jsx          # React entry point
│   └── App.jsx           # Main application component
├── api/
│   ├── host.json         # Azure Functions config
│   ├── package.json      # API dependencies
│   └── generate-diagram/ # Serverless function
│       ├── index.js      # Function handler
│       └── function.json # HTTP trigger config
├── public/
│   └── staticwebapp.config.json  # Azure routing rules
├── .github/workflows/    # CI/CD pipeline
├── index.html
├── vite.config.js
└── package.json
```

---

## Supported Diagram Types

| Type | Mermaid Syntax | Best For |
|---|---|---|
| Flowchart | `flowchart TD` | Step-by-step processes with decisions |
| Sequence | `sequenceDiagram` | Multi-actor interactions |
| State | `stateDiagram-v2` | System states and transitions |
| User Journey | `journey` | Customer/user experience flows |
| Mind Map | `mindmap` | Concept hierarchies |

---

## Customization

**Change the AI model**: Edit `api/generate-diagram/index.js`:
```js
model: "claude-opus-4-20250514"  // More powerful, higher cost
```

**Add diagram types**: Extend `DIAGRAM_INSTRUCTIONS` in `index.js` and add to `DIAGRAM_TYPES` array in `App.jsx`.

**Use your own Mermaid theme**: Edit the `themeVariables` in the `useMermaid` hook in `App.jsx`.
