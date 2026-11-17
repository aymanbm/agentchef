# Mise.ai - Arabic Moroccan cooking assistant

Mise.ai is a beginner-friendly cooking assistant for Arabic-speaking users, with Moroccan Darija-friendly responses. The user can send an ingredient photo or type ingredients, approve what the vision model detected, receive three adapted recipe choices, choose one, and then cook step by step with text and optional Arabic voice.

## User flow

```text
New empty session
    |
    +--> photo upload OR manual ingredient text
    |
    +--> human checkpoint: edit, remove, add, or approve ingredients
    |
    +--> Tavily searches the web for relevant recipe references
    |
    +--> Gemini creates exactly 3 new recipe candidates from the ingredients and references
    |
    +--> human checkpoint: choose one recipe
    |
    +--> cooking assistant answers using only the selected recipe and current step
```

The backend is authoritative. The model may suggest and explain, but it cannot advance cooking state by itself. The user must explicitly approve ingredients, select a recipe, and complete each step.

## Architecture

### Backend (`backend/app`)

```text
app/
|-- main.py                         FastAPI app and CORS
|-- config.py                       .env settings
|-- db/database.py                  lightweight SQLite history repository
|-- api/routes.py                   HTTP endpoints only
|-- schemas/
|   |-- chat.py                     request/response validation
|   |-- ingredient.py               ingredient validation
|   |-- recipe.py                   recipe candidate validation
|   `-- session.py                  session request/response models
|-- services/
|   |-- ingredient_service.py       image -> ingredients with LangChain Gemini
|   |-- recipe_service.py           Tavily search + LangChain Gemini generation
|   |-- gemini_service.py           selected-recipe cooking conversation
|   |-- voice_service.py             audio -> Arabic/Darija transcription
|   |-- session_service.py           graph lifecycle and session operations
|   `-- cooking_assistant.py         safe local fallback response
|-- graph/
|   |-- state.py                    LangGraph state definition
|   `-- workflow.py                 nodes and interrupt checkpoints
`-- tools/
    `-- session_tools.py            small validated state-transition helpers
```

### LangChain responsibilities

- `ChatGoogleGenerativeAI` is the LLM integration for vision, recipes, conversation, and audio transcription.
- Pydantic structured output validates detected ingredients and the three recipe candidates.
- `TavilySearch` searches the web. Search results are references only; Gemini adapts them instead of copying a recipe blindly.
- Voice recording is done by the browser with `MediaRecorder`, then sent to `/api/voice/transcribe`.

### LangGraph responsibilities

The graph is intentionally small for learning:

1. `review_ingredients` pauses with `interrupt()` and waits for human approval.
2. `search_sources` calls Tavily using the approved ingredients.
3. `generate_recipes` asks Gemini for exactly three meaningfully different recipes.
4. `select_recipe` pauses with `interrupt()` and waits for the user's choice.
5. Cooking starts only after recipe selection.
6. Each completed step is recorded in graph state through the session service.

The local graph uses `InMemorySaver`, so sessions are intentionally lost when the backend restarts. SQLite persistence can be added later after the basic flow is understood.

### Frontend (`frontend/src`)

```text
src/
|-- main.jsx
|-- pages/CookingPage.jsx            high-level session state and stages
|-- components/
|   |-- AppShell.jsx                 ChatGPT-style shell
|   |-- SessionSidebar.jsx           empty/new session history UI
|   |-- IngredientInput.jsx          photo, delete, and text input
|   |-- IngredientReview.jsx         human ingredient checkpoint
|   |-- RecipeSelection.jsx          three recipe cards and selection
|   |-- VoiceAssistant.jsx            chat, microphone, loading, stop voice
|   |-- CurrentStep.jsx              current dynamic recipe instruction
|   `-- RecipeProgress.jsx            dynamic recipe progress
|-- hooks/useVoiceAssistant.js       MediaRecorder and transcription flow
|-- services/api.js                  frontend API client
`-- styles.css                       responsive Arabic UI and state animations
```

There are no default ingredients, default recipes, fake history conversations, or hard-coded cooking steps. The sidebar starts empty, and the visible recipe instructions are read from the selected Gemini recipe.

## API endpoints

- `GET /api/health` - service and configuration status.
- `POST /api/ingredients/analyze` - multipart image upload and structured ingredient detection.
- `POST /api/voice/transcribe` - multipart audio upload and Arabic/Darija-friendly transcription.
- `POST /api/sessions` - create a new LangGraph session.
- `GET /api/sessions/{session_id}` - inspect the current session snapshot.
- `POST /api/sessions/{session_id}/ingredients/approve` - resume ingredient approval, Tavily search, and recipe generation.
- `POST /api/sessions/{session_id}/recipes/select` - resume recipe selection.
- `POST /api/sessions/{session_id}/steps/complete` - explicitly complete the current cooking step.
- `POST /api/sessions/{session_id}/chat` - conversation scoped to the selected recipe and current step.
- `GET /api/sessions/history` - list persisted sessions for the sidebar.
- `GET /api/sessions/{session_id}/messages` - load persisted messages for a session.

Voice mode starts automatically after a recipe is selected. A 3-second silence closes the current utterance, sends it for transcription and assistant response, then listening resumes. The conversation continues until the user presses the stop microphone button.

## Configuration

```powershell
Copy-Item backend/.env.example backend/.env
```

Set these locally and never commit `backend/.env`:

```env
GEMINI_API_KEY=your_key
GEMINI_MODEL=your_verified_gemini_model
GEMINI_TRANSCRIBE_MODEL=your_verified_audio_model
GEMINI_TTS_MODEL=gemini-2.5-flash-preview-tts
TAVILY_API_KEY=your_tavily_key
```

## Run with uv

Backend:

```powershell
cd backend
uv sync
uv run uvicorn app.main:app --host 127.0.0.1 --port 8101
```

Frontend, in another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173`.

## Verification

```powershell
cd frontend
npm run build

cd ../backend
uv run python -c "from app.main import app; print('backend imports ok')"
```

## Known limitations

- Conversation history is persisted in `backend/data/mise.sqlite3` using SQLite. The LangGraph in-memory checkpoint still does not resume an active interrupted graph after a backend restart; SQLite history remains available.
- Browser speech synthesis depends on an Arabic voice installed in the operating system/browser. The app refuses to fall back to a French voice.
- Browser microphone support varies by browser.
- Food-safety guidance should be reviewed before production use.
