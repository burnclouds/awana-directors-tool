# Deterministic person UUIDs

Generate missing person UUIDs as version 5 UUIDs from the UTF-8 roster key and a fixed namespace. Apply the upgrade on open before the History snapshot and preserve stored UUIDs. Keep the existing UUID field in location codes.

Verify repeat opens, independent file copies, distinct keys, the UUID version and variant, a reference SHA-1 result, and preservation of stored UUIDs. Run the requested Node and browser tests and record the missing-UUID location result.
