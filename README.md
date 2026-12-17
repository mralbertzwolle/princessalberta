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

## Spotify

| Waar | Link |
|---|---|
| Artiest (hero en footer) | https://open.spotify.com/artist/39BL9Dyf5t7r3WMNzhSToB |
| Album *Liever een poes dan een kater* | https://open.spotify.com/album/2n3op654qBStRhDyao2nnY |
| Album *Slop Grenade* | https://open.spotify.com/album/7LBckxcVu4q8JlogLNyfd3 |

Per single staat een album-embed (`iframe`, 352 px) in de kaart, met daaronder de eigen mp3/m4a
als directe speler voor wie geen Spotify-login heeft.

## Contactformulier

Het formulier gebruikt Netlify Forms (`data-netlify="true"`), dus inzendingen verschijnen in het
Netlify-dashboard onder *Forms* en kunnen per e-mail worden doorgestuurd via
*Forms → contact → Notifications*. Er is geen backend of database nodig.

## Lokaal bekijken

```bash
python3 -m http.server 8080
```

Open daarna <http://localhost:8080>.
