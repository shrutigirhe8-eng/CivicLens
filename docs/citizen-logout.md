# Citizen logout

Hover over your initials on the dashboard or profile to open the account menu. You can also tap the avatar or open it with the keyboard. Choose **Logout**, then confirm. CivicLens removes its saved sign-in from this tab, clears account information and sends you to the public landing page. The close icon or Escape dismisses the dialog and keeps your current session. Logout works offline and uses the existing Login button when you want to sign in again.

If CivicLens cannot remove the saved sign-in, it hides protected content in the current page and offers **Retry clearing saved sign-in**. Successful removal displays a confirmation. Until removal succeeds, reloading or reopening the page may make the stored sign-in available again.

Tabs with independent sign-ins remain signed in. A profile update already sent to the server may still finish. Local logout does not revoke a separately retained JWT. The token can remain valid until expiry, subject to existing server authorization checks.
