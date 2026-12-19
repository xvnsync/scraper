# Scraper

Kumpulan scraper JavaScript CommonJS oleh **XvnSynC - t.me/luyatiem**.

## Files

- `templateviral.js` — Home dan search template dari Template Viral. Default `limit` adalah 10 dan mendukung limit lebih dari 10.
- `venice.js` — Chat Venice AI melalui API resmi Venice. Membutuhkan environment variable `VENICE_API_KEY`.

## Template Viral

```js
const templateViral = require("./templateviral");

(async () => {
    const home = await templateViral.home();
    console.log(JSON.stringify(home, null, 4));

    const home25 = await templateViral.home(25);
    console.log(JSON.stringify(home25, null, 4));

    const search = await templateViral.search("prst");
    console.log(JSON.stringify(search, null, 4));

    const search25 = await templateViral.search("prst", 25);
    console.log(JSON.stringify(search25, null, 4));
})();
```

Catatan:

- Home mendukung pagination untuk limit di atas 60.
- Search dari API Template Viral maksimum 60 item.
- Filter aplikasi tersedia melalui opsi `app: "capcut"` atau `app: "alight-motion"`.

## Venice AI

```js
const veniceChat = require("./venice");

(async () => {
    const result = await veniceChat("Halo, siapa kamu?");
    console.log(JSON.stringify(result, null, 4));
})();
```

Isi `VENICE_API_KEY` melalui environment variable. Jangan menulis API key langsung di dalam kode.

## Result Format

```json
{
    "creator": "XvnSynC - t.me/luyatiem",
    "status": true,
    "result": {}
}
```
