import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Course markdown. Raw HTML is never rendered (react-markdown's default). */
export function Markdown({ md, inline }: { md: string; inline?: boolean }) {
  return (
    <div className={inline ? "el-md inline [&>p]:inline" : "el-md el-body space-y-3"}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{md}</ReactMarkdown>
    </div>
  );
}
