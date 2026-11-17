# AI Cooking Assistant --- Complete Project Specification

**Document purpose:** This file is the source of truth for an AI coding
agent tasked with designing, implementing, testing, and documenting the
project.

**Project type:** Master's-level Machine Learning & Artificial
Intelligence project\
**Working name:** AI Cooking Assistant\
**Initial target:** A functional MVP, built incrementally\
**Primary languages:** Python for the backend and JavaScript/React for
the frontend\
**Initial deployment assumption:** Local development first; deployment
is a later phase

------------------------------------------------------------------------

## 1. Product overview

Build an AI-powered cooking assistant that helps a user prepare a meal
using ingredients they already have.

The user can: 1. Upload a photo of ingredients, or enter ingredients
manually. 2. Ask the system to identify the ingredients in the photo. 3.
Review and correct the detected ingredients. 4. Receive 3--5 recipe
suggestions based on the validated ingredients. 5. Choose one recipe. 6.
Cook with a step-by-step assistant. 7. Ask questions by voice while
cooking, receive spoken answers, request substitutions, and use timers.

The product must be designed around **human approval at important
decision points**. The system must not silently assume that its visual
ingredient detection is correct, and it must not choose a recipe on the
user's behalf.

### Core user journey

``` text
Start
  |
  v
Enter ingredients manually OR upload ingredient photo
  |
  v
AI ingredient recognition (if photo supplied)
  |
  v
Human reviews and validates/corrects ingredients
  |
  v
AI generates 3–5 suitable recipes
  |
  v
Human selects one recipe
  |
  v
AI initializes the cooking session
  |
  v
Step-by-step cooking assistant + voice interaction + timers
  |
  v
Human confirms steps / asks questions
  |
  v
Recipe completed
```

The workflow should remain understandable and usable even if voice is
unavailable. Text interaction is the fallback.

------------------------------------------------------------------------

## 2. Goals and non-goals

### 2.1 MVP goals

-   Recognize common ingredients from a user-supplied image.
-   Allow the user to edit the recognized ingredients and quantities.
-   Accept manually entered ingredients without requiring an image.
-   Generate 3--5 plausible recipes using the ingredients the user has.
-   Clearly show missing ingredients, if any.
-   Require the user to choose a recipe before cooking starts.
-   Guide the user through the chosen recipe one step at a time.
-   Answer contextual cooking questions.
-   Support substitutions and ingredient/quantity questions.
-   Support timers.
-   Provide voice interaction using Gemini Live if the API access and
    tested quality permit it.
-   Preserve workflow state so that a paused workflow can resume.
-   Handle errors and uncertain AI output transparently.

### 2.2 Non-goals for the first MVP

Do not add these unless the core MVP is complete and stable:

-   User accounts, social profiles, or multi-user collaboration.
-   Payments or subscriptions.
-   A large recipe database.
-   Web scraping or searching the web for every recipe.
-   RAG, embeddings, vector databases, or a complex knowledge base.
-   Multiple LLM providers or a separate LLM for every agent.
-   Complex microservices or Kubernetes.
-   Nutrition/medical recommendations or personalized diets requiring
    medical accuracy.
-   Automatic control of physical kitchen appliances.
-   A sophisticated production deployment before the local MVP works.

Keep the architecture modular so these features can be added later, but
do not build them prematurely.

------------------------------------------------------------------------

## 3. Target users and language support

The initial product should support a general home cook.

The implementation and tests should pay particular attention to: -
Moroccan Darija. - French. - English. - Mixed Darija/French utterances.

Do not assume that speech recognition works equally well in all these
languages. Test it with real sample utterances. If the selected Live
model performs poorly in Darija, document the limitation and propose a
fallback rather than claiming full support.

The user interface can initially use English. Keep user-facing strings
easy to localize later.

------------------------------------------------------------------------

## 4. Functional requirements

### FR-01 --- Ingredient input

The user must be able to: - Upload one image containing ingredients. -
Add ingredients manually. - Remove ingredients. - Edit ingredient
names. - Edit quantities and units. - Mark optional ingredients such as
salt, oil, or spices. - Submit the validated list to recipe generation.

The image uploader should validate file type and size. Support common
formats such as JPEG, PNG, and WebP. Use a configurable maximum upload
size and return a clear error for unsupported or oversized files.

Manual entry must remain available if image recognition fails.

### FR-02 --- Ingredient recognition

When an image is uploaded, call a vision-capable Gemini model to
identify visible ingredients.

For each detected ingredient, return: - Canonical ingredient name. -
Optional display name. - Estimated quantity, if reasonably inferable. -
Unit, if inferable. - Confidence score from 0 to 1. - Optional note or
uncertainty explanation.

Important rules: - Do not invent a precise quantity if it cannot be
inferred from the image. - Use `null` for unknown quantities. -
Distinguish visually similar ingredients when possible, but mark
uncertainty. - Do not claim that an ingredient is definitely present
when confidence is low. - The AI result is a suggestion, not the final
validated list. - The frontend must show the confidence/uncertainty in a
comprehensible way.

Example response:

``` json
{
  "ingredients": [
    {
      "name": "chicken",
      "display_name": "Chicken",
      "quantity": 500,
      "unit": "g",
      "confidence": 0.96,
      "note": null
    },
    {
      "name": "potato",
      "display_name": "Potatoes",
      "quantity": 3,
      "unit": "pieces",
      "confidence": 0.91,
      "note": null
    },
    {
      "name": "coriander",
      "display_name": "Coriander",
      "quantity": null,
      "unit": null,
      "confidence": 0.62,
      "note": "Could be coriander or flat-leaf parsley; please verify."
    }
  ]
}
```

This is an illustrative schema. Implement and validate the actual schema
with Pydantic.

### FR-03 --- Human ingredient validation

After recognition, pause and display the detected ingredients.

The user must be able to: - Confirm the list. - Correct names. - Correct
quantities. - Delete false detections. - Add ingredients the model
missed. - Continue with manually entered ingredients.

Only the validated list may be used for recipe generation. Never skip
this approval step when the list came from image recognition.

### FR-04 --- Recipe generation

Generate 3--5 recipe suggestions from the validated ingredients.

Each recipe should include: - Stable recipe ID. - Name. - Short
description. - Estimated preparation time. - Estimated cooking time. -
Total estimated time. - Difficulty. - Number of servings. - Ingredients
with quantities and units. - Which ingredients are already available. -
Missing ingredients, if any. - Ordered cooking instructions. - Optional
cooking tips. - Relevant safety notes where appropriate. - Recipe
origin/type metadata.

Recipe generation should: - Prioritize recipes that use the user's
available ingredients. - Avoid requiring many additional ingredients. -
Clearly identify missing ingredients. - Respect optional preferences
supplied by the user, such as time, difficulty, servings, or dietary
preference. - Avoid presenting an impossible recipe as fully achievable
with the available ingredients. - Return structured JSON rather than
free-form text only. - Validate output with Pydantic and handle invalid
model output with a controlled retry or clear error.

Suggested recipe metadata:

``` json
{
  "id": "recipe_001",
  "name": "Chicken and Potato Tagine",
  "description": "A simple chicken and potato dish.",
  "prep_time_minutes": 15,
  "cook_time_minutes": 45,
  "total_time_minutes": 60,
  "difficulty": "easy",
  "servings": 2,
  "ingredients": [
    {
      "name": "chicken",
      "quantity": 500,
      "unit": "g",
      "available": true,
      "optional": false
    },
    {
      "name": "potato",
      "quantity": 3,
      "unit": "pieces",
      "available": true,
      "optional": false
    },
    {
      "name": "olive oil",
      "quantity": 2,
      "unit": "tablespoons",
      "available": false,
      "optional": false
    }
  ],
  "missing_ingredients": ["olive oil"],
  "instructions": [
    {
      "step_number": 1,
      "title": "Prepare the ingredients",
      "description": "Wash and cut the potatoes...",
      "duration_minutes": 10,
      "timer_recommended": false
    }
  ],
  "tips": [],
  "source_type": "ai_generated",
  "source_url": null
}
```

### FR-05 --- Human recipe selection

Show the generated recipes as separate cards or a clear list.

The user must explicitly select one recipe. The cooking session must not
start before this selection.

The selection is a mandatory Human-in-the-Loop (HITL) checkpoint in the
LangGraph workflow.

### FR-06 --- Cooking session

After recipe selection: - Initialize a cooking session. - Display the
selected recipe and its ingredients. - Display one current instruction
at a time, with access to the full instruction list. - Show progress,
such as "Step 2 of 7". - Allow the user to ask a question about the
current step or recipe. - Allow the user to request a substitution. -
Allow the user to ask for a quantity or timing clarification. - Allow
the user to confirm that the current step is complete. - Allow the user
to move to the next step. - Allow the user to pause and resume the
session. - Mark the session complete when all required steps are
completed.

### FR-07 --- Correct cooking conversation behavior

The assistant must understand the difference between: 1. A question
about a step. 2. A request to explain or repeat a step. 3. A request for
a substitution. 4. A statement that the step is complete. 5. A request
to move to the next step. 6. A request to start a timer.

Examples: - "How much water should I add?" → Answer the question; do not
advance the step. - "Can I replace coriander with parsley?" → Explain
the substitution; do not advance the step. - "Repeat the instructions."
→ Repeat the current step; do not advance. - "I finished cutting the
potatoes." → Treat as a possible completion confirmation; confirm if
ambiguous. - "Next step." → Advance only if the current step is eligible
to be completed, or ask for confirmation according to the interaction
design. - "Set a timer for 15 minutes." → Start a timer; do not advance
the step.

**Critical:** Never advance the cooking workflow merely because the user
asked a question. A question is not a step-completion signal.

The UI should provide an explicit "Done / Next step" action in addition
to voice. Voice commands should be interpreted conservatively when they
would change workflow state.

### FR-08 --- Contextual cooking assistant

The cooking assistant should use: - The selected recipe. - The full
ingredient list. - The current step. - Previous completed steps. - User
modifications and substitutions. - Relevant cooking history.

It should answer questions in context and avoid contradicting the
selected recipe without explaining why.

If the user asks something not covered by the recipe, the assistant may
use general cooking knowledge but should be transparent when uncertain.

### FR-09 --- Voice interaction

Preferred approach: Gemini Live API for real-time bidirectional audio,
subject to model availability, API access, pricing, and testing.

Desired behavior: - User speaks through the microphone. - The assistant
understands the utterance. - The assistant responds with speech. - The
user can interrupt the assistant. - The assistant can use backend
tools/functions for recipe and session information. - Text interaction
remains available as a fallback.

Do not add Whisper and a separate TTS system at the start unless testing
demonstrates that Gemini Live is unsuitable. A separate
speech-to-text/LLM/text-to-speech pipeline is a fallback option, not a
default requirement.

Test voice quality with: - Kitchen background noise. - Short and long
utterances. - Quantities and units. - Ingredient names. - Cooking
terms. - Darija, French, English, and mixed language. - Interruptions
and repeated questions.

Record test results for recognition quality, response quality, latency,
and failure cases. Do not advertise language support that has not been
tested.

### FR-10 --- Voice tools / function calling

The voice model must not directly write to the database or freely mutate
application state.

Expose narrowly scoped backend functions, for example: -
`get_current_step()` - `get_recipe()` - `get_ingredients()` -
`ask_recipe_question(question)` - `complete_current_step(step_id)` -
`move_to_next_step()` - `start_timer(minutes, label)` -
`get_cooking_progress()`

The backend must: - Validate every function argument. - Check the active
session and current state. - Reject invalid or out-of-order
transitions. - Persist accepted state changes. - Return a concise result
to the voice model.

The assistant should call `complete_current_step` or `move_to_next_step`
only when the user clearly requests a state change or confirms
completion.

### FR-11 --- Timers

Allow the user to start a timer from the UI or by voice.

A timer should have: - ID. - Label. - Duration. - Start time. -
Status. - Associated recipe step, if applicable.

The UI should show remaining time and notify the user when the timer
ends, subject to browser notification/audio permissions.

Do not assume that a timer is the same as a step completion. Timer
completion must not automatically mark a step complete unless the recipe
logic explicitly defines that behavior and the user confirms it.

### FR-12 --- Persistence and resume

Persist enough information to resume an interrupted workflow: - Current
workflow stage. - Detected and validated ingredients. - Generated
recipes. - Selected recipe. - Current step. - Completed steps. - User
modifications. - Cooking history. - Active timer metadata where
feasible. - Session status.

Use LangGraph checkpointing. Start with SQLite for local development. Do
not store raw microphone audio in LangGraph state by default; store
relevant text events and cooking state instead.

------------------------------------------------------------------------

## 5. AI architecture and agent responsibilities

Use a small number of specialized responsibilities. These may be
implemented as separate LangGraph nodes/modules while sharing the same
underlying Gemini model. Do not create separate LLM instances or agents
without a clear reason.

### Agent / Node 1 --- Ingredient Recognition

**Input:** Uploaded image.\
**Model:** Vision-capable Gemini model.\
**Output:** Structured ingredient candidates with confidence and
optional quantities.\
**Responsibility:** Identify visible ingredients and communicate
uncertainty.\
**Must not:** Approve its own output or invent exact quantities.

### Human checkpoint 1 --- Ingredient Validation

**Input:** Ingredient candidates.\
**Action:** User confirms or edits.\
**Output:** Validated ingredient list.\
**Responsibility:** Ensure the recipe generator receives user-approved
ingredients.

### Agent / Node 2 --- Recipe Recommendation

**Input:** Validated ingredients and optional user preferences.\
**Model:** Gemini model with structured output.\
**Output:** 3--5 recipe candidates.\
**Responsibility:** Generate and rank plausible recipes, show missing
ingredients, and return structured recipe data.

### Human checkpoint 2 --- Recipe Selection

**Input:** Recipe candidates.\
**Action:** User selects one recipe.\
**Output:** Selected recipe ID/object.\
**Responsibility:** Prevent the system from starting an unapproved
recipe.

### Agent / Node 3 --- Cooking Assistant

**Input:** Selected recipe, current step, ingredients, history, user
question/command.\
**Model:** Gemini model; voice may be handled by Gemini Live.\
**Output:** Answer, clarification, or a validated request for a state
transition/tool call.\
**Responsibility:** Guide the user through the cooking process without
losing context.

The cooking assistant is not a separate workflow engine.
LangGraph/backend state is authoritative. The LLM interprets and
explains; the backend validates and changes state.

------------------------------------------------------------------------

## 6. Recommended technology stack

  -----------------------------------------------------------------------
  Layer                   Recommended technology  Purpose
  ----------------------- ----------------------- -----------------------
  Frontend                React                   User interface

  Styling                 Tailwind CSS            Responsive UI

  Backend                 Python + FastAPI        API and application
                                                  logic

  Workflow                LangGraph               Stateful agent workflow
                                                  and HITL

  LLM / vision            Gemini API              Ingredient recognition
                                                  and recipe reasoning

  Real-time voice         Gemini Live API         Bidirectional audio
                                                  conversation

  Validation              Pydantic                Request/response and
                                                  model-output validation

  Database                SQLite initially        Local persistence

  Checkpointing           LangGraph checkpointer, Pause/resume workflow
                          SQLite initially        

  HTTP client             Fetch or Axios          Frontend API requests

  Testing                 Pytest + frontend test  Automated tests
                          tooling                 

  Packaging               Docker later            Reproducible
                                                  environment
  -----------------------------------------------------------------------

### Important model/API rule

Do not hardcode an assumed Gemini model ID from this document. Before
implementation, verify the currently available model names, Live API
support, vision support, structured-output support, tool/function
calling, free-tier availability, rate limits, and pricing in the
official Google AI documentation.

Keep model IDs and generation settings in environment/configuration
variables. Use a model that actually supports the required feature set.

### API key security

-   Never expose a permanent Gemini API key in React/browser code.
-   Keep server-side Gemini calls in FastAPI.
-   If the chosen Gemini Live architecture connects the browser directly
    to the Live API, the backend must issue a short-lived/ephemeral
    credential using the currently documented secure flow.
-   Never commit `.env` files or secrets.
-   Provide `.env.example` with placeholders only.

------------------------------------------------------------------------

## 7. Recipe sourcing strategy

### MVP decision: model-generated recipes

For the first version, let Gemini generate recipes from its learned
knowledge and the validated ingredients.

Reasons: - Simpler implementation. - Lower system complexity. - No
external recipe-site parsing. - Less latency and fewer dependencies. -
Easier to adapt quantities and substitutions to the user's ingredients.

However, AI-generated recipes may contain inaccurate quantities,
unrealistic cooking times, or untested instructions. The application
must not describe generated recipes as professionally tested or
guaranteed authentic.

### Future enhancement: Google Search grounding

Later, optionally support a "Find an authentic/source-based recipe" mode
using Gemini's supported Google Search grounding feature.

If implemented: - Show the source type clearly. - Preserve source URLs
and citations. - Distinguish an original web recipe from an AI-adapted
recipe. - Do not scrape websites without checking their terms and
technical constraints. - Do not claim that a generated recipe came from
a website unless a source was actually retrieved.

Suggested `source_type` values: - `ai_generated` - `web_adapted` -
`web_original`

For the MVP, use `ai_generated` and `source_url: null`.

------------------------------------------------------------------------

## 8. LangGraph workflow design

Use LangGraph for the high-level workflow and Human-in-the-Loop pauses.

### Proposed graph

``` text
START
  |
  v
input_mode
  |------------------------------|
  |                              |
  v                              v
recognize_ingredients       use_manual_ingredients
  |                              |
  v                              |
validate_ingredient_output        |
  |                              |
  |------------- merge ----------|
                 |
                 v
       interrupt_for_ingredient_review
                 |
                 v
       apply_ingredient_corrections
                 |
                 v
          generate_recipes
                 |
                 v
       validate_recipe_output
                 |
                 v
       interrupt_for_recipe_choice
                 |
                 v
       initialize_cooking_session
                 |
                 v
          cooking_assistant
                 |
       route by user intent/action
          |       |        |
          v       v        v
        answer  timer   state transition
          |       |        |
          |-------|--------|
                 |
                 v
          cooking_assistant
                 |
          all steps complete?
             |       |
            no      yes
             |       |
             |       v
             |    complete_session
             |       |
             v       v
          END / resume
```

This is a conceptual graph. Implement the exact graph in a way
compatible with the installed LangGraph version.

### HITL requirements

Use LangGraph `interrupt()` for the approval points where
appropriate: 1. Ingredient review/correction. 2. Recipe selection.

Use a checkpointer and a stable `thread_id` for each workflow session.
Resume the same workflow thread with the appropriate
`Command(resume=...)` payload after the user submits a decision.

Do not assume an interrupt automatically persists without a configured
checkpointer. Add tests proving that: - The graph pauses at the intended
node. - The state is persisted. - The same thread can resume. - The user
selection is applied correctly. - A workflow cannot accidentally resume
using a different session's state.

Check current LangGraph APIs and imports against the installed version
rather than copying outdated examples.

### Suggested workflow state

Use a TypedDict or Pydantic-compatible state definition appropriate for
the installed LangGraph version.

Suggested fields:

``` python
class CookingState(TypedDict, total=False):
    user_id: str
    session_id: str
    thread_id: str

    input_mode: str
    image_path: str | None

    detected_ingredients: list[dict]
    validated_ingredients: list[dict]
    ingredient_review_status: str

    user_preferences: dict
    recommended_recipes: list[dict]
    selected_recipe: dict | None
    recipe_selection_status: str

    current_step_index: int
    completed_steps: list[int]
    cooking_history: list[dict]
    user_modifications: list[dict]
    active_timers: list[dict]

    latest_user_message: str | None
    latest_assistant_response: str | None
    pending_action: dict | None

    status: str
    error: str | None
```

This is a starting point, not a requirement to copy literally. Keep
state serializable and avoid storing large binary data or raw audio.

Suggested status values: - `ingredient_input` -
`ingredient_recognition` - `ingredient_validation` -
`recipe_generation` - `recipe_selection` - `cooking` - `completed` -
`failed` - `paused`

------------------------------------------------------------------------

## 9. Backend API design

Use REST endpoints for normal application operations. Use WebSocket or
the currently recommended Gemini Live connection strategy for real-time
voice.

Suggested API routes:

  ----------------------------------------------------------------------------------------------------
  Method                  Route                                                Purpose
  ----------------------- ---------------------------------------------------- -----------------------
  POST                    `/api/sessions`                                      Create a cooking
                                                                               workflow/session

  POST                    `/api/sessions/{session_id}/ingredients/image`       Upload image and start
                                                                               ingredient recognition

  POST                    `/api/sessions/{session_id}/ingredients/manual`      Submit manually entered
                                                                               ingredients

  GET                     `/api/sessions/{session_id}/ingredients`             Retrieve
                                                                               detected/validated
                                                                               ingredients

  PUT                     `/api/sessions/{session_id}/ingredients`             Save user
                                                                               corrections/approval

  POST                    `/api/sessions/{session_id}/recipes/generate`        Generate recipe
                                                                               candidates

  GET                     `/api/sessions/{session_id}/recipes`                 Retrieve recipe
                                                                               candidates

  POST                    `/api/sessions/{session_id}/recipes/select`          Select recipe and
                                                                               resume graph

  GET                     `/api/sessions/{session_id}/cooking`                 Retrieve cooking
                                                                               progress/current step

  POST                    `/api/sessions/{session_id}/cooking/message`         Submit text
                                                                               question/command

  POST                    `/api/sessions/{session_id}/cooking/complete-step`   Confirm current step
                                                                               completion

  POST                    `/api/sessions/{session_id}/cooking/next-step`       Move to next step,
                                                                               after validation

  POST                    `/api/sessions/{session_id}/timers`                  Start a timer

  GET                     `/api/sessions/{session_id}/timers`                  Retrieve timers

  POST                    `/api/voice/session`                                 Obtain secure Live API
                                                                               session
                                                                               credential/config, if
                                                                               applicable

  GET                     `/api/health`                                        Health check
  ----------------------------------------------------------------------------------------------------

The coding agent may refine routes, but it must document the final API
and preserve the functional requirements.

### API design principles

-   Use clear HTTP status codes.
-   Validate all inputs with Pydantic.
-   Return consistent error objects.
-   Do not expose stack traces or API secrets.
-   Validate that the session belongs to the requesting user/session
    context.
-   Avoid trusting a `session_id` alone as authorization in a production
    deployment.
-   Add request size limits and image validation.
-   Add timeouts and controlled retries for model calls.
-   Log useful operational events without logging secrets or unnecessary
    personal data.

Example error shape:

``` json
{
  "error": {
    "code": "INVALID_IMAGE_TYPE",
    "message": "Please upload a JPEG, PNG, or WebP image."
  }
}
```

------------------------------------------------------------------------

## 10. Frontend requirements and screens

Use React and Tailwind CSS. Build a clean, responsive interface that
works on desktop and mobile.

### Screen 1 --- Ingredient input

Components: - Image uploader with preview. - Manual ingredient input. -
Ingredient list editor. - Optional preference controls (time,
difficulty, servings). - Continue button.

### Screen 2 --- Ingredient review

Components: - Detected ingredient list. - Confidence/uncertainty
indicator. - Quantity and unit editors. - Add/remove ingredient
actions. - Confirm ingredients button.

Never hide uncertainty. Make it easy to correct detections.

### Screen 3 --- Recipe suggestions

Show 3--5 recipe cards. Each card should show: - Recipe name. -
Description. - Total time. - Difficulty. - Servings. - Available
ingredients. - Missing ingredients. - Select recipe action.

Do not automatically select the first recipe.

### Screen 4 --- Cooking mode

Components: - Selected recipe title. - Ingredient checklist. - Current
step, visually prominent. - Step progress. - Previous/next controls
where appropriate. - "Done" or "Complete step" action. - Text question
input. - Voice/microphone control. - Assistant response transcript. -
Timer display and controls. - Pause/resume option.

The cooking interface should be usable with minimal interaction. Large
touch targets are helpful because the user may be cooking.

### Suggested React components

``` text
frontend/src/
├── components/
│   ├── IngredientUploader.jsx
│   ├── IngredientEditor.jsx
│   ├── IngredientReview.jsx
│   ├── RecipeCard.jsx
│   ├── RecipeList.jsx
│   ├── CookingSteps.jsx
│   ├── CookingProgress.jsx
│   ├── VoiceAssistant.jsx
│   ├── ChatTranscript.jsx
│   └── Timer.jsx
├── pages/
│   ├── HomePage.jsx
│   ├── IngredientPage.jsx
│   ├── RecipePage.jsx
│   └── CookingPage.jsx
├── services/
│   ├── api.js
│   └── liveAudio.js
├── hooks/
├── context/
├── App.jsx
└── main.jsx
```

Adapt the structure if a router or a different frontend architecture is
chosen. Avoid creating empty abstractions without a clear need.

------------------------------------------------------------------------

## 11. Backend project structure

Suggested structure:

``` text
backend/
├── app/
│   ├── main.py
│   ├── config.py
│   ├── api/
│   │   ├── sessions.py
│   │   ├── ingredients.py
│   │   ├── recipes.py
│   │   ├── cooking.py
│   │   ├── timers.py
│   │   └── voice.py
│   ├── agents/
│   │   ├── ingredient_agent.py
│   │   ├── recipe_agent.py
│   │   └── cooking_agent.py
│   ├── graph/
│   │   ├── state.py
│   │   ├── nodes.py
│   │   ├── routing.py
│   │   └── workflow.py
│   ├── schemas/
│   │   ├── ingredient.py
│   │   ├── recipe.py
│   │   ├── cooking.py
│   │   └── common.py
│   ├── services/
│   │   ├── gemini_service.py
│   │   ├── recipe_service.py
│   │   ├── session_service.py
│   │   └── timer_service.py
│   ├── database/
│   │   ├── connection.py
│   │   ├── models.py
│   │   └── repositories.py
│   └── utils/
├── tests/
├── requirements.txt
├── .env.example
└── README.md
```

The coding agent may reorganize this structure if it improves
maintainability, but it must preserve clear separation between API
routes, schemas, model calls, workflow logic, and persistence.

------------------------------------------------------------------------

## 12. Data models

Use Pydantic for API and model-output schemas. Use database models
separately if needed.

### Ingredient

Suggested fields: - `id: str` - `name: str` -
`display_name: str | None` - `quantity: float | None` -
`unit: str | None` - `confidence: float | None` - `available: bool` -
`optional: bool` - `note: str | None`

Validation: - Confidence must be between 0 and 1. - Quantity must be
positive when present. - Units should be normalized where practical. -
Unknown quantity must be `null`, not a fabricated number.

### Recipe ingredient

Suggested fields: - `name` - `quantity` - `unit` - `available` -
`optional` - `preparation_note`

### Recipe step

Suggested fields: - `step_number` - `title` - `description` -
`duration_minutes: int | None` - `timer_recommended: bool` -
`completion_criteria: str | None`

### Recipe

Suggested fields: - `id` - `name` - `description` -
`prep_time_minutes` - `cook_time_minutes` - `total_time_minutes` -
`difficulty` - `servings` - `ingredients` - `missing_ingredients` -
`instructions` - `tips` - `source_type` - `source_url`

### Cooking session

Suggested fields: - `id` - `thread_id` - `status` - `created_at` -
`updated_at` - `validated_ingredients` - `recommended_recipes` -
`selected_recipe_id` - `current_step_index` - `completed_steps` -
`user_modifications` - `cooking_history`

Use timestamps with timezone-aware values. Keep database persistence
consistent with the LangGraph checkpoint state.

------------------------------------------------------------------------

## 13. Voice architecture

### Preferred architecture

``` text
React microphone
      |
      v
Secure Live API connection
      |
      v
Gemini Live (audio understanding + spoken response)
      |
      | tool/function call
      v
FastAPI backend tools
      |
      v
Session / LangGraph state validation
      |
      v
Database + checkpoint
      |
      v
Tool result returned to Gemini Live
      |
      v
Spoken response to user
```

The exact connection approach must follow the current official Gemini
Live API documentation.

### Security

-   Do not put a permanent API key in frontend source code.
-   Use a backend-mediated short-lived credential/ephemeral token flow
    if supported by the current API.
-   Restrict tool operations to the active session.
-   Validate tool arguments and state transitions on the backend.
-   Do not allow arbitrary model-generated SQL or unrestricted backend
    commands.

### Voice fallback

If Gemini Live is unavailable, too expensive, or insufficiently
accurate: - Keep the text cooking assistant working. - Evaluate a
separate STT → LLM → TTS architecture. - Whisper or another speech
recognition service may be evaluated for transcription. - Use a TTS
service for spoken output. - Compare latency, language quality,
operational complexity, and cost before changing architecture.

Do not implement both voice architectures in the MVP unless there is a
demonstrated need.

------------------------------------------------------------------------

## 14. Safety, correctness, and reliability

Cooking guidance can affect physical safety. Treat food safety as a real
requirement.

-   Do not invent safe internal temperatures or cooking durations.
-   For poultry, meat, seafood, and eggs, use reliable food-safety
    guidance when giving temperature-based advice.
-   If uncertain, say so and advise the user to verify doneness with a
    food thermometer or an authoritative food-safety source.
-   Do not tell the user that food is safe solely because a timer has
    finished.
-   Warn about common cross-contamination risks when relevant.
-   Clearly distinguish optional tips from required instructions.
-   Do not provide medical or disease-treatment advice through recipes.
-   Ask a clarification question if a critical ingredient, quantity, or
    cooking condition is ambiguous.
-   If the model returns malformed or incomplete recipe data,
    validate/retry or show an error; do not silently render fabricated
    data.
-   Keep the original recipe and user modifications distinguishable.

### State integrity

-   Only the backend can update authoritative cooking state.
-   Validate step order and completion.
-   Prevent duplicate step completion caused by repeated voice events.
-   Make state-changing operations idempotent where practical.
-   Handle network retries without accidentally starting duplicate
    timers or advancing multiple steps.
-   Persist state before reporting a state transition as successful.

------------------------------------------------------------------------

## 15. Configuration and environment variables

Use environment variables for secrets and configuration. Provide
`.env.example` with placeholder values, for example:

``` dotenv
APP_ENV=development
BACKEND_HOST=127.0.0.1
BACKEND_PORT=8000
FRONTEND_ORIGIN=http://localhost:5173

DATABASE_URL=sqlite:///./cooking_assistant.db

GEMINI_API_KEY=replace_me
GEMINI_MODEL=replace_with_verified_model_id
GEMINI_LIVE_MODEL=replace_with_verified_live_model_id

UPLOAD_DIR=./uploads
MAX_UPLOAD_SIZE_MB=10
```

These are illustrative variable names. The implementation may add or
rename variables, but must document them. Never put real secrets in
source control.

------------------------------------------------------------------------

## 16. Testing strategy

Testing is required throughout development, not only at the end.

### Backend unit tests

-   Ingredient schema validation.
-   Recipe schema validation.
-   Confidence and quantity validation.
-   Image type/size validation.
-   Recipe ingredient matching.
-   Missing ingredient calculation.
-   Cooking step transition rules.
-   Timer creation and duplicate prevention.
-   Session ownership/association checks where applicable.

### LangGraph integration tests

-   Image workflow reaches ingredient review.
-   Manual ingredient workflow can bypass image recognition but still
    reaches validation/confirmation as designed.
-   Ingredient approval resumes correctly.
-   Ingredient correction is reflected in generated recipes.
-   Recipe generation returns 3--5 validated recipes.
-   Graph pauses for recipe selection.
-   Selected recipe is the recipe used to initialize cooking.
-   Workflow resumes with the same thread ID.
-   Invalid resume payload is rejected.
-   State survives a process restart when using persistent
    checkpointing.

### API tests

-   Valid and invalid requests.
-   Missing session.
-   Unsupported image.
-   Oversized image.
-   Model/API timeout.
-   Malformed model output.
-   Invalid step transition.
-   Duplicate timer request.
-   Error response consistency.

### Frontend tests

-   Image upload and preview.
-   Manual ingredient entry.
-   Ingredient editing and removal.
-   Recipe selection.
-   Cooking step display.
-   Explicit step completion.
-   Timer display.
-   Text fallback when voice is unavailable.

### Voice evaluation

Create a small evaluation set of approximately 30--50 real utterances,
covering: - Ingredient names. - Quantities and units. - Questions about
the current step. - Step completion. - Requests to repeat. -
Substitution requests. - Timer commands. - Darija, French, English, and
mixed speech. - Kitchen background noise.

Measure: - Whether the utterance was understood correctly. - Whether the
assistant answered correctly. - Whether state changes were correct. -
Response latency. - Whether the assistant incorrectly advanced a step.

A particularly important metric is the rate of **incorrect workflow
state changes**. It should be zero in the controlled test set before
relying on voice state transitions.

------------------------------------------------------------------------

## 17. Development roadmap

Implement in phases. Each phase must leave the project runnable.

### Phase 0 --- Repository and setup

-   Inspect the existing repository before changing it.
-   Create frontend and backend projects.
-   Set up Python environment and dependencies.
-   Set up React and Tailwind.
-   Add `.env.example`.
-   Add basic README and run instructions.
-   Add health-check endpoint.
-   Verify frontend can call backend.

**Acceptance criteria:** Both applications run locally and communicate
successfully.

### Phase 1 --- Ingredient input and recognition

-   Implement image upload.
-   Implement manual ingredient entry.
-   Integrate the verified Gemini vision model on the backend.
-   Define Pydantic ingredient schemas.
-   Parse and validate structured output.
-   Build ingredient review/editor UI.
-   Add confidence and uncertainty handling.

**Acceptance criteria:** User can upload a sample image, see candidate
ingredients, edit them, and confirm the final list. User can also enter
ingredients manually without an image.

### Phase 2 --- Recipe generation

-   Define recipe schemas.
-   Create recipe generation prompt.
-   Generate 3--5 recipes from validated ingredients.
-   Validate model output.
-   Calculate/show missing ingredients.
-   Build recipe cards.
-   Add explicit recipe selection.

**Acceptance criteria:** The user sees 3--5 structured suggestions and
can select one. No recipe is selected automatically.

### Phase 3 --- LangGraph and HITL

-   Define graph state.
-   Implement nodes and conditional routing.
-   Add checkpointer.
-   Add ingredient review interrupt.
-   Add recipe selection interrupt.
-   Resume using the same thread ID.
-   Add persistence tests.

**Acceptance criteria:** The graph pauses at both approval points and
resumes with the user's actual edits/selection, including after backend
restart when persistence is configured.

### Phase 4 --- Text cooking assistant

-   Initialize cooking session from selected recipe.
-   Display current step and progress.
-   Add contextual text questions.
-   Add explicit step completion.
-   Add substitutions.
-   Add timers.
-   Persist cooking progress.

**Acceptance criteria:** User can complete a recipe from beginning to
end, ask questions without advancing steps, and resume a paused session.

### Phase 5 --- Voice assistant

-   Verify current Gemini Live API model and features.
-   Implement secure session setup.
-   Connect microphone/audio stream.
-   Implement spoken response and transcript display where supported.
-   Add narrow function tools.
-   Validate all tool calls in FastAPI.
-   Test interruptions, reconnection, multilingual speech, and kitchen
    noise.
-   Keep text fallback.

**Acceptance criteria:** User can ask contextual questions by voice and
receive spoken responses. State changes occur only after clear user
intent and backend validation.

### Phase 6 --- Integration and quality

-   Improve UI/UX and mobile layout.
-   Add loading/error states.
-   Add timeouts and controlled retries.
-   Add logs and tests.
-   Add Docker if useful.
-   Write complete setup and usage documentation.
-   Record known limitations and model/API costs.

**Acceptance criteria:** A new developer can clone the repository,
configure environment variables, run the app, and complete the main
workflow by following the README.

------------------------------------------------------------------------

## 18. Definition of Done for the MVP

The MVP is complete only when all of the following work:

1.  User can enter ingredients manually.
2.  User can upload an image and receive ingredient candidates.
3.  User can correct and approve the ingredient list.
4.  System generates 3--5 recipe options.
5.  User explicitly selects a recipe.
6.  System starts the selected cooking session.
7.  User can see the current step and progress.
8.  User can ask a question without accidentally advancing the step.
9.  User can explicitly complete a step and move forward.
10. User can request a substitution.
11. User can start and view a timer.
12. Session state can be persisted and resumed.
13. Text mode works even if voice is unavailable.
14. Voice is integrated if the verified API/model and access permit it;
    otherwise the limitation and fallback plan are documented.
15. Tests cover critical workflow and state-transition behavior.
16. README explains installation, configuration, running, testing, and
    known limitations.

------------------------------------------------------------------------

## 19. Instructions to the AI coding agent

You are the lead software engineer implementing this project. Follow
these instructions strictly.

### Before coding

1.  Inspect the repository and identify existing code, framework
    versions, and conventions.
2.  Read this specification fully.
3.  Check current official documentation for Gemini API, Gemini Live
    API, LangGraph, FastAPI, and relevant SDKs.
4.  Verify current model IDs and feature support. Do not invent model
    names or rely on stale examples.
5.  Check current free-tier limits and pricing before selecting a model
    or promising that a feature is free.
6.  Present a short implementation plan and proposed dependency
    versions.
7.  Identify any ambiguity that would block implementation. Ask only
    essential questions; otherwise choose sensible defaults and document
    them.

### During implementation

-   Work incrementally, phase by phase.
-   Do not try to build the entire application in one giant change.
-   Keep the application runnable after each phase.
-   Prefer simple, maintainable code over unnecessary abstractions.
-   Use type hints and Pydantic validation.
-   Separate model prompts, API routes, graph logic, and persistence.
-   Keep all API keys server-side.
-   Do not hardcode secrets.
-   Do not fake AI responses in the finished feature. Mocks are
    acceptable only in tests and must be clearly identified.
-   Do not silently skip either HITL approval point.
-   Do not allow the LLM to directly mutate authoritative state or
    database records.
-   Do not automatically advance cooking steps after a question.
-   Handle malformed model output and API failures.
-   Add tests for each important feature.
-   Avoid adding RAG, vector databases, web search, user authentication,
    or complex infrastructure to the MVP unless explicitly requested.
-   Do not claim a feature works until it has been implemented and
    tested.

### At the end of each phase

Report: 1. What was implemented. 2. Files created or modified. 3.
Dependencies added and why. 4. Commands to run the project. 5. Tests
executed and their results. 6. Known limitations. 7. The next
recommended phase.

### Documentation

Maintain: - Root `README.md`. - Backend README or setup section if
needed. - `.env.example`. - API documentation (FastAPI OpenAPI plus
concise written notes). - Architecture notes. - A list of known
limitations and model/API assumptions.

### Important implementation priority

Prioritize the project in this order:

1.  Reliable ingredient input and validation.
2.  Reliable structured recipe generation.
3.  Correct LangGraph HITL and persistence.
4.  Safe, predictable text cooking workflow.
5.  Voice integration.
6.  UI polish and optional enhancements.

A reliable end-to-end text MVP is more valuable than an impressive voice
demo with fragile workflow state.

------------------------------------------------------------------------

## 20. Official documentation to consult

Always verify that the pages and API details are current before
implementation.

-   Gemini API documentation: https://ai.google.dev/gemini-api/docs
-   Gemini structured output:
    https://ai.google.dev/gemini-api/docs/structured-output
-   Gemini tools/function calling:
    https://ai.google.dev/gemini-api/docs/tools
-   Gemini Google Search grounding (future optional feature):
    https://ai.google.dev/gemini-api/docs/google-search
-   Gemini Live API: https://ai.google.dev/gemini-api/docs/live
-   LangGraph documentation:
    https://docs.langchain.com/oss/python/langgraph/overview
-   LangGraph interrupt / HITL documentation:
    https://docs.langchain.com/oss/python/langgraph/interrupts
-   FastAPI documentation: https://fastapi.tiangolo.com/
-   Pydantic documentation: https://docs.pydantic.dev/

If a documentation URL has moved, find its current official replacement
and update the project README.

------------------------------------------------------------------------

## Final product principle

The AI should make cooking easier, not take control away from the user.

**The user validates the ingredients, chooses the recipe, and controls
step completion. The AI recognizes, recommends, explains, answers, and
assists. The backend and LangGraph---not the LLM---remain the source of
truth for workflow state.**
