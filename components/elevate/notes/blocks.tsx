"use client";

import { BlockNoteSchema, createCodeBlockSpec, defaultBlockSpecs } from "@blocknote/core";
import { createReactBlockSpec } from "@blocknote/react";

import { clock, seek } from "@/lib/elevate/video/youtube";

const TONES = { tip: "Tip", warning: "Watch out", idea: "Idea" } as const;

const Callout = createReactBlockSpec(
  { type: "callout", propSchema: { tone: { default: "tip" as const, values: ["tip", "warning", "idea"] as const } }, content: "inline" },
  {
    render: ({ block, editor, contentRef }) => (
      <div className="el-note-callout" data-tone={block.props.tone}>
        <select
          contentEditable={false}
          aria-label="Callout type"
          className="el-note-callout-tone"
          value={block.props.tone}
          onChange={(e) => editor.updateBlock(block, { props: { tone: e.target.value as keyof typeof TONES } })}
        >
          {Object.entries(TONES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <div ref={contentRef} className="min-w-0 flex-1" />
      </div>
    ),
    toExternalHTML: ({ block, contentRef }) => <blockquote><strong>{TONES[block.props.tone]}: </strong><span ref={contentRef} /></blockquote>,
  },
);

/** A quoted excerpt from the lesson, linking back to its node. */
const LessonQuote = createReactBlockSpec(
  { type: "lessonQuote", propSchema: { href: { default: "" }, title: { default: "" } }, content: "inline" },
  {
    render: ({ block, contentRef }) => (
      <figure className="el-note-quote">
        <blockquote ref={contentRef} />
        {block.props.href && (
          <figcaption contentEditable={false}><a href={block.props.href} className="el-link">From {block.props.title || "the lesson"}</a></figcaption>
        )}
      </figure>
    ),
    toExternalHTML: ({ block, contentRef }) => (
      <blockquote><span ref={contentRef} />{block.props.title && <> (from {block.props.title})</>}</blockquote>
    ),
  },
);

/** A moment in a video. Clicking it seeks that video on the lesson page. */
const Timestamp = createReactBlockSpec(
  { type: "timestamp", propSchema: { videoId: { default: "" }, seconds: { default: 0 }, label: { default: "" } }, content: "none" },
  {
    render: ({ block }) => (
      <button type="button" className="el-note-time" onClick={() => seek({ videoId: block.props.videoId, seconds: block.props.seconds })}>
        <span className="el-mono">{clock(block.props.seconds)}</span>
        <span>{block.props.label || "Video"}</span>
      </button>
    ),
    toExternalHTML: ({ block }) => <p>[{block.props.label || "Video"} at {clock(block.props.seconds)}]</p>,
  },
);

/** A question to come back to. All of them are listed on the dashboard. */
const Question = createReactBlockSpec(
  { type: "question", propSchema: {}, content: "inline" },
  {
    render: ({ contentRef }) => (
      <div className="el-note-question">
        <span contentEditable={false} aria-hidden className="el-mono">?</span>
        <div ref={contentRef} className="min-w-0 flex-1" />
      </div>
    ),
    toExternalHTML: ({ contentRef }) => <p><strong>Question for later: </strong><span ref={contentRef} /></p>,
  },
);

const { paragraph, heading, bulletListItem, numberedListItem, checkListItem, quote, divider } = defaultBlockSpecs;

// ponytail: no media, tables or toggles; the slash menu follows the schema, so they never appear.
export const schema = BlockNoteSchema.create({
  blockSpecs: {
    paragraph, heading, bulletListItem, numberedListItem, checkListItem, quote, divider,
    codeBlock: createCodeBlockSpec({
      defaultLanguage: "text",
      supportedLanguages: {
        text: { name: "Plain text" },
        html: { name: "HTML" },
        css: { name: "CSS" },
        javascript: { name: "JavaScript", aliases: ["js"] },
        typescript: { name: "TypeScript", aliases: ["ts"] },
        python: { name: "Python", aliases: ["py"] },
        bash: { name: "Terminal", aliases: ["sh", "shell"] },
        json: { name: "JSON" },
        sql: { name: "SQL" },
      },
    }),
    callout: Callout(),
    lessonQuote: LessonQuote(),
    timestamp: Timestamp(),
    question: Question(),
  },
});

export type NoteEditor = typeof schema.BlockNoteEditor;
