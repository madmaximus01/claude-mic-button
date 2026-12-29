# Mic button for Claude

**Mute and unmute your microphone in Claude's voice call with `Alt` + `~`.** For Windows 64-bit.

![The words at the top of the screen and the dot by the clock: green for on, red for off](popup.png)

**[Download mic-button.mcpb](https://github.com/madmaximus01/claude-mic-button/releases/latest/download/mic-button.mcpb)**, then follow the [steps below](#install). It takes about a minute.

## Why

Claude's voice call has a mute button, but you have to switch to the Claude window to click it. With this you stay in your game or your work and press `Alt` + `~`. Only Claude stops hearing you: Discord, Teams and everything else carry on as before.

## Features

- **One shortcut everywhere:** `Alt` + the key left of `1` (`` ` `` or `~` on most keyboards)
- **You see it:** CLAUDE MIC ON or CLAUDE MIC OFF at the top of your main screen, for about a second
- **You hear it:** a short rising sound for on, a falling one for off
- **A dot by the clock:** green is on, red is off, grey is no call. Click it to mute or unmute
- **It speaks your language:** the words on screen follow the language Windows is set to, 24 so far, and English for any other. Claude itself can be in any language it offers
- **Your game stays in front:** if Claude's window pops up when its button is pressed, your program is put back at once
- **No program of its own:** it runs inside Claude. Switch the extension off and the key is gone

## Requirements

- Windows 10 or 11, 64-bit (tested on Windows 11)
- The [Claude desktop app](https://claude.com/download), in any language

## Install

1. **Download** [mic-button.mcpb](https://github.com/madmaximus01/claude-mic-button/releases/latest/download/mic-button.mcpb). It lands in your Downloads folder. Don't double-click it, Windows doesn't know what to do with it.
2. In the Claude desktop app, open **Settings**, then **Desktop app**, then **Extensions** (press **Manage** beside it).
3. Open your Downloads folder next to the Claude window.
4. **Drag `mic-button.mcpb` into the space underneath Advanced settings**, where it says "Drag .MCPB or .DXT files here to install".
5. Press **Install**.
6. Start a voice call with Claude and press `Alt` + `~`. You should see CLAUDE MIC OFF at the top of your screen. Press it again to turn the mic back on.

Can't drag it? Open **Advanced settings** there, press **Install Extension...** and pick the file.

To update, do the same with the newer file. To remove it, uninstall it in the same place.

## Use

| You want to | Do this |
|---|---|
| Mute or unmute | Press `Alt` + `~`, or click the dot by the clock |
| See whether you are muted | Look at the dot: green on, red off, grey no call |
| Use `Alt` + `~` for something else for a while | Switch the extension off in Settings, Desktop app, Extensions. Switch it on there again when you want it back |

The key does something only while a voice call is open.

## If it doesn't work

| What you see | Why, and what to do |
|---|---|
| "No Claude call open" | Start a voice call first |
| Nothing at all | Another program may already use `Alt` + `~`. The extension takes the key as soon as it is free. To check, type to Claude in the chat: "is the mic button on?" |
| No dot by the clock | Windows may have put it behind the small arrow beside the clock. Drag it out from there |
| The sound plays, but no words show | Some games in exclusive full screen cover everything. Use borderless or windowed full screen |
| It stopped after a Claude update | The button in Claude may have changed. Please open an issue with your Claude version |

## How it works

Claude starts `server.js` with its own copy of Node, as it does for every extension. That starts `key.js`, which

1. asks Windows for the hotkey (`RegisterHotKey`),
2. finds the microphone button of Claude's voice call, whatever language Claude is in, through UI Automation, the part of Windows that screen readers use, and presses it,
3. shows the result, plays the sound and puts your program back in front.

It never touches your microphone or Windows' own sound settings.

Claude also gets three small tools, so you can ask for things in words:

| Tool | What it does |
|---|---|
| `mic_key_on` | Turns the key on |
| `mic_key_off` | Turns the key off |
| `mic_key_status` | Says whether the key is on and whether you are muted |

## Privacy

It doesn't record or listen to anything, and it sends nothing over the internet. It keeps a small `log.txt` in its own folder on your PC: the time of each press, whether the mic went on or off, and the name of the program that was in front. The file starts afresh when it gets big.

## Build it yourself

You need [Node.js](https://nodejs.org) and Python 3 with Pillow.

```
npm install
pip install pillow
python make.py
```

This makes `mic-button.mcpb`. `node test.js` and `node test_languages.js` test it; switch the installed extension off first, because only one can hold the key.

| File | What it is |
|---|---|
| `key.js` | The key, the button, the words on screen and the dot |
| `server.js` | The connection to Claude and the three tools |
| `manifest.json` | What Claude reads when it installs the extension |
| `words.js` | The words in every language. A new one is one line, corrections are welcome |
| `make.py` | Packs the extension |
| `test.js`, `test_languages.js` | The tests |

## Licence

[MIT](LICENSE). The download contains [koffi](https://koffi.dev), also MIT, which lets the script talk to Windows.

Made with the help of Claude. Not made or endorsed by Anthropic; "Claude" is a trademark of Anthropic.
