/**
 * A creature is drawn from the picture of its parent, and that one from its own parent: a copy of a copy.
 *
 * By the fourth generation the flat colours were mottled, by the ninth the eyes were smudged and the outlines broken, and "exactly
 * the same surface finish" asked for more of it. So the model is told what is damage, and shown an early drawing that has none.
 */
export function cleanCopySections(hasLineReference: boolean): readonly string[] {
    return [
        'CLEAN DRAWING',
        [
            'The source image may carry damage from being copied many times: mottled or blotchy colour inside areas that should be flat, smudged eyes, broken, jagged or doubled outlines, specks along the edge. That is not part of the creature nor of its style. Redraw every area clean: crisp unbroken dark outlines, flat even tones with sharp borders, clear eyes with one clean highlight.',
            ...(hasLineReference
                ? [
                      'Two images are supplied. The FIRST is the source image: the creature to edit, and the only truth for its anatomy, pose, proportions, colours and markings. The SECOND is an early ancestor of it, supplied only to show how clean the lines, the flat tones and the eyes have to be. Take no shape, body part, size, pose or marking from the second image, and never draw two creatures.',
                  ]
                : []),
        ].join('\n\n'),
    ]
}
