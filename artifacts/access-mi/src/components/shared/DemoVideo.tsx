import { DEMO_RECORDED, type DemoVideoInfo } from "@/config/demoVideos";

export default function DemoVideo({ video }: { video: DemoVideoInfo }) {
  const headingId = `demo-${video.id}`;
  return (
    <section aria-labelledby={headingId} className="mx-auto w-full max-w-2xl space-y-2">
      <h2 id={headingId} className="text-sm font-semibold text-foreground">
        {video.title}
      </h2>
      <video
        controls
        preload="none"
        playsInline
        muted
        poster={`/videos/${video.id}.jpg`}
        width={1920}
        height={1080}
        aria-label={`${video.title}. Silent screen recording with captions.`}
        className="aspect-video h-auto w-full rounded-lg border border-border"
      >
        <source src={`/videos/${video.id}.mp4`} type="video/mp4" />
      </video>
      <p className="text-xs text-muted-foreground">
        Silent, with captions on screen. Recorded {DEMO_RECORDED}.
      </p>
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer py-1 hover:text-primary">
          What this video shows
        </summary>
        <ol className="mt-1 list-decimal space-y-1 pl-5">
          {video.captions.map((caption) => (
            <li key={caption}>{caption}</li>
          ))}
        </ol>
      </details>
    </section>
  );
}
