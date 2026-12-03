import { AI_CHAT_ENABLED } from "@/config/aiChat";
import { useState } from "react";
import { MessageSquare, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import ReactMarkdown from "react-markdown";
import { AiRequestError, CIVIC_COPILOT_URL, postAiStream } from "@/lib/aiStream";

interface Props {
  context: string;
  label?: string;
}

export default function AskCopilotButton({ context, label = "Ask Access Michigan about this page" }: Props) {
  const [open, setOpen] = useState(false);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);

  const ask = async () => {
    setOpen(true);
    setLoading(true);
    setAnswer("");

    const safeContext = context.slice(0, 2000);
    try {
      const full = await postAiStream(
        CIVIC_COPILOT_URL,
        {
          messages: [
            {
              role: "user",
              content: `Based on this page context, give me a helpful summary and key takeaways:\n\n${safeContext}`,
            },
          ],
        },
        setAnswer,
      );
      if (!full) setAnswer("No response received.");
    } catch (err) {
      setAnswer(
        err instanceof AiRequestError
          ? err.message
          : "Connection error. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (!AI_CHAT_ENABLED) return null;

  if (!open) {
    return (
      <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={ask}>
        <MessageSquare className="h-3.5 w-3.5" />
        {label}
      </Button>
    );
  }

  return (
    <div className="rounded-lg border border-border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-primary flex items-center gap-1.5">
          <MessageSquare className="h-3.5 w-3.5" /> Ask Access Michigan
        </span>
        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setOpen(false)} aria-label="Close copilot prompt">
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
      {loading && !answer && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Thinking…
        </div>
      )}
      {answer && (
        <div className="prose prose-sm dark:prose-invert max-w-none text-sm">
          <ReactMarkdown>{answer}</ReactMarkdown>
        </div>
      )}
      <p className="text-[10px] text-muted-foreground">
        AI-generated summary. Verify with official sources.
      </p>
    </div>
  );
}
