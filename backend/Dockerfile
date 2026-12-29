# Imagem da API, igual em qualquer hospedagem de contêineres.
#   docker build -t solardesk-api backend
FROM python:3.13-slim AS dependencias
RUN pip install --no-cache-dir uv==0.11.32
WORKDIR /srv
COPY pyproject.toml uv.lock ./
# --frozen: exatamente as versões do uv.lock, com os hashes conferidos.
RUN UV_PYTHON_DOWNLOADS=never UV_COMPILE_BYTECODE=1 uv sync --frozen --no-dev

FROM python:3.13-slim
RUN useradd --system --no-create-home api
WORKDIR /srv
COPY --from=dependencias /srv/.venv .venv
COPY app app
ENV PATH="/srv/.venv/bin:$PATH" PYTHONUNBUFFERED=1 AMBIENTE=producao
USER api
EXPOSE 8000
# A hospedagem define PORT.
CMD ["sh", "-c", "exec uvicorn app.principal:criar_app --factory --host 0.0.0.0 --port ${PORT:-8000} --no-server-header"]
