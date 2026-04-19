import os

from cryptography.fernet import Fernet


class EncryptionService:
    def __init__(self, key=None):
        if key:
            self._fernet = Fernet(key.encode() if isinstance(key, str) else key)
        else:
            env_key = os.environ.get("ENCRYPTION_KEY", "")
            if env_key:
                self._fernet = Fernet(env_key.encode() if isinstance(env_key, str) else env_key)
            else:
                generated_key = Fernet.generate_key()
                self._fernet = Fernet(generated_key)

    def encrypt(self, plaintext):
        if not plaintext:
            return ""
        data = plaintext.encode() if isinstance(plaintext, str) else plaintext
        return self._fernet.encrypt(data).decode()

    def decrypt(self, ciphertext):
        if not ciphertext:
            return ""
        data = ciphertext.encode() if isinstance(ciphertext, str) else ciphertext
        return self._fernet.decrypt(data).decode()
