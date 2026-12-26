import React from 'react';
import { isSafeHttpUrl } from '../lib/sanitizePreview';

function renderInline(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  // Match **bold**, `code`, [label](url), or bare https:// URLs
  const pattern =
    /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s<>()]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const seg = match[0];
    if (seg.startsWith('**') && seg.endsWith('**')) {
      tokens.push(
        <strong key={key++} className="font-semibold text-white">
          {seg.slice(2, -2)}
        </strong>
      );
    } else if (seg.startsWith('`') && seg.endsWith('`')) {
      tokens.push(
        <code
          key={key++}
          className="font-mono text-[12px] text-[#FACC15] bg-white/[0.06] px-1.5 py-0.5 rounded"
        >
          {seg.slice(1, -1)}
        </code>
      );
    } else if (seg.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(seg);
      if (linkMatch && isSafeHttpUrl(linkMatch[2])) {
        tokens.push(
          <a
            key={key++}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#EAB308] underline underline-offset-2 hover:text-[#FACC15] break-all"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        tokens.push(seg);
      }
    } else if (isSafeHttpUrl(seg)) {
      const cleanUrl = seg.replace(/[.,;:!?]+$/, '');
      const trailing = seg.slice(cleanUrl.length);
      tokens.push(
        <React.Fragment key={key++}>
          <a
            href={cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#EAB308] underline underline-offset-2 hover:text-[#FACC15] break-all"
          >
            {cleanUrl}
          </a>
          {trailing}
        </React.Fragment>
      );
    } else {
      tokens.push(seg);
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

export const MarkdownText = React.memo(function MarkdownText({ text }: { text: string }) {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyBase: number) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`ul-${keyBase}`} className="space-y-1.5 pl-4 list-disc marker:text-[#EAB308]">
        {listItems.map((item, idx) => (
          <li key={idx} className="leading-relaxed">
            {renderInline(item)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }
    const bullet = /^[-*•]\s+(.*)$/.exec(line);
    if (bullet) {
      listItems.push(bullet[1]);
      return;
    }
    flushList(idx);
    blocks.push(
      <p key={`p-${idx}`} className="leading-relaxed">
        {renderInline(line)}
      </p>
    );
  });
  flushList(lines.length);

  return <div className="space-y-2 text-[14px] text-slate-200">{blocks}</div>;
});
