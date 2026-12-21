# Authentication Plugin Guide

## Overview

The openmediavault authentication system now supports extensible authentication mechanisms through a 2-step login flow that allows plugins to inject additional authentication challenges (e.g., TOTP MFA, WebAuthn, LDAP).

## Architecture

### 2-Step Login Flow

1. **Login** (Step 1): Client sends username/password
   - Backend validates credentials
   - If challenge required, the in-progress login is stored server-side
     (bound to the PHP session cookie) and the challenge info is returned
   - If no challenge, returns full session data

2. **Verify** (Step 2): Client submits the challenge response
   - The in-progress login is identified by the session cookie, so no token
     needs to be passed
   - Backend verifies challenge
   - Initializes full session on success
   - Returns session data with permissions

### RPC Methods

#### `Session::login(username, password)`

**Response:**
```php
{
  "status": "authenticated" | "challengeRequired",
  "username": "...",
  "sessionid": "...",        // only if status="authenticated"
  "permissions": {...},      // only if status="authenticated"
  "challenge": {             // only if status="challengeRequired"
    "kind": "totp",          // Exposed to client
    "redirecturl": "/path/to/challenge"  // Exposed to client
    // Note: Other fields like "label", "digits", "periodSeconds" are stored
    // server-side but NOT included in this response. They're available to
    // the plugin via challengedata in verifyChallenge().
  }
}
```

#### `Session::verify(challengeresponse)`

**Request:**
```php
{
  "challengeresponse": {/*challenge-specific data*/}
}
```

**Response:**
```php
{
  "status": "authenticated",
  "username": "...",
  "permissions": {...},
  "sessionid": "..."
}
```

#### `UserMgmt::verifyChallenge(username, challengeresponse, challengedata)`

This is the extension point where plugins verify challenge responses.

### Challenge Contract

- `challenge` MUST be an associative array/object (not a numeric list).
- `challenge.kind` is required and must be a non-empty string.
- **Only `kind` and `redirecturl` are exposed to clients** in the `Session::authenticate` response.
- All other challenge fields are stored server-side in the PHP session and passed to `verifyChallenge()`.

**Client-exposed fields** (returned in `Session::authenticate` response):
```php
[
  'kind',        // Required: identifies the challenge type (e.g., 'totp', 'webauthn')
  'redirecturl'  // Optional: URL to redirect the user for challenge input
]
```

**Server-side fields** (available to plugin's `verifyChallenge` method via `challengedata` param):
```php
[
  'label',              // UI label for the challenge
  'digits',             // Number of digits for TOTP codes
  'periodSeconds',      // TOTP time period
  'maskedDestination',  // Masked phone/email for SMS/email challenges
  'retryAfterSeconds',  // Rate limit info
  'attemptId',          // Server-side attempt tracking ID
  'expiresAt',          // Challenge expiration timestamp
  // ... any other plugin-specific metadata
]
```

Plugins can include any fields in the challenge returned from `authUser()`. The `Session::login` 
method will expose only `kind` and `redirecturl` to the client, while storing the full challenge 
server-side for later verification.

---

## Implementing an Auth Plugin

### Step 1: Create a Plugin RPC Service

Create a new RPC service class that extends `\OMV\Rpc\ServiceAbstract`:

```php
<?php
namespace Engined\Rpc;

class MyAuthMgmt extends \OMV\Rpc\ServiceAbstract
{
    public function getName()
    {
        return "MyAuthMgmt";
    }

    public function initialize()
    {
        // Register hooks into the authentication flow
        $this->registerMutatingMethod(
            "mutateAuthUser",     // Method that modifies authUser response
            "UserMgmt",           // Target service
            "authUser"            // Target method
        );
        $this->registerMutatingMethod(
            "verifyMfaChallenge",  // Method that verifies challenge
            "UserMgmt",
            "verifyChallenge"
        );
    }

    /**
     * Hook: Mutate the authUser response to add challenge.
     * 
     * This method is called AFTER UserMgmt::authUser() returns successfully.
     * You can modify the response to add a challenge if needed.
     * 
     * IMPORTANT: The Session::login method will expose only 'kind' and
     * 'redirecturl' to the client. All other fields are stored server-side in
     * the PHP session and passed to verifyChallenge() via the 'challengedata'
     * parameter.
     * 
     * @param array $params Original request params (username, password)
     * @param array $context RPC context
     * @param array $result Original authUser result
     * @return array Modified result
     */
    final public function mutateAuthUser($params, $context, $result)
    {
        // Only add challenge for users that need MFA
        if (!$this->userRequiresMfa($result['username'])) {
            return $result;
        }

        // Add MFA challenge to response.
        // Only 'kind' and 'redirecturl' will be sent to the client.
        // All fields are stored server-side and available in verifyChallenge().
        $result['challenge'] = [
            "kind" => "totp",                      // Exposed to client
            "redirecturl" => "/totp",              // Exposed to client
            "label" => "Enter the code from the Authenticator app",  // Server-side only
            "digits" => 6,                         // Server-side only
            "periodSeconds" => 30,                 // Server-side only
            "attemptId" => $this->generateAttemptId()  // Server-side only for tracking
        ];

        return $result;
    }

    /**
     * Hook: Verify the MFA challenge.
     * 
     * This method is called when Session::verify() is invoked with a challenge response.
     * 
     * The 'challengedata' parameter contains the FULL challenge object that was
     * returned from mutateAuthUser(), including server-side-only fields that were
     * not exposed to the client.
     * 
     * @param array $params Contains:
     *   - username: The authenticated user
     *   - challengeresponse: The user's challenge response (from client)
     *   - challengedata: The full original challenge (including server-side fields)
     * @param array $context RPC context
     * @param array $result Original verifyChallenge result (verified=false by default)
     * @return array Modified result with verified status
     */
    final public function verifyMfaChallenge($params, $context, $result)
    {
        $username = $params['username'];
        $challengeResponse = $params['challengeresponse'];
        $challengeData = $params['challengedata'];
        
        // Access server-side challenge fields (not exposed to client)
        $attemptId = $challengeData['attemptId'] ?? null;
        
        // Verify MFA code
        if (!$this->verifyTotpCode($username, $challengeResponse['code'])) {
            $result['verified'] = false;
            syslog(LOG_WARNING, "TOTP verification failed for user: $username (attempt: $attemptId)");
            return $result;
        }

        // TOTP code verified successfully
        $result['verified'] = true;
        syslog(LOG_NOTICE, "TOTP verification succeeded for user: $username");
        
        return $result;
    }

    private function userRequiresMfa($username)
    {
        // Check if user has MFA enabled
        // Implementation depends on how you store MFA settings
        return true; // For demo
    }

    private function verifyTotpCode($username, $code)
    {
        // Implement TOTP verification logic
        // Example: fetch user's secret, calculate expected code, compare
        return true; // For demo
    }

    private function generateAttemptId()
    {
        // Generate a unique attempt ID for server-side tracking
        return bin2hex(random_bytes(16));
    }
}
```

### Step 2: Create Challenge UI Component

For the challenge redirect, create an Angular component that:

1. Collects the challenge response from the user
2. Calls `Session::verify` with the response. The in-progress login is
   identified by the session cookie, so no token is required.

Example:

```typescript
// totp-challenge.component.ts
import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '~/app/shared/services/auth.service';

@Component({
  selector: 'omv-totp-challenge',
  template: `
    <mat-form-field>
      <mat-label>{{ 'Enter TOTP Code' | transloco }}</mat-label>
      <input matInput [(ngModel)]="totpCode" type="text" maxlength="6">
    </mat-form-field>
    <button mat-raised-button (click)="submit()">
      {{ 'Verify' | transloco }}
    </button>
  `
})
export class TotpChallengeComponent {
  totpCode = '';

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  submit() {
    this.authService
      .verify({ code: this.totpCode })
      .subscribe({
        next: () => {
          this.router.navigate(['/dashboard']);
        },
        error: () => {
          // Error handled by interceptor
        }
      });
  }
}
```

### Step 3: Register Authentication Route

Add a route configuration file for your challenge page. Authentication routes should use `kind: authentication` to be injected into the `AuthenticationLayoutComponent`:

**Create a route config file** (e.g., `/usr/share/openmediavault/workbench/route-config.d/2fatotp.yaml`):

```yaml
version: "1.0"
type: route
data:
  kind: authentication
  url: "/totp/:username"
  title: _("Two-Factor Authentication")
  component: omv-totp-challenge-page
```

This will automatically inject your route into the `AuthenticationLayoutComponent`, which:
- Provides a centered layout for authentication pages
- Applies the `UnauthenticatedOnlyGuardService` guard (redirects logged-in users to dashboard)

**Note:** Routes with `kind: authentication` are only accessible to unauthenticated users. Once the user completes the challenge and is authenticated, they will be automatically redirected to the dashboard if they try to access these routes.

---

## Additional Login Methods

Plugins can offer additional login methods on the login page, e.g. a single
sign-on via an external identity provider (OpenID Connect, SAML, ...). Each
login method is displayed as a button below the login form. When the button
is pressed, the browser is sent to the URL of the login method.

### `UserMgmt::getLoginMethods()`

The method returns an empty list by default. Plugins append their login
methods by registering a mutating method:

```php
public function initialize()
{
    $this->registerMutatingMethod(
        "getLoginMethods",
        "UserMgmt",
        "getLoginMethods"
    );
}

final public function getLoginMethods($params, $context, $result)
{
    if (!$this->isEnabled()) {
        return $result;
    }
    $result[] = [
        "text" => "Single Sign-On",  // The text of the button.
        "url" => "/myauth-login.php" // Root-relative URL.
    ];
    return $result;
}
```

The login page calls `Session::getLoginMethods()`, which can be called
without authentication. It drops all entries that do not satisfy the
following rules:

- `text` is a string of 1 to 64 characters without `{`, `}` and control
  characters, because the UI renders it as a template.
- `url` is a root-relative URL, i.e. it starts with `/` but not with `//`
  or `/\`. Other sites can not be used as target.

Other fields are removed.

### Completing the Login

A login method usually redirects the browser to an external service, which
sends the browser back to a script of the plugin when the user has been
authenticated. The login is completed via the 2-step login flow:

1. The script authenticates the user and determines the local user and its
   permissions. It then stores the pending login in the PHP session:
   ```php
   $session = &\OMV\Session::getInstance();
   $session->start();
   $session->setPendingAuth($username, ["role" => $role], null);
   $session->commit();
   ```
   Because no challenge is given, `Session::verify` does not call
   `UserMgmt::verifyChallenge` and logs in the user directly. The script is
   therefore fully responsible for the authentication. It must only store
   the pending login after the user has been authenticated successfully.
2. The script redirects the browser to an authentication route of the plugin
   (see [Step 3](#step-3-register-authentication-route)), e.g.
   `/#/myauth/<username>`.
3. The route displays a form whose submit button calls `Session::verify`.
   This completes the login as for any other challenge, including the
   notification email and the system log entry.

```yaml
version: "1.0"
type: component
data:
  name: omv-myauth-login-form-page
  type: formPage
  config:
    request:
      service: Session
      post:
        method: verify
    fields:
      - type: textInput
        name: username
        label: _("User name")
        disabled: true
        value: "{{ _routeParams.username }}"
    buttons:
      - template: submit
        text: _("Log in")
        execute:
          type: url
          url: "/dashboard"
      - template: cancel
        execute:
          type: url
          url: "/login"
```

Note, the session cookie is sent with `SameSite=Strict`. It is not sent when
an external site redirects the browser back to the plugin, so the script
starts a new PHP session. Any state that must survive the round trip, e.g. an
OAuth `state`, has to be kept by the plugin itself.

## Security Considerations

### Pending Login State

- Stored server-side in the PHP session via `setPendingAuth()`, bound to the session cookie
- Never exposed to the client (no token in the response body)
- Expires after 5 minutes (fixed TTL from login())
- Retrieved during verification via `getPendingAuth()`
- Discarded once the session is fully authenticated
- Contains:
  - Username (already authenticated)
  - Permissions (determined during authentication)
  - Full challenge object (including server-side-only fields)
- Contains no sensitive data (password is never stored)

### Challenge Responses

- Redirects MUST be relative URLs only (prevent open redirect)
- RPC params are validated with JSON schemas; challenge payloads/responses are plugin-defined
  and must be validated/sanitized by the plugin
- Challenge verification runs in admin context (trusted)
- Syslog all authentication attempts and failures
- **Never expose sensitive data to clients**: TOTP secrets, recovery codes, risk scores,
  attempt tracking IDs, or internal-only metadata should only be in server-side challenge fields
- The `Session::login` method filters challenges using `array_pick_keys(['kind', 'redirecturl'])` 
  to ensure only safe fields reach the client

### Best Practices

1. **Never store passwords**: The pending login state is kept server-side and never includes passwords
2. **Separate client and server data**: Use server-side-only challenge fields for secrets, tracking IDs, 
   and internal metadata. Only `kind` and `redirecturl` are exposed to clients.
3. **Validate challenge responses**: Sanitize all input from `challengeresponse`
4. **Rate limit**: Consider implementing rate limits on verify attempts using server-side `attemptId` tracking
5. **Log everything**: Both successes and failures for audit trail (include `attemptId` for correlation)
6. **Use HTTPS**: Always deploy over HTTPS in production
7. **Mark hook methods as final**: Prevents accidental override of security-critical logic

---

## Testing

### Manual Test Flow

```bash
# Step 1: Login (store the session cookie in a cookie jar).
curl -X POST http://localhost/rpc.php \
  -c cookies.txt \
  -H "Content-Type: application/json" \
  -d '{
    "service": "Session",
    "method": "login",
    "params": {"username": "admin", "password": "admin"}
  }'

# Response if challenge required (only 'kind' and 'redirecturl' are exposed):
{
  "status": "challengeRequired",
  "username": "admin",
  "challenge": {
    "kind": "totp",
    "redirecturl": "/totp"
  }
}

# Step 2: Complete challenge. The session cookie identifies the pending login.
curl -X POST http://localhost/rpc.php \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -d '{
    "service": "Session",
    "method": "verify",
    "params": {
      "challengeresponse": {"code": "123456"}
    }
  }'

# Response on success:
{
  "status": "authenticated",
  "username": "admin",
  "permissions": {...},
  "sessionid": "..."
}
```
