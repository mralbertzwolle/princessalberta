# Princess Alberta — website

Statische site voor Princess Alberta: twee singles, de feestteaser en een contactformulier.
Geen build, geen framework: HTML, CSS en een beetje JS. Netlify publish-dir is de repo-root.

## Structuur

| Bestand | Wat |
|---|---|
| `index.html` | Homepage: hero, twee singles met Spotify-knop en speler, video, contactformulier |
| `stijlbibliotheek.html` | Beeldstijl, kleuren en voorbeelden |
| `bedankt.html` | Bevestiging na het contactformulier |
| `styles.css` | Alle styling |
| `app.js` | Kleurcodes kopiëren en één speler tegelijk |
| `netlify.toml` | Publish-dir en headers |
| `assets/` | Hoezen, portret, audio en video |

## Spotify-links aanpassen

De twee `Luister op Spotify`-knoppen (`index.html`, zoek op `open.spotify.com/search`) staan nu op
een Spotify-zoeklink. Vervang ze door de track-URL's van de artiest, bijvoorbeeld
`https://open.spotify.com/track/<id>` of `https://open.spotify.com/artist/<id>`.

## Contactformulier

Het formulier gebruikt Netlify Forms (`data-netlify="true"`), dus inzendingen verschijnen in het
Netlify-dashboard onder *Forms* en kunnen per e-mail worden doorgestuurd via
*Forms → contact → Notifications*. Er is geen backend of database nodig.

## Lokaal bekijken

```bash
python3 -m http.server 8080
```

Open daarna <http://localhost:8080>.
