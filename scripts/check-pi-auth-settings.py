"""Read-only regression checks for the Pi-only authentication configuration."""
import json
import unittest
from pathlib import Path
from urllib.request import Request, urlopen


class PiAuthSettingsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        values = {}
        env_file = Path(__file__).resolve().parent.parent / ".env"
        for line in env_file.read_text().splitlines():
            if "=" in line:
                key, value = line.split("=", 1)
                values[key] = value.strip().strip('"').strip("'")
        request = Request(
            values["VITE_SUPABASE_URL"] + "/auth/v1/settings",
            headers={"apikey": values["VITE_SUPABASE_PUBLISHABLE_KEY"]},
        )
        with urlopen(request, timeout=20) as response:
            cls.settings = json.load(response)

    def test_google_sign_in_disabled(self):
        self.assertIs(self.settings["external"]["google"], False)

    def test_other_social_sign_in_disabled(self):
        for provider in ("apple", "azure", "lovable"):
            with self.subTest(provider=provider):
                self.assertFalse(self.settings["external"].get(provider, False))

    def test_public_email_signup_disabled(self):
        self.assertIs(self.settings["disable_signup"], True)

    def test_pi_magic_link_exchange_remains_available(self):
        self.assertIs(self.settings["external"]["email"], True)


if __name__ == "__main__":
    unittest.main()