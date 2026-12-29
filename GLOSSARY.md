# Glossary

Canonical terms for the **Retion × Getfly CRM Widget** domain.

## Widget & Platform

- **Widget Iframe**: The compact web view embedded in the Retion chat sidebar (`PC 395 × 300`) that lets staff view, search, create, and update customer records without leaving the conversation.
- **OAuth Popup**: The popup window opened by Retion when installing or re-linking the widget to a Page, used to confirm installation back to Retion.

## Retion Authentication & Identity

- **`access_token`**: Either the one-time installation token appended by Retion to the OAuth Popup query string, or the legacy (v1) conversation token sent to `partner-authenticate`. Not interchangeable with `partner_token`.
- **`partner_token`**: The v2 Retion conversation token passed via query string or `CHATBOX` `RELOAD` `postMessage` events. Used with `client_id` and the server-only widget secret to fetch customer details from `client_info`.
- **`client_id`**: Retion's identifier for the active customer conversation partner, paired with `partner_token` during v2 customer lookup.
- **CustomerInfo**: The decoded Retion conversation payload (`public_profile`, `conversation_contact`, `conversation_message`, `conversation_label`, `conversation_staff`) describing the active chat user.

## Getfly CRM

- **Account**: A top-level customer record in Getfly CRM (company or individual), uniquely identified by `account_id` and `account_code`.
- **Contact**: A secondary contact person attached to a Getfly Account. Replacing contacts on Account update can overwrite existing records.
