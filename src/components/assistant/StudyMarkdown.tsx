import React from "react";

function renderInline(text: string): React.ReactNode[] {
  // Tokenize `code`, **bold**, and *italic* safely without dangerouslySetInnerHTML
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith("`") && token.endsWith("`") && token.length >= 2) {
      return (
        <code
          key={idx}
          className="rounded-md bg-violet-100/70 px-1.5 py-0.5 font-mono text-[12px] font-semibold text-violet-800 sm:text-[13px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith("**") && token.endsWith("**") && token.length >= 4) {
      return (
        <strong key={idx} className="font-bold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith("*") && token.endsWith("*") && token.length >= 2) {
      return (
        <em key={idx} className="italic text-slate-700">
          {token.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

export function StudyMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      blocks.push(
        <pre
          key={blocks.length}
          className="my-3 overflow-x-auto rounded-xl bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100"
        >
          <code>{codeLines.join("\n")}</code>
        </pre>
      );
      continue;
    }

    // Headings (#, ##, ###)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const cls =
        level === 1
          ? "mt-3 mb-1.5 text-[15px] font-extrabold text-slate-900 sm:mt-4 sm:mb-2 sm:text-lg"
          : level === 2
            ? "mt-3 mb-1 text-[14px] font-bold text-violet-900 sm:mt-4 sm:mb-1.5 sm:text-base"
            : "mt-2.5 mb-1 text-[13.5px] font-bold text-slate-900 sm:mt-3 sm:text-[15px]";
      blocks.push(
        <h3 key={blocks.length} className={cls}>
          {renderInline(text)}
        </h3>
      );
      i++;
      continue;
    }

    // Unordered list (* or -)
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul
          key={blocks.length}
          className="my-1.5 list-disc space-y-1 pl-4 text-[13px] leading-6 text-slate-700 sm:my-2 sm:space-y-1.5 sm:pl-5 sm:text-[15px] sm:leading-7"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list (1. 2. ...)
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ""));
        i++;
      }
      blocks.push(
        <ol
          key={blocks.length}
          className="my-1.5 list-decimal space-y-1 pl-4 text-[13px] leading-6 text-slate-700 sm:my-2 sm:space-y-1.5 sm:pl-5 sm:text-[15px] sm:leading-7"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Horizontal rule
    if (/^[-*_]{3,}$/.test(trimmed)) {
      blocks.push(<hr key={blocks.length} className="my-3 border-slate-200" />);
      i++;
      continue;
    }

    // Paragraph
    blocks.push(
      <p
        key={blocks.length}
        className="my-1 text-[13px] leading-6 text-slate-700 sm:my-1.5 sm:text-[15px] sm:leading-7"
      >
        {renderInline(trimmed)}
      </p>
    );
    i++;
  }

  return <div className="space-y-1">{blocks}</div>;
}
