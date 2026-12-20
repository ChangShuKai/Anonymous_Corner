import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  // Never list the secret admin portal path in robots.txt
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/"],
      },
    ],
  };
}
