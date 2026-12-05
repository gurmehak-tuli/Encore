# Encore

A free and open source AI agent app. Assign tasks to AI teammates using any model you want, whether that's a paid API key or a free local model.

For the design decisions, architecture diagrams and project overview, see [`docs/`](docs/).

## What you can do

- **Connect a model provider** on the Settings page: Ollama or LM Studio on your computer (no key needed), or OpenRouter, OpenAI or any OpenAI-compatible server with your own API key. Keys are encrypted with your OS keychain.
- **Create teammates** with a name, a role and a model. You can edit or delete them later.
- **Assign tasks** to a teammate. The task list refreshes while tasks run, groups tasks by status or by teammate, and the bell tells you when one finishes.
- **Open a task** to see its result and the steps the agent took. Cancel a running task, or retry a failed one.
- **Connect Google** so a teammate can search and read your Gmail through an MCP server.
- **Save a task as a script.** A finished task that used tools can be saved and rerun on new data with any teammate. The tools run again and the model is asked only once.

## Known limitations

- **Data isn't saved between restarts.** Providers, teammates and tasks are kept in memory. The RxDB database module (`backend/src/database`) is built and tested but not connected to the app yet.
- **Google sign-in lasts one session.** The tokens are kept in memory, so you need to reconnect after about an hour or after restarting the app.
- **No installer.** Run the app from source with `npm start`.
- **Saved scripts and Gmail only work in the desktop app**, not in the browser dev server (`npm --prefix frontend run dev`).

## Setup (first time)

You need:

- **Node.js 22.18 or newer** (check with `node -v`). The backend tests run TypeScript files directly, which older Node versions can't do.
- **Git**

1. Clone the repo and go into it:

   ```sh
   git clone https://github.com/gurmehak-tuli/Encore.git
   cd Encore
   ```

2. Install the dependencies. The app and the frontend each have their own, so install both:

   ```sh
   npm install
   npm install --prefix frontend
   ```

3. Create your `.env` file from the example:

   ```sh
   cp .env.example .env
   ```

   Then fill it in:

   | Variable | What to put | Needed for |
   |---|---|---|
   | `MODEL_BASE_URL` | Your model's OpenAI-compatible URL. The default works with [Ollama](https://ollama.com) running locally. | `backend/scripts/test-prompt.ts` |
   | `MODEL_NAME` | A model name, e.g. `llama3.2` | `backend/scripts/test-prompt.ts` |
   | `MODEL_API_KEY` | Leave empty for a local model | `backend/scripts/test-prompt.ts` |
   | `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | A Google OAuth desktop client | Connect Google (Gmail) only |

   The app itself starts without any of these. You add model providers and API keys inside the app, on the Settings page.

## Run the app

```sh
npm start
```

This builds the frontend into `frontend/dist` and opens the Electron window.

For live reload while working on the frontend, use two terminals:

```sh
npm --prefix frontend run dev   # terminal 1: Vite dev server on http://localhost:5173
npm run start:dev               # terminal 2: Electron, loading the dev server
```

## Run the tests

```sh
npm test
```

This runs every suite. You can also run one at a time:

| Command | What it tests |
|---|---|
| `npm run test:backend` | API key encryption (`secrets.js`), the agent (`agent.js`), and the database functions (`backend/src/database`), using Node's built-in test runner |
| `npm run test:frontend` | React components, using Vitest and Testing Library |

GitHub Actions runs the build and `npm test` on every push and pull request to `main` (see `.github/workflows/node.js.yml`). Only merge a pull request when that check is green.

## Project Structure

```sh
encore/
├── main.js, ipc.js, preload.js   # Electron main process and the bridge to the frontend
├── agent.js, models.js           # Sends tasks to the model, lists available models
├── secrets.js                    # Encrypts API keys with the OS keychain
├── google-auth.js, mcp-client.js, gmail-mcp-server.js   # Connect Google and Gmail tools
├── backend/      # RxDB database schemas and functions, model test script
├── frontend/     # React app: tasks, teammates and settings pages
├── docs/         # Project overview and design diagrams
├── LICENSE
└── README.md
```

## License

See [LICENSE](LICENSE).
