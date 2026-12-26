# Garfield Coffee Shop

Site client (`/`), espace équipe (`/admin`), maquette (`/maquette.html`), démo de l'admin (`/admin.html?demo`).
Vite, Three.js et Supabase. `npm install`, `npm run dev`, `npm test`, `npm run build`.

## Mise en route
1. Supabase > SQL Editor : coller et lancer `supabase/schema.sql`.
2. Supabase > Authentication > Users > Add user (cocher « Auto Confirm User »).
3. Mettre cet e-mail dans `supabase/premier-admin.sql` et le lancer.
4. Entrer sur `/admin`, puis Réglages : téléphone, e-mail, WhatsApp. Plan de salle : vos vraies tables. Menu : vrais prix.
5. Lancement officiel : cocher « Prix confirmés » et retirer `X-Robots-Tag` de `netlify.toml`.
