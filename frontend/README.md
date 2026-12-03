# StudySync

StudySync is a browser-based academic journal and study planner. It brings study tasks, subjects, deadlines, progress, and a personal study space together in one place.

## Landing page

![StudySync landing page](assets/studysync-landing-page.png)

## Features

- Organise study tasks, subjects, and deadlines.
- Review study progress and achievements.
- Personalise your profile and avatar.
- Choose the Plum, Rose & Gold theme or dark mode.
- Keep your study data in your browser.

## Run locally

The frontend uses the Study Planner API; it no longer saves account study records only in browser storage. Start and initialize the backend using `backend/README.md`, then in a second terminal run:

```powershell
cd "C:\Users\Anushka\Desktop\study planner\frontend"
py -m http.server 5500 --bind 127.0.0.1
```

Open `http://127.0.0.1:5500` in a browser. The frontend calls `http://127.0.0.1:8000` by default; change `js/config.js` when using a different HTTPS API host. The backend's `FRONTEND_ORIGINS` setting must contain the exact origin serving this page. Do not open the HTML file directly or expose the development servers to the internet.

No frontend packages or build step are required. Login tokens are kept in tab-scoped session storage; appearance preferences remain local to the browser. Data from the earlier local-only demo is not automatically merged into an account.
