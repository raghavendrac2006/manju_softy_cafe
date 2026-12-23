# Little Shop Desk

Build a mobile-first billing app for small local shops (barber shop, restaurant, snacks or ice cream store). The app is in English only for now.

Design: clean white theme, large friendly icons and big touch targets (at least 56px), large readable text, simple rounded cards, lots of spacing. Avoid clutter and generic-looking templates.

Day 1 scope:
1. Home screen with three large icon tiles: "Barber Shop", "Restaurant", and "Snacks & Ice Cream". Tapping a tile opens that shop type.
2. Shop setup screen (shown the first time a shop type is chosen): fields for Shop Name and UPI ID, plus a Save button. Save the values in app state so they can be reused.
3. Define three shop templates as data (not hardcoded in components), each with a name, an icon, and a default list of items with prices. Barber: Haircut, Beard Trim, Shave, Hair Wash. Restaurant: Veg Thali, Chicken Biryani, Masala Dosa, Tea, Cold Drink. Snacks & Ice Cream: Samosa, Chips Packet, Vanilla Cone, Chocolate Cone, Cold Drink.
4. A simple bottom or top navigation so the user can go back to Home from any screen.

Do not build billing, QR codes, or payments yet. Keep the code clean and easy to extend, and make the templates easy to edit later.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/efa7d33c-c2a7-4aea-b2f8-26aae9075226).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
