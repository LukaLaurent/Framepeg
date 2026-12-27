# Framepeg

Made by **NovaFox**.

Clips and tutorials with every key moment one click away.

**See it now: [framepeg.novafox.fr](https://framepeg.novafox.fr)**

## What it does

- **Moments and segments**: mark one instant or a whole passage, and place its button anywhere in the description with `#Name#`. Text between double stars is bold.
- **Speed slider**: from a quarter of the speed to twice as fast, with steps, loop and full screen.
- **Only the useful part**: show a few seconds of a long video, zoomed on one area.
- **Tags and search**: combine several tags to find the right clip.
- **Clip picture**: pick an image from the video or use your own.
- **Export and import**: save a clip as a file and create it again anywhere.
- English or Français, Light, System or Dark theme.

Videos are YouTube links or video files hosted elsewhere, such as GitHub. One admin password protects adding and editing; watching needs no account.

## Run it

You need [Node.js](https://nodejs.org) 20 or later. On Windows, open `Framepeg.cmd`. Anywhere else:

```
node app/server/main.js
```

Then open `http://localhost:5320` and choose the admin password. On a server, choose it with `node app/tools/password.js`.

Clips are kept in `data`, logs in `logs`. Set `FRAMEPEG_HOME` and `FRAMEPEG_PORT` to change the folder or the port.
