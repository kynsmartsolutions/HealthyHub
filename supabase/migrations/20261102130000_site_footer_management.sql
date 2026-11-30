create table if not exists public.site_footer (
  id text primary key default 'main',
  content jsonb not null default '{}'::jsonb,
  updated_at timestamp with time zone not null default timezone('utc'::text, now()),
  updated_by uuid references public.profiles(id) on delete set null,
  constraint site_footer_singleton check (id = 'main'),
  constraint site_footer_content_object check (jsonb_typeof(content) = 'object')
);

alter table public.site_footer enable row level security;

drop policy if exists site_footer_public_read on public.site_footer;
create policy site_footer_public_read
  on public.site_footer for select
  using (true);

drop policy if exists site_footer_admin_write on public.site_footer;
create policy site_footer_admin_write
  on public.site_footer for all
  using (public.is_admin())
  with check (public.is_admin());

grant select on table public.site_footer to anon, authenticated;
grant insert, update, delete on table public.site_footer to authenticated;

insert into public.site_footer (id, content)
values (
  'main',
  $json$
  {
    "description": "Fresh fruit bowls, customizable bowls, salads, healthy meals, protein foods, juices and snacks — made to order.",
    "address": "100 Feet Road, Indiranagar, Bengaluru",
    "phone": "",
    "email": "",
    "openingHours": "7:00 AM – 10:00 PM IST",
    "contactVisible": true,
    "socialVisible": true,
    "socials": [
      { "id": "instagram", "label": "Instagram", "platform": "instagram", "url": "", "visible": true },
      { "id": "facebook", "label": "Facebook", "platform": "facebook", "url": "", "visible": true },
      { "id": "twitter", "label": "X (Twitter)", "platform": "twitter", "url": "", "visible": true },
      { "id": "youtube", "label": "YouTube", "platform": "youtube", "url": "", "visible": true }
    ],
    "sections": [
      {
        "id": "explore",
        "title": "Explore",
        "visible": true,
        "links": [
          { "id": "browse-shops", "label": "Browse Shops", "url": "/shops", "visible": true },
          { "id": "explore-menu", "label": "Explore Menu", "url": "/menu", "visible": true },
          { "id": "healthy-meals", "label": "Healthy Meals", "url": "/meals", "visible": true },
          { "id": "subscriptions", "label": "Subscriptions", "url": "/subscriptions", "visible": true }
        ]
      },
      {
        "id": "company",
        "title": "Company",
        "visible": true,
        "links": [
          { "id": "about-us", "label": "About Us", "url": "/about", "visible": true },
          { "id": "contact", "label": "Contact", "url": "/contact", "visible": true },
          { "id": "faqs", "label": "FAQs", "url": "/faq", "visible": true },
          { "id": "nutrition-approach", "label": "Nutrition Approach", "url": "/nutrition", "visible": true }
        ]
      },
      {
        "id": "categories",
        "title": "Categories",
        "visible": true,
        "links": [
          { "id": "fresh-fruit-bowls", "label": "Fresh Fruit Bowls", "url": "/category/fresh-fruit-bowls", "visible": true },
          { "id": "custom-fruit-bowls", "label": "Custom Fruit Bowls", "url": "/category/custom-fruit-bowls", "visible": true },
          { "id": "vegetarian-salads", "label": "Vegetarian Salads", "url": "/category/vegetarian-salads", "visible": true },
          { "id": "non-vegetarian-salads", "label": "Non-Vegetarian Salads", "url": "/category/non-vegetarian-salads", "visible": true },
          { "id": "healthy-meals-category", "label": "Healthy Meals", "url": "/category/healthy-meals", "visible": true }
        ]
      }
    ],
    "legalVisible": true,
    "legalLinks": [
      { "id": "privacy-policy", "label": "Privacy Policy", "url": "/privacy", "visible": true },
      { "id": "terms-of-service", "label": "Terms of Service", "url": "/terms", "visible": true },
      { "id": "legal-faqs", "label": "FAQs", "url": "/faq", "visible": true }
    ]
  }
  $json$::jsonb
)
on conflict (id) do nothing;
