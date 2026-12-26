<img src="web/icon-192.png" width="96" alt="">

# FilePlease

Combine, convert, shrink and rename images and PDFs in one go, in your browser. English and Indonesian.

Nothing is uploaded: the page is blocked from opening any outgoing connection (`connect-src 'none'`).

## Use it

It works without an internet connection, in three ways:

- **Android app:** install [`FilePlease.apk`](dist/FilePlease.apk) (Android 10 or newer). It asks for no permissions, not even internet, and saves to Downloads.
- **One file, for computers:** copy [`FilePlease.html`](dist/FilePlease.html) to a device and open it in a browser. Everything is inside.
- **Installable app:** put the `web/` folder on any HTTPS host and open it once. After that it works offline, and the browser can add it to the home screen. iPhone needs this one, because its file viewer does not run pages.

1. Choose JPG, PNG, WebP or PDF files and put them in order.
2. Pick a format, a size limit and a new name. All of them can be used together.
3. Press Start and download the result. Your original files are never changed.

## Not supported yet

- Shrinking an existing PDF. Only images are shrunk.
- PDF to images, PDF to Word, and HEIC photos.
- Keeping bookmarks and form fields when PDFs are combined.
- Photos above 16 megapixels are scaled down to 16 when they are converted.

## Contribute

- `web/i18n.js`: all texts. To add a language, copy one block, translate it, and add it to the menu in `index.html`.
- `web/options.js`: turns the chosen options into a plan.
- `web/process.js`: carries out the plan.
- `web/app.js`: the page.
- `web/sw.js`: keeps the installable app on the device.
- `web/vendor/`: [pdf-lib](https://github.com/Hopding/pdf-lib) 1.17.1 (MIT).

After any change in `web/`, run `node build.mjs`, then `node --test`. The build writes `dist/FilePlease.html` and the version that makes installed copies update.

### Android app

`android/` wraps the same page in a small app, without Gradle. You need a JDK (17 or newer), Android build-tools 36.0.0 and platform android-36. Set `JAVA_HOME`, `ANDROID_HOME` and `KEY_DIR`, then run `node android/build.mjs`.

`KEY_DIR` is a folder outside this repository with `fileplease.jks` and `password.txt`. Never commit them: whoever has the key can publish updates as you.

## Bahasa Indonesia

Gabung, ubah format, kecilkan, dan ganti nama gambar serta PDF sekaligus di browser. File tidak diunggah ke mana pun. Di Android, pasang `FilePlease.apk`. Di komputer, buka `dist/FilePlease.html`. Keduanya jalan tanpa internet. Pilih file, tentukan pilihannya, lalu tekan Mulai. Bahasa bisa diganti di kanan atas.

## License

MIT
