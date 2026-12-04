#!/usr/bin/env python3
"""
Re-encrypt stored SSH passwords when ENCRYPTION_KEY changes.

This lets you rotate ENCRYPTION_KEY without losing the SSH passwords that
are already stored in the database.

Usage (inside the backend container, with the old and new keys in env):

    docker exec -it \
      -e OLD_ENCRYPTION_KEY="<old-key>" \
      -e NEW_ENCRYPTION_KEY="<new-key>" \
      wol_backend python rekey_encryption.py

The script only changes the encrypted SSH password column. Users, computers,
groups, logs and all other data stay untouched.

IMPORTANT:
- Make a database backup first.
- ENCRYPTION_SALT must stay the same. If you also change the salt, the
  re-encryption cannot decrypt the old values.
- After a successful run, update ENCRYPTION_KEY in .env to the new key and
  restart the backend.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import app
from models import db, Computer
from encryption import EncryptionManager


def fail(message):
    print(f"\nERROR: {message}")
    sys.exit(1)


def main():
    old_key = os.environ.get('OLD_ENCRYPTION_KEY', '').strip()
    new_key = os.environ.get('NEW_ENCRYPTION_KEY', '').strip()

    if not old_key:
        fail('OLD_ENCRYPTION_KEY is not set.')
    if not new_key:
        fail('NEW_ENCRYPTION_KEY is not set.')
    if old_key == new_key:
        fail('OLD_ENCRYPTION_KEY and NEW_ENCRYPTION_KEY are the same.')

    salt = os.environ.get('ENCRYPTION_SALT', 'WOL-Manager-Salt-2026')

    try:
        old_cipher = EncryptionManager(secret_key=old_key, salt=salt)
        new_cipher = EncryptionManager(secret_key=new_key, salt=salt)
    except Exception as exc:
        fail(f'Could not initialize encryption: {exc}')

    print('=' * 64)
    print('WoL Manager - ENCRYPTION_KEY rotation')
    print('=' * 64)

    with app.app_context():
        computers = Computer.query.filter(
            Computer._ssh_password_encrypted.isnot(None)
        ).order_by(Computer.id).all()

        if not computers:
            print('No stored SSH passwords found. Nothing to rotate.')
            return 0

        changes = []
        failures = []

        for computer in computers:
            encrypted_old = computer._ssh_password_encrypted
            if not encrypted_old:
                continue

            plaintext = old_cipher.decrypt(encrypted_old)
            if plaintext is None:
                failures.append(computer.name)
                continue

            encrypted_new = new_cipher.encrypt(plaintext)
            if new_cipher.decrypt(encrypted_new) != plaintext:
                failures.append(computer.name)
                continue

            changes.append((computer, encrypted_new))

        if failures:
            print('\nThese computers could not be decrypted with OLD_ENCRYPTION_KEY:')
            for name in failures:
                print(f'  - {name}')
            print('\nNothing was changed. Check OLD_ENCRYPTION_KEY (and the salt).')
            return 1

        print(f'Ready to re-encrypt {len(changes)} SSH password(s).')
        print('The old database values remain untouched until you confirm.')

        answer = input("\nType 'YES' to continue: ").strip()
        if answer != 'YES':
            print('Cancelled. Nothing was changed.')
            return 0

        try:
            for computer, encrypted_new in changes:
                computer._ssh_password_encrypted = encrypted_new
            db.session.commit()
        except Exception as exc:
            db.session.rollback()
            fail(f'Database update failed, rolled back: {exc}')

        print(f'\nDone. Re-encrypted {len(changes)} SSH password(s).')
        print('Now set ENCRYPTION_KEY in .env to the NEW key and restart the backend.')
        return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        print('\nCancelled.')
        sys.exit(1)
