"""A senha protege biblioteca, áudio e navegação sem expor segredo ao cliente."""

from fastapi.testclient import TestClient

import backend.access as access
from backend.app import create_app

PASSWORD = "uma-senha-de-teste-bem-longa"


def client(tmp_path, *, password=PASSWORD, origin="https://soundbard.example.com"):
    frontend = tmp_path / "frontend"
    frontend.mkdir(exist_ok=True)
    (frontend / "index.html").write_text("<!DOCTYPE html><title>Soundbard</title>")
    (frontend / "sw.js").write_text("// worker")
    return TestClient(create_app(frontend, origin=origin, password=password), base_url=origin)


def test_private_routes_require_password_but_login_and_assets_are_public(tmp_path):
    with client(tmp_path) as browser:
        assert browser.get("/", follow_redirects=False).headers["location"] == "/entrar"
        assert browser.get("/previa", follow_redirects=False).status_code == 303
        assert browser.get("/entrar").status_code == 200
        assert browser.get("/sw.js").status_code == 200
        assert browser.get("/api/library").status_code == 401
        assert browser.get("/api/library/audio/unknown").status_code == 401
        assert browser.get("/api/health").status_code == 401
        assert browser.get("/healthz").status_code == 200


def test_login_cookie_authenticates_api_and_navigation(tmp_path):
    with client(tmp_path) as browser:
        assert browser.post("/api/login", data={"password": "errada"}).status_code == 401
        response = browser.post("/api/login", data={"password": PASSWORD})
        assert response.status_code == 204
        cookie = response.headers["set-cookie"]
        assert "HttpOnly" in cookie
        assert "Secure" in cookie
        assert "SameSite=strict" in cookie
        assert "Path=/" in cookie
        assert browser.get("/api/health").status_code == 200
        assert browser.get("/").status_code == 200


def test_tampered_or_expired_cookie_and_changed_password_are_rejected(tmp_path, monkeypatch):
    monkeypatch.setattr(access.time, "time", lambda: 1_000_000)
    with client(tmp_path) as browser:
        browser.post("/api/login", data={"password": PASSWORD})
        value = browser.cookies.get("soundbard_session")
        assert value
        browser.cookies.clear()
        browser.cookies.set("soundbard_session", value[:-1] + ("x" if value[-1] != "x" else "y"))
        assert browser.get("/api/library").status_code == 401
        browser.cookies.clear()
        browser.cookies.set("soundbard_session", value)
        monkeypatch.setattr(access.time, "time", lambda: 1_000_000 + 8 * 24 * 3600)
        assert browser.get("/api/library").status_code == 401
        monkeypatch.setattr(access.time, "time", lambda: 1_000_000)
        with client(tmp_path, password="uma-senha-diferente-bem-longa") as changed:
            changed.cookies.set("soundbard_session", value)
            assert changed.get("/api/library").status_code == 401


def test_login_rejects_foreign_origin_and_short_configuration(tmp_path):
    with client(tmp_path) as browser:
        response = browser.post(
            "/api/login",
            data={"password": PASSWORD},
            headers={"origin": "https://attacker.example"},
        )
        assert response.status_code == 403
        assert "set-cookie" not in response.headers
    try:
        client(tmp_path, password="curta")
    except ValueError as error:
        assert "SOUNDBARD_PASSWORD" in str(error)
    else:
        raise AssertionError("Senha curta não foi recusada")


def test_local_mode_remains_open_without_password(tmp_path):
    with client(tmp_path, password=None) as browser:
        assert browser.get("/").status_code == 200
        assert browser.get("/api/health").status_code == 200


def test_pwa_installation_files_are_public_without_exposing_library(tmp_path):
    with client(tmp_path) as browser:
        frontend = tmp_path / "frontend"
        (frontend / "manifest.webmanifest").write_text('{"name":"Soundbard"}')
        icons = frontend / "icons"
        icons.mkdir()
        (icons / "icon-192.png").write_bytes(b"public-icon")
        (icons / "apple-touch-icon.png").write_bytes(b"apple-icon")
        manifest = browser.get("/manifest.webmanifest", follow_redirects=False)
        assert manifest.status_code == 200
        assert manifest.json()["name"] == "Soundbard"
        assert browser.get("/icons/icon-192.png").content == b"public-icon"
        assert browser.get("/icons/apple-touch-icon.png").content == b"apple-icon"
        assert browser.get("/api/library").status_code == 401
        assert browser.get("/api/library/audio/unknown").status_code == 401
