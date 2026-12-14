# School diary generator

Use Node.js 20.19+ and run `npm ci` followed by `npm run dev`. For the built site, run `npm run build` and `npm start`. A static host serving only `dist` supports local diary editing, one-time school details and downloads. Accounts require the Node server.

Campus and Classic start with an example school and homework. Both templates print the name, campus, session, motto and logo in the header. The address, phone number, email and website appear in the footer. Blank fields are omitted. You can also select a diary colour and toggle signature lines.

**Original Orbit** always shows the full page and watermark, even with no assignments. Only subjects you paste or add appear on the ruled lines. Longer assignments use extra space or continue on another full page. All three templates let you turn **Classwork column** on or off. Hiding classwork keeps your edits and gives homework the full width in the preview, PNG and PDF.

1. Pick a template, class and date. The section is optional.
2. Paste one subject per line, for example `Maths: CW: Fractions | HW: Page 8` or `اردو: سبق پڑھیں۔`.
3. Choose **Generate diary** to review, edit, remove and add subject rows. The preview follows your edits. Homework is kept only while the page is open.
4. Download the current page as a PNG or the entire diary as a PDF.

Edit `src/config/subjects.js` to change class lists and subject aliases. Run `npm test` and `npm run lint` for local checks. After building, use `npm run test:ui` to test the browser workflow. The UI tests use Edge on Windows and Playwright Chromium elsewhere. Set `TEST_BROWSER` to choose a different Playwright channel.

## School accounts

Open **School details**, enter your information and choose **Save details** to create a username and password. **Use once** applies the details only until you leave or reload the page. Each account stores one editable school profile. On another device, open the same site and choose **Sign in**. If you used the older browser-only version, enter the details once for your account. Old local profiles have no verified owner and are never imported automatically.

On a personal device, **Keep me signed in for 30 days** lets you return without signing in each time. Otherwise the app uses a browser session cookie with a 12-hour server limit. Always sign out on shared computers. Signing out clears the diary in open tabs on this browser. Keep your password safe as there is no password reset service.

For access from multiple devices, run one Node server behind HTTPS with the original Host header. Keep its SQLite database on a private persistent volume. Set `SCHOOL_DATABASE` to the path if needed. The default is `.school-data/diary-accounts.sqlite`. Back up this file and limit access to it. It contains school profiles, logos, salted [scrypt password hashes](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#scrypt) and hashes of expiring session tokens. The app uses [HttpOnly, SameSite cookies](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#cookies) with Secure on HTTPS. The development and preview servers also support these accounts.

## Optional OpenAI generation

Set `OPENAI_API_KEY` in the server environment or in the ignored `.env` file. Copy `.env.example` if needed. The default `OPENAI_MODEL` is `gpt-5.4-mini`. Restart the server after making changes. Keep keys out of browser code and never add a `VITE_` prefix to them.

With `npm run dev`, `npm run preview` or `npm start`, **Generate diary** checks whether the server has a key. When configured, the server sends the selected class, its standard subject names and the homework text to the [OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create/). It requests [structured output](https://developers.openai.com/api/docs/guides/structured-outputs) for each subject. The generator excludes school profiles and logos from these requests. Live typing and exports stay in the browser. **Edit diary** opens the current rows directly.

An empty key, offline connection, timeout, quota error or unusable response leaves local editing and exports available. The editor shows which method was used. Notes longer than 16,000 characters stay local. The server limits API calls to 10 per minute and waits up to 10 seconds for OpenAI. Restrict access before exposing a server with a paid key to other users.
