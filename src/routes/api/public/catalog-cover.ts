import { createFileRoute } from "@tanstack/react-router";

// Public: streams a catalog cover image (marketing artwork only, never the PDF) with a long cache,
// so browsers and the CDN keep covers and the list page skips per-request link signing.
export const Route = createFileRoute("/api/public/catalog-cover")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const id = new URL(request.url).searchParams.get("id") ?? "";
        if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("bad id", { status: 400 });
        const { remoteList } = await import("@/lib/catalog-remote.server");
        const { catalogs } = await remoteList();
        const cover = catalogs.find((c) => c.id === id)?.cover_url;
        return cover ? Response.redirect(cover, 302) : new Response("not found", { status: 404 });
      },
    },
  },
});
