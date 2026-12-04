-- Run once after supabase-schema.sql. ON CONFLICT DO NOTHING means rerunning
-- this file will not overwrite the owner's later edits.

insert into public.menu_items
  (id, name, description, price, category, photo_url, available, display_order, add_on_name, add_on_price)
values
  ('classic', 'Single Cheese Burger', 'Single patty with cheese.', 80, 'Burgers', 'Assets/business%20assets/7.webp', true, 1, 'Chips', 35),
  ('double', 'Double Cheese Burger', 'Two patties with cheese.', 120, 'Burgers', 'Assets/business%20assets/7.webp', true, 2, 'Chips', 35),
  ('bacon', 'Single Artisan Burger', '150g patty with guac, bacon and jalapeño.', 120, 'Burgers', 'Assets/business%20assets/4.webp', true, 3, 'Chips', 35),
  ('double-artisan', 'Double Artisan Burger', '300g patty with guac, bacon and jalapeño.', 150, 'Burgers', 'Assets/business%20assets/4.webp', true, 4, 'Chips', 35),
  ('small-fries', 'Small Fries', 'Small serving of fries.', 35, 'Fries', 'Assets/business%20assets/3.webp', true, 5, null, 0),
  ('fries', 'Normal Loaded Fries', 'Loaded fries.', 60, 'Fries', 'Assets/business%20assets/3.webp', true, 6, null, 0)
on conflict (id) do nothing;

insert into public.opening_hours (day_of_week, is_open, open_time, close_time, display_order)
values
  (0, false, null, null, 0),
  (1, false, null, null, 1),
  (2, false, null, null, 2),
  (3, false, null, null, 3),
  (4, false, null, null, 4),
  (5, true, '14:00', '21:00', 5),
  (6, true, '13:00', '20:00', 6)
on conflict (day_of_week) do nothing;

insert into public.site_settings (key, value)
values
  ('business_info', '{"address":"24 Tulip Ave, Wavecrest, Jeffreys Bay","whatsapp":"081 731 0083","delivery_fee":50,"pre_order_notice":"Pre-order a day ahead for fresh food the next day. Walk-ins are welcome; quantities are limited.","instagram_url":"https://www.instagram.com/kirk.skitchen"}'::jsonb),
  ('about_text', '"Kirk’s Kitchen is a food truck, established in 2025. We make burgers and loaded fries to order. Pre-order here so your food is ready when you arrive."'::jsonb),
  ('hero_image', '{"url":"Assets/hero%20img.webp","path":null}'::jsonb),
  ('temporary_closure', '{"closed":false,"message":""}'::jsonb),
  ('owner_user_id', '{"user_id":null}'::jsonb)
on conflict (key) do nothing;
