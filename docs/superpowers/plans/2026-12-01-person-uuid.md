# Keyed person UUIDs

Use the owner's HMAC-SHA-1 decision for missing person UUIDs. On open, generate a 32-byte random secret when the first missing UUID needs it and save it in `config.uuidSecret` as hex. Use the decoded bytes as the HMAC key and the UTF-8 roster key as the message. Format the first 16 digest bytes with UUID version 5 and variant bits. Preserve stored UUIDs.

Keep the upgrade before the History snapshot. Exclude the file secret from change tracking and merges so the open file keeps its secret. Retain UUID alignment for shared people.

Check deterministic derivation with Node crypto, secret persistence, independent files, old stored UUIDs, and the two-file merge summary. Run the requested targeted Node and browser tests.
