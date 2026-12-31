<p align="center"><img src="images/hero.png" alt="Bottle Pet characters sitting on windows, walking on the Dock and falling through a desert sunset" width="100%"></p>

<h1 align="center">Bottle Pet</h1>

<p align="center"><b>There's a bottle in your menu bar. Something lives in it.</b><br>A little pet for your Mac, iPad and website.</p>

<p align="center">
  <a href="https://github.com/dojohnso/BottlePet-releases/releases/latest/download/BottlePet.dmg"><b>⬇&nbsp; Download for Mac</b></a><br>
  <sub>Free · macOS 13 or later · Apple silicon and Intel</sub><br><br>
  <a href="https://apps.apple.com/app/bottle-pet/id6851352373"><b>Get it for iPhone, iPad and Apple Watch</b></a> · <a href="https://bottlepet.app/embed/"><b>Put one on your website</b></a>
</p>

Click the bottle and your pet pours out, looks around, and gets on with its day. It strolls along your Dock, hops between your windows, sits down for a think, and falls asleep when it feels like it.

It never gets hungry, never gets sad that you were busy, and never sends you a notification. It's just nice to have around.

<p align="center"><img src="images/demo.gif" alt="The Genie pours out of the bottle, lands on the Dock, hops onto a window, dances with headphones on, cheers, and goes back into the bottle" width="800"></p>

## Meet the residents

| <img src="images/genie.png" width="190" alt="Genie, a teal smoke creature"> | <img src="images/nisse.png" width="190" alt="Nisse, a gnome with a tall red hat"> | <img src="images/orbit.png" width="190" alt="Orbit, a small blue planet with a ring"> | <img src="images/ember.png" width="190" alt="Ember, a small orange dragon"> |
| :---: | :---: | :---: | :---: |
| **Genie** | **Nisse** | **Orbit** | **Ember** |
| The original tenant. Mostly smoke, entirely friendly. | A house gnome of few words. *"Hmph. Hello."* | A very small planet with its own moon. | A baby dragon. Bites. Maybe. |

Each one has its own voice, its own moves and its own opinions about your files.

## Feed it a file

Drop a file on your pet and see what happens. Music gets the headphones out. Code gets the reading glasses. Nobody has ever finished the PDF.

<p align="center"><img src="images/reactions.png" alt="Five reactions: dancing to an mp3, reading code in glasses, puffing up from a zip, asleep after a PDF, and refusing an installer" width="100%"></p>

## It's also weirdly useful

Your pet will carry that file somewhere for you. Pick a favorite folder, another folder, or the Trash. Changed your mind? Undo is in the menu. Files are never overwritten or permanently deleted.

<p align="center"><img src="images/move.png" alt="An iguana holding a file next to a menu of folders to move it to" width="100%"></p>

## Make your own

Put a character together from 270 parts, or press Random until someone makes you laugh. No AI needed.

Or describe a creature and AI will draw it, give it a personality, and teach it to walk. When you love it, export it as a file and send it to a friend.

<p align="center"><img src="images/create.png" alt="Two characters made with AI: Herman the iguana and Grumblehum the mossy troll" width="100%"></p>

<p align="center"><sub>Herman and Grumblehum, both made with AI.</sub></p>

*Only the AI way needs [Claude Code](https://claude.com/product/claude-code) on your Mac, or your own Claude API key, which is billed to your account. Everything else works without either.*

## Or borrow someone else's

Characters made by people who use Bottle Pet live in the **[community gallery](https://dojohnso.github.io/BottlePet-releases/gallery/)**, where you can watch them move and give them a poke. Download one, double-click it, and it moves in. No AI needed.

<!-- community -->
<table><tr><td align="center" width="25%"><img src="docs/characters/dr-wren.png" width="150" alt=""><br><b>Dr Wren</b><br><sub>A helpful doctor, useful for healthcare websites<br>by dojohnso</sub></td><td align="center" width="25%"><img src="docs/characters/noofin.png" width="150" alt=""><br><b>Noofin</b><br><sub>A weird little guy<br>by dojohnso - via Character Builder in iOS </sub></td><td align="center" width="25%"><img src="docs/characters/murphy.png" width="150" alt=""><br><b>Murphy</b><br><sub>A cute puppy that loves to play games.<br>by dojohnso</sub></td><td align="center" width="25%"><img src="docs/characters/sudsworth.png" width="150" alt=""><br><b>Sudsworth</b><br><sub>A cute washing machine that loves bubbles.<br>by dojohnso</sub></td></tr></table>
<!-- /community -->

Made one you're proud of? In the app, choose **Character > Share with Community**.

## Good manners

- **Three energy levels.** *Chill* mostly naps. *Hang Out* potters about. *Bounce Around* does what it says.
- **Pick it up.** Pet it, poke it, carry it, throw it across the room. It lands on its feet, more or less.
- **All your screens.** It hops from one monitor to the next, and stays off any screen that's showing something full screen.
- **Out of the way.** Clicks go straight through to your apps, everywhere except on the pet itself.
- **Knows when to leave.** Step away for five minutes and it goes home. It comes back when you do.

<details>
<summary><b>For people who live in Terminal</b></summary>
<br>

Your pet can celebrate your builds, and be nice about the other ones:

```bash
npm run build && open -g bottlepet://pass || open -g bottlepet://fail
```

</details>

## Private by design

No account, no ads, no tracking. Bottle Pet goes online for two things only:

- **Once a day,** to ask GitHub whether there's a new version. You can turn that off.
- **When you make a character with AI,** to send your description and the character's code to Claude.

It sees where your windows are, so it can stand on them, but not what's in them. When you drop a file, it uses the name and never opens it.

## Install it

1. [Download Bottle Pet](https://github.com/dojohnso/BottlePet-releases/releases/latest/download/BottlePet.dmg) and open the disk image.
2. Drag Bottle Pet into Applications, then open it.
3. Look for the bottle in your menu bar. There's no Dock icon.
4. Right-click the bottle for characters, sizes and everything else.

To remove it, right-click the bottle, choose Quit, and drag the app to the Trash.

The app is signed and checked by Apple. New versions and what changed are on the [releases page](https://github.com/dojohnso/BottlePet-releases/releases). Found a bug? [Open an issue](https://github.com/dojohnso/BottlePet-releases/issues).
