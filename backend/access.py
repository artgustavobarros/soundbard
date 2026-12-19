"""Sessão curta de acesso por uma senha compartilhada, sem contas."""

import hashlib
import hmac
import secrets
import time

from fastapi import Request

COOKIE = "soundbard_session"
SESSION_SECONDS = 7 * 24 * 60 * 60


class PasswordAccess:
    def __init__(self, password: str):
        if len(password) < 12:
            raise ValueError("SOUNDBARD_PASSWORD precisa ter pelo menos 12 caracteres.")
        self.password_hash = hashlib.sha256(password.encode()).digest()
        # Reiniciar o processo invalida sessões antigas; o segredo nunca vai ao navegador.
        self.signing_key = secrets.token_bytes(32)

    def check_password(self, candidate: str) -> bool:
        return hmac.compare_digest(self.password_hash, hashlib.sha256(candidate.encode()).digest())

    def issue(self) -> str:
        payload = f"{int(time.time()) + SESSION_SECONDS}.{secrets.token_hex(16)}"
        signature = hmac.new(self.signing_key, payload.encode(), hashlib.sha256).hexdigest()
        return f"{payload}.{signature}"

    def authenticated(self, request: Request) -> bool:
        value = request.cookies.get(COOKIE, "")
        fields = value.split(".")
        if len(fields) != 3:
            return False
        expires, nonce, signature = fields
        if not expires.isascii() or not expires.isdecimal() or len(nonce) != 32:
            return False
        if not 0 <= int(expires) - time.time() <= SESSION_SECONDS:
            return False
        expected = hmac.new(
            self.signing_key, f"{expires}.{nonce}".encode(), hashlib.sha256
        ).hexdigest()
        return hmac.compare_digest(signature, expected)
