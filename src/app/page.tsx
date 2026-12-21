import PublicHomeClient, {
  type PublicHomeData,
} from "@/components/PublicHomeClient";
import { query } from "@/lib/db";
import {
  DEFAULT_HOMEPAGE_CONFIG,
  DEFAULT_SITE_SETTINGS,
} from "@/lib/schema";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [
    homepageRes,
    siteRes,
    announcementsRes,
    imagesRes,
    cardsRes,
    postsRes,
    commentsRes,
  ] = await Promise.all([
    query(
      `SELECT hero_badge, hero_title, hero_subtitle, cta_primary_label,
              cta_secondary_label, guidelines_title, guidelines_items,
              show_announcements, show_published_wall
       FROM homepage_config WHERE id = 'default' LIMIT 1`
    ),
    query(
      `SELECT site_name, site_tagline, footer_text, submission_enabled,
              max_content_length, maintenance_mode, comments_enabled
       FROM site_settings WHERE id = 'default' LIMIT 1`
    ),
    query(
      `SELECT id, title, content, level, is_pinned, created_at
       FROM announcements
       WHERE is_published = TRUE
       ORDER BY is_pinned DESC, created_at DESC
       LIMIT 10`
    ),
    query(
      `SELECT id, title, alt_text, url, usage_slot
       FROM site_images
       WHERE is_active = TRUE
       ORDER BY created_at DESC
       LIMIT 24`
    ),
    query(
      `SELECT id, title, body, tag, image_url, link_label, link_url,
              sort_order, created_at
       FROM content_cards
       WHERE is_published = TRUE
       ORDER BY sort_order ASC, created_at DESC
       LIMIT 24`
    ),
    query(
      `SELECT id, tracking_code, nickname, category, content, admin_reply,
              image_url, card_number, published_at, created_at
       FROM submissions
       WHERE status = 'published'
       ORDER BY COALESCE(published_at, created_at) DESC
       LIMIT 30`
    ),
    query(
      `SELECT id, target_type, target_id, author_label, content, created_at
       FROM post_comments
       WHERE status = 'published'
       ORDER BY created_at ASC
       LIMIT 200`
    ),
  ]);

  const data: PublicHomeData = {
    homepage:
      (homepageRes.rows[0] as PublicHomeData["homepage"]) ??
      DEFAULT_HOMEPAGE_CONFIG,
    site:
      (siteRes.rows[0] as PublicHomeData["site"]) ?? DEFAULT_SITE_SETTINGS,
    announcements: announcementsRes.rows as PublicHomeData["announcements"],
    images: imagesRes.rows as PublicHomeData["images"],
    cards: cardsRes.rows as PublicHomeData["cards"],
    posts: postsRes.rows as PublicHomeData["posts"],
    comments: commentsRes.rows as PublicHomeData["comments"],
  };

  return <PublicHomeClient initialData={data} />;
}
