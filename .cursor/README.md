# Cursor — ustawienia zespołu (gra terenowa)

Reguły w `.cursor/rules/*.mdc` ładują się automatycznie po otwarciu repo w **Cursor** (wymaga współdzielonego commita w git).

## Co tu jest

| Plik | Kiedy działa |
|------|----------------|
| `git-commity.mdc` | Zawsze — commity, push, bezpieczeństwo gita |
| `github-pull-requesty.mdc` | Zawsze — PR przez `gh`, opisy, test plan |
| `monorepo-workflow.mdc` | Zawsze — API/admin/mobile, OpenAPI, CI lokalnie |

## Dla nowych osób

1. Sklonuj repo, otwórz folder w Cursor.
2. Upewnij się, że w **Cursor Settings → Rules** widać reguły projektu (Project Rules).
3. Do PRów zainstaluj [GitHub CLI](https://cli.github.com/) i `gh auth login`.
4. Szczegóły stacku: korzeniowy `README.md`, mobile: `mobile/AGENTS.md`.

## Własne reguły użytkownika

Osobiste preferencje (poza repo) można dodać w **Cursor → User Rules** — nie nadpisują plików z `.cursor/rules/` w repozytorium.