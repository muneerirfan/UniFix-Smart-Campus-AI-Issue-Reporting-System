import os
import unittest
from unittest.mock import patch

from flask import Flask

from routes.auth import auth_bp, _rate_limit
from config.settings import Config


class AuthResetTokenTests(unittest.TestCase):
    def setUp(self):
        self.app = Flask(__name__)
        self.app.register_blueprint(auth_bp, url_prefix="/auth")
        self.client = self.app.test_client()

    def test_forgot_reset_invalid_token_returns_401(self):
        payload = {
            "reset_token": "invalid-token",
            "new_password": "Strong@123",
        }
        with patch("utils.auth.decode_token", side_effect=Exception("bad token")):
            res = self.client.post("/auth/forgot-password/reset", json=payload)

        self.assertEqual(res.status_code, 401)
        body = res.get_json() or {}
        self.assertIn("error", body)


class RateLimitDecoratorTests(unittest.TestCase):
    def setUp(self):
        self.app = Flask(__name__)

        @self.app.route("/limited")
        @_rate_limit(max_calls=2, window_seconds=60)
        def limited():
            return {"ok": True}, 200

        self.client = self.app.test_client()

    def test_rate_limit_blocks_after_threshold(self):
        r1 = self.client.get("/limited")
        r2 = self.client.get("/limited")
        r3 = self.client.get("/limited")

        self.assertEqual(r1.status_code, 200)
        self.assertEqual(r2.status_code, 200)
        self.assertEqual(r3.status_code, 429)
        self.assertIsNotNone(r3.headers.get("Retry-After"))


class ConfigSecurityValidationTests(unittest.TestCase):
    def test_validate_runtime_security_rejects_default_keys_in_production(self):
        env = {
            "FLASK_ENV": "production",
            "SECRET_KEY": "dev-secret-change-in-production",
            "JWT_SECRET_KEY": "dev-jwt-secret-change-me",
        }
        with patch.dict(os.environ, env, clear=False):
            with self.assertRaises(RuntimeError):
                Config.validate_runtime_security()


if __name__ == "__main__":
    unittest.main()
