# Getting it to players

## Your website
`npm run dist` creates an installer and a portable exe in `release/`. Upload either one. `npm run build` creates `dist/`, a browser version that any static web host can serve.
Windows shows an "unknown publisher" warning until the exe is signed with a code-signing certificate.

## Steam
1. Register as a Steamworks partner and pay the per-game app fee.
2. Upload the folder `release/win-unpacked` with SteamPipe and set `Tinyhold.exe` as the launch option.
3. Choose free or paid, fill in the store page, and pass Valve's review.
4. Steam's content survey asks about AI: both content made with AI tools and content generated while playing (the optional OpenRouter mind). Answer for both. Check the current wording before submitting.

## Before a public release
- Check that the name is free on Steam and as a trademark. "Tinyhold" is a working title and has not been checked.
- Add an icon (`build/icon.ico`).
- Include licences: three.js (MIT), Electron (MIT), Alegreya and Alegreya Sans (SIL Open Font License).
