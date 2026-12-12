# Yey or Ney

Îți spune dacă un concert sau un festival din România merită, în funcție de muzica pe care o asculți.

**Demo live:** https://yey-or-ney--yeyney.europe-west4.hosted.app/

## Pornire

Ai nevoie de Node.js 22.22.3, 24.15 sau 26, ori mai nou.

```sh
npm install
npm start        # http://localhost:4200
npm test         # matching, program personal, calendar, API
npm run lint
npm run build && npm run serve:ssr   # varianta de producție, http://127.0.0.1:4000
```

## Conturi

Fără chei, aplicația merge cu fanii demo. Ca să încerci conturile fără Firebase, pune `LOCAL_ACCOUNTS=1`
în `.env.local`: primești un cont de test, ținut în memorie până la oprirea serverului. Pentru Google și
Spotify completează cheile descrise în `.env.example`.

Autentificarea are loc integral pe server, iar browserul primește doar un cookie `httpOnly`. La
autentificare folosim numai identitatea. Istoricul Google Takeout este citit în browser; serverul primește doar
numărul de redări pe artist. „Conectează Spotify” și „Conectează YouTube”
citesc o singură dată topurile, respectiv abonamentele și aprecierile, bifează artiștii în chestionar și nu
salvează nici tokenul, nici datele primite. Cât timp aplicația Spotify e în modul de dezvoltare, merg doar
conturile adăugate la „User Management”. Profilul este privat până când îl publici.

## Bilete

Se vând doar bilete la evenimentele inventate. Fără `STRIPE_SECRET_KEY` rămâne plata fictivă; cu o cheie
`sk_test_` apare și Stripe Checkout (card de test 4242 4242 4242 4242). Cheile live sunt refuzate la pornire.

Stocul, rezervările de 10 minute, sala de așteptare și codurile promo ale unui eveniment stau într-un singur
document, schimbat doar în tranzacții (`src/domain/sales.ts`), deci nu se pot vinde mai multe bilete decât există.
Când rezervarea expiră, sesiunea Stripe este închisă întâi și abia apoi se eliberează locurile.

## Feed

Postări și recenzii cu stele (1–5) și poze, aprecieri, comentarii și notificări. Poți posta și comenta doar la
evenimentele pentru care ai bilet plătit: serverul verifică în comenzi, nu se bazează pe browser. Stelele se dau
după ce a început evenimentul. Primești puncte pentru profil (poză, artiști, oraș, profil public) și pentru prima
recenzie la fiecare eveniment, iar pe puncte iei coduri `PCT-…`: personale, de o singură folosință, valabile la
orice eveniment cu bilete. Fără conturi, feed-ul arată doar postările demo.

## Cum e organizat

| Folder | Ce conține |
| --- | --- |
| `src/styles/tokens.css` | Design tokens, singura sursă de culori și spații (designul vine din proto.gono.ro) |
| `src/domain` | Logica pură: matching, program fără suprapuneri, calendar |
| `src/data` | Catalogul de artiști, evenimentele și fanii demo |
| `public/artists` | Pozele artiștilor, din Wikimedia Commons; autorii și licențele sunt în `src/data/artist-photos.ts` |
| `public/fans` | Portretele fanilor demo și ale influencerilor inventați, de pe Unsplash; autorii sunt în `src/data/fan-photos.ts` |
| `src/server`, `src/server.ts` | API-ul Express; singurul cod care citește datele |
| `src/app` | Aplicația Angular; vorbește doar cu `/api` (verificat de ESLint) |

## Cum se calculează scorul

Fiecare artist primește cel mai puternic dintre trei semnale: îl asculți deja (70–100), seamănă cu un
artist pe care îl asculți (45–80) sau cântă genurile tale (0–60). Scorul evenimentului pune accent pe
artiștii care ți se potrivesc cel mai bine. De la 70 este **Yey**, de la 40 **Maybe**, sub 40 **Ney**.

În **Grupuri**, scorul grupului = 60% media scorurilor individuale + 40% scorul celui mai puțin mulțumit,
ca nimeni să nu fie nevoit să meargă la un eveniment care nu îi place. Prietenii intră cu un cod sau cu
linkul de invitație. Butonul „Prieteni demo” adaugă fanii demo în grup, ca să-l poți încerca singur.

Un grup e **privat** (se intră cu codul) sau **public** (apare în listă și poate intra oricine). Într-un grup
public nu se văd scorurile pe om, iar membrii cu profil privat sunt doar numărați. Grupurile influencerilor din
`src/data/influencer-groups.ts` sunt demonstrative: persoanele, membrii și postările sunt inventate.

## Date

Festivalurile reale conțin doar ce era public la data din `checkedAt`; line-up-urile sunt parțiale.
Evenimentele marcate „demo”, cluburile, artiștii lor și fanii sunt inventați. Proiectul nu este afiliat
cu niciun festival. Hărțile folosesc date © contribuitorii OpenStreetMap.

Secretele stau doar în `.env.local`, care nu ajunge în Git.
