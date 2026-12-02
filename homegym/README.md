# HomeGym Pro visual design system

Visual layer only. No app logic, backend or database. Pesa files are untouched.

- `index.html` gallery of 15 screens, `screens/` the screens, `css/` tokens and components
- `assets/` logos, app icons (iOS, Android adaptive), watermark, backgrounds, wallpaper, textures, nav icons, achievement badges, illustrations
- `shots/` rendered screenshots (390x844 at 2x)
- Rebuild: `python3 homegym/tools/build_assets.py && python3 homegym/tools/build_screens.py && node homegym/tools/render.js`

Known limits: athletes are stylised vector illustrations, not photography. Figures on screens are sample content for design review. No Expo/React Native app exists in this repository yet, so nothing is wired to a real app.
