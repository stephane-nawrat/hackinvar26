from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):

    APP_NAME: str = "ArborIA"
    APP_ENV: str = "development"

    OPENAI_API_KEY: str
    OPENAI_MODEL: str = "gpt-4.1-mini"

    DATABASE_URL: str = "sqlite:///./arboria.db"

    MAX_IMAGES: int = 12
    MAX_IMAGE_SIZE_MB: int = 10
    WEATHER_API_URL: str = (
        "https://api.open-meteo.com/v1/forecast"
    )

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore"
    )


settings = Settings()