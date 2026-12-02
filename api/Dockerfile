FROM ghcr.io/astral-sh/uv:0.13.10-python3.13-bookworm-slim
WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy PYTHONUNBUFFERED=1
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY src ./src
RUN uv sync --frozen --no-dev && useradd --uid 10001 --create-home scout \
    && mkdir -p /data/uploads && chown -R scout:scout /data /app
ENV PATH="/app/.venv/bin:$PATH" APP_ENV=production DATABASE_URL=sqlite:///data/db.sqlite3 UPLOAD_DIR=/data/uploads
USER scout
EXPOSE 8000
CMD ["python", "-m", "app", "--host", "0.0.0.0", "--port", "8000"]
