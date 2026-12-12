# Yey or Ney

Îți spune dacă un concert sau un festival din România merită, în funcție de muzica pe care o asculți.

## Pornire

Ai nevoie de Node.js 22.12 sau mai nou.

```sh
npm install
npm start        # http://localhost:4200
npm test         # matching, program personal, calendar, API
npm run lint
npm run build && npm run serve:ssr   # varianta de producție, http://localhost:4000
```

## Cum e organizat

| Folder | Ce conține |
| --- | --- |
| `src/styles/tokens.css` | Design tokens, singura sursă de culori și spații |
| `src/domain` | Logica pură: matching, program fără suprapuneri, calendar |
| `src/data` | Catalogul de artiști, evenimentele și fanii demo |
| `src/server`, `src/server.ts` | API-ul Express; singurul cod care citește datele |
| `src/app` | Aplicația Angular; vorbește doar cu `/api` (verificat de ESLint) |

## Cum se calculează scorul

Fiecare artist primește cel mai puternic dintre trei semnale: îl asculți deja (70–100), seamănă cu un
artist pe care îl asculți (45–80) sau cântă genurile tale (0–60). Scorul evenimentului pune accent pe
artiștii care ți se potrivesc cel mai bine. De la 70 este **Yey**, de la 40 **Maybe**, sub 40 **Ney**.

## Date

Festivalurile reale conțin doar ce era public la data din `checkedAt`; line-up-urile sunt parțiale.
Evenimentele marcate „demo”, cluburile, artiștii lor și fanii sunt inventați. Proiectul nu este afiliat
cu niciun festival. Hărțile folosesc date © contribuitorii OpenStreetMap.

Secretele stau doar în `.env.local`, care nu ajunge în Git.
