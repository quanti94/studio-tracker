# Studio Tracker

Prywatny rejestr zmian i zarobków z bazą Neon PostgreSQL oraz aplikacją Next.js.

## Uruchomienie lokalne

1. Zainstaluj Node.js (20.9 lub nowszy) i `pnpm`.
2. W terminalu VS Code przejdź do katalogu `studio-tracker`.
3. Uruchom `pnpm install`.
4. Skopiuj `.env.example` do `.env.local` i uzupełnij `DATABASE_URL`, `APP_PASSWORD` oraz `SESSION_SECRET`.
5. Uruchom `pnpm dev` i otwórz `http://localhost:3000`.

W PowerShell wygeneruj sekret sesji poleceniem: `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`.

## Neon

Utwórz projekt w konsoli Neon i skopiuj connection string z przycisku **Connect**. Wklej go jako `DATABASE_URL` w `.env.local`. Tabela stanu tworzy się automatycznie przy pierwszym połączeniu aplikacji.

## Vercel

Po umieszczeniu projektu w repozytorium GitHub zaimportuj je w Vercel. W **Settings → Environment Variables** dodaj te same trzy zmienne (`DATABASE_URL`, `APP_PASSWORD`, `SESSION_SECRET`), a następnie uruchom ponowne wdrożenie.
