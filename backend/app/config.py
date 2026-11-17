from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_env: str = "development"
    frontend_origin: str = "http://localhost:5173"
    gemini_api_key: str | None = None
    gemini_model: str | None = None
    gemini_transcribe_model: str | None = None
    gemini_tts_model: str = "gemini-2.5-flash-preview-tts"
    edge_tts_voice: str = "ar-MA-JamalNeural"
    tavily_api_key: str | None = None
    assistant_language: str = "Arabic (Moroccan Darija friendly)"
    database_path: str = "data/mise.sqlite3"
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
