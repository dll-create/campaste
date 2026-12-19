# Security & Zero-Knowledge Cryptography Specification

CamPaste is designed so that **neither our relay servers nor any network observer can inspect the photos you capture**.

## 1. Threat Model & Key Isolation

1. **Desktop Key Generation**:
   - On first launch, the desktop client generates:
     - A random `roomId` (128-bit hex identifier)
     - A high-entropy symmetric pairing secret `k` (160-bit random secret)
     - A pairing verification ticket `t` (`SHA-256("campaste-pair-v1:" + k)` truncated to 96 bits Base64URL)
2. **URL Fragment Isolation (`#k=`)**:
   - The QR code encodes `https://<relay>/r/<roomId>?t=<ticket>#k=<secret>`.
   - Per RFC 3986, browsers **never transmit the `#fragment` (`#k=...`) in HTTP requests**. The relay server only sees `roomId` and public `ticket`.
3. **iOS Standalone Home-Screen WebApp Recovery (`ECDH P-256`)**:
   - When iOS Safari launches a saved Home Screen WebApp without URL fragments, the phone generates an ephemeral **WebCrypto `ECDH P-256` keypair** and sends its public key + `ticket` to the waiting desktop client.
   - The desktop verifies `ticket` in constant time, performs `ECDH P-256` key agreement, derives a one-time wrapping key via `HKDF-SHA256`, and returns `k` encrypted under `AES-256-GCM`. The relay remains 100% blind.

## 2. Photo Encryption (`AES-256-GCM`)

1. The phone browser resizes the photo locally on `<canvas>` (max long edge `2048px`, JPEG `0.86`) so text and code remain sharp for LLM vision/OCR without multi-megabyte bloat.
2. Using WebCrypto `PBKDF2-HMAC-SHA256` (100,000 iterations, salt `"snapbridge-e2ee-salt-v1"`), both phone and desktop derive a 256-bit `AES-GCM` key.
3. Each photo uses a fresh CSPRNG **96-bit (12-byte) IV** and **128-bit authentication tag**.
4. Wire payload format uploaded to `/api/relay/:roomId/push`:
   ```text
   [ 12 bytes random IV ][ AES-256-GCM ciphertext ][ 16 bytes GCM AuthTag ]
   ```

## 3. Ephemeral Blind Relay & Local Ring Buffer

- **Relay RAM Wipe**: Encrypted blobs exist exclusively in memory with a hard `60s` TTL and are immediately zeroed/deleted upon desktop pull acknowledgement.
- **Local Inbox Auto-Pruning**: On your computer, `~/.campaste/inbox/` retains at most the **10 most recent photos** (`latest.jpg` + rolling timestamps), automatically deleting older captures so disk usage stays bounded (< 5 MB).

## Reporting Vulnerabilities

Please report any security issues to `support@campaste.app`.
