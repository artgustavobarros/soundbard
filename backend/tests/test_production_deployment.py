"""Verifica os limites de exposição da configuração de produção renderizada."""

import json
import os
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
SETTINGS = {
    "APP_HOST": "soundbard.example.com",
    "POSTGRES_PASSWORD": "a" * 64,
    "APP_DATABASE_PASSWORD": "b" * 64,
    "SOUNDBARD_PASSWORD": "uma-senha-forte-de-teste",
}


def render(settings):
    environment = {key: value for key, value in os.environ.items() if key not in SETTINGS}
    return subprocess.run(
        [
            "docker",
            "compose",
            "--env-file",
            "/dev/null",
            "-f",
            "compose.prod.yaml",
            "config",
            "--format",
            "json",
        ],
        cwd=ROOT,
        env=environment | settings,
        capture_output=True,
        text=True,
        check=False,
    )


def test_production_exposes_only_https_with_app_authentication():
    result = render(SETTINGS)
    assert result.returncode == 0, result.stderr
    services = json.loads(result.stdout)["services"]
    assert not any(service.get("ports") for service in services.values())
    app = services["app"]
    assert app["user"] not in {"root", "0", "0:0"}
    assert app["cap_drop"] == ["ALL"]
    assert "no-new-privileges:true" in app["security_opt"]
    labels = app["labels"]
    assert labels["traefik.http.routers.soundbard.tls"] == "true"
    assert labels["traefik.http.routers.soundbard.entrypoints"] == "websecure"
    assert "basicauth" not in str(labels).lower()
    assert labels["traefik.http.routers.soundbard-login.rule"] == (
        "Host(`soundbard.example.com`) && Path(`/api/login`) && Method(`POST`)"
    )
    assert "soundbard-login-limit" in labels["traefik.http.routers.soundbard-login.middlewares"]
    assert labels["traefik.http.middlewares.soundbard-login-limit.ratelimit.period"] == "1m"
    assert labels["traefik.http.routers.soundbard-login.tls"] == "true"
    assert app["environment"]["SOUNDBARD_PASSWORD"] == SETTINGS["SOUNDBARD_PASSWORD"]
    assert "healthz" in str(app["healthcheck"])
    assert "POSTGRES_PASSWORD" not in app["environment"]
    assert "a" * 64 not in app["environment"]["DATABASE_URL"]
    assert services["db"].get("labels", {}).get("traefik.enable", "false") == "false"


@pytest.mark.parametrize("missing", SETTINGS)
def test_production_refuses_to_start_without_required_settings(missing):
    result = render({key: value for key, value in SETTINGS.items() if key != missing})
    assert result.returncode != 0
    assert missing in result.stderr
