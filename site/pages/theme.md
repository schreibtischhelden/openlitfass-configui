# Colours and logo

File `site/css/theme.css`

Choose the colours of your instance for light and dark mode. The preview and
the contrast follow every change. A field you leave empty keeps the default
colour of openLitfass, shown in grey, and is not written.

The result is `site/css/theme.css`. Your own rules in that file stay as they
are; the colours go into a marked block at its end. The names of the colours
are those of openLitfass 0.16.0; older versions do not know all of them. For
an instance that keeps an older format, this page only shows the colours.
The colour of the browser's address bar and of the app icon is set
separately, as *Theme colour* in [Name and settings](?page=instance).

<div data-cfg-theme-bar></div>

## Colours

Write a colour as `#2F3E4E` or `rgb(47 62 78 / 0.5)`, or use the picker. A
dark field without a value of its own follows the light one, unless
openLitfass has a separate default for dark mode.

<div data-cfg-theme></div>

## Contrast

The Web Content Accessibility Guidelines (WCAG 2.2, level AA) ask for 4.5:1
for text, and 3:1 for controls and symbols. A pair below that is hard to read for some
visitors. You can keep it all the same.

<div data-cfg-theme-contrast></div>

<div data-cfg-theme-output></div>
