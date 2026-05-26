# Security Specification for MedCommand Firebase Integration

## 1. Data Invariants
- `User` documents can only be created and updated by the respective authentic owner. The `uid` in the document path must match `request.auth.uid`.
- `SavedSimulation` documents must reside under the owner user's path `/users/{userId}/simulations/{simulationId}` where `{userId}` matches `request.auth.uid`.
- No user can read other users' private settings, profiles, or saved simulations.
- Custom roles are not supported directly; all authenticated corporate users has access to standard command dashboards on their own private telemetry.

## 2. The "Dirty Dozen" Poison Payloads (Zero-Trust Validation)

1. **Identity Spoofing on Create User**: Creating a user profile under one UID but specifying another's email or UID in the body.
   - *Target Path*: `/users/attacker_uid`
   - *Payload*: `{ "uid": "victim_uid", "email": "victim@domain.com" }`
   - *Expected*: `PERMISSION_DENIED`

2. **Cross-User Data Scraping**: Attempting to read another user's profile info.
   - *Target Path*: `/users/victim_uid`
   - *Payload*: *[GET request]*
   - *Expected*: `PERMISSION_DENIED`

3. **Orphan Simulation Creation**: Trying to write a saved simulation under.
   - *Target Path*: `/users/victim_uid/simulations/sim_123`
   - *Payload*: `{ "id": "sim_123", "userId": "victim_uid", "name": "Hack" }`
   - *Expected*: `PERMISSION_DENIED`

4. **Shadow Field Injection / Ghost Field**: Supplying a non-whitelisted variable `isAdmin` within user metadata.
   - *Target Path*: `/users/attacker_uid`
   - *Payload*: `{ "uid": "attacker_uid", "email": "attacker@domain.com", "isAdmin": true }`
   - *Expected*: `PERMISSION_DENIED` (Exact keys structure guard blocks it)

5. **Resource ID Poisoning**: Specifying extremely long paths/IDs or malicious characters inside the simulation ID parameter.
   - *Target Path*: `/users/attacker_uid/simulations/LONG_JUNK_ID_SPAM_ATTACK_123_abc_$$$`
   - *Payload*: `{ "id": "LONG_JUNK_ID_SPAM_ATTACK_123_abc_$$$", "userId": "attacker_uid", "name": "Exploit" }`
   - *Expected*: `PERMISSION_DENIED` (isValidId mismatch or size overflow)

6. **Self-Assigned Administrative Access**: Forging custom claims or attributes in user payload.
   - *Target Path*: `/users/attacker_uid`
   - *Payload*: `{ "uid": "attacker_uid", "email": "attacker@domain.com", "role": "admin" }`
   - *Expected*: `PERMISSION_DENIED`

7. **Temporal Fraud (Spoofed Creation Timestamp)**: Passing a forged historical timestamp for `createdAt`.
   - *Target Path*: `/users/attacker_uid/simulations/sim_1`
   - *Payload*: `{ "id": "sim_1", "userId": "attacker_uid", "name": "Fake Past", "createdAt": "2020-01-01T00:00:00Z" }`
   - *Expected*: `PERMISSION_DENIED` (Timestamp must match `request.time`)

8. **Blanket Query Attempt**: Querying all simulations without filtering by the active owner's UID.
   - *Target Query*: `/users/{any_user}/simulations` with unconstrained filters.
   - *Expected*: `PERMISSION_DENIED` (Client-side delegation prevention)

9. **Terminal Status Locking Bypass**: Writing a completed simulation status modification attempt.
   - *Target Path*: `/users/attacker_uid/simulations/sim_1`
   - *Payload*: `{ "status": "custom" }` where simulation records are unmodifiable.
   - *Expected*: `PERMISSION_DENIED`

10. **Null Byte ID Inject**: Passing path identifiers with special or escape characters in an effort to bypass directory schemas.
    - *Target Path*: `/users/attacker_uid/simulations/%00`
    - *Expected*: `PERMISSION_DENIED`

11. **Type Distortion**: Trying to assign arrays where numbers are strictly expected (e.g. `opdLoadIncreasePercent` given as a string list).
    - *Target Path*: `/users/attacker_uid/simulations/sim_1`
    - *Payload*: `{ "id": "sim_1", "userId": "attacker_uid", "name": "TypeHack", "opdLoadIncreasePercent": ["15"] }`
    - *Expected*: `PERMISSION_DENIED`

12. **Anonymous Write Invasion**: Unauthenticated user trying to modify any model metrics.
    - *Target Path*: `/users/attacker_uid`
    - *Expected*: `PERMISSION_DENIED`

## 3. Test Cases (Self-Contained Representation)

```ts
// firestore.rules.test.ts
// Standard structural tests validating the security outcomes.
```
