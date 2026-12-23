# Train tracker

[Open the live site](https://shashank4066.github.io/train-tracker/)

Independent Indian rail timetable and train tracker. Unaffiliated with Google or Indian Railways. Select a train and its departure date at the origin. Check report times before relying on a position. Estimates may be delayed.

GitHub Pages serves this site from main. No emulator, server, or API key is required. The browser sends selected train numbers, dates and stations directly to [Loko](https://loko.devh.in/docs). A service worker caches the timetable for offline searches. Update Timetable checks for a newer published data.js file. The saved snapshot covers 13,699 routes. Live reports depend on connectivity and provider availability.

For local testing run `python3 -m http.server 8080 --bind 127.0.0.1` and open http://127.0.0.1:8080/.
