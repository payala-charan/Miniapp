import { CHECKBOX_PATTERN } from "../../utils/checklist";

const INLINE_PATTERN =
  /(`[^`]+`)|(\*\*.+?\*\*)|(~~.+?~~)|(\*[^*\s][^*]*\*)|(\[[^\]]+\]\([^)\s]+\))|(https?:\/\/[^\s<]+)/g;
const SAFE_LINK = /^(https?:\/\/|mailto:)/i;

// Everything becomes React elements, so HTML typed in a note is shown as text.
function inline(text) {
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(INLINE_PATTERN)) {
    const [token] = match;
    if (match.index > last) parts.push(text.slice(last, match.index));
    last = match.index + token.length;
    const key = match.index;

    if (match[1]) parts.push(<code key={key}>{token.slice(1, -1)}</code>);
    else if (match[2]) parts.push(<strong key={key}>{inline(token.slice(2, -2))}</strong>);
    else if (match[3]) parts.push(<del key={key}>{inline(token.slice(2, -2))}</del>);
    else if (match[4]) parts.push(<em key={key}>{inline(token.slice(1, -1))}</em>);
    else {
      const link = match[5]?.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      const href = link ? link[2] : token;
      parts.push(
        SAFE_LINK.test(href) ? (
          <a key={key} href={href} target="_blank" rel="noopener noreferrer">
            {link ? link[1] : token}
          </a>
        ) : (
          token
        )
      );
    }
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

const indent = (spaces) => ({ marginLeft: `${Math.min(Math.floor(spaces.length / 2), 4) * 18}px` });

export default function Markdown({ content, onToggle }) {
  const blocks = [];
  let code = null;

  content.split("\n").forEach((line, index) => {
    if (line.trim().startsWith("```")) {
      if (code) {
        blocks.push(<pre key={index}>{code.join("\n")}</pre>);
        code = null;
      } else {
        code = [];
      }
      return;
    }
    if (code) {
      code.push(line);
      return;
    }

    const checkbox = line.match(CHECKBOX_PATTERN);
    if (checkbox) {
      const checked = checkbox[2] !== " ";
      blocks.push(
        <label
          key={index}
          className={`md-check ${checked ? "md-check--done" : ""}`}
          style={indent(line.match(/^\s*/)[0])}
        >
          <input
            type="checkbox"
            checked={checked}
            disabled={!onToggle}
            onChange={() => onToggle?.(index)}
          />
          <span>{inline(checkbox[4])}</span>
        </label>
      );
      return;
    }

    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    const item = line.match(/^(\s*)([-*]|\d+[.)])\s+(.*)$/);
    if (heading) {
      blocks.push(
        <div key={index} role="heading" aria-level={heading[1].length + 3} className={`md-h${heading[1].length}`}>
          {inline(heading[2])}
        </div>
      );
    } else if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
      blocks.push(<hr key={index} />);
    } else if (item) {
      blocks.push(
        <div key={index} className="md-item" style={indent(item[1])}>
          <span className="md-item__mark">{/\d/.test(item[2]) ? item[2] : "•"}</span>
          <span>{inline(item[3])}</span>
        </div>
      );
    } else if (line.startsWith(">")) {
      blocks.push(<blockquote key={index}>{inline(line.replace(/^>\s?/, ""))}</blockquote>);
    } else if (line.trim() === "") {
      blocks.push(<div key={index} className="md-gap" />);
    } else {
      blocks.push(<p key={index}>{inline(line)}</p>);
    }
  });
  if (code) blocks.push(<pre key="open-code">{code.join("\n")}</pre>);

  return <div className="md">{blocks}</div>;
}
