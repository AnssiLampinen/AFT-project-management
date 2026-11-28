import { ImageResponse } from "next/og";

// App icons for the PWA manifest, home screen and notifications, drawn at build time
// so no binary files live in the repo. Served as /icons/<name>.png.

const ICONS: Record<string, { size: number; inset: number; badge?: boolean }> = {
  "192.png": { size: 192, inset: 0 },
  "512.png": { size: 512, inset: 0 },
  "maskable-512.png": { size: 512, inset: 0.1 }, // safe zone for masked launchers
  "apple-touch.png": { size: 180, inset: 0 },
  "badge.png": { size: 96, inset: 0, badge: true }, // Android status bar: white on transparent
};

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(ICONS).map((file) => ({ file }));
}

export async function GET(_request: Request, { params }: RouteContext<"/icons/[file]">) {
  const { file } = await params;
  const icon = ICONS[file];
  if (!icon) return new Response("Not found", { status: 404 });
  const { size, inset, badge } = icon;

  return new ImageResponse(
    badge ? (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "white",
          fontSize: size * 0.36,
          fontWeight: 800,
          letterSpacing: -2,
        }}
      >
        AFT
      </div>
    ) : (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#a40d26",
          padding: size * inset,
        }}
      >
        <div
          style={{
            display: "flex",
            color: "white",
            fontSize: size * (inset ? 0.26 : 0.32),
            fontWeight: 800,
            letterSpacing: -size * 0.01,
          }}
        >
          AFT
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
