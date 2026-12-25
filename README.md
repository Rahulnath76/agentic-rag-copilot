# Agentic RAG Copilot

An adaptive, self-correcting **Agentic RAG** assistant built with **LangGraph**, **FastAPI**, **Groq**, **Pinecone**, and **Tavily**.

It routes every question intelligently: checking your **private Pinecone knowledge base** first, grading evidence quality, rewriting weak queries, and falling back to **Tavily web search** only when needed—while displaying the full agent trace and citations in a clean dark-mode web UI.

---

## Features

- **LangGraph Agentic Workflow**
  - Routes questions between **Private KB** and **Direct** chat
  - Retrieves top-*k* chunks from Pinecone
  - Grades retrieved evidence (`good` / `weak`)
  - Falls back to **Tavily web search** and re-grades evidence
  - Rewrites weak queries and retries before gracefully returning insufficient-evidence responses
- **Domain-Agnostic Knowledge Base**
  - Upload **PDF, TXT, MD, or DOCX** files via the sidebar (drag & drop supported)
  - Automatically chunks, embeds with Pinecone **`multilingual-e5-large`** (1024-dim), and indexes into Pinecone
  - View live **Indexed Documents** (filenames & chunk counts) pulled directly from Pinecone metadata
  - **Clear KB** button (protected by `ADMIN_API_KEY`) to reset your namespace
- **Modern HTML/CSS/JS Web UI**
  - Collapsible slidebar with persisted state
  - Source badges at the top of each answer (`Private KB`, `Web Search`, `Direct`)
  - Markdown rendering including clean scrollable tables, code blocks, and lists
  - Clickable citation pills and collapsible **Agent trace** with summary pill (e.g., `KB (weak) → Web (good)`)
  - Show/hide **Admin Key** toggle persisted in `localStorage`
- **Audit Logging**
  - Logs queries, source used, and execution traces to a local SQLite database (`data/audit.db`)

---

## Architecture

```text
START
  └─▶ route_question
        ├─(direct)──▶ direct_answer ──▶ END
        └─(kb)──────▶ retrieve_kb ──▶ grade_kb
                                        ├─(good)──▶ generate_from_kb ──▶ END
                                        └─(weak)──▶ search_web ──▶ grade_web
                                                                     ├─(good)───▶ generate_from_web ──▶ END
                                                                     ├─(retry)──▶ rewrite_query ──▶ retrieve_kb
                                                                     └─(max)────▶ insufficient ──▶ END
```

---

## Project Structure

```text
agentic_rag/
├── .env                  # API keys & config (gitignored)
├── pyproject.toml
├── requirements.txt
├── templates/
│   └── index.html        # Chat & KB upload UI
├── static/
│   ├── styles.css        # Dark glassmorphism styles
│   └── app.js            # Frontend API integration & Markdown renderer
├── notebooks/
│   └── Agentic_RAG.ipynb # Prototyping notebook
└── src/
    ├── main.py           # FastAPI entrypoint
    ├── core/
    │   ├── config.py     # pydantic-settings configuration
    │   └── logging.py    # Logging setup
    ├── rag/
    │   ├── state.py      # AgentState & structured output schemas
    │   ├── prompts.py    # Centralized prompt constants
    │   ├── vectorstore.py# Pinecone embeddings, index mgmt & retriever
    │   └── workflow.py   # LangGraph nodes, routing & graph compilation
    ├── services/
    │   ├── ingestion.py  # PDF / TXT / MD / DOCX loading & chunking
    │   └── audit.py      # SQLite audit log & document tracking
    └── api/
        └── routes.py     # REST API endpoints
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Orchestration | LangGraph, LangChain |
| LLM | Groq (`openai/gpt-oss-20b` via `langchain-groq`) |
| Embeddings | Pinecone Inference (`multilingual-e5-large`, 1024-dim) |
| Vector Database | Pinecone Serverless |
| Web Search | Tavily (`langchain-tavily`) |
| Backend | FastAPI, Uvicorn, Pydantic Settings, SQLite |
| Frontend | Vanilla HTML, CSS, JavaScript, Jinja2 |

---

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/rahulnath76/agentic-rag-copilot.git
cd agentic-rag-copilot
```

### 2. Install dependencies

Using [`uv`](https://docs.astral.sh/uv/) (recommended):

```bash
uv sync
```

Or with `pip`:

```bash
python -m venv .venv
# Windows
.venv\Scripts\activate
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
```

### 3. Configure environment variables

Create a `.env` file at the project root:

```env
GROQ_API_KEY=your_groq_api_key
TAVILY_API_KEY=your_tavily_api_key
PINECONE_API_KEY=your_pinecone_api_key
ADMIN_API_KEY=your_admin_secret
```

### 4. Run the server

```bash
uvicorn main:app --app-dir src --reload
```

Open **http://127.0.0.1:8000** in your browser.

---

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/` | Web UI |
| `GET` | `/api/health` | Health check |
| `POST` | `/api/chat` | Send a question (`{ "question": "..." }`) |
| `POST` | `/api/ingest` | Upload & index a document (`multipart/form-data`, requires `x-admin-key` header) |
| `GET` | `/api/documents` | List indexed documents & chunk counts from Pinecone |
| `DELETE` | `/api/documents` | Clear all vectors in the Pinecone namespace (requires `x-admin-key` header) |

---

## License

MIT
