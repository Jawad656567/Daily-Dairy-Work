# School diary generator

Use Node.js 20.19+ and run `npm ci` followed by `npm run dev`. For the built site, run `npm run build` and `npm start`. A static host can serve `dist` with local parsing only.

Campus and Classic start with an example school and homework. Open **School details** to save one school or college profile in this browser. Both templates print the name, campus, session, motto and logo in the header. The address, phone number, email and website appear in the footer. Blank fields are omitted. You can also select a diary colour and toggle signature lines. **Original Orbit** always uses its original artwork, watermark and classwork column.

1. Pick a template, class and date. The section is optional.
2. Replace the sample with one subject per line, for example `Maths: CW: Fractions | HW: Page 8` or `اردو: سبق پڑھیں۔`.
3. Choose **Generate diary** to review, edit, remove and add subject rows. The preview follows your edits. Homework is kept only while the page is open.
4. Download the current page as a PNG or the entire diary as a PDF.

Edit `src/config/subjects.js` to change class lists and subject aliases. Run `npm test` and `npm run lint` for local checks. After building, use `npm run test:ui` to test the browser workflow. The UI tests use Edge on Windows and Playwright Chromium elsewhere. Set `TEST_BROWSER` to choose a different Playwright channel.

## Optional OpenAI generation

Set `OPENAI_API_KEY` in the server environment or in the ignored `.env` file. Copy `.env.example` if needed. The default `OPENAI_MODEL` is `gpt-5.4-mini`. Restart the server after making changes. Keep keys out of browser code and never add a `VITE_` prefix to them.

With `npm run dev`, `npm run preview` or `npm start`, **Generate diary** checks whether the server has a key. When configured, the server sends the selected class, its standard subject names and the homework text to the [OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create/). It requests [structured output](https://developers.openai.com/api/docs/guides/structured-outputs) for each subject. School details, logos, live typing and exports stay in the browser. **Edit diary** opens the current rows directly.

An empty key, offline connection, timeout, quota error or unusable response leaves local editing and exports available. The editor shows which method was used. Notes longer than 16,000 characters stay local. The server limits API calls to 10 per minute and waits up to 10 seconds for OpenAI. Restrict access before exposing a server with a paid key to other users.
