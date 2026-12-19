# syntax=docker/dockerfile:1

FROM node:24-bookworm-slim AS frontend
RUN npm install --global pnpm@11.22.0
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=soundbard-pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile
COPY . .
# No Docker, o preview pode escutar em ::1 enquanto o fetch tenta 127.0.0.1.
RUN NODE_OPTIONS=--dns-result-order=ipv4first pnpm build

FROM python:3.13-slim-bookworm AS runtime
RUN apt-get update \
    && apt-get install --yes --no-install-recommends ca-certificates ffmpeg libstdc++6 \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --gid 10001 soundbard \
    && useradd --uid 10001 --gid soundbard --no-create-home soundbard \
    && mkdir /data \
    && chown soundbard:soundbard /data
COPY --from=frontend /usr/local/bin/node /usr/local/bin/node
COPY --from=ghcr.io/astral-sh/uv:0.13.7 /uv /usr/local/bin/uv
WORKDIR /app
COPY pyproject.toml uv.lock ./
COPY backend ./backend
RUN uv sync --frozen --no-dev --no-editable
COPY --from=frontend /app/dist/client ./dist/client
ENV PATH="/app/.venv/bin:$PATH" \
    SOUNDBARD_DATA_DIR=/data \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1
USER 10001:10001
EXPOSE 3000
CMD ["uvicorn", "backend.app:app", "--host", "0.0.0.0", "--port", "3000", "--no-proxy-headers", "--no-access-log"]
