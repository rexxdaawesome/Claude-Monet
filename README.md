# Claude Monet

Ask Claude Code for a picture and watch it appear in the conversation: a card of drifting dots that grow into the finished image, in the same place.

An unofficial fan project, not made by Anthropic.

## How the pictures are made

No image model and no API key. The Claude model your session uses draws the picture as SVG. A finishing step then paints thousands of fine strokes (brushwork, fur, grass) that follow the drawing, and saves a PNG. Pictures look like illustrations, not photos. Each one uses some of your Claude usage.

Pictures are saved in `~/.claude/monet/images/` and never overwrite each other.

## Try it

Needs Claude Code 2.1.337 or later. From a copy of this repository:

    claude --plugin-dir .

Then ask: "make me an image of a fox in the snow", and after that, "make it night time".

The finishing step uses Node or Bun if you have either. Without them it still works, at a smaller size.

## Status

Works: new pictures, edits of the last one, three shapes, plain error messages. Still to come: Open, Save as, Try again and Edit buttons, and the `/monet` command.
