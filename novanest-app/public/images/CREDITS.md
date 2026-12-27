# Image credits

All images are from Unsplash under the Unsplash License (free for commercial use, no attribution required):
https://unsplash.com/license

| File | Used on | Photographer | Source |
|---|---|---|---|
| login.jpg | /login | Jared Rice | https://unsplash.com/photos/NTyBbu66_SI |
| register.jpg | /register | Margaret Young | https://unsplash.com/photos/y1kSml9RFoU |
| hero.jpg | / (landing) hero | Jonathan Borba | https://unsplash.com/photos/lrQPTQs7nQQ |
| training.jpg | /dashboard 今日訓練、/story | John Arano | https://unsplash.com/photos/h4i9G-de7Po |
| nutrition.jpg | /dashboard 今日營養 | Anna Pelzer | https://unsplash.com/photos/IGfIGP5ONV0 |
| body.jpg | /dashboard 體態紀錄 | Dane Wetton | https://unsplash.com/photos/AkSJQnem75Y |
| meditation.jpg | /training/sports 冥想教練 | not recorded | https://images.unsplash.com/photo-1508672019048-805c876b67e2 |

## Dashboard weekday covers

`public/images/covers/{mon…sun}.jpg` rotate on /dashboard by weekday (Taiwan time), one sport per day.
All are free Unsplash photos under the Unsplash License, taken from the images.unsplash.com CDN, which serves
free photos (Unsplash+ photos are served from plus.unsplash.com instead). unsplash.com pages could not be opened
from the build environment, so the photographers are not recorded; the source URL identifies each photo.

| File | Subject | Source |
|---|---|---|
| mon.jpg | Barbell lift | https://images.unsplash.com/photo-1517836357463-d25dfeac3438 |
| tue.jpg | Running at sunrise | https://images.unsplash.com/photo-1552674605-db6ffd4facb5 |
| wed.jpg | Yoga at sunset | https://images.unsplash.com/photo-1544367567-0f2fcb009e0b |
| thu.jpg | Barbell training | https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5 |
| fri.jpg | Boxing pad work | https://images.unsplash.com/photo-1517438322307-e67111335449 |
| sat.jpg | Skateboarding | https://images.unsplash.com/photo-1520045892732-304bc3ac5d8e |
| sun.jpg | Swimming | https://images.unsplash.com/photo-1530549387789-4c1017266635 |

## Muscle diagram

The male/female muscle diagrams on /training/log come from the npm package
[react-muscle-highlighter](https://github.com/soroojshehryar/react-muscle-highlighter) 1.2.0,
MIT License, Copyright (c) 2024 My Muscle Contributors. Free for commercial use;
the license text is in node_modules/react-muscle-highlighter/LICENSE.

## Exercise demonstrations

The start/finish photos in public/exercises/ (shown on /training) come from
[free-exercise-db](https://github.com/yuhonas/free-exercise-db), released under the
[Unlicense](https://github.com/yuhonas/free-exercise-db/blob/main/LICENSE.md) (public domain dedication).
The photos were resized and converted to WebP. The dataset does not document who originally took
the photos, so their provenance can't be verified; replace them if a rights holder raises a concern
or before relying on them commercially. The catalog is in src/lib/training/exercise-catalog.ts.
