# Room Escape Minigame

**English** | [한국어](README.ko.md)

Eight small rooms, each with one easy thing to do and a screen that gets in the way. One has an OK button that runs from your mouse. Another has switches that won't tell you whether they are on. Get out of a room and its light goes off in the building.

It takes a few minutes. The game opens in English, and the **English / 한국어** button at the top changes the language at any point without losing your place.

![Start screen](images/start.png)

| Room 1 | Room 6 | Room 7 |
|---|---|---|
| ![A button with legs](images/room-1.png) | ![A room with four switches](images/room-6.png) | ![A luggage counter](images/room-7.png) |

## Play

**[Play in your browser](https://electronicguy97.github.io/room-escape-minigame/)**

To keep a copy:

1. Open [room-escape-minigame.html](room-escape-minigame.html) and press **Download raw file**.
2. Double-click the downloaded file. It opens in your browser.

That one file is the whole game. There is nothing to install and it works offline. Mouse, touch and keyboard all work. If you get stuck, each room has two hints and then the answer. Your choice of language is remembered, and loading the page again goes on in the room you were in, from its start, until you close the tab.

## Change it

Open `index.html` to run the game from the source files.

- `rooms/`: one file per room, with its text
- `hints.js`: the hints (these give the answers away)
- `shell.js`, `style.css`: everything around the rooms
- `lang.js`: the choice of language
- `art/src/`: Python scripts that draw the pictures into `art/art.js`. The signs in the pictures are drawn once in each language.

Every text is a pair, `{ en: '...', ko: '...' }`. The tests fail if one side is missing.

`node build.mjs` packs everything into `room-escape-minigame.html` again.

## Test it

You need Node.js 22 or later and Chrome or Edge on Windows. The browser runs without a window.

```
node tests/run.mjs             # the source files, in both languages
node tests/run.mjs --packed    # the packed file
node tests/run.mjs runaway     # one room
node tests/run.mjs --lang ko   # one language
node tests/run.mjs --name away # tests whose name matches (a regular expression)
```

The tests run in Chrome or Edge. Rooms 1 to 7 were also played through once in Firefox and in WebKit, the engine behind Safari, on a Windows PC, at phone sizes with imitated touch. The game has not been tried on a real phone or with a real screen reader.

## Credits and license

The game was made with AI bots. The names on the last screen are the bots that made each room.

- Code: [MIT](LICENSE)
- Pictures: drawn for this game by the scripts in `art/src/`, also under MIT
- Font: [Galmuri](https://github.com/quiple/galmuri) by Lee Minseo, under the [SIL Open Font License 1.1](art/Galmuri-LICENSE.txt)
