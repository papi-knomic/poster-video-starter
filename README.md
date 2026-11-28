# Poster video starter, by Posta

Make a short promo video for your product by describing it to an AI coding assistant. No video editor needed.

You get a vertical (9:16) and a square (1:1) MP4, each with original music, in the "poster" style: one claim per screen, flat colour, huge type, cuts on the beat.

<p align="center">
  <img src="docs/example.gif" alt="The example video: Posta's features, one per colour panel, in large type" width="420" />
</p>

<p align="center"><a href="docs/example.mp4">Watch it with the music</a></p>

This is the setup we use for [Posta](https://getposta.co)'s own launch videos. Posta is a social media scheduler: write a post once and send it to Instagram, Facebook, TikTok, LinkedIn, Threads, X, YouTube and Telegram. The example in this folder is a Posta video, so you can render it first to see what you'll get, then swap in your own product.

## What you need

- [Node.js](https://nodejs.org) 20 or newer.
- An AI coding assistant that can edit files and run commands. This folder includes a skill for [Claude Code](https://claude.com/claude-code); other assistants can read the same instructions from `.claude/skills/poster-video/SKILL.md`.

## Make your video

1. Download this folder and open a terminal in it.
2. Run `npm install`. The first render also downloads a small copy of Chrome, which takes a few minutes.
3. Run `npm run render` to make the example video and check everything works.
4. Put your logo in the `public` folder.
5. Open your AI assistant in this folder and paste the prompt below, filled in.

```
Use the poster-video skill to make a promo video.

Product: <name>. <What it does in one line>. It's for <who>.
Say these things, one per panel:
- <claim>
- <claim>
- <claim>
- <claim>
- <claim>
Price: <from how much>. Website: <address>.
Brand colours: <hex codes>. Logo: public/<file name>.
Not released yet: <anything planned but not live, or "nothing">.
```

6. Watch the two files in the `out` folder with the sound on, then tell the assistant what to change. Expect two or three rounds: the first cut is rarely the one you post.

## Then post it

You now have a vertical and a square video. [Posta](https://getposta.co) schedules them to all your channels from one place, with a caption adjusted for each one. Plans are in naira and there is a free trial.

## Do it by hand

Everything the video says is in `film.json`. Edit it, then:

| Command | What it does |
| --- | --- |
| `npm run stills` | Writes one picture per panel to `out/stills`, so you can check the layout quickly. |
| `npm run render` | Writes the two videos, with music, to `out`. |
| `npm run studio` | Opens a preview you can scrub through in the browser. |

## Good to know

- **The music is original.** A script writes it to fit your video's length, so there is nothing to license and nothing for Instagram or TikTok to mute.
- **Check the facts on screen.** The assistant writes what you tell it. Anything not live yet should carry a "Soon" label.
- **Remotion's licence:** this project uses [Remotion](https://www.remotion.dev), which is free for individuals and for companies of up to three people. Larger companies need a paid Remotion licence.

## Licence

The code in this folder is MIT licensed. See `LICENSE`.
