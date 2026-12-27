# Kestrel

The website for Kestrel, a video editor and colour grading app for Windows that you can run by asking Claude.

**[See it live](https://jonahgigi534-wq.github.io/kestrel/)**

This repository holds the website only. The app is coming to the Microsoft Store. Watch this repository to hear when it is out.

## How the page works

Plain HTML, CSS and JavaScript, with no build step and no libraries.

- The bird is drawn from 575 clips, one for each command in the app. They fly down and land on the tracks.
- The bar at the bottom is a timeline of the page. Drag the playhead to scrub.
- The comparison plays DaVinci Resolve's export and Kestrel's export of the same edit from one video file, so both sides always show the same frame. A small shader lays one over the other.
- If your system asks for reduced motion, every scene becomes a still section.

To run it locally, serve the folder with any web server and open `index.html` through it.

## Notes

Kestrel is an independent program. It is not made or endorsed by Blackmagic Design. DaVinci Resolve is a trademark of Blackmagic Design. Claude is a product of Anthropic. The Archivo typeface is under the SIL Open Font License.

When the Store page is live, put its link in `STORE_URL` at the top of `js/get.js` and raise the `?v=` number after `js/get.js` in the three HTML files. Every download button follows.
