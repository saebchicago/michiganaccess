import { useSyncExternalStore } from "react";
import { DEMO_RECORDED, type DemoVideoInfo } from "@/config/demoVideos";

// Phones get the tall recording. One <video> is rendered, so only its files load.
const NARROW = "(max-width: 639px)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(NARROW);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export default function DemoVideo({ video }: { video: DemoVideoInfo }) {
  const narrow = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
  const file = `/videos/${video.id}${narrow ? "-tall" : ""}`;
  const headingId = `demo-${video.id}`;
  return (
    <section aria-labelledby={headingId} className="mx-auto w-full max-w-2xl space-y-2">
      <h2 id={headingId} className="text-sm font-semibold text-foreground">
        {video.title}
      </h2>
      <video
        key={file}
        controls
        preload="none"
        playsInline
        muted
        poster={`${file}.jpg`}
        width={narrow ? 1080 : 1920}
        height={narrow ? 1920 : 1080}
        aria-label={`${video.title}. Silent screen recording with captions.`}
        className={`h-auto w-full rounded-lg border border-border ${
          narrow ? "mx-auto aspect-[9/16] max-w-xs" : "aspect-video"
        }`}
      >
        <source src={`${file}.mp4`} type="video/mp4" />
      </video>
      <p className="text-xs text-muted-foreground">
        Silent, with captions on screen. Recorded {DEMO_RECORDED}.
      </p>
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer py-1 hover:text-primary">
          What this video shows<span className="sr-only">: {video.title}</span>
        </summary>
        <ol className="mt-1 list-decimal space-y-1 pl-5">
          {video.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="mt-2 font-semibold">Captions, in order</p>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          {video.captions.map((caption) => (
            <li key={caption}>{caption}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}
