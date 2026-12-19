# Product

## What it is

Marea Playa Venao: towed water rides from the beach at Playa Venao, Los Santos,
Panama. Three rides: banana boat, tube, wakeboard (lessons and free riding).

## Who it is for

Travellers and surfers staying at Playa Venao, families and groups of friends,
mostly on a phone. Hebrew first, then English and Spanish.

## The one action

"Book a ride" (הזמינו סיבוב, Reserva tu paseo), the same label everywhere. The
form collects ride, day, time, number of riders and a name, writes a WhatsApp
message in the visitor's language and opens the chat. Nothing is sent to a
server and nothing personal goes into the page's address.

## The one belief

"This is the most fun hour I can have at Venao, and booking it takes one message."

## Stack

Static HTML, CSS and JavaScript built by `build.py` (Python standard library)
from `content/*.json`. No framework, no tracking, no server code. The scroll
devices come from the scroll-craft engine in `site/sc/`, unchanged; the page's
own behaviour is in `site/venao.js`.

## Facts still to confirm with the owner

- WhatsApp number and email (stand-ins now).
- Prices: banana $15 a rider, whole banana $75, tube $25, wakeboard lesson $70,
  30 minutes $50, 60 minutes $90 (assumed).
- Hours every day 9:00 to 17:00, life jackets included, tip-over only on request
  (assumed).
- The owner's own photographs and video of the rides, to replace the stand-ins.
- The domain and hosting (`site_url`).
