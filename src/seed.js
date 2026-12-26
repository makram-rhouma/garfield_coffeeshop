// Shown until Supabase answers. supabase/schema.sql inserts the same rows, then the admin owns them.
const m = (id, category, name, img, price, descr, badge = '') => ({ id, category, name, image: `/img/menu/${img}.webp`, price, descr, badge, available: true, sort: id });
export const SEED = {
  settings: {
    phone: '', whatsapp: '', email: '', address: '46 Approche Jaafer, Cebalat, Ariana 2081', open: '07:00', close: '01:30',
    instagram: 'https://www.instagram.com/garfield_coffeeshop', facebook: 'https://www.facebook.com/p/Garfield-Coffee-Shop-61593627887467/',
    google_url: 'https://www.google.com/maps/place/Garfield+Coffee+Shop/data=!4m2!3m1!1s0x0:0xa2290e3781241d58', map_query: '36.8960413,10.1811184',
    stamps_needed: '9', seats: '40', orders_open: '1', prices_final: '0',
  },
  menu_items: [
    m(1, 'hot', 'Espresso', 'espresso', 2.5, 'Court, intense, crema dorée'),
    m(2, 'hot', 'Cappuccino', 'cappuccino', 4.5, 'Espresso, lait mousseux, patte de chat'),
    m(3, 'hot', 'Café Latte', 'latte', 5, 'Doux et crémeux'),
    m(4, 'hot', 'Chocolat chaud', 'chocolat', 6, 'Chocolat noir et chantilly'),
    m(5, 'iced', 'Iced Latte', 'iced-latte', 6.5, 'Espresso versé sur lait froid', 'top'),
    m(6, 'iced', 'Iced Caramel', 'iced-caramel', 7.5, 'Caramel, espresso, chantilly', 'top'),
    m(7, 'iced', 'Iced Americano', 'iced-americano', 5, 'Double espresso, glaçons'),
    m(8, 'iced', 'Iced Mocha', 'iced-mocha', 7.5, 'Chocolat, espresso, chantilly'),
    m(9, 'matcha', 'Matcha Latte', 'matcha', 7, 'Matcha fouetté, lait chaud'),
    m(10, 'matcha', 'Iced Matcha', 'iced-matcha', 7.5, 'Matcha sur lait froid', 'top'),
    m(11, 'matcha', 'Matcha Fraise', 'matcha-fraise', 8.5, 'Purée de fraise, lait, matcha', 'new'),
    m(12, 'frappe', 'Frappuccino Pistache', 'frappe-pistache', 9, 'Pistache, lait glacé, chantilly', 'top'),
    m(13, 'frappe', 'Frappuccino Caramel', 'frappe-caramel', 8.5, 'Caramel et éclats croquants'),
    m(14, 'frappe', 'Frappuccino Fraise', 'frappe-fraise', 8.5, 'Fraise, chantilly, crumble'),
    m(15, 'fresh', 'Jus de mangue', 'mangue', 6.5, 'Épais, frais, ensoleillé'),
    m(16, 'fresh', 'Citronnade', 'citronnade', 4.5, 'Citron pressé du jour'),
    m(17, 'fresh', 'Mojito sans alcool', 'mojito', 6.5, 'Citron vert, menthe, bulles'),
    m(18, 'food', 'Croissant', 'croissant', 2.5, 'Pur beurre'),
    m(19, 'food', 'Cheesecake', 'cheesecake', 6, 'Façon San Sebastián'),
    m(20, 'food', 'Cookie', 'cookie', 4, 'Pépites de chocolat'),
    m(21, 'food', 'Brownie', 'brownie', 5.5, 'Chocolat et pistache'),
    m(22, 'food', 'Panini', 'panini', 8, 'Fromage fondu et crudités'),
  ],
  floor_plan: [[null, 0, 'Comptoir', 50, 7], [null, 0, 'Entrée', 84, 93], [1, 2, '', 13, 26], [2, 2, '', 13, 50], [3, 2, '', 13, 74], [4, 4, '', 39, 31], [5, 4, '', 39, 57], [6, 4, '', 64, 31], [7, 4, '', 64, 57], [8, 6, '', 48, 83], [9, 2, '', 88, 32], [10, 2, '', 88, 60]]
    .map(([no, seats, label, x, y], i) => ({ id: i + 1, no, seats, label, x, y, active: true })),
  events: [],
  gallery: [
    ['cat-basket', 'El Boss fi darou'], ['neon', 'Coffee, cats, good vibes'], ['iced', 'Iced latte'], ['cat-glasses', 'Assistant de révision'], ['pour', 'Slow mornings'], ['cover', 'Caramel, fraise, pistache'],
  ].map(([f, caption], i) => ({ id: i + 1, url: `/img/photos/${f}.webp`, kind: 'image', caption, sort: i + 1, visible: true })),
  reviews: [],
  prizes: [['7othek ghodwa 😼', 60, false], ['-10% 3la commande', 20, true], ['Cookie offert', 12, true], ['Espresso offert', 6, true], ['Boisson au choix', 2, true]]
    .map(([label, weight, win], i) => ({ id: i + 1, label, weight, win, active: true })),
};
