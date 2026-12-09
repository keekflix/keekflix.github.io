# Keekflix app downloads

A Brazilian Portuguese landing page for the Keekflix Android, Android TV, and Amazon Fire TV apps. The site is static and uses the Keekflix brand, palette, and Geist font.

## Local preview

With the Torflix checkout next to this repository, run the following from this directory.

~~~powershell
node scripts/stage-downloads.mjs
python -m http.server 8000 --bind 127.0.0.1 --directory .preview
~~~

Open [the local preview](http://127.0.0.1:8000/). You can pass a different app-downloads directory as the first argument to the staging script. The script reads Torflix's manifest, copies all three installers, and verifies their sizes and SHA-256 hashes. Both the staging directory and the APKs are ignored by Git.

## Publish on GitHub Pages

The Pages repository is [keekflix/keekflix.github.io](https://github.com/keekflix/keekflix.github.io). Sign in as the owner of the **keekflix** GitHub account to create it as a public repository. Push the **main** branch to it.

In **Settings → Pages**, choose **Deploy from a branch**, then **main** and **/ (root)**. Check [keekflix.github.io](https://keekflix.github.io/). An empty **downloads.json** shows all three device options with their availability status.

## Add app downloads

When the installers are ready for release, publish them as GitHub release assets and update the catalog.

1. Stage the intended installers using the script above. Existing Torflix previews are configured for the installation that built them. Select the installers for the installation this site will serve.
2. Create a GitHub prerelease tagged **v&lt;version&gt;** using the version printed by staging. Upload **keekflix-android.apk**, **keekflix-android-tv.apk**, and **keekflix-fire-tv.apk** from **.preview/app-downloads/v&lt;version&gt;/**. If the versions differ, use the version and tag from each asset's folder. Preserve the filenames.
3. Confirm that the release asset URLs from **.preview/github-downloads.json** are accessible without signing in. Copy that file over **downloads.json**, commit it, and push.
4. Once GitHub Pages has redeployed, download each APK from the site and compare its SHA-256 with the catalog.

For a new app version, repeat the release and catalog steps. The catalog exposes the version, size, and hash for each installer.

## Artwork

The hero uses cropped frames from [Sintel](https://download.blender.org/durian/trailer/sintel_trailer-1080p.mp4), [Big Buck Bunny](https://media.w3.org/2010/05/bunny/trailer.mp4), and [Tears of Steel](https://download.blender.org/demo/movies/ToS/tears_of_steel_720p.mov) by the Blender Foundation under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
