import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET() {
  try {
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

    return NextResponse.json({
      homepage: homepageRes.rows[0] ?? null,
      site: siteRes.rows[0] ?? null,
      announcements: announcementsRes.rows,
      images: imagesRes.rows,
      cards: cardsRes.rows,
      posts: postsRes.rows,
      comments: commentsRes.rows,
    });
  } catch {
    return NextResponse.json(
      { error: "無法載入公開資料" },
      { status: 500 }
    );
  }
}
